"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSceneStore, type LedFace } from "@/store/useSceneStore";

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

const FACE_LABELS: Record<LedFace, string> = {
  BOTTOM: "⬇ Debajo",
  TOP: "⬆ Encima",
  LEFT: "⬅ Costado Izq",
  RIGHT: "➡ Costado Der",
  INTERIOR: "📦 Interna",
};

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
  const [activeTab, setActiveTab] = useState<"LED" | "SHELVES" | "PLINTH">("SHELVES");

  const scene = useSceneStore((s) => s.scene);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);
  const updatePlinthConfig = useSceneStore((s) => s.updatePlinthConfig);

  const toggleDoorsOpen = useSceneStore((s) => s.toggleDoorsOpen);
  const addModuleLed = useSceneStore((s) => s.addModuleLed);
  const updateModuleLed = useSceneStore((s) => s.updateModuleLed);
  const removeModuleLed = useSceneStore((s) => s.removeModuleLed);
  const setModuleShelfCount = useSceneStore((s) => s.setModuleShelfCount);
  const updateShelfPosition = useSceneStore((s) => s.updateShelfPosition);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const selectedStrips = selectedModuleId ? moduleLed[selectedModuleId] ?? [] : [];
  const selectedFn = selectedModule?.sections[0]?.function;
  const supportsShelves =
    selectedFn === "DOORS_WITH_SHELVES" || selectedFn === "OPEN_SHELVES";

  const shelfCount = selectedModule
    ? selectedModule.sections[0]?.config?.shelf_count ??
      (selectedFn === "OPEN_SHELVES" ? 2 : 1)
    : 0;

  const shelfPositions = selectedModule
    ? moduleShelfPositions[selectedModule.id] ??
      Array.from({ length: shelfCount }, (_, i) =>
        Math.round(((i + 1) * 100) / (shelfCount + 1))
      )
    : [];

  const fmtMeasure = (mm: number) =>
    displayUnit === "cm" ? `${Number((mm / 10).toFixed(1))} cm` : `${Math.round(mm)} mm`;

  // Cálculo real de todas las tiras LED del proyecto
  const ledPricing = useMemo(() => {
    if (!carpentry) return { totalLedUsd: 0, linearMeters: 0, stripCount: 0, laborExtraPct: 0 };
    let linearMeters = 0;
    let sensorCount = 0;
    let laborUsd = 0;
    let stripCount = 0;

    for (const mod of carpentry.modules) {
      const strips = moduleLed[mod.id] ?? [];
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
        linearMeters += len;

        if (s.face === "INTERIOR") {
          modHasInterior = true;
          laborUsd += len * 20;
        } else {
          laborUsd += len * 15;
        }
      }

      if (modHasInterior) sensorCount += 1;
    }

    if (linearMeters === 0) {
      return { totalLedUsd: 0, linearMeters: 0, stripCount: 0, laborExtraPct: 0 };
    }

    const materialUsd = linearMeters * 22;
    const sensorsUsd = sensorCount * 14;
    const driverUsd = Math.ceil(linearMeters / 5) * 28;
    const totalLedUsd = Math.round(materialUsd + sensorsUsd + driverUsd + laborUsd);

    return {
      totalLedUsd,
      linearMeters: Number(linearMeters.toFixed(2)),
      stripCount,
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

  

  // Cálculo de costo del Rodapié (Pino/Cedro + Forrado en Fórmica por metro lineal de muebles bajos)
  const plinthPricing = useMemo(() => {
    if (!carpentry || !plinthConfig.enabled || plinthConfig.heightMm <= 0) {
      return { totalPlinthUsd: 0, linearMeters: 0 };
    }
    const lowerWidthMm = carpentry.modules
      .filter((m) => m.zone === "LOWER" && m.sections[0]?.function !== "APPLIANCE_SPACE")
      .reduce((acc, m) => acc + m.dimensions.width, 0);

    const linearMeters = Number((lowerWidthMm / 1000).toFixed(2));
    if (linearMeters <= 0) return { totalPlinthUsd: 0, linearMeters: 0 };

    const woodRatePerMl = plinthConfig.wood === "CEDRO" ? 32 : 18;
    const formicaRatePerMl = plinthConfig.laminatedWithFormica ? 14 : 0;
    const totalPlinthUsd = Math.round(linearMeters * (woodRatePerMl + formicaRatePerMl));

    return { totalPlinthUsd, linearMeters };
  }, [carpentry, plinthConfig]);

  if (!open || !mounted) return null;

  const finalPriceWithLed = displayPrice + ledPricing.totalLedUsd + plinthPricing.totalPlinthUsd;

  function handleAddLed(face: LedFace) {
    if (!selectedModule) return;
    addModuleLed(selectedModule.id, face);
    if (face === "INTERIOR" && !doorsOpen) {
      toggleDoorsOpen();
    }
  }

  function handleOpenShelvesTab() {
    setActiveTab("SHELVES");
    if (selectedFn === "DOORS_WITH_SHELVES" && !doorsOpen) {
      toggleDoorsOpen();
    }
  }

  function handleShelfCountChange(nextCount: number) {
    if (!selectedModule) return;
    setModuleShelfCount(selectedModule.id, nextCount);
    if (selectedFn === "DOORS_WITH_SHELVES" && !doorsOpen) {
      toggleDoorsOpen();
    }
  }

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
                  ? `${ledPricing.stripCount} tira(s) LED (${ledPricing.linearMeters} ml + riel + ~${ledPricing.laborExtraPct}% MO): +$${ledPricing.totalLedUsd} USD`
                  : "Haz clic en un módulo para ajustar entrepaños o luces LED en vivo"}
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
                TOTAL:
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

        {/* Barra de Herramientas del Módulo Seleccionado (Pestañas: Entrepaños / Luces LED) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            padding: "10px 20px",
            backgroundColor: "#0b1120",
            borderBottom: "1px solid #1e293b",
            fontSize: "12px",
            color: "#cbd5e1",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            {/* Selector de pestaña + Módulo activo */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <div
                style={{
                  display: "flex",
                  gap: "4px",
                  padding: "3px",
                  borderRadius: "8px",
                  backgroundColor: "#020617",
                  border: "1px solid #1e293b",
                }}
              >
                <button
                  onClick={handleOpenShelvesTab}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: "none",
                    backgroundColor: activeTab === "SHELVES" ? "#38bdf8" : "transparent",
                    color: activeTab === "SHELVES" ? "#020617" : "#94a3b8",
                  }}
                >
                  📚 Entrepaños ({supportsShelves ? shelfCount : "-"})
                </button>
                <button
                  onClick={() => setActiveTab("LED")}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: "none",
                    backgroundColor: activeTab === "LED" ? "#eab308" : "transparent",
                    color: activeTab === "LED" ? "#020617" : "#94a3b8",
                  }}
                >
                  💡 Luces LED ({selectedStrips.length})
                </button>
                <button
                  onClick={() => setActiveTab("PLINTH")}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: "none",
                    backgroundColor: activeTab === "PLINTH" ? "#d97706" : "transparent",
                    color: activeTab === "PLINTH" ? "#ffffff" : "#94a3b8",
                  }}
                >
                  🪵 Rodapié ({plinthConfig.enabled ? plinthConfig.wood : "OFF"})
                </button>
              </div>

              <span>
                Módulo:{" "}
                <b style={{ color: "#38bdf8" }}>
                  {selectedModule
                    ? `${selectedModule.id} (${selectedModule.zone})`
                    : "Ninguno (haz clic en un mueble)"}
                </b>
              </span>
            </div>

            {/* Acciones rápidas según la pestaña activa */}
            {selectedModule && activeTab === "SHELVES" && supportsShelves && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <button
                  onClick={() => handleShelfCountChange(0)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    backgroundColor: "rgba(239, 68, 68, 0.15)",
                    color: "#fca5a5",
                    border: "1px solid rgba(239, 68, 68, 0.4)",
                  }}
                >
                  Vaciar (0)
                </button>
                <button
                  onClick={() => handleShelfCountChange(shelfCount - 1)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    backgroundColor: "#1e293b",
                    color: "#ffffff",
                    border: "1px solid #334155",
                  }}
                >
                  −
                </button>
                <button
                  onClick={() => handleShelfCountChange(shelfCount + 1)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    backgroundColor: "#1e293b",
                    color: "#ffffff",
                    border: "1px solid #334155",
                  }}
                >
                  + Agregar
                </button>
                {shelfCount > 0 && (
                  <button
                    onClick={() => handleShelfCountChange(shelfCount)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                      backgroundColor: "rgba(56, 189, 248, 0.12)",
                      color: "#7dd3fc",
                      border: "1px solid rgba(56, 189, 248, 0.35)",
                    }}
                  >
                    ⚖ Repartir igual
                  </button>
                )}
              </div>
            )}

            {selectedModule && activeTab === "LED" && (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(["BOTTOM", "TOP", "LEFT", "RIGHT", "INTERIOR"] as const).map((face) => (
                  <button
                    key={face}
                    onClick={() => handleAddLed(face)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                      backgroundColor: "#1e293b",
                      color: "#fde047",
                      border: "1px solid rgba(234, 179, 8, 0.45)",
                    }}
                  >
                    + {FACE_LABELS[face]}
                  </button>
                ))}
              </div>
            )}
          </div>

          
          {/* Contenido de la pestaña RODAPIÉ */}
          {activeTab === "PLINTH" && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingTop: "6px",
                borderTop: "1px solid #1e293b",
                fontSize: "11px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <button
                  onClick={() => updatePlinthConfig({ enabled: !plinthConfig.enabled })}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "6px",
                    fontWeight: 700,
                    cursor: "pointer",
                    backgroundColor: plinthConfig.enabled ? "#10b981" : "#1e293b",
                    color: plinthConfig.enabled ? "#020617" : "#cbd5e1",
                    border: "1px solid #334155",
                  }}
                >
                  {plinthConfig.enabled ? "✓ Rodapié Activo" : "Activar Rodapié"}
                </button>

                {plinthConfig.enabled && (
                  <>
                    <div style={{ display: "flex", gap: "4px" }}>
                      {(["PINO", "CEDRO"] as const).map((wood) => (
                        <button
                          key={wood}
                          onClick={() => updatePlinthConfig({ wood })}
                          style={{
                            padding: "4px 10px",
                            borderRadius: "6px",
                            fontWeight: 700,
                            cursor: "pointer",
                            backgroundColor: plinthConfig.wood === wood ? "#d97706" : "#1e293b",
                            color: plinthConfig.wood === wood ? "#ffffff" : "#cbd5e1",
                            border: "1px solid #334155",
                          }}
                        >
                          Madera {wood === "PINO" ? "Pino" : "Cedro"}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() =>
                        updatePlinthConfig({
                          laminatedWithFormica: !plinthConfig.laminatedWithFormica,
                        })
                      }
                      style={{
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontWeight: 600,
                        cursor: "pointer",
                        backgroundColor: plinthConfig.laminatedWithFormica
                          ? "#38bdf8"
                          : "#1e293b",
                        color: plinthConfig.laminatedWithFormica ? "#020617" : "#cbd5e1",
                        border: "1px solid #334155",
                      }}
                    >
                      {plinthConfig.laminatedWithFormica
                        ? "✓ Forrado en Fórmica"
                        : "Sin Fórmica (Madera vista)"}
                    </button>

                    <label style={{ display: "flex", alignItems: "center", gap: "6px", color: "#94a3b8" }}>
                      <span>Altura:</span>
                      <input
                        type="range"
                        min={60}
                        max={180}
                        step={10}
                        value={plinthConfig.heightMm}
                        onChange={(e) =>
                          updatePlinthConfig({ heightMm: Number(e.target.value) })
                        }
                      />
                      <b style={{ color: "#fde047", minWidth: "46px" }}>
                        {fmtMeasure(plinthConfig.heightMm)}
                      </b>
                    </label>
                  </>
                )}
              </div>

              <div style={{ color: "#fcd34d", fontWeight: 700 }}>
                {plinthPricing.totalPlinthUsd > 0
                  ? `Base ${plinthPricing.linearMeters} ml (${plinthConfig.wood}${plinthConfig.laminatedWithFormica ? " + Fórmica" : ""}): +${plinthPricing.totalPlinthUsd} USD`
                  : "Sin rodapié (muebles bajos a ras de piso)"}
              </div>
            </div>
          )}

          {/* Contenido de la pestaña ENTREPAÑOS */}
          {selectedModule && activeTab === "SHELVES" && (
            <div style={{ paddingTop: "6px", borderTop: "1px solid #1e293b" }}>
              {!supportsShelves ? (
                <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                  Este módulo no usa entrepaños (es de gavetas o regleta). Haz clic en un módulo con puertas o entrepaños abiertos en el 3D.
                </div>
              ) : shelfPositions.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                  Espacio libre completo (0 entrepaños). Ideal para objetos altos o grandes.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    maxHeight: "105px",
                    overflowY: "auto",
                  }}
                >
                  {shelfPositions.map((pct, idx) => {
                    const heightMm = Math.round(
                      (pct / 100) * selectedModule.dimensions.height
                    );
                    return (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "5px 10px",
                          borderRadius: "6px",
                          backgroundColor: "#0f172a",
                          border: "1px solid #1e293b",
                          fontSize: "11px",
                        }}
                      >
                        <span style={{ fontWeight: 700, color: "#38bdf8" }}>
                          #{idx + 1}
                        </span>
                        <input
                          type="range"
                          min={8}
                          max={92}
                          value={pct}
                          onChange={(e) => {
                            if (selectedFn === "DOORS_WITH_SHELVES" && !doorsOpen) {
                              toggleDoorsOpen();
                            }
                            updateShelfPosition(
                              selectedModule.id,
                              idx,
                              Number(e.target.value)
                            );
                          }}
                        />
                        <b style={{ color: "#e2e8f0", minWidth: "56px" }}>
                          {fmtMeasure(heightMm)}
                        </b>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Contenido de la pestaña LUCES LED */}
          {selectedModule && activeTab === "LED" && selectedStrips.length > 0 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                maxHeight: "120px",
                overflowY: "auto",
                paddingTop: "6px",
                borderTop: "1px solid #1e293b",
              }}
            >
              {selectedStrips.map((strip, idx) => (
                <div
                  key={strip.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "5px 10px",
                    borderRadius: "6px",
                    backgroundColor: "#0f172a",
                    border: "1px solid #1e293b",
                    fontSize: "11px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 700, color: "#fde047", minWidth: "105px" }}>
                      #{idx + 1} {FACE_LABELS[strip.face]}
                    </span>

                    <label style={{ display: "flex", alignItems: "center", gap: "6px", color: "#94a3b8" }}>
                      <span>Pared ↔ Frente:</span>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={strip.depthPct}
                        onChange={(e) =>
                          updateModuleLed(selectedModule.id, strip.id, {
                            depthPct: Number(e.target.value),
                          })
                        }
                      />
                      <b style={{ color: "#e2e8f0", width: "30px" }}>{strip.depthPct}%</b>
                    </label>

                    {strip.face === "INTERIOR" && (
                      <>
                        <button
                          onClick={() =>
                            updateModuleLed(selectedModule.id, strip.id, {
                              orientation:
                                strip.orientation === "HORIZONTAL" ? "VERTICAL" : "HORIZONTAL",
                            })
                          }
                          style={{
                            padding: "2px 8px",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontSize: "11px",
                            backgroundColor: "#38bdf8",
                            color: "#020617",
                            fontWeight: 700,
                            border: "none",
                          }}
                        >
                          {strip.orientation === "HORIZONTAL" ? "↔ Horizontal" : "↕ Vertical"}
                        </button>

                        <label style={{ display: "flex", alignItems: "center", gap: "6px", color: "#94a3b8" }}>
                          <span>
                            {strip.orientation === "HORIZONTAL" ? "Altura (↓↑):" : "Posición (←→):"}
                          </span>
                          <input
                            type="range"
                            min={2}
                            max={98}
                            value={strip.posPct}
                            onChange={(e) =>
                              updateModuleLed(selectedModule.id, strip.id, {
                                posPct: Number(e.target.value),
                              })
                            }
                          />
                          <b style={{ color: "#e2e8f0", width: "30px" }}>{strip.posPct}%</b>
                        </label>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() => removeModuleLed(selectedModule.id, strip.id)}
                    style={{
                      padding: "2px 8px",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontSize: "11px",
                      backgroundColor: "rgba(239, 68, 68, 0.15)",
                      color: "#fca5a5",
                      border: "1px solid rgba(239, 68, 68, 0.4)",
                    }}
                  >
                    ✕ Quitar
                  </button>
                </div>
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
