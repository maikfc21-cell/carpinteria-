import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";
import type { LedStrip, PlinthConfig } from "@/store/useSceneStore";

export interface ExtrasUnitCosts {
  ledStripProfilePerMl: number;
  ledSensorUnit: number;
  ledDriverUnit: number;
  ledLaborExtPerMl: number;
  ledLaborIntPerMl: number;
  plinthPinoPerMl: number;
  plinthCedroPerMl: number;
  plinthFormicaPerMl: number;
}

export const DEFAULT_EXTRAS_UNIT_COSTS: ExtrasUnitCosts = {
  ledStripProfilePerMl: 22,
  ledSensorUnit: 14,
  ledDriverUnit: 28,
  ledLaborExtPerMl: 15,
  ledLaborIntPerMl: 20,
  plinthPinoPerMl: 18,
  plinthCedroPerMl: 32,
  plinthFormicaPerMl: 14,
};

export interface ExtrasPricingSummary {
  led: {
    stripCount: number;
    linearMeters: number;
    sensorCount: number;
    driverCount: number;
    laborExtraPct: number;
    totalUsd: number;
  };
  plinth: {
    enabled: boolean;
    wood: "PINO" | "CEDRO";
    heightMm: number;
    laminatedWithFormica: boolean;
    linearMeters: number;
    totalUsd: number;
  };
  totalExtrasUsd: number;
}

export function calculateExtrasPricing(
  scene: SceneMaster,
  moduleLed?: Record<string, LedStrip[]>,
  plinthConfig?: PlinthConfig,
  unitCosts: Partial<ExtrasUnitCosts> = {}
): ExtrasPricingSummary {
  const carpentry = scene.layers.carpentry;
  const costs: ExtrasUnitCosts = { ...DEFAULT_EXTRAS_UNIT_COSTS, ...unitCosts };

  const effectivePlinth: PlinthConfig = plinthConfig ?? {
    enabled: carpentry?.global_config.plinth.enabled ?? true,
    wood: carpentry?.global_config.plinth.wood ?? "PINO",
    heightMm: carpentry?.global_config.plinth.height_mm ?? 100,
    laminatedWithFormica: carpentry?.global_config.plinth.laminated_with_formica ?? true,
  };

  // 1. Cálculo de Luces LED multicara (lee del schema v2 si no se pasa moduleLed explícito)
  let ledLinearMeters = 0;
  let sensorCount = 0;
  let ledLaborUsd = 0;
  let stripCount = 0;

  if (carpentry) {
    for (const mod of carpentry.modules) {
      const strips = moduleLed
        ? moduleLed[mod.id] ?? []
        : (mod.led_strips ?? []).map((s) => ({
            id: s.id,
            face: s.face,
            orientation: s.orientation,
            depthPct: s.depth_pct,
            posPct: s.pos_pct,
          }));
      if (strips.length === 0) continue;

      const wMeters = mod.dimensions.width / 1000;
      const hMeters = mod.dimensions.height / 1000;
      let modHasInterior = false;

      for (const s of strips) {
        stripCount += 1;
        const isVertical =
          s.face === "LEFT" ||
          s.face === "RIGHT" ||
          (s.face === "INTERIOR" && s.orientation === "VERTICAL");

        const len = isVertical ? hMeters : wMeters;
        ledLinearMeters += len;

        if (s.face === "INTERIOR") {
          modHasInterior = true;
          ledLaborUsd += len * costs.ledLaborIntPerMl;
        } else {
          ledLaborUsd += len * costs.ledLaborExtPerMl;
        }
      }

      if (modHasInterior) sensorCount += 1;
    }
  }

  const driverCount = ledLinearMeters > 0 ? Math.ceil(ledLinearMeters / 5) : 0;
  const ledTotalUsd =
    ledLinearMeters > 0
      ? Math.round(
          ledLinearMeters * costs.ledStripProfilePerMl +
            sensorCount * costs.ledSensorUnit +
            driverCount * costs.ledDriverUnit +
            ledLaborUsd
        )
      : 0;

  // 2. Cálculo de Rodapié (Pino/Cedro + Fórmica opcional)
  let plinthLinearMeters = 0;
  let plinthTotalUsd = 0;

  if (carpentry && effectivePlinth.enabled && effectivePlinth.heightMm > 0) {
    const lowerWidthMm = carpentry.modules
      .filter((m) => m.zone === "LOWER" && m.sections[0]?.function !== "APPLIANCE_SPACE")
      .reduce((acc, m) => acc + m.dimensions.width, 0);

    plinthLinearMeters = Number((lowerWidthMm / 1000).toFixed(2));
    if (plinthLinearMeters > 0) {
      const woodRatePerMl =
        effectivePlinth.wood === "CEDRO" ? costs.plinthCedroPerMl : costs.plinthPinoPerMl;
      const formicaRatePerMl = effectivePlinth.laminatedWithFormica ? costs.plinthFormicaPerMl : 0;
      plinthTotalUsd = Math.round(plinthLinearMeters * (woodRatePerMl + formicaRatePerMl));
    }
  }

  return {
    led: {
      stripCount,
      linearMeters: Number(ledLinearMeters.toFixed(2)),
      sensorCount,
      driverCount,
      laborExtraPct: sensorCount > 0 ? 20 : ledLinearMeters > 0 ? 15 : 0,
      totalUsd: ledTotalUsd,
    },
    plinth: {
      enabled: effectivePlinth.enabled && plinthLinearMeters > 0,
      wood: effectivePlinth.wood,
      heightMm: effectivePlinth.heightMm,
      laminatedWithFormica: effectivePlinth.laminatedWithFormica,
      linearMeters: plinthLinearMeters,
      totalUsd: plinthTotalUsd,
    },
    totalExtrasUsd: ledTotalUsd + plinthTotalUsd,
  };
}
