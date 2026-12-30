"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSceneStore, type LedFace } from "@/store/useSceneStore";
import {
  calculateExtrasPricing,
  type ExtrasPricingSummary,
} from "@/verticals/carpentry/engine/extrasPricing";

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
  extrasBreakdown,
  onOpenMaterials,
  initialTab,
}: {
  open: boolean;
  onClose: () => void;
  displayPrice: number;
  extrasBreakdown?: ExtrasPricingSummary | null;
  onOpenMaterials: () => void;
  initialTab?: "LED" | "SHELVES" | "PLINTH";
}) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"LED" | "SHELVES" | "PLINTH">(
    initialTab ?? "SHELVES"
  );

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

  // Usa el desglose oficial del servidor cuando está disponible; fallback local solo si falta
  const resolvedExtras = useMemo(
    () => extrasBreakdown ?? calculateExtrasPricing(scene, moduleLed, plinthConfig),
    [extrasBreakdown, scene, moduleLed, plinthConfig]
  );

  const ledPricing = {
    totalLedUsd: resolvedExtras.led.totalUsd,
    linearMeters: resolvedExtras.led.linearMeters,
    stripCount: resolvedExtras.led.stripCount,
    laborExtraPct: resolvedExtras.led.laborExtraPct,
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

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

  const plinthPricing = {
    totalPlinthUsd: resolvedExtras.plinth.totalUsd,
    linearMeters: resolvedExtras.plinth.linearMeters,
  };

  if (!open || !mounted) return null;

  // displayPrice ya viene consolidado desde /api/quote/calculate (base + extras) sin sumar doble
  const finalPriceWithLed = displayPrice;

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-[94vh] w-[96vw] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra Superior */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900 px-5 py-3">
          <div className="flex items-center gap-3.5">
            <div>
              <div className="text-sm font-bold text-white">
                Vista 3D Detallada • {scene.space.name}
              </div>
              <div className="text-[11px] text-zinc-400">
                {ledPricing.totalLedUsd > 0
                  ? `${ledPricing.stripCount} tira(s) LED (${ledPricing.linearMeters} ml + riel + ~${ledPricing.laborExtraPct}% MO): +$${ledPricing.totalLedUsd} USD`
                  : "Haz clic en un módulo para ajustar entrepaños o luces LED en vivo"}
              </div>
            </div>

            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5">
              <span className="mr-1.5 text-[11px] font-medium text-emerald-400">
                TOTAL:
              </span>
              <span className="text-sm font-extrabold text-white">
                ${finalPriceWithLed.toLocaleString("en-US")} USD
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={toggleDoorsOpen}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                doorsOpen
                  ? "border-emerald-400 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-500"
              }`}
            >
              {doorsOpen ? "🚪 Cerrar Puertas" : "🚪 Abrir Puertas"}
            </button>

            <button
              onClick={onOpenMaterials}
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              Materiales
            </button>

            <button
              onClick={() => setQualityTier("STANDARD")}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                qualityTier === "STANDARD"
                  ? "border-amber-500 bg-amber-500 text-zinc-950"
                  : "border-zinc-700 bg-transparent text-zinc-300 hover:border-zinc-500"
              }`}
            >
              Estándar
            </button>

            <button
              onClick={() => setQualityTier("PREMIUM")}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                qualityTier === "PREMIUM"
                  ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                  : "border-zinc-700 bg-transparent text-zinc-300 hover:border-zinc-500"
              }`}
            >
              ★ Premium
            </button>

            <button
              onClick={onClose}
              className="ml-1.5 rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-400"
            >
              ✕ Cerrar (Esc)
            </button>
          </div>
        </div>

        {/* Barra de Herramientas del Módulo Seleccionado (Pestañas: Entrepaños / Luces LED / Rodapié) */}
        <div className="flex shrink-0 flex-col gap-2 border-b border-zinc-800 bg-zinc-900/60 px-5 py-2.5 text-xs text-zinc-300">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Selector de pestaña + Módulo activo */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                <button
                  onClick={handleOpenShelvesTab}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    activeTab === "SHELVES"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  📚 Entrepaños ({supportsShelves ? shelfCount : "-"})
                </button>
                <button
                  onClick={() => setActiveTab("LED")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    activeTab === "LED"
                      ? "bg-amber-500 text-zinc-950"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  💡 Luces LED ({selectedStrips.length})
                </button>
                <button
                  onClick={() => setActiveTab("PLINTH")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    activeTab === "PLINTH"
                      ? "bg-amber-600 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  🪵 Rodapié ({plinthConfig.enabled ? plinthConfig.wood : "OFF"})
                </button>
              </div>

              <span>
                Módulo:{" "}
                <b className="text-amber-400">
                  {selectedModule
                    ? `${selectedModule.id} (${selectedModule.zone})`
                    : "Ninguno (haz clic en un mueble)"}
                </b>
              </span>
            </div>

            {/* Acciones rápidas según la pestaña activa */}
            {selectedModule && activeTab === "SHELVES" && supportsShelves && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => handleShelfCountChange(0)}
                  className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
                >
                  Vaciar (0)
                </button>
                <button
                  onClick={() => handleShelfCountChange(shelfCount - 1)}
                  className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-zinc-700"
                >
                  −
                </button>
                <button
                  onClick={() => handleShelfCountChange(shelfCount + 1)}
                  className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-zinc-700"
                >
                  + Agregar
                </button>
                {shelfCount > 0 && (
                  <button
                    onClick={() => handleShelfCountChange(shelfCount)}
                    className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    ⚖ Repartir igual
                  </button>
                )}
              </div>
            )}

            {selectedModule && activeTab === "LED" && (
              <div className="flex flex-wrap gap-1.5">
                {(["BOTTOM", "TOP", "LEFT", "RIGHT", "INTERIOR"] as const).map((face) => (
                  <button
                    key={face}
                    onClick={() => handleAddLed(face)}
                    className="rounded-md border border-amber-500/45 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    + {FACE_LABELS[face]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contenido de la pestaña RODAPIÉ */}
          {activeTab === "PLINTH" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => updatePlinthConfig({ enabled: !plinthConfig.enabled })}
                  className={`rounded-md border px-2.5 py-1 font-bold transition ${
                    plinthConfig.enabled
                      ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                      : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  }`}
                >
                  {plinthConfig.enabled ? "✓ Rodapié Activo" : "Activar Rodapié"}
                </button>

                {plinthConfig.enabled && (
                  <>
                    <div className="flex gap-1">
                      {(["PINO", "CEDRO"] as const).map((wood) => (
                        <button
                          key={wood}
                          onClick={() => updatePlinthConfig({ wood })}
                          className={`rounded-md border px-2.5 py-1 font-bold transition ${
                            plinthConfig.wood === wood
                              ? "border-amber-500 bg-amber-500 text-zinc-950"
                              : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                          }`}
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
                      className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                        plinthConfig.laminatedWithFormica
                          ? "border-zinc-500 bg-zinc-200 text-zinc-950"
                          : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                      }`}
                    >
                      {plinthConfig.laminatedWithFormica
                        ? "✓ Forrado en Fórmica"
                        : "Sin Fórmica (Madera vista)"}
                    </button>

                    <label className="flex items-center gap-1.5 text-zinc-400">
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
                        className="accent-amber-500"
                      />
                      <b className="min-w-[46px] text-amber-300">
                        {fmtMeasure(plinthConfig.heightMm)}
                      </b>
                    </label>
                  </>
                )}
              </div>

              <div className="font-bold text-amber-300">
                {plinthPricing.totalPlinthUsd > 0
                  ? `Base ${plinthPricing.linearMeters} ml (${plinthConfig.wood}${plinthConfig.laminatedWithFormica ? " + Fórmica" : ""}): +$${plinthPricing.totalPlinthUsd} USD`
                  : "Sin rodapié (muebles bajos a ras de piso)"}
              </div>
            </div>
          )}

          {/* Contenido de la pestaña ENTREPAÑOS */}
          {selectedModule && activeTab === "SHELVES" && (
            <div className="border-t border-zinc-800 pt-2">
              {!supportsShelves ? (
                <div className="text-[11px] text-zinc-400">
                  Este módulo no usa entrepaños (es de gavetas o regleta). Haz clic en un módulo con puertas o entrepaños abiertos en el 3D.
                </div>
              ) : shelfPositions.length === 0 ? (
                <div className="text-[11px] text-zinc-400">
                  Espacio libre completo (0 entrepaños). Ideal para objetos altos o grandes.
                </div>
              ) : (
                <div className="flex max-h-28 flex-wrap gap-3 overflow-y-auto">
                  {shelfPositions.map((pct, idx) => {
                    const heightMm = Math.round(
                      (pct / 100) * selectedModule.dimensions.height
                    );
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-bold text-amber-400">#{idx + 1}</span>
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
                          className="accent-amber-500"
                        />
                        <b className="min-w-[56px] text-zinc-200">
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
            <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto border-t border-zinc-800 pt-2">
              {selectedStrips.map((strip, idx) => (
                <div
                  key={strip.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="min-w-[105px] font-bold text-amber-300">
                      #{idx + 1} {FACE_LABELS[strip.face]}
                    </span>

                    <label className="flex items-center gap-1.5 text-zinc-400">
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
                        className="accent-amber-500"
                      />
                      <b className="w-[30px] text-zinc-200">{strip.depthPct}%</b>
                    </label>

                    {strip.face === "INTERIOR" && (
                      <>
                        <button
                          onClick={() =>
                            updateModuleLed(selectedModule.id, strip.id, {
                              orientation:
                                strip.orientation === "HORIZONTAL"
                                  ? "VERTICAL"
                                  : "HORIZONTAL",
                            })
                          }
                          className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-zinc-950 transition hover:bg-amber-400"
                        >
                          {strip.orientation === "HORIZONTAL"
                            ? "↔ Horizontal"
                            : "↕ Vertical"}
                        </button>

                        <label className="flex items-center gap-1.5 text-zinc-400">
                          <span>
                            {strip.orientation === "HORIZONTAL"
                              ? "Altura (↓↑):"
                              : "Posición (←→):"}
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
                            className="accent-amber-500"
                          />
                          <b className="w-[30px] text-zinc-200">{strip.posPct}%</b>
                        </label>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() => removeModuleLed(selectedModule.id, strip.id)}
                    className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
                  >
                    ✕ Quitar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lienzo 3D */}
        <div className="relative h-full w-full flex-1 min-h-0">
          <CarpentryViewer3D />
        </div>
      </div>
    </div>,
    document.body
  );
}
