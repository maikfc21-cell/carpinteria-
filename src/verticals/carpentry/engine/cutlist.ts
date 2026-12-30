import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";
import type { LedStrip, PlinthConfig } from "@/store/useSceneStore";
import { calculateExtrasPricing } from "@/verticals/carpentry/engine/extrasPricing";

export interface CutPiece {
  moduleId: string;
  partName: string;
  material: string;
  thicknessMm: number;
  qty: number;
  lengthMm: number;
  widthMm: number;
  edgeBanding: string;
}

export interface HardwareSummary {
  hingesStandard: number;
  hingesPremium: number;
  slidesByLength: Record<number, number>;
  shelfPins: number;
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
  };

  if (!carpentry) return { pieces, hardware };

  const g = carpentry.global_config;
  const tc = g.carcass.thickness_mm; // 15 o 18 mm
  const tf = g.fronts.thickness_mm; // 15 o 18 mm
  const tb = g.back_panel.thickness_mm; // 5 o 6 mm
  const isPremium = g.quality_tier === "PREMIUM";

  const carcassLabel = `Estructura (${g.carcass.material_id})`;
  const frontsLabel = `Frentes (${g.fronts.finish.type} ${g.fronts.finish.faces}c)`;
  const backLabel = `Respaldo MDF ${tb}mm`;
  const frontEdge = isPremium ? "4 lados (PVC 2mm)" : "4 lados (0.45mm)";

  const gFront = 3; // Holgura de frentes (mm)
  const gSlide = 25.4; // Descuento corredera telescópica (mm)
  const tg = 15; // Espesor caja interna gaveta (mm)

  for (const mod of carpentry.modules) {
    const W = mod.dimensions.width;
    const H = mod.dimensions.height;
    const D = mod.dimensions.depth;
    const sec = mod.sections[0];
    const fn = sec?.function ?? "DOORS_WITH_SHELVES";

    if (fn === "FILLER_STRIP") {
      pieces.push({
        moduleId: mod.id,
        partName: "Regleta de ajuste",
        material: frontsLabel,
        thicknessMm: tf,
        qty: 1,
        lengthMm: H,
        widthMm: W,
        edgeBanding: "2 Largos",
      });
      continue;
    }

    if (fn === "APPLIANCE_SPACE") {
      continue;
    }

    const wInt = Math.max(50, W - 2 * tc);
    const dInt = Math.max(100, D - tb);

    // 1. Estructura base
    pieces.push(
      {
        moduleId: mod.id,
        partName: "Laterales",
        material: carcassLabel,
        thicknessMm: tc,
        qty: 2,
        lengthMm: H,
        widthMm: D,
        edgeBanding: "1 Largo frontal",
      },
      {
        moduleId: mod.id,
        partName: "Piso",
        material: carcassLabel,
        thicknessMm: tc,
        qty: 1,
        lengthMm: wInt,
        widthMm: D,
        edgeBanding: "1 Largo frontal",
      }
    );

    if (mod.zone === "LOWER") {
      pieces.push({
        moduleId: mod.id,
        partName: "Amarres superiores",
        material: carcassLabel,
        thicknessMm: tc,
        qty: 2,
        lengthMm: wInt,
        widthMm: 100,
        edgeBanding: "1 Largo c/u",
      });
    } else {
      pieces.push({
        moduleId: mod.id,
        partName: "Techo",
        material: carcassLabel,
        thicknessMm: tc,
        qty: 1,
        lengthMm: wInt,
        widthMm: D,
        edgeBanding: "1 Largo frontal",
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
    });

    // 2. Piezas según función
    if (fn === "OPEN_SHELVES") {
      const shelves = sec?.config?.shelf_count ?? 2;
      pieces.push({
        moduleId: mod.id,
        partName: "Entrepaño",
        material: carcassLabel,
        thicknessMm: tc,
        qty: shelves,
        lengthMm: wInt,
        widthMm: Math.max(100, dInt - 20),
        edgeBanding: "1 Largo frontal",
      });
      hardware.shelfPins += shelves * 4;
    } else if (fn === "DOORS_WITH_SHELVES") {
      const doors = sec?.config?.door_count ?? (W > 600 ? 2 : 1);
      const shelves = sec?.config?.shelf_count ?? 1;
      const doorW = Math.round((W - doors * gFront) / doors);
      const doorH = Math.round(H - gFront);

      if (shelves > 0) {
        pieces.push({
          moduleId: mod.id,
          partName: "Entrepaño",
          material: carcassLabel,
          thicknessMm: tc,
          qty: shelves,
          lengthMm: wInt,
          widthMm: Math.max(100, dInt - 20),
          edgeBanding: "1 Largo frontal",
        });
        hardware.shelfPins += shelves * 4;
      }

      pieces.push({
        moduleId: mod.id,
        partName: "Puerta",
        material: frontsLabel,
        thicknessMm: tf,
        qty: doors,
        lengthMm: doorH,
        widthMm: doorW,
        edgeBanding: frontEdge,
      });

      const hinges = doors * (H > 900 ? 3 : 2);
      if (isPremium) hardware.hingesPremium += hinges;
      else hardware.hingesStandard += hinges;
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
          material: frontsLabel,
          thicknessMm: tf,
          qty: count,
          lengthMm: frontW,
          widthMm: frontH,
          edgeBanding: frontEdge,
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
        }
      );

      hardware.slidesByLength[slideLen] = (hardware.slidesByLength[slideLen] ?? 0) + count;
    }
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
    "Modulo,Pieza,Material,Espesor (mm),Cantidad,Largo (mm),Ancho (mm),Tapacanto",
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
