import { createAdminClient } from "@/core/supabase/admin";
import {
  calculateExtrasPricing,
  DEFAULT_EXTRAS_UNIT_COSTS,
  type ExtrasPricingSummary,
} from "@/verticals/carpentry/engine/extrasPricing";
import {
  FORMICA_SKU_FALLBACK_COST,
  findFormicaSwatchById,
  getFormicaSwatchById,
  getHandleStyleById,
} from "@/verticals/carpentry/catalog/visualCatalog";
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
  const finishCfg = carpentry.global_config.fronts.finish;
  const activeSwatch = getFormicaSwatchById(finishCfg.swatch_id);
  const fullBodyLaminate = Boolean(finishCfg.full_body_laminate);
  const activeHandleStyle = getHandleStyleById(carpentry.global_config.handles?.style);

  const findCost = (sku: string, fallback: number) =>
    Number(items.find((i) => i.sku === sku)?.internal_cost ?? fallback);

  const carcassUnit = findCost("MEL-BLA-15", 24);
  const frontsUnit = findCost("MDF-18", 28);
  const backUnit = findCost("MDF-6", 10);
  const legacyFormicaFallback = findCost(
    tier === "PREMIUM" ? "FOR-PRM" : "FOR-STD",
    FORMICA_SKU_FALLBACK_COST[activeSwatch.sku] ?? (tier === "PREMIUM" ? 26 : 18)
  );
  const formicaUnit = findCost(activeSwatch.sku, legacyFormicaFallback);
  const handleUnit = findCost(activeHandleStyle.sku, activeHandleStyle.fallbackUnitCost);
  const hingeUnit = findCost(
    tier === "PREMIUM" ? "BIS-PRM" : "BIS-STD",
    tier === "PREMIUM" ? 4.5 : 1.8
  );
  const slideUnit = findCost(
    tier === "PREMIUM" ? "COR-PRM" : "COR-STD",
    tier === "PREMIUM" ? 28 : 11
  );
  const closetRodPerMl = findCost("cat_closet_rod", 12);
  const slidingKitUnit = findCost(
    tier === "PREMIUM" ? "cat_sliding_kit_prem" : "cat_sliding_kit_std",
    tier === "PREMIUM" ? 95 : 48
  );
  const liftPistonStdUnit = findCost("cat_lift_piston_std", 8);
  const liftSystemPremUnit = findCost("cat_lift_system_prem", 42);
  const doorPineFramePerMl = findCost("cat_door_pine_frame", 6.5);
  const doorFrameCasingUnit = findCost("cat_door_frame_casing", 45);
  const doorHingeHeavyUnit = findCost("cat_door_hinge_heavy", 4.5);
  const doorLockUnit = findCost(
    tier === "PREMIUM" ? "cat_door_lock_prem" : "cat_door_lock_std",
    tier === "PREMIUM" ? 38 : 18
  );

  const hingesPerDoorByHeight = (heightMm: number) =>
    heightMm <= 900 ? 2 : heightMm <= 1500 ? 3 : heightMm <= 2100 ? 4 : 5;

  let carcassM2 = 0;
  let frontsM2 = 0;
  let backM2 = 0;
  let hingesCount = 0;
  let slidesPairs = 0;
  let handlesCount = 0;
  let closetRodMl = 0;
  let slidingKitsCount = 0;
  let liftPistonsStdCount = 0;
  let liftSystemsPremCount = 0;
  let faceOverridesInternal = 0;

  const resolveSwatchCost = (swatchId?: string | null) => {
    const sw = findFormicaSwatchById(swatchId);
    if (!sw) return 0;
    const fallback = FORMICA_SKU_FALLBACK_COST[sw.sku] ?? 26;
    return findCost(sw.sku, fallback);
  };

  for (const mod of carpentry.modules) {
    const w = mod.dimensions.width / 1000;
    const h = mod.dimensions.height / 1000;
    const d = mod.dimensions.depth / 1000;
    const sec = mod.sections[0];
    const ov = mod.face_overrides;

    if (!sec || sec.function === "FILLER_STRIP") {
      frontsM2 += w * h;
      if (ov?.fronts) {
        const ovCost = resolveSwatchCost(ov.fronts);
        if (ovCost > 0) {
          faceOverridesInternal +=
            finishCfg.type === "FORMICA"
              ? w * h * finishCfg.faces * (ovCost - formicaUnit)
              : w * h * ovCost;
        }
      }
      continue;
    }

    carcassM2 += 2 * (h * d) + 2 * (w * d);
    backM2 += w * h;

    if (!fullBodyLaminate && ov) {
      if (ov.left_side) {
        faceOverridesInternal += h * d * resolveSwatchCost(ov.left_side);
      }
      if (ov.right_side) {
        faceOverridesInternal += h * d * resolveSwatchCost(ov.right_side);
      }
      if (ov.top) {
        faceOverridesInternal += w * d * resolveSwatchCost(ov.top);
      }
      if (ov.interior) {
        const shelfCount =
          sec.function === "DOORS_WITH_SHELVES"
            ? sec.config?.shelf_count ?? 1
            : sec.function === "OPEN_SHELVES"
            ? sec.config?.shelf_count ?? 2
            : 0;
        const interiorArea =
          shelfCount > 0 ? shelfCount * (w * Math.max(0.05, d - 0.02)) : w * d;
        faceOverridesInternal += interiorArea * resolveSwatchCost(ov.interior);
      }
    }

    if ((mod.hanging_rods?.length ?? 0) > 0) {
      closetRodMl += (mod.hanging_rods?.length ?? 0) * Math.max(0.1, w - 0.036);
    }

    const internalDrawers =
      sec.function !== "DRAWERS" ? Math.max(0, mod.internal_drawers ?? 0) : 0;
    if (internalDrawers > 0) {
      frontsM2 += internalDrawers * (w * 0.19);
      carcassM2 += internalDrawers * (2 * (d * 0.15) + 2 * (w * 0.15));
      backM2 += internalDrawers * (w * d);
      slidesPairs += internalDrawers;
      handlesCount += internalDrawers;
    }

    if (sec.function === "DOORS_WITH_SHELVES") {
      frontsM2 += w * h;
      const doors =
        mod.door_count ??
        sec.config?.door_count ??
        (mod.dimensions.width <= 600 ? 1 : 2);
      const shelves = sec.config?.shelf_count ?? 1;
      hingesCount += doors * hingesPerDoorByHeight(mod.dimensions.height);
      handlesCount += doors;
      carcassM2 += shelves * (w * (d - 0.02));
      if (ov?.fronts) {
        const ovCost = resolveSwatchCost(ov.fronts);
        if (ovCost > 0) {
          faceOverridesInternal +=
            finishCfg.type === "FORMICA"
              ? w * h * finishCfg.faces * (ovCost - formicaUnit)
              : w * h * ovCost;
        }
      }
    } else if (sec.function === "LIFT_UP_DOORS") {
      frontsM2 += w * h;
      const shelves = sec.config?.shelf_count ?? 0;
      hingesCount += mod.dimensions.width > 900 ? 3 : 2;
      handlesCount += 1;
      if (tier === "PREMIUM") liftSystemsPremCount += 1;
      else liftPistonsStdCount += 2;
      if (shelves > 0) {
        carcassM2 += shelves * (w * (d - 0.02));
      }
      if (ov?.fronts) {
        const ovCost = resolveSwatchCost(ov.fronts);
        if (ovCost > 0) {
          faceOverridesInternal +=
            finishCfg.type === "FORMICA"
              ? w * h * finishCfg.faces * (ovCost - formicaUnit)
              : w * h * ovCost;
        }
      }
    } else if (sec.function === "SLIDING_DOORS") {
      const slidingH = Math.max(0.1, h - 0.045);
      const doors = mod.door_count ?? (mod.dimensions.width >= 1800 ? 3 : 2);
      const overlapM = 0.035;
      const slidingDoorArea = (w + overlapM * (doors - 1)) * slidingH;
      const shelves = sec.config?.shelf_count ?? 1;
      frontsM2 += slidingDoorArea;
      carcassM2 += shelves * (w * (d - 0.02));
      slidingKitsCount += 1;
      if (ov?.fronts) {
        const ovCost = resolveSwatchCost(ov.fronts);
        if (ovCost > 0) {
          faceOverridesInternal +=
            finishCfg.type === "FORMICA"
              ? slidingDoorArea * finishCfg.faces * (ovCost - formicaUnit)
              : slidingDoorArea * ovCost;
        }
      }
    } else if (sec.function === "DRAWERS") {
      const count = sec.config?.count ?? 3;
      frontsM2 += w * h;
      carcassM2 += count * (2 * (d * 0.16) + 2 * (w * 0.16));
      backM2 += count * (w * d);
      slidesPairs += count;
      handlesCount += count;
      if (ov?.fronts) {
        const ovCost = resolveSwatchCost(ov.fronts);
        if (ovCost > 0) {
          faceOverridesInternal +=
            finishCfg.type === "FORMICA"
              ? w * h * finishCfg.faces * (ovCost - formicaUnit)
              : w * h * ovCost;
        }
      }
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
  const frontsFormicaInternal =
    finishCfg.type === "FORMICA"
      ? frontsM2 * finishCfg.faces * formicaUnit
      : 0;
  const carcassFormicaInternal =
    finishCfg.type === "FORMICA" && fullBodyLaminate
      ? carcassM2 * formicaUnit
      : 0;
  const formicaInternal = Math.max(
    0,
    frontsFormicaInternal + carcassFormicaInternal + faceOverridesInternal
  );
  const hardwareInternal =
    hingesCount * hingeUnit +
    slidesPairs * slideUnit +
    handlesCount * handleUnit +
    closetRodMl * closetRodPerMl +
    slidingKitsCount * slidingKitUnit +
    liftPistonsStdCount * liftPistonStdUnit +
    liftSystemsPremCount * liftSystemPremUnit;

  // Puertas entamboradas cotizadas (Esqueleto Pino + MDF 6mm + revestimiento 2 caras + marco + herrajes)
  let doorsDirectCost = 0;
  for (const door of scene.space.architectural_doors ?? []) {
    if (!door.quote_door) continue;
    const dw = door.width_mm;
    const dh = door.height_mm;
    const pineMl = (2 * dh + 8 * dw) / 1000;
    const doorAreaM2 = (dw * dh) / 1_000_000;
    const mdf2FacesCost = 2 * doorAreaM2 * wasteFactor * backUnit;
    const swatch = getFormicaSwatchById(door.swatch_id);
    const swatchCost = findCost(
      swatch.sku,
      FORMICA_SKU_FALLBACK_COST[swatch.sku] ?? 24
    );
    const claddingCost =
      door.cladding_type === "VENEER"
        ? 2 * doorAreaM2 * (18 + 7 + 9) // Chapilla + sellador/laca + pega/MO laminado
        : 2 * doorAreaM2 * (swatchCost + 9); // Fórmica + pega de contacto/MO laminado
    const frameCost = door.include_frame ? doorFrameCasingUnit : 0;
    const doorHingesCount = dh > 2150 ? 4 : 3;
    const doorHardwareCost = doorHingesCount * doorHingeHeavyUnit + doorLockUnit;

    doorsDirectCost +=
      pineMl * doorPineFramePerMl + mdf2FacesCost + claddingCost + frameCost + doorHardwareCost;
  }

  const directCost = boardsInternal + formicaInternal + hardwareInternal + doorsDirectCost;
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

  const rooms = spaces
    .map((sp) => {
      const vers = Array.isArray(sp.space_versions) ? sp.space_versions : [];
      const activeVer =
        (sp.active_version_id
          ? vers.find((v) => v.id === sp.active_version_id)
          : null) ??
        [...vers].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0))[0] ??
        null;
      return activeVer ? { space: sp, version: activeVer } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return { project, space, version: activeVersion, rooms };
}
