"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSceneStore } from "@/store/useSceneStore";
import {
  FORMICA_SWATCHES,
  findFormicaSwatchById,
  type FormicaSwatch,
} from "@/verticals/carpentry/catalog/visualCatalog";
import type { GrainOrientation } from "@/verticals/carpentry/schemas/scene.schema";

type FaceKey = "fronts" | "left_side" | "right_side" | "top" | "interior";
type SwatchTab = "SOLID" | "WOOD_PINE" | "WOOD_OAK";

const FACE_OPTIONS: Array<{ key: FaceKey; label: string; shortLabel: string }> = [
  { key: "fronts", label: "Frentes", shortLabel: "Frentes" },
  { key: "left_side", label: "Costado Izq.", shortLabel: "Izq" },
  { key: "right_side", label: "Costado Der.", shortLabel: "Der" },
  { key: "top", label: "Tapa Superior", shortLabel: "Tapa" },
  { key: "interior", label: "Interior", shortLabel: "Int" },
];

const FN_LABELS: Record<string, string> = {
  DOORS_WITH_SHELVES: "Puertas + Entrepaños",
  DRAWERS: "Gavetas",
  OPEN_SHELVES: "Entrepaños Abiertos",
  FILLER_STRIP: "Regleta",
  APPLIANCE_SPACE: "Espacio Electrodom.",
};

function getSwatchPreviewStyle(
  swatch: FormicaSwatch,
  orientation: GrainOrientation
) {
  if (!swatch.grainHex) {
    return { backgroundColor: swatch.hex };
  }
  const angle = orientation === "HORIZONTAL" ? "180deg" : "90deg";
  return {
    backgroundColor: swatch.hex,
    backgroundImage: `repeating-linear-gradient(${angle}, transparent 0px, transparent 5px, ${swatch.grainHex} 6px, transparent 8px, transparent 13px, ${swatch.grainHex} 14px, transparent 16px)`,
  };
}

