import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";
import type { DisplayUnit, LedStrip, PlinthConfig } from "@/store/useSceneStore";
import { calculateExtrasPricing } from "@/verticals/carpentry/engine/extrasPricing";

const FN_LABELS: Record<string, string> = {
  DOORS_WITH_SHELVES: "Puertas + Entrepaños",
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
}) {
  const { scene, clientName, totalPriceUsd, displayUnit, moduleLed = {}, plinthConfig } = params;
  const extras = calculateExtrasPricing(
    scene,
    moduleLed,
    plinthConfig ?? { enabled: false, wood: "PINO", heightMm: 100, laminatedWithFormica: false }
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

  // Datos del cliente y proyecto
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Datos del Proyecto", 14, 45);

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  const g = carpentry.global_config;
  const finishText =
    g.fronts.finish.type === "MELAMINE"
      ? "Melamina"
      : `${g.fronts.finish.type === "FORMICA" ? "MDF + Fórmica" : "MDF + Chapilla"} (${g.fronts.finish.faces} cara${g.fronts.finish.faces === 2 ? "s" : ""})`;

  doc.text(`Cliente: ${clientName}`, 14, 52);
  doc.text(`Espacio: ${scene.space.name}`, 14, 58);
  doc.text(`Calidad seleccionada: ${g.quality_tier === "PREMIUM" ? "PREMIUM (Cierre lento)" : "ESTÁNDAR"}`, 110, 52);
  doc.text(`Estructura: ${g.carcass.thickness_mm} mm | Frentes: ${g.fronts.thickness_mm} mm (${finishText})`, 110, 58);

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
    startY: 66,
    head: [["#", "Módulo", "Zona", "Distribución", "Ancho", "Alto", "Prof."]],
    body: rows,
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;

  // Resumen de Extras incluidos (LED y Rodapié)
  let extraY = finalY + 8;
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
