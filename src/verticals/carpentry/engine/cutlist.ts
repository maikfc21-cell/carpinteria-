import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";
import type { LedStrip, PlinthConfig } from "@/store/useSceneStore";
import { calculateExtrasPricing } from "@/verticals/carpentry/engine/extrasPricing";
import {
  findFormicaSwatchById,
  getFormicaSwatchById,
  getHandleFinishById,
  getHandleStyleById,
  isWoodSwatch,
} from "@/verticals/carpentry/catalog/visualCatalog";

export interface CutPiece {
  moduleId: string;
  partName: string;
  material: string;
  thicknessMm: number;
  qty: number;
  lengthMm: number;
  widthMm: number;
  edgeBanding: string;
  grain: "SI" | "NO";
}

export interface HardwareSummary {
  hingesStandard: number;
  hingesPremium: number;
  slidesByLength: Record<number, number>;
  shelfPins: number;
  handlesCount: number;
  closetRodMeters: number;
  slidingKits: number;
  liftPistonsStd: number;
  liftSystemsPrem: number;
  doorPineFrameMeters: number;
  doorHingesHeavy: number;
  doorLocks: number;
}

const SLIDE_SIZES = [300, 350, 400, 450, 500, 550];

function pickSlideLength(internalDepthMm: number): number {
  const valid = SLIDE_SIZES.filter((s) => s <= internalDepthMm - 30);
  return valid.length > 0 ? valid[valid.length - 1]! : 300;
}