export default function ModuleEditorModal({
  open,
  onClose,
  moduleId,
}: {
  open: boolean;
  onClose: () => void;
  moduleId: string | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [activeFace, setActiveFace] = useState<FaceKey>("fronts");
  const [activeTab, setActiveTab] = useState<SwatchTab>("WOOD_PINE");

  const scene = useSceneStore((s) => s.scene);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const updateModuleFaceOverrides = useSceneStore((s) => s.updateModuleFaceOverrides);
  const resetModuleFaceOverrides = useSceneStore((s) => s.resetModuleFaceOverrides);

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

  const carpentry = scene.layers.carpentry;
  const mod = carpentry?.modules.find((m) => m.id === moduleId) ?? null;

  if (!open || !mounted || !mod || !carpentry) return null;

  const overrides = mod.face_overrides ?? {};
  const grainOrientation: GrainOrientation = overrides.grain_orientation ?? "VERTICAL";
  const activeFaceSwatchId = overrides[activeFace] ?? null;

  const fmtMeasure = (mm: number) =>
    displayUnit === "cm" ? `${Number((mm / 10).toFixed(1))} cm` : `${Math.round(mm)} mm`;

  const sec = mod.sections[0];
  const fn = sec?.function ?? "DOORS_WITH_SHELVES";
  const shelfCount =
    fn === "DOORS_WITH_SHELVES"
      ? sec?.config?.shelf_count ?? 1
      : fn === "OPEN_SHELVES"
      ? sec?.config?.shelf_count ?? 2
      : 0;

  const filteredSwatches = FORMICA_SWATCHES.filter((s) => {
    if (activeTab === "SOLID") {
      return s.category === "SOLID" || s.category === "STONE" || !s.category;
    }
    return s.category === activeTab;
  });

  function getFacesUsingSwatch(swatchId: string): string[] {
    return FACE_OPTIONS.filter((f) => overrides[f.key] === swatchId).map(
      (f) => f.shortLabel
    );
  }

  function handleSelectSwatch(swatchId: string) {
    if (!mod) return;
    updateModuleFaceOverrides(mod.id, { [activeFace]: swatchId });
  }

  function handleApplyToAllFaces() {
    if (!mod) return;
    const targetId =
      activeFaceSwatchId ??
      carpentry?.global_config.fronts.finish.swatch_id ??
      "formica_nogal";
    updateModuleFaceOverrides(mod.id, {
      fronts: targetId,
      left_side: targetId,
      right_side: targetId,
      top: targetId,
      interior: targetId,
    });
  }

  const hasAnyOverride = FACE_OPTIONS.some((f) => Boolean(overrides[f.key]));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Resumen rápido del módulo */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-zinc-800 bg-zinc-950/70 px-6 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white">
                Editar Caras y Texturas •{" "}
                <span className="text-amber-400">{mod.id}</span>
              </h2>
              <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-300">
                {mod.zone === "LOWER" ? "Bajo" : mod.zone === "UPPER" ? "Aéreo" : "Torre"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
              <span>
                Medidas:{" "}
                <b className="text-zinc-200">
                  {fmtMeasure(mod.dimensions.width)} × {fmtMeasure(mod.dimensions.height)} ×{" "}
                  {fmtMeasure(mod.dimensions.depth)}
                </b>
              </span>
              <span>•</span>
              <span>
                Función: <b className="text-zinc-200">{FN_LABELS[fn] ?? fn}</b>
              </span>
              {(fn === "DOORS_WITH_SHELVES" || fn === "OPEN_SHELVES") && (
                <>
                  <span>•</span>
                  <span>
                    Entrepaños: <b className="text-zinc-200">{shelfCount}</b>
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            ✕ Cerrar
          </button>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4 text-xs">
          {/* Selector de Cara Activa */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                1. Cara Activa del Módulo
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyToAllFaces}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/25"
                >
                  Aplicar a todas las caras
                </button>
                <button
                  type="button"
                  onClick={() => resetModuleFaceOverrides(mod.id)}
                  disabled={!hasAnyOverride}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↺ Restaurar a Global
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {FACE_OPTIONS.map((face) => {
                const isActive = activeFace === face.key;
                const overrideSwatch = findFormicaSwatchById(overrides[face.key]);
                return (
                  <button
                    key={face.key}
                    type="button"
                    onClick={() => setActiveFace(face.key)}
                    className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2 text-left transition ${
                      isActive
                        ? "border-amber-500 bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/40"
                        : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate font-semibold">{face.label}</span>
                      {overrideSwatch ? (
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-zinc-500"
                          style={{ backgroundColor: overrideSwatch.hex }}
                          title={overrideSwatch.name}
                        />
                      ) : (
                        <span className="text-[9px] font-bold uppercase text-zinc-500">
                          Global
                        </span>
                      )}
                    </div>
                    <span className="truncate text-[10px] text-zinc-400">
                      {overrideSwatch ? overrideSwatch.name : "Hereda global"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dirección de veta + quitar override individual */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-zinc-400">
                Dirección de veta:
              </span>
              <button
                type="button"
                onClick={() =>
                  updateModuleFaceOverrides(mod.id, { grain_orientation: "VERTICAL" })
                }
                className={`rounded-lg border px-3 py-1 text-[11px] font-semibold transition ${
                  grainOrientation === "VERTICAL"
                    ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                    : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                ↕ Veta Vertical
              </button>
              <button
                type="button"
                onClick={() =>
                  updateModuleFaceOverrides(mod.id, { grain_orientation: "HORIZONTAL" })
                }
                className={`rounded-lg border px-3 py-1 text-[11px] font-semibold transition ${
                  grainOrientation === "HORIZONTAL"
                    ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                    : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                ↔ Veta Horizontal
              </button>
            </div>

            {activeFaceSwatchId && (
              <button
                type="button"
                onClick={() => updateModuleFaceOverrides(mod.id, { [activeFace]: null })}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                Quitar override de {FACE_OPTIONS.find((f) => f.key === activeFace)?.label}
              </button>
            )}
          </div>

          {/* Pestañas y grilla de acabados */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                2. Selecciona Acabado para{" "}
                <span className="text-amber-300">
                  {FACE_OPTIONS.find((f) => f.key === activeFace)?.label}
                </span>
              </span>
              <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                {(
                  [
                    { id: "SOLID", label: "Lisas (Mate/Brillante)" },
                    { id: "WOOD_PINE", label: "Maderas Pino" },
                    { id: "WOOD_OAK", label: "Maderas Roble" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-md px-3 py-1 text-[11px] font-semibold transition ${
                      activeTab === tab.id
                        ? "bg-amber-500 text-zinc-950"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {filteredSwatches.map((swatch) => {
                const isSelectedForActive = activeFaceSwatchId === swatch.id;
                const usedFaces = getFacesUsingSwatch(swatch.id);
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => handleSelectSwatch(swatch.id)}
                    className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                      isSelectedForActive
                        ? "border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/40"
                        : "border-zinc-800 bg-zinc-950 hover:border-zinc-600"
                    }`}
                  >
                    <div
                      className="relative h-12 w-full rounded-lg border border-zinc-700/80 shadow-inner"
                      style={getSwatchPreviewStyle(swatch, grainOrientation)}
                    >
                      <span
                        className={`absolute right-1 top-1 rounded px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                          swatch.finish === "GLOSS"
                            ? "bg-amber-500 text-zinc-950"
                            : "bg-zinc-950/80 text-zinc-200"
                        }`}
                      >
                        {swatch.finish === "GLOSS" ? "Brillante" : "Mate"}
                      </span>
                    </div>

                    <div className="w-full space-y-1">
                      <div className="truncate text-[11px] font-semibold text-zinc-100">
                        {swatch.name}
                      </div>
                      {usedFaces.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {usedFaces.map((label) => (
                            <span
                              key={label}
                              className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[9px] text-zinc-500">Clic para aplicar</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-800 bg-zinc-950/70 px-6 py-3">
          <span className="text-[11px] text-zinc-400">
            Los cambios se aplican en tiempo real al visor 3D, presupuesto y despiece CSV.
          </span>
          <button
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
          >
            Listo
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
