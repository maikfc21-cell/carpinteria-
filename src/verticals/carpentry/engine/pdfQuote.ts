import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";
import {
  useSceneStore,
  type DisplayUnit,
  type LedStrip,
  type PlinthConfig,
} from "@/store/useSceneStore";
import { calculateExtrasPricing } from "@/verticals/carpentry/engine/extrasPricing";
import {
  getFormicaSwatchById,
  getHandleFinishById,
  getHandleStyleById,
} from "@/verticals/carpentry/catalog/visualCatalog";

const FN_LABELS: Record<string, string> = {
  DOORS_WITH_SHELVES: "Puertas + Entrepaños",
  SLIDING_DOORS: "Puertas Corredizas",
  LIFT_UP_DOORS: "Puerta Elevadiza (Pistón)",
  DRAWERS: "Gavetas",
  OPEN_SHELVES: "Entrepaños Abiertos",
  FILLER_STRIP: "Regleta de Ajuste",
  APPLIANCE_SPACE: "Espacio Electrodoméstico",
};

export function downloadQuotePdf(params: {
  scene: SceneMaster;
  clientName: string;
  totalPriceUsd: number;
  displayUnit: DisplayUnit;
  moduleLed?: Record<string, LedStrip[]>;
  plinthConfig?: PlinthConfig;
  renderDataUrl?: string | null;
}) {
  const {
    scene,
    clientName,
    totalPriceUsd,
    displayUnit,
    moduleLed = {},
    plinthConfig,
  } = params;
  const renderDataUrl =
    params.renderDataUrl ?? useSceneStore.getState().lastRenderDataUrl;
  const extras = calculateExtrasPricing(
    scene,
    moduleLed,
    plinthConfig ?? {
      enabled: false,
      wood: "PINO",
      heightMm: 100,
      laminatedWithFormica: false,
    }
  );
  const carpentry = scene.layers.carpentry;
  if (!carpentry) return;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const today = new Date();
  const validUntil = new Date(today);
  validUntil.setDate(today.getDate() + 15);

  const fmtDate = (d: Date) =>
    d.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const fmtMeasure = (mm: number) =>
    displayUnit === "cm" ? `${Number((mm / 10).toFixed(1))} cm` : `${Math.round(mm)} mm`;

  // Encabezado oscuro corporativo DPB
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("DPB | Decoraciones Peña Berrios", 14, 15);

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(148, 163, 184);
  doc.text("Mobiliario a la Medida • Presupuesto Comercial", 14, 22);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`Fecha: ${fmtDate(today)}`, 155, 14);
  doc.text(`Vigencia: ${fmtDate(validUntil)} (15 días)`, 155, 20);

  let infoStartY = 45;

  // Incrustar Render Estudio HD si existe
  if (renderDataUrl && renderDataUrl.startsWith("data:image/")) {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.rect(14, 38, 182, 74);
    try {
      doc.addImage(renderDataUrl, "PNG", 14.5, 38.5, 181, 73);
    } catch {
      // Si el formato no es compatible, continuar sin bloquear el PDF
    }
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "italic");
    doc.text("Render 3D Estudio de referencia (generado desde DPB Studio).", 14, 116);
    infoStartY = 123;
  }

  // Datos del cliente y proyecto
  const g = carpentry.global_config;
  const activeSwatch = getFormicaSwatchById(g.fronts.finish.swatch_id);
  const handleStyle = getHandleStyleById(g.handles?.style);
  const handleFinish = getHandleFinishById(g.handles?.finish);
  const isFormica = g.fronts.finish.type === "FORMICA";
  const formicaScope = g.fronts.finish.full_body_laminate
    ? "Integral (Cajas + Frentes)"
    : "Solo Frentes";
  const finishText =
    g.fronts.finish.type === "MELAMINE"
      ? "Melamina"
      : isFormica
      ? `Fórmica ${activeSwatch.name} (${activeSwatch.finish === "GLOSS" ? "Brillante" : "Mate"} • ${formicaScope}, ${g.fronts.finish.faces} cara${g.fronts.finish.faces === 2 ? "s" : ""})`
      : `MDF + Chapilla (${g.fronts.finish.faces} cara${g.fronts.finish.faces === 2 ? "s" : ""})`;
  const handlesText = `${handleStyle.name} — ${handleFinish.name}`;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Datos del Proyecto", 14, infoStartY);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Cliente: ${clientName}`, 14, infoStartY + 7);
  doc.text(`Espacio: ${scene.space.name}`, 14, infoStartY + 13);
  doc.text(
    `Calidad: ${g.quality_tier === "PREMIUM" ? "PREMIUM (Cierre lento)" : "ESTÁNDAR"}`,
    110,
    infoStartY + 7
  );
  doc.text(
    `Estructura: ${g.carcass.thickness_mm} mm | Frentes: ${g.fronts.thickness_mm} mm`,
    110,
    infoStartY + 13
  );
  doc.text(`Acabado: ${finishText}`, 14, infoStartY + 19);
  doc.text(`Tiradores: ${handlesText}`, 14, infoStartY + 25);

  // Tabla de módulos
  const rows = carpentry.modules.map((mod, idx) => {
    const fn = mod.sections[0]?.function ?? "DOORS_WITH_SHELVES";
    return [
      String(idx + 1),
      mod.id,
      mod.zone === "LOWER" ? "Bajo" : "Aéreo",
      FN_LABELS[fn] ?? fn,
      fmtMeasure(mod.dimensions.width),
      fmtMeasure(mod.dimensions.height),
      fmtMeasure(mod.dimensions.depth),
    ];
  });

  autoTable(doc, {
    startY: infoStartY + 31,
    head: [["#", "Módulo", "Zona", "Distribución", "Ancho", "Alto", "Prof."]],
    body: rows,
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  let finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 160;
  if (finalY > 228) {
    doc.addPage();
    finalY = 20;
  }

  // Resumen de Extras incluidos (LED y Rodapié)
  const extraY = finalY + 8;
  const extraLines: string[] = [];
  if (extras.led.linearMeters > 0) {
    extraLines.push(
      `• Iluminación LED integrada: ${extras.led.linearMeters} ml (${extras.led.stripCount} tramo(s) con riel de aluminio, transformador${extras.led.sensorCount > 0 ? " y sensores internos" : ""}).`
    );
  }
  if (extras.plinth.enabled) {
    extraLines.push(
      `• Rodapié de piso: ${extras.plinth.linearMeters} ml en madera ${extras.plinth.wood} (${fmtMeasure(extras.plinth.heightMm)} alto)${extras.plinth.laminatedWithFormica ? " forrado en Fórmica" : ""}.`
    );
  }
  const liftModulesCount = carpentry.modules.filter(
    (m) => m.sections[0]?.function === "LIFT_UP_DOORS"
  ).length;
  if (liftModulesCount > 0) {
    extraLines.push(
      `• Sistema elevadizo: ${liftModulesCount} módulo(s) aéreo(s) con ${g.quality_tier === "PREMIUM" ? "sistema abatible Premium" : "pistones neumáticos estándar"}.`
    );
  }
  const quotedDoors = (scene.space.architectural_doors ?? []).filter((d) => d.quote_door);
  if (quotedDoors.length > 0) {
    const doorDetails = quotedDoors
      .map((d) => {
        const sw = getFormicaSwatchById(d.swatch_id);
        return `${fmtMeasure(d.width_mm)}×${fmtMeasure(d.height_mm)} (${d.cladding_type === "VENEER" ? "Chapilla" : `Fórmica ${sw.name}`}${d.include_frame ? " + marco" : ""})`;
      })
      .join(", ");
    extraLines.push(
      `• Puertas entamboradas (${quotedDoors.length}): esqueleto pino + MDF 6mm 2 caras — ${doorDetails}.`
    );
  }

  if (extraLines.length > 0) {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "bold");
    doc.text("Extras e Iluminación Incluidos:", 14, extraY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    extraLines.forEach((line, i) => {
      doc.text(line, 14, extraY + 5 + i * 5);
    });
  }

  // Caja de Total Público (Caja Negra: nunca muestra costos internos ni margen)
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(120, finalY + 10, 76, 22, 3, 3, "FD");

  doc.setTextColor(6, 95, 70);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("INVERSIÓN TOTAL ESTIMADA", 126, finalY + 17);

  doc.setFontSize(16);
  doc.text(`$${totalPriceUsd.toLocaleString("en-US")} USD`, 126, finalY + 26);

  // Condiciones comerciales
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  const notesY = finalY + (extraLines.length > 0 ? 48 : 42);
  doc.text("Condiciones Comerciales:", 14, notesY);
  doc.text("• Presupuesto válido por 15 días continuos a partir de la fecha de emisión.", 14, notesY + 5);
  doc.text("• Anticipo del 60% para inicio de fabricación y 40% contra entrega e instalación.", 14, notesY + 10);
  doc.text("• No incluye topes de piedra/granito, electrodomésticos ni trabajos de plomería/albañilería.", 14, notesY + 15);

  const safeName = clientName.replace(/[^a-zA-Z0-9_-]/g, "_") || "Cliente";
  doc.save(`Presupuesto_DPB_${safeName}.pdf`);
}
