import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";
import { SceneMasterSchema } from "@/verticals/carpentry/schemas/scene.schema";
import {
  calculateExtrasPricing,
  DEFAULT_EXTRAS_UNIT_COSTS,
} from "@/verticals/carpentry/engine/extrasPricing";

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = SceneMasterSchema.safeParse(body.scene);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "JSON Maestro inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para cotizar" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: membership } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: "Sin taller asignado" }, { status: 403 });
  }

  const [catalogRes, profileRes] = await Promise.all([
    admin.from("catalog_items").select("*").eq("tenant_id", membership.tenant_id),
    admin
      .from("pricing_profiles")
      .select("*")
      .eq("tenant_id", membership.tenant_id)
      .limit(1)
      .maybeSingle(),
  ]);

  const items = catalogRes.data ?? [];
  const profile = profileRes.data;
  const carpentry = parsed.data.layers.carpentry;
  if (!carpentry) {
    return NextResponse.json({
      publicTotalUsd: 0,
      totalPriceUsd: 0,
      basePriceUsd: 0,
      extrasBreakdown: null,
    });
  }

  const tier = carpentry.global_config.quality_tier;
  const findCost = (sku: string, fallback: number) =>
    Number(items.find((i) => i.sku === sku)?.internal_cost ?? fallback);

  const carcassUnit = findCost("MEL-BLA-15", 24);
  const frontsUnit = findCost("MDF-18", 28);
  const backUnit = findCost("MDF-6", 10);
  const formicaUnit = findCost(tier === "PREMIUM" ? "FOR-PRM" : "FOR-STD", tier === "PREMIUM" ? 26 : 18);
  const hingeUnit = findCost(tier === "PREMIUM" ? "BIS-PRM" : "BIS-STD", tier === "PREMIUM" ? 4.5 : 1.8);
  const slideUnit = findCost(tier === "PREMIUM" ? "COR-PRM" : "COR-STD", tier === "PREMIUM" ? 28 : 11);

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

  const boardsInternal = (carcassM2 * carcassUnit + frontsM2 * frontsUnit + backM2 * backUnit) * wasteFactor;
  const formicaInternal =
    carpentry.global_config.fronts.finish.type === "FORMICA"
      ? frontsM2 * carpentry.global_config.fronts.finish.faces * formicaUnit
      : 0;
  const hardwareInternal = hingesCount * hingeUnit + slidesPairs * slideUnit;

  const directCost = boardsInternal + formicaInternal + hardwareInternal;
  const costWithLabor = directCost * (1 + laborPct);
  const basePriceUsd = Math.round(costWithLabor * (1 + marginPct));

  // Extras (LED multicara + Rodapié) calculados en servidor con costos de catalog_items y fallback seguro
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
    parsed.data,
    undefined,
    undefined,
    extrasUnitCosts
  );
  const publicTotalUsd = basePriceUsd + extrasBreakdown.totalExtrasUsd;

  // CAJA NEGRA: solo devuelve el precio público consolidado y desglose sin costos internos ni margen
  return NextResponse.json({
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
  });
}