export function generateCutlist(scene: SceneMaster): {
  pieces: CutPiece[];
  hardware: HardwareSummary;
} {
  const carpentry = scene.layers.carpentry;
  const pieces: CutPiece[] = [];
  const hardware: HardwareSummary = {
    hingesStandard: 0,
    hingesPremium: 0,
    slidesByLength: {},
    shelfPins: 0,
    handlesCount: 0,
    closetRodMeters: 0,
    slidingKits: 0,
    liftPistonsStd: 0,
    liftSystemsPrem: 0,
    doorPineFrameMeters: 0,
    doorHingesHeavy: 0,
    doorLocks: 0,
  };

  if (!carpentry) return { pieces, hardware };

  const g = carpentry.global_config;
  const tc = g.carcass.thickness_mm; // 15 o 18 mm
  const tf = g.fronts.thickness_mm; // 15 o 18 mm
  const tb = g.back_panel.thickness_mm; // 5 o 6 mm
  const isPremium = g.quality_tier === "PREMIUM";
  const isFormica = g.fronts.finish.type === "FORMICA";
  const activeSwatch = getFormicaSwatchById(g.fronts.finish.swatch_id);
  const fullBodyLaminate = Boolean(g.fronts.finish.full_body_laminate && isFormica);
  const finishSuffix = isFormica
    ? `Formica ${activeSwatch.name} ${activeSwatch.finish === "GLOSS" ? "Brillante" : "Mate"}`
    : g.fronts.finish.type;

  const carcassLabel = fullBodyLaminate
    ? `Estructura (${finishSuffix})`
    : `Estructura (${g.carcass.material_id})`;
  const frontsLabel = `Frentes (${finishSuffix} ${g.fronts.finish.faces}c)`;
  const backLabel = `Respaldo MDF ${tb}mm`;
  const frontEdge = isPremium ? "4 lados (PVC 2mm)" : "4 lados (0.45mm)";

  const gFront = 3; // Holgura de frentes (mm)
  const gSlide = 25.4; // Descuento corredera telescópica (mm)
  const tg = 15; // Espesor caja interna gaveta (mm)

  const globalCarcassGrain: "SI" | "NO" =
    fullBodyLaminate && isWoodSwatch(activeSwatch.id) ? "SI" : "NO";
  const globalFrontsGrain: "SI" | "NO" =
    isFormica && isWoodSwatch(activeSwatch.id) ? "SI" : "NO";

  const formatOverrideMaterial = (
    swatchId: string | null | undefined,
    fallbackLabel: string,
    fallbackGrain: "SI" | "NO"
  ): { label: string; grain: "SI" | "NO" } => {
    const sw = findFormicaSwatchById(swatchId);
    if (!sw) return { label: fallbackLabel, grain: fallbackGrain };
    const finishWord = sw.finish === "GLOSS" ? "Brillante" : "Mate";
    return {
      label: `Formica ${sw.name} (${finishWord})`,
      grain: isWoodSwatch(sw.id) ? "SI" : "NO",
    };
  };

  for (const mod of carpentry.modules) {
    const W = mod.dimensions.width;
    const H = mod.dimensions.height;
    const D = mod.dimensions.depth;
    const sec = mod.sections[0];
    const fn = sec?.function ?? "DOORS_WITH_SHELVES";
    const ov = mod.face_overrides;

    const frontMatInfo = formatOverrideMaterial(ov?.fronts, frontsLabel, globalFrontsGrain);
    const leftMatInfo = formatOverrideMaterial(ov?.left_side, carcassLabel, globalCarcassGrain);
    const rightMatInfo = formatOverrideMaterial(ov?.right_side, carcassLabel, globalCarcassGrain);
    const topMatInfo = formatOverrideMaterial(ov?.top, carcassLabel, globalCarcassGrain);
    const interiorMatInfo = formatOverrideMaterial(ov?.interior, carcassLabel, globalCarcassGrain);

    if (fn === "FILLER_STRIP") {
      pieces.push({
        moduleId: mod.id,
        partName: "Regleta de ajuste",
        material: frontMatInfo.label,
        thicknessMm: tf,
        qty: 1,
        lengthMm: H,
        widthMm: W,
        edgeBanding: "2 Largos",
        grain: frontMatInfo.grain,
      });
      continue;
    }

    if (fn === "APPLIANCE_SPACE") {
      continue;
    }

    const wInt = Math.max(50, W - 2 * tc);
    const dInt = Math.max(100, D - tb);

    // 1. Estructura base (separa Lateral Izquierdo/Derecho si tienen distinto acabado)
    if (leftMatInfo.label !== rightMatInfo.label) {
      pieces.push(
        {
          moduleId: mod.id,
          partName: "Lateral Izquierdo",
          material: leftMatInfo.label,
          thicknessMm: tc,
          qty: 1,
          lengthMm: H,
          widthMm: D,
          edgeBanding: "1 Largo frontal",
          grain: leftMatInfo.grain,
        },
        {
          moduleId: mod.id,
          partName: "Lateral Derecho",
          material: rightMatInfo.label,
          thicknessMm: tc,
          qty: 1,
          lengthMm: H,
          widthMm: D,
          edgeBanding: "1 Largo frontal",
          grain: rightMatInfo.grain,
        }
      );
    } else {
      pieces.push({
        moduleId: mod.id,
        partName: "Laterales",
        material: leftMatInfo.label,
        thicknessMm: tc,
        qty: 2,
        lengthMm: H,
        widthMm: D,
        edgeBanding: "1 Largo frontal",
        grain: leftMatInfo.grain,
      });
    }

    pieces.push({
      moduleId: mod.id,
      partName: "Piso",
      material: carcassLabel,
      thicknessMm: tc,
      qty: 1,
      lengthMm: wInt,
      widthMm: D,
      edgeBanding: "1 Largo frontal",
      grain: globalCarcassGrain,
    });

    if (mod.zone === "LOWER") {
      pieces.push({
        moduleId: mod.id,
        partName: "Amarres superiores",
        material: topMatInfo.label,
        thicknessMm: tc,
        qty: 2,
        lengthMm: wInt,
        widthMm: 100,
        edgeBanding: "1 Largo c/u",
        grain: topMatInfo.grain,
      });
    } else {
      pieces.push({
        moduleId: mod.id,
        partName: "Techo",
        material: topMatInfo.label,
        thicknessMm: tc,
        qty: 1,
        lengthMm: wInt,
        widthMm: D,
        edgeBanding: "1 Largo frontal",
        grain: topMatInfo.grain,
      });
    }

    pieces.push({
      moduleId: mod.id,
      partName: "Respaldo (Fondo)",
      material: backLabel,
      thicknessMm: tb,
      qty: 1,
      lengthMm: Math.max(50, H - 10),
      widthMm: Math.max(50, W - 10),
      edgeBanding: "Ninguno",
      grain: "NO",
    });

    // Tubos percheros (si el módulo los tiene)
    if ((mod.hanging_rods?.length ?? 0) > 0) {
      hardware.closetRodMeters = Number(
        (hardware.closetRodMeters + (mod.hanging_rods?.length ?? 0) * (wInt / 1000)).toFixed(2)
      );
    }

    // 2. Piezas según función
    if (fn === "OPEN_SHELVES") {
      const shelves = sec?.config?.shelf_count ?? 2;
      pieces.push({
        moduleId: mod.id,
        partName: "Entrepaño",
        material: interiorMatInfo.label,
        thicknessMm: tc,
        qty: shelves,
        lengthMm: wInt,
        widthMm: Math.max(100, dInt - 20),
        edgeBanding: "1 Largo frontal",
        grain: interiorMatInfo.grain,
      });
      hardware.shelfPins += shelves * 4;
    } else if (fn === "DOORS_WITH_SHELVES") {
      const doors = mod.door_count ?? sec?.config?.door_count ?? (W <= 600 ? 1 : 2);
      const shelves = sec?.config?.shelf_count ?? 1;
      const doorW = Math.round((W - doors * gFront) / doors);
      const doorH = Math.round(H - gFront);

      if (shelves > 0) {
        pieces.push({
          moduleId: mod.id,
          partName: "Entrepaño",
          material: interiorMatInfo.label,
          thicknessMm: tc,
          qty: shelves,
          lengthMm: wInt,
          widthMm: Math.max(100, dInt - 20),
          edgeBanding: "1 Largo frontal",
          grain: interiorMatInfo.grain,
        });
        hardware.shelfPins += shelves * 4;
      }

      pieces.push({
        moduleId: mod.id,
        partName: "Puerta",
        material: frontMatInfo.label,
        thicknessMm: tf,
        qty: doors,
        lengthMm: doorH,
        widthMm: doorW,
        edgeBanding: frontEdge,
        grain: frontMatInfo.grain,
      });

      const hingesPerDoor = H <= 900 ? 2 : H <= 1500 ? 3 : H <= 2100 ? 4 : 5;
      const hinges = doors * hingesPerDoor;
      if (isPremium) hardware.hingesPremium += hinges;
      else hardware.hingesStandard += hinges;
      hardware.handlesCount += doors;
    } else if (fn === "LIFT_UP_DOORS") {
      const doorW = Math.round(W - gFront);
      const doorH = Math.round(H - gFront);
      const shelves = sec?.config?.shelf_count ?? 0;

      if (shelves > 0) {
        pieces.push({
          moduleId: mod.id,
          partName: "Entrepaño",
          material: interiorMatInfo.label,
          thicknessMm: tc,
          qty: shelves,
          lengthMm: wInt,
          widthMm: Math.max(100, dInt - 20),
          edgeBanding: "1 Largo frontal",
          grain: interiorMatInfo.grain,
        });
        hardware.shelfPins += shelves * 4;
      }

      pieces.push({
        moduleId: mod.id,
        partName: "Puerta elevadiza",
        material: frontMatInfo.label,
        thicknessMm: tf,
        qty: 1,
        lengthMm: doorW,
        widthMm: doorH,
        edgeBanding: frontEdge,
        grain: frontMatInfo.grain,
      });

      const hinges = W > 900 ? 3 : 2;
      if (isPremium) {
        hardware.hingesPremium += hinges;
        hardware.liftSystemsPrem += 1;
      } else {
        hardware.hingesStandard += hinges;
        hardware.liftPistonsStd += 2;
      }
      hardware.handlesCount += 1;
    } else if (fn === "SLIDING_DOORS") {
      const doors = mod.door_count ?? (W >= 1800 ? 3 : 2);
      const overlapMm = 35;
      const doorW = Math.round((W + overlapMm * (doors - 1)) / doors);
      const doorH = Math.max(100, H - 45);
      const shelves = sec?.config?.shelf_count ?? 1;

      if (shelves > 0) {
        pieces.push({
          moduleId: mod.id,
          partName: "Entrepaño",
          material: interiorMatInfo.label,
          thicknessMm: tc,
          qty: shelves,
          lengthMm: wInt,
          widthMm: Math.max(100, dInt - 45),
          edgeBanding: "1 Largo frontal",
          grain: interiorMatInfo.grain,
        });
        hardware.shelfPins += shelves * 4;
      }

      pieces.push({
        moduleId: mod.id,
        partName: "Hoja puerta corrediza",
        material: frontMatInfo.label,
        thicknessMm: tf,
        qty: doors,
        lengthMm: doorH,
        widthMm: doorW,
        edgeBanding: frontEdge,
        grain: frontMatInfo.grain,
      });

      hardware.slidingKits += 1;
    } else if (fn === "DRAWERS") {
      const count = sec?.config?.count ?? 3;
      const slideLen = pickSlideLength(dInt);
      const frontW = Math.round(W - gFront);
      const frontH = Math.round(H / count - gFront);
      const boxH = Math.max(80, frontH - 45);
      const boxInnerW = Math.max(80, Math.round(wInt - gSlide - 2 * tg));

      pieces.push(
        {
          moduleId: mod.id,
          partName: "Frente de gaveta",
          material: frontMatInfo.label,
          thicknessMm: tf,
          qty: count,
          lengthMm: frontW,
          widthMm: frontH,
          edgeBanding: frontEdge,
          grain: frontMatInfo.grain,
        },
        {
          moduleId: mod.id,
          partName: "Lateral caja gaveta",
          material: "Caja Gaveta 15mm",
          thicknessMm: tg,
          qty: count * 2,
          lengthMm: slideLen,
          widthMm: boxH,
          edgeBanding: "1 Largo superior",
          grain: "NO",
        },
        {
          moduleId: mod.id,
          partName: "Frente/Trasera caja gaveta",
          material: "Caja Gaveta 15mm",
          thicknessMm: tg,
          qty: count * 2,
          lengthMm: boxInnerW,
          widthMm: boxH,
          edgeBanding: "1 Largo superior",
          grain: "NO",
        },
        {
          moduleId: mod.id,
          partName: "Fondo de gaveta",
          material: backLabel,
          thicknessMm: tb,
          qty: count,
          lengthMm: boxInnerW + 12,
          widthMm: Math.max(100, slideLen - 20),
          edgeBanding: "Ninguno",
          grain: "NO",
        }
      );

      hardware.slidesByLength[slideLen] = (hardware.slidesByLength[slideLen] ?? 0) + count;
      hardware.handlesCount += count;
    }

    // Gavetas internas opcionales en módulos de closet/abiertos/corredizos
    const internalCount =
      fn !== "DRAWERS" ? Math.max(0, mod.internal_drawers ?? 0) : 0;
    if (internalCount > 0) {
      const slideLen = pickSlideLength(dInt - 30);
      const frontW = Math.max(120, wInt - gSlide);
      const frontH = 185;
      const boxH = Math.max(100, frontH - 45);
      const boxInnerW = Math.max(80, Math.round(frontW - 2 * tg));
      pieces.push(
        {
          moduleId: mod.id,
          partName: "Frente gaveta interna",
          material: interiorMatInfo.label,
          thicknessMm: tf,
          qty: internalCount,
          lengthMm: frontW,
          widthMm: frontH,
          edgeBanding: frontEdge,
          grain: interiorMatInfo.grain,
        },
        {
          moduleId: mod.id,
          partName: "Lateral caja gaveta interna",
          material: "Caja Gaveta 15mm",
          thicknessMm: tg,
          qty: internalCount * 2,
          lengthMm: slideLen,
          widthMm: boxH,
          edgeBanding: "1 Largo superior",
          grain: "NO",
        },
        {
          moduleId: mod.id,
          partName: "Frente/Trasera caja gaveta interna",
          material: "Caja Gaveta 15mm",
          thicknessMm: tg,
          qty: internalCount * 2,
          lengthMm: boxInnerW,
          widthMm: boxH,
          edgeBanding: "1 Largo superior",
          grain: "NO",
        }
      );
      hardware.slidesByLength[slideLen] =
        (hardware.slidesByLength[slideLen] ?? 0) + internalCount;
    }
  }

  // Puertas entamboradas cotizadas (Esqueleto Pino + MDF 6mm 2 caras + revestimiento)
  for (const door of scene.space.architectural_doors ?? []) {
    if (!door.quote_door) continue;
    const sw = getFormicaSwatchById(door.swatch_id);
    const cladLabel =
      door.cladding_type === "VENEER"
        ? `Chapilla (${sw.name})`
        : `Fórmica ${sw.name}`;
    pieces.push(
      {
        moduleId: door.id,
        partName: "Hoja puerta entamborada (MDF 6mm)",
        material: "MDF 6mm",
        thicknessMm: 6,
        qty: 2,
        lengthMm: door.height_mm,
        widthMm: door.width_mm,
        edgeBanding: "Perimetral",
        grain: "NO",
      },
      {
        moduleId: door.id,
        partName: `Revestimiento puerta (${cladLabel})`,
        material: cladLabel,
        thicknessMm: 1,
        qty: 2,
        lengthMm: door.height_mm,
        widthMm: door.width_mm,
        edgeBanding: "4 lados",
        grain: isWoodSwatch(sw.id) ? "SI" : "NO",
      }
    );
    if (door.include_frame) {
      pieces.push({
        moduleId: door.id,
        partName: "Marco + Chambranas puerta",
        material: "Madera Pino / Revestido",
        thicknessMm: 30,
        qty: 1,
        lengthMm: door.height_mm,
        widthMm: door.width_mm,
        edgeBanding: "Ninguno",
        grain: "NO",
      });
    }
    hardware.doorPineFrameMeters = Number(
      (
        hardware.doorPineFrameMeters +
        (2 * door.height_mm + 8 * door.width_mm) / 1000
      ).toFixed(2)
    );
    hardware.doorHingesHeavy += door.height_mm > 2150 ? 4 : 3;
    hardware.doorLocks += 1;
  }

  return { pieces, hardware };
}

