import { createAdminClient } from "@/core/supabase/admin";
import {
  calculateExtrasPricing,
  DEFAULT_EXTRAS_UNIT_COSTS,
  type ExtrasPricingSummary,
} from "@/verticals/carpentry/engine/extrasPricing";
import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";

export interface ServerQuoteResult {
  publicTotalUsd: number;
  totalPriceUsd: number;
  basePriceUsd: number;
  extrasBreakdown: ExtrasPricingSummary | null;
  qualityTier: string;
  metrics: {
    totalBoardM2: number;
    hingesCount: number;
    slidesPairs: number;
  };
}

export async function calculateServerQuote(params: {
  admin: ReturnType<typeof createAdminClient>;
  tenantId: string;
  scene: SceneMaster;
}): Promise<ServerQuoteResult> {
  const { admin, tenantId, scene } = params;

  const [catalogRes, profileRes] = await Promise.all([
    admin.from("catalog_items").select("sku, internal_cost").eq("tenant_id", tenantId),
    admin
      .from("pricing_profiles")
      .select("waste_pct, labor_value, target_margin_pct")
      .eq("tenant_id", tenantId)
      .limit(1)
      .maybeSingle(),
  ]);

  const items = catalogRes.data ?? [];
  const profile = profileRes.data;
  const carpentry = scene.layers.carpentry;

  if (!carpentry) {
    return {
      publicTotalUsd: 0,
      totalPriceUsd: 0,
      basePriceUsd: 0,
      extrasBreakdown: null,
      qualityTier: "STANDARD",
      metrics: {
        totalBoardM2: 0,
        hingesCount: 0,
        slidesPairs: 0,
      },
    };
  }

  const tier = carpentry.global_config.quality_tier;
  const findCost = (sku: string, fallback: number) =>
    Number(items.find((i) => i.sku === sku)?.internal_cost ?? fallback);

  const carcassUnit = findCost("MEL-BLA-15", 24);
  const frontsUnit = findCost("MDF-18", 28);
  const backUnit = findCost("MDF-6", 10);
  const formicaUnit = findCost(
    tier === "PREMIUM" ? "FOR-PRM" : "FOR-STD",
    tier === "PREMIUM" ? 26 : 18
  );
  const hingeUnit = findCost(
    tier === "PREMIUM" ? "BIS-PRM" : "BIS-STD",
    tier === "PREMIUM" ? 4.5 : 1.8
  );
  const slideUnit = findCost(
    tier === "PREMIUM" ? "COR-PRM" : "COR-STD",
    tier === "PREMIUM" ? 28 : 11
  );

  let carcassM2 = 0;
  let frontsM2 = 0;
  let backM2 = 0;
  let hingesCount = 0;
  let slidesPairs = 0;

  for (const mod of carpentry.modules) {
    const w = mod.dimensions.width / 1000;
    const h = mod.dimensions.height / 1000;
    const d = mod.dimensions.depth / 1000;
    const sec = mod.sections[0];

    if (!sec || sec.function === "FILLER_STRIP") {
      frontsM2 += w * h;
      continue;
    }

    carcassM2 += 2 * (h * d) + 2 * (w * d);
    backM2 += w * h;

    if (sec.function === "DOORS_WITH_SHELVES") {
      frontsM2 += w * h;
      const doors = sec.config?.door_count ?? (mod.dimensions.width > 600 ? 2 : 1);
      const shelves = sec.config?.shelf_count ?? 1;
      hingesCount += doors * (mod.dimensions.height > 900 ? 3 : 2);
      carcassM2 += shelves * (w * (d - 0.02));
    } else if (sec.function === "DRAWERS") {
      const count = sec.config?.count ?? 3;
      frontsM2 += w * h;
      carcassM2 += count * (2 * (d * 0.16) + 2 * (w * 0.16));
      backM2 += count * (w * d);
      slidesPairs += count;
    } else if (sec.function === "OPEN_SHELVES") {
      const shelves = sec.config?.shelf_count ?? 2;
      carcassM2 += shelves * (w * (d - 0.02));
    }
  }

  const wasteFactor = 1 + Number(profile?.waste_pct ?? 15) / 100;
  const laborPct = Number(profile?.labor_value ?? 35) / 100;
  const marginPct = Number(profile?.target_margin_pct ?? 35) / 100;

  const boardsInternal =
    (carcassM2 * carcassUnit + frontsM2 * frontsUnit + backM2 * backUnit) * wasteFactor;
  const formicaInternal =
    carpentry.global_config.fronts.finish.type === "FORMICA"
      ? frontsM2 * carpentry.global_config.fronts.finish.faces * formicaUnit
      : 0;
  const hardwareInternal = hingesCount * hingeUnit + slidesPairs * slideUnit;

  const directCost = boardsInternal + formicaInternal + hardwareInternal;
  const costWithLabor = directCost * (1 + laborPct);
  const basePriceUsd = Math.round(costWithLabor * (1 + marginPct));

  const extrasUnitCosts = {
    ledStripProfilePerMl: findCost(
      "cat_led_strip_profile",
      DEFAULT_EXTRAS_UNIT_COSTS.ledStripProfilePerMl
    ),
    ledSensorUnit: findCost("cat_led_sensor", DEFAULT_EXTRAS_UNIT_COSTS.ledSensorUnit),
    ledDriverUnit: findCost("cat_led_driver", DEFAULT_EXTRAS_UNIT_COSTS.ledDriverUnit),
    plinthPinoPerMl: findCost("cat_plinth_pino", DEFAULT_EXTRAS_UNIT_COSTS.plinthPinoPerMl),
    plinthCedroPerMl: findCost("cat_plinth_cedro", DEFAULT_EXTRAS_UNIT_COSTS.plinthCedroPerMl),
    plinthFormicaPerMl: findCost(
      "cat_plinth_formica",
      DEFAULT_EXTRAS_UNIT_COSTS.plinthFormicaPerMl
    ),
  };

  const extrasBreakdown = calculateExtrasPricing(
    scene,
    undefined,
    undefined,
    extrasUnitCosts
  );
  const publicTotalUsd = basePriceUsd + extrasBreakdown.totalExtrasUsd;

  // CAJA NEGRA: solo valores públicos consolidados sin costos internos ni márgenes
  return {
    publicTotalUsd,
    totalPriceUsd: publicTotalUsd,
    basePriceUsd,
    extrasBreakdown,
    qualityTier: tier,
    metrics: {
      totalBoardM2: Number((carcassM2 + frontsM2).toFixed(2)),
      hingesCount,
      slidesPairs,
    },
  };
}

export async function findProjectByShareToken(
  admin: ReturnType<typeof createAdminClient>,
  token: string
) {
  const { data: project, error } = await admin
    .from("projects")
    .select(
      `
      id,
      owner_tenant_id,
      client_name,
      status,
      share_token,
      spaces (
        id,
        name,
        active_version_id,
        space_versions!space_id (
          id,
          version_number,
          scene_json,
          is_locked,
          approved_at,
          approved_by_name,
          created_at
        )
      )
    `
    )
    .eq("share_token", token)
    .maybeSingle();

  if (error || !project) return null;

  const spaces = Array.isArray(project.spaces) ? project.spaces : [];
  const space = spaces[0] ?? null;
  const versions = Array.isArray(space?.space_versions) ? space.space_versions : [];

  const activeVersion =
    (space?.active_version_id
      ? versions.find((v) => v.id === space.active_version_id)
      : null) ??
    [...versions].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0))[0] ??
    null;

  if (!space || !activeVersion) return null;

  return { project, space, version: activeVersion };
}
