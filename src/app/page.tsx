"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import { calculateLiveBom } from "@/verticals/carpentry/engine/bom";

const CarpentryEditor2D = dynamic(
  () => import("@/verticals/carpentry/components/editor2d/CarpentryEditor2D"),
  { ssr: false }
);

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

export default function WorkspacePage() {
  const [viewMode, setViewMode] = useState<"2D" | "3D" | "SPLIT">("SPLIT");

  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const validationAlert = useSceneStore((s) => s.validationAlert);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const updateModuleFunction = useSceneStore((s) => s.updateModuleFunction);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";

  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const currentFunction = selectedModule?.sections[0]?.function;

  const bom = useMemo(() => calculateLiveBom(scene), [scene]);

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      {/* Barra Superior */}
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-5 py-3">
        <div>
          <h1 className="text-sm font-bold tracking-wide text-white">
            DPB • Suite de Carpintería Paramétrica
          </h1>
          <p className="text-xs text-slate-400">{scene.space.name} • v1 Borrador</p>
        </div>

        {/* Selector de Vista */}
        <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-1 text-xs">
          {(["2D", "SPLIT", "3D"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`rounded-md px-3 py-1 font-medium transition ${
                viewMode === mode
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {mode === "SPLIT" ? "2D + 3D" : mode}
            </button>
          ))}
        </div>

        {/* Selector de Calidad Global */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Calidad:</span>
          <button
            onClick={() => setQualityTier("STANDARD")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              qualityTier === "STANDARD"
                ? "bg-amber-500 text-slate-950"
                : "border border-slate-700 text-slate-300"
            }`}
          >
            Estándar
          </button>
          <button
            onClick={() => setQualityTier("PREMIUM")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              qualityTier === "PREMIUM"
                ? "bg-emerald-500 text-slate-950"
                : "border border-slate-700 text-slate-300"
            }`}
          >
            ★ Premium
          </button>
        </div>
      </header>

      {/* Cuerpo Principal */}
      <div className="flex flex-1 overflow-hidden">
        {/* Área de Lienzos */}
        <main className="flex flex-1 overflow-hidden">
          {(viewMode === "2D" || viewMode === "SPLIT") && (
            <div className={viewMode === "SPLIT" ? "w-1/2 border-r border-slate-800" : "w-full"}>
              <CarpentryEditor2D />
            </div>
          )}
          {(viewMode === "3D" || viewMode === "SPLIT") && (
            <div className={viewMode === "SPLIT" ? "w-1/2" : "w-full"}>
              <CarpentryViewer3D />
            </div>
          )}
        </main>

        {/* Panel Lateral: Presupuesto + Inspector */}
        <aside className="flex w-80 flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-900 p-4">
          {/* Presupuesto en Vivo */}
          <div className="rounded-xl border border-emerald-500/30 bg-slate-950 p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-emerald-400">
              Presupuesto en Vivo (Estimado)
            </div>
            <div className="mt-1 text-3xl font-extrabold text-white">
              ${bom.totalPriceUsd.toLocaleString("en-US")} USD
            </div>
            <div className="mt-3 space-y-1 border-t border-slate-800 pt-2 text-xs text-slate-400">
              <div className="flex justify-between">
                <span>Tableros ({bom.carcassM2 + bom.frontsM2} m²):</span>
                <span className="text-slate-200">${bom.boardsCost}</span>
              </div>
              <div className="flex justify-between">
                <span>Laminado Fórmica:</span>
                <span className="text-slate-200">${bom.laminatingCost}</span>
              </div>
              <div className="flex justify-between">
                <span>Herrajes ({bom.hingesCount} bis. / {bom.drawerSlidesPairs} corr.):</span>
                <span className="text-slate-200">${bom.hardwareCost}</span>
              </div>
              <div className="flex justify-between">
                <span>Mano de obra y margen:</span>
                <span className="text-slate-200">${bom.laborAndMargin}</span>
              </div>
            </div>
          </div>

          {/* Alerta de Candados de Carpintería */}
          {validationAlert && (
            <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
              ⚠️ {validationAlert}
            </div>
          )}

          {/* Inspector del Módulo Seleccionado */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Módulo Seleccionado
            </h2>

            {selectedModule ? (
              <div className="mt-3 space-y-3">
                <div className="text-sm font-bold text-sky-400">
                  {selectedModule.id} ({selectedModule.zone})
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded bg-slate-900 p-2">
                    <div className="text-slate-500">Ancho</div>
                    <div className="font-semibold">{selectedModule.dimensions.width} mm</div>
                  </div>
                  <div className="rounded bg-slate-900 p-2">
                    <div className="text-slate-500">Alto</div>
                    <div className="font-semibold">{selectedModule.dimensions.height} mm</div>
                  </div>
                  <div className="rounded bg-slate-900 p-2">
                    <div className="text-slate-500">Prof.</div>
                    <div className="font-semibold">{selectedModule.dimensions.depth} mm</div>
                  </div>
                </div>

                {currentFunction !== "FILLER_STRIP" && (
                  <div className="space-y-2 pt-2">
                    <div className="text-xs text-slate-400">Cambiar función del espacio:</div>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DOORS_WITH_SHELVES")
                      }
                      className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DOORS_WITH_SHELVES"
                          ? "bg-sky-500 text-slate-950"
                          : "bg-slate-900 text-slate-200 hover:bg-slate-800"
                      }`}
                    >
                      Puertas con Bisagras + Entrepaño
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DRAWERS", 3)
                      }
                      className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DRAWERS"
                          ? "bg-sky-500 text-slate-950"
                          : "bg-slate-900 text-slate-200 hover:bg-slate-800"
                      }`}
                    >
                      Gavetas (3 cajones)
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "OPEN_SHELVES", 2)
                      }
                      className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "OPEN_SHELVES"
                          ? "bg-sky-500 text-slate-950"
                          : "bg-slate-900 text-slate-200 hover:bg-slate-800"
                      }`}
                    >
                      Solo Entrepaños Abiertos
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Haz clic en cualquier módulo del 2D o 3D para editar su distribución.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