export function downloadCutlistCsv(
  scene: SceneMaster,
  clientName: string,
  moduleLed: Record<string, LedStrip[]> = {},
  plinthConfig: PlinthConfig = {
    enabled: false,
    wood: "PINO",
    heightMm: 100,
    laminatedWithFormica: false,
  }
) {
  const { pieces, hardware } = generateCutlist(scene);

  const lines: string[] = [
    "Modulo,Pieza,Material,Espesor (mm),Cantidad,Largo (mm),Ancho (mm),Tapacanto,Veta",
  ];

  for (const p of pieces) {
    lines.push(
      [
        p.moduleId,
        `"${p.partName}"`,
        `"${p.material}"`,
        p.thicknessMm,
        p.qty,
        p.lengthMm,
        p.widthMm,
        `"${p.edgeBanding}"`,
        p.grain,
      ].join(",")
    );
  }

  lines.push("");
  lines.push("RESUMEN DE HERRAJES,Cantidad");
  if (hardware.hingesStandard > 0) {
    lines.push(`"Bisagras Estándar (unidades)",${hardware.hingesStandard}`);
  }
  if (hardware.hingesPremium > 0) {
    lines.push(`"Bisagras Soft-Close Premium (unidades)",${hardware.hingesPremium}`);
  }
  for (const [len, pairs] of Object.entries(hardware.slidesByLength)) {
    lines.push(`"Correderas ${len} mm (pares)",${pairs}`);
  }
  if (hardware.shelfPins > 0) {
    lines.push(`"Soportes de entrepaño (unidades)",${hardware.shelfPins}`);
  }
  if (hardware.closetRodMeters > 0) {
    lines.push(`"Tubo perchero closet (ml)",${hardware.closetRodMeters}`);
  }
  if (hardware.slidingKits > 0) {
    lines.push(`"Kits sistema corredizo (unidades)",${hardware.slidingKits}`);
  }
  if (hardware.liftPistonsStd > 0) {
    lines.push(`"Pistones neumaticos elevadizos ESTANDAR (unidades)",${hardware.liftPistonsStd}`);
  }
  if (hardware.liftSystemsPrem > 0) {
    lines.push(`"Sistemas elevadizos Aventos/PREMIUM (pares)",${hardware.liftSystemsPrem}`);
  }
  if (hardware.doorPineFrameMeters > 0) {
    lines.push(`"Liston pino esqueleto puertas entamboradas (ml)",${hardware.doorPineFrameMeters}`);
  }
  if (hardware.doorHingesHeavy > 0) {
    lines.push(`"Bisagras pesadas puerta entamborada (unidades)",${hardware.doorHingesHeavy}`);
  }
  if (hardware.doorLocks > 0) {
    lines.push(`"Cerraduras puerta entamborada (unidades)",${hardware.doorLocks}`);
  }

  const g = scene.layers.carpentry?.global_config;
  if (g) {
    const handleStyle = getHandleStyleById(g.handles?.style);
    const handleFinish = getHandleFinishById(g.handles?.finish);
    if (hardware.handlesCount > 0) {
      lines.push(
        `"Tiradores: ${handleStyle.name} - ${handleFinish.name} (unidades)",${hardware.handlesCount}`
      );
    }
    if (g.fronts.finish.type === "FORMICA") {
      const swatch = getFormicaSwatchById(g.fronts.finish.swatch_id);
      const scope = g.fronts.finish.full_body_laminate
        ? "Integral (Cajas + Frentes)"
        : "Solo Frentes";
      lines.push("");
      lines.push("ACABADO Y FORMICA A COMPRAR,Detalle");
      lines.push(
        `"Formica ${swatch.name} (${swatch.finish === "GLOSS" ? "Brillante" : "Mate"})","${scope} / ${g.fronts.finish.faces} cara(s) — SKU: ${swatch.sku}"`
      );
    }
  }

  const extras = calculateExtrasPricing(scene, moduleLed, plinthConfig);

  if (extras.led.linearMeters > 0) {
    lines.push("");
    lines.push("ILUMINACION LED Y PERFILERIA,Cantidad / Medida");
    lines.push(`"Tira LED + Riel de Aluminio con difusor (ml)",${extras.led.linearMeters}`);
    lines.push(`"Cantidad total de tiras a ranurar (tramos)",${extras.led.stripCount}`);
    lines.push(`"Transformador / Fuente 12V-24V (unidades)",${extras.led.driverCount}`);
    if (extras.led.sensorCount > 0) {
      lines.push(`"Sensores de apertura para luz interna (unidades)",${extras.led.sensorCount}`);
    }
  }

  if (extras.plinth.enabled) {
    lines.push("");
    lines.push("RODAPIE / ZOCALO DE PISO,Cantidad / Medida");
    lines.push(`"Estructura en Madera ${extras.plinth.wood} - Alto ${extras.plinth.heightMm} mm (ml)",${extras.plinth.linearMeters}`);
    if (extras.plinth.laminatedWithFormica) {
      lines.push(`"Forrado frontal/lateral en Formica + pega (ml)",${extras.plinth.linearMeters}`);
    }
  }

  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = clientName.replace(/[^a-zA-Z0-9_-]/g, "_") || "Proyecto";
  a.href = url;
  a.download = `Despiece_DPB_${safeName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
