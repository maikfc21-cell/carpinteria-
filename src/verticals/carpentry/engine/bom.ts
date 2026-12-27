import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";

export interface BomSummary {
  carcassM2: number;
  frontsM2: number;
  backM2: number;
  hingesCount: number;
  drawerSlidesPairs: number;
  boardsCost: number;
  laminatingCost: number;
  hardwareCost: number;
  laborAndMargin: number;
  totalPriceUsd: number;
}

export function calculateLiveBom(scene: SceneMaster): BomSummary {
  const carpentry = scene.layers.carpentry;
  if (!carpentry) {
    return {
      carcassM2: 0,
      frontsM2: 0,
      backM2: 0,
      hingesCount: 0,
      drawerSlidesPairs: 0,
      boardsCost: 0,
      laminatingCost: 0,
      hardwareCost: 0,
      laborAndMargin: 0,
      totalPriceUsd: 0,
    };
  }

  const isPremium = carpentry.global_config.quality_tier === "PREMIUM";
  const isFormica = carpentry.global_config.fronts.finish.type === "FORMICA";
  const faces = carpentry.global_config.fronts.finish.faces;

  let carcassM2 = 0;
  let frontsM2 = 0;
  let backM2 = 0;
  let hingesCount = 0;
  let drawerSlidesPairs = 0;

  for (const mod of carpentry.modules) {
    const w = mod.dimensions.width / 1000;
    const h = mod.dimensions.height / 1000;
    const d = mod.dimensions.depth / 1000;
    const section = mod.sections[0];

    if (!section || section.function === "FILLER_STRIP") {
      frontsM2 += w * h;
      continue;
    }

    // Estructura: 2 laterales + piso + techo/amarres
    carcassM2 += 2 * (h * d) + 2 * (w * d);
    backM2 += w * h;

    if (section.function === "DOORS_WITH_SHELVES") {
      frontsM2 += w * h;
      const doors = section.config?.door_count ?? (mod.dimensions.width > 600 ? 2 : 1);
      const shelves = section.config?.shelf_count ?? 1;
      hingesCount += doors * (mod.dimensions.height > 900 ? 3 : 2);
      carcassM2 += shelves * (w * (d - 0.02));
    } else if (section.function === "DRAWERS") {
      const count = section.config?.count ?? 3;
      frontsM2 += w * h;
      // Cajas internas de gavetas
      carcassM2 += count * (2 * (d * 0.16) + 2 * (w * 0.16));
      backM2 += count * (w * d);
      drawerSlidesPairs += count;
    } else if (section.function === "OPEN_SHELVES") {
      const shelves = section.config?.shelf_count ?? 2;
      carcassM2 += shelves * (w * (d - 0.02));
    }
  }

  // Costos base referenciales en USD (luego vendrán de catalog_items en Supabase)
  const wasteFactor = 1.15; // 15% desperdicio
  const boardsCost =
    (carcassM2 * 24 + frontsM2 * 28 + backM2 * 10) * wasteFactor;

  const laminatingCost = isFormica
    ? frontsM2 * faces * (isPremium ? 26 : 18)
    : 0;

  const hingeUnitPrice = isPremium ? 4.5 : 1.8;
  const slidePairPrice = isPremium ? 28 : 11;
  const hardwareCost =
    hingesCount * hingeUnitPrice + drawerSlidesPairs * slidePairPrice;

  const directCost = boardsCost + laminatingCost + hardwareCost;
  const laborAndMargin = directCost * 0.7; // Mano de obra + consumibles + margen
  const totalPriceUsd = directCost + laborAndMargin;

  return {
    carcassM2: Number(carcassM2.toFixed(2)),
    frontsM2: Number(frontsM2.toFixed(2)),
    backM2: Number(backM2.toFixed(2)),
    hingesCount,
    drawerSlidesPairs,
    boardsCost: Math.round(boardsCost),
    laminatingCost: Math.round(laminatingCost),
    hardwareCost: Math.round(hardwareCost),
    laborAndMargin: Math.round(laborAndMargin),
    totalPriceUsd: Math.round(totalPriceUsd),
  };
}
