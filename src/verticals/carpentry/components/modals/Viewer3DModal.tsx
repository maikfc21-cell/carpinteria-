"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSceneStore, type LedMode } from "@/store/useSceneStore";

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

export default function Viewer3DModal({
  open,
  onClose,
  displayPrice,
  onOpenMaterials,
}: {
  open: boolean;
  onClose: () => void;
  displayPrice: number;
  onOpenMaterials: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const toggleDoorsOpen = useSceneStore((s) => s.toggleDoorsOpen);
  const setModuleLed = useSceneStore((s) => s.setModuleLed);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const currentLed: LedMode = selectedModuleId ? moduleLed[selectedModuleId] ?? "NONE" : "NONE";

  // Cálculo de presupuesto LED (Tira + Riel Aluminio + Ranurado/Mano de Obra + Transformador)
  const ledPricing = useMemo(() => {
    if (!carpentry) return { totalLedUsd: 0, linearMeters: 0, laborExtraPct: 0 };
    let linearMeters = 0;
    let sensorCount = 0;
    let laborUsd = 0;

    for (const mod of carpentry.modules) {
      const mode = moduleLed[mod.id] ?? "NONE";
      if (mode === "NONE") continue;
      const wMeters = mod.dimensions.width / 1000;

      if (mode === "UNDER" || mode === "BOTH") {
        linearMeters += wMeters;
        // Ranurado + riel de aluminio (~$15/ml mano de obra, +15% aprox)
        laborUsd += wMeters * 15;
      }
      if (mode === "INTERIOR" || mode === "BOTH") {
        linearMeters += wMeters;
        sensorCount += 1;
        // Ranurado interno + cableado oculto (~$20/ml mano de obra, +20% aprox)
        laborUsd += wMeters * 20;
      }
    }

    if (linearMeters === 0) return { totalLedUsd: 0, linearMeters: 0, laborExtraPct: 0 };

    const materialUsd = linearMeters * 22; // Tira LED + Riel aluminio con difusor ($22/ml)
    const sensorsUsd = sensorCount * 14; // Sensor de puerta ($14 c/u)
    const driverUsd = Math.ceil(linearMeters / 5) * 28; // Transformador 12V/24V ($28 c/u)
    const totalLedUsd = Math.round(materialUsd + sensorsUsd + driverUsd + laborUsd);

    return {
      totalLedUsd,
      linearMeters: Number(linearMeters.toFixed(2)),
      laborExtraPct: sensorCount > 0 ? 20 : 15,
    };
  }, [carpentry, moduleLed]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const finalPriceWithLed = displayPrice + ledPricing.totalLedUsd;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(2, 6, 23, 0.88)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "96vw",
          height: "94vh",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#020617",
          border: "1px solid #334155",
          borderRadius: "16px",
          overflow: "hidden",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.75)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra Superior */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "12px 20px",
            backgroundColor: "#0f172a",
            borderBottom: "1px solid #1e293b",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#ffffff" }}>
                Vista 3D Detallada • {scene.space.name}
              </div>
              <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                {ledPricing.totalLedUsd > 0
                  ? `Incluye LED (${ledPricing.linearMeters} ml + riel aluminio + ~${ledPricing.laborExtraPct}% MO ranurado): +$${ledPricing.totalLedUsd} USD`
                  : "Haz clic en un módulo para asignar iluminación LED"}
              </div>
            </div>

            <div
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                backgroundColor: "rgba(6, 78, 59, 0.5)",
                border: "1px solid rgba(16, 185, 129, 0.4)",
              }}
            >
              <span style={{ fontSize: "11px", color: "#34d399", marginRight: "6px" }}>
                TOTAL CON LED:
              </span>
              <span style={{ fontSize: "14px", fontWeight: 800, color: "#ffffff" }}>
                ${finalPriceWithLed.toLocaleString("en-US")} USD
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <button
              onClick={toggleDoorsOpen}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                backgroundColor: doorsOpen ? "#38bdf8" : "rgba(56, 189, 248, 0.15)",
                color: doorsOpen ? "#020617" : "#7dd3fc",
                border: "1px solid rgba(56, 189, 248, 0.4)",
              }}
            >
              {doorsOpen ? "🚪 Cerrar Puertas" : "🚪 Abrir Puertas"}
            </button>

            <button
              onClick={onOpenMaterials}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                color: "#fcd34d",
                backgroundColor: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.4)",
              }}
            >
              Materiales
            </button>

            <button
              onClick={() => setQualityTier("STANDARD")}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                backgroundColor: qualityTier === "STANDARD" ? "#f59e0b" : "transparent",
                color: qualityTier === "STANDARD" ? "#020617" : "#cbd5e1",
                border: "1px solid #334155",
              }}
            >
              Estándar
            </button>

            <button
              onClick={() => setQualityTier("PREMIUM")}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                backgroundColor: qualityTier === "PREMIUM" ? "#10b981" : "transparent",
                color: qualityTier === "PREMIUM" ? "#020617" : "#cbd5e1",
                border: "1px solid #334155",
              }}
            >
              ★ Premium
            </button>

            <button
              onClick={onClose}
              style={{
                marginLeft: "6px",
                padding: "6px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                backgroundColor: "#ef4444",
                color: "#ffffff",
                border: "none",
              }}
            >
              ✕ Cerrar (Esc)
            </button>
          </div>
        </div>

        {/* Barra de Iluminación LED para el Módulo Seleccionado */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 20px",
            backgroundColor: "#0b1120",
            borderBottom: "1px solid #1e293b",
            fontSize: "12px",
            color: "#cbd5e1",
          }}
        >
          <div>
            💡 <b>Iluminación LED</b> — Módulo:{" "}
            <span style={{ color: "#38bdf8", fontWeight: 700 }}>
              {selectedModule ? `${selectedModule.id} (${selectedModule.zone})` : "Ninguno (haz clic en un mueble)"}
            </span>
          </div>

          {selectedModule && (
            <div style={{ display: "flex", gap: "6px" }}>
              {(
                [
                  { id: "NONE", label: "Sin LED" },
                  { id: "UNDER", label: "⬇ Inferior (Ranura + Riel)" },
                  { id: "INTERIOR", label: "📦 Interna (Con sensor)" },
                  { id: "BOTH", label: "✨ Ambas" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setModuleLed(selectedModule.id, opt.id)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    backgroundColor: currentLed === opt.id ? "#eab308" : "#1e293b",
                    color: currentLed === opt.id ? "#020617" : "#e2e8f0",
                    border: "1px solid #334155",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lienzo 3D */}
        <div style={{ flex: 1, width: "100%", height: "100%", position: "relative" }}>
          <CarpentryViewer3D />
        </div>
      </div>
    </div>,
    document.body
  );
}
