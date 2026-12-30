"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import Viewer3DModal from "@/verticals/carpentry/components/modals/Viewer3DModal";
import ScanPlanModal from "@/verticals/carpentry/components/modals/ScanPlanModal";
import MaterialsModal from "@/verticals/carpentry/components/modals/MaterialsModal";
import { downloadCutlistCsv } from "@/verticals/carpentry/engine/cutlist";
import { downloadQuotePdf } from "@/verticals/carpentry/engine/pdfQuote";
import {
  calculateExtrasPricing,
  type ExtrasPricingSummary,
} from "@/verticals/carpentry/engine/extrasPricing";
import { calculateLiveBom } from "@/verticals/carpentry/engine/bom";

const CarpentryEditor2D = dynamic(
  () => import("@/verticals/carpentry/components/editor2d/CarpentryEditor2D"),
  { ssr: false }
);

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

interface ServerQuote {
  publicTotalUsd: number;
  totalPriceUsd: number;
  basePriceUsd?: number;
  extrasBreakdown?: ExtrasPricingSummary | null;
  qualityTier: string;
  metrics?: {
    totalBoardM2: number;
    hingesCount: number;
    slidesPairs: number;
  };
}

export default function WorkspacePage() {
  const [viewer3dOpen, setViewer3dOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"2D" | "3D" | "SPLIT">("SPLIT");
  const activeClientName = useSceneStore((s) => s.activeClientName);
  const [clientName, setClientName] = useState(activeClientName);
  useEffect(() => {
    setClientName(activeClientName);
  }, [activeClientName]);
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [authWarning, setAuthWarning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const scene = useSceneStore((s) => s.scene);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const validationAlert = useSceneStore((s) => s.validationAlert);

  const setDisplayUnit = useSceneStore((s) => s.setDisplayUnit);
  const selectModule = useSceneStore((s) => s.selectModule);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const updateWallLength = useSceneStore((s) => s.updateWallLength);
  const addModule = useSceneStore((s) => s.addModule);
  const removeModule = useSceneStore((s) => s.removeModule);
  const updateModuleDimensions = useSceneStore((s) => s.updateModuleDimensions);
  const updateModulePosition = useSceneStore((s) => s.updateModulePosition);
  const updateModuleFunction = useSceneStore((s) => s.updateModuleFunction);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);
  const setModuleShelfCount = useSceneStore((s) => s.setModuleShelfCount);
  const updateShelfPosition = useSceneStore((s) => s.updateShelfPosition);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const currentFunction = selectedModule?.sections[0]?.function;
  const wallLengthMm = scene.space.walls[0]?.length ?? 2600;

  // Conversión limpia mm <-> cm para los inputs
  const toDisplay = (mm: number) =>
    displayUnit === "cm" ? Number((mm / 10).toFixed(1)) : Math.round(mm);
  const toMm = (val: number) => (displayUnit === "cm" ? val * 10 : val);
  const stepValue = displayUnit === "cm" ? 0.5 : 5;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (viewer3dOpen || scanOpen || materialsOpen) return;
      if (!selectedModule) return;

      const step = e.shiftKey ? 50 : 10; // 5 cm con Shift, 1 cm normal
      const maxX = Math.max(0, wallLengthMm - selectedModule.dimensions.width);
      const maxY = Math.max(0, scene.space.ceiling_height - selectedModule.dimensions.height);

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        updateModulePosition(selectedModule.id, { x: Math.max(0, selectedModule.position.x - step) });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        updateModulePosition(selectedModule.id, { x: Math.min(maxX, selectedModule.position.x + step) });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        updateModulePosition(selectedModule.id, { y: Math.min(maxY, selectedModule.position.y + step) });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        updateModulePosition(selectedModule.id, { y: Math.max(0, selectedModule.position.y - step) });
      } else if (e.key === "Escape") {
        selectModule(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedModule, wallLengthMm, scene.space.ceiling_height, viewer3dOpen, scanOpen, materialsOpen, updateModulePosition, selectModule]);

  const localBom = useMemo(() => calculateLiveBom(scene), [scene]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const res = await fetch("/api/quote/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene }),
          signal: controller.signal,
        });

        if (res.status === 401) {
          setAuthWarning(true);
          setServerQuote(null);
        } else if (res.ok) {
          const data = (await res.json()) as ServerQuote;
          setAuthWarning(false);
          setServerQuote(data);
        }
      } catch {
        // Ignorar abortos
      } finally {
        setQuoteLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [scene]);

  async function handleSaveProject() {
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/projects/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene, clientName }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveMessage(`Error: ${data.error ?? "No se pudo guardar"}`);
      } else {
        setSaveMessage(`✓ Guardado (ID: ${String(data.projectId).slice(0, 8)})`);
      }
    } catch {
      setSaveMessage("Error de conexión al guardar");
    } finally {
      setSaving(false);
    }
  }

  const localExtrasSummary = useMemo(
    () => calculateExtrasPricing(scene, moduleLed, plinthConfig),
    [scene, moduleLed, plinthConfig]
  );
  const extrasSummary = serverQuote?.extrasBreakdown ?? localExtrasSummary;
  const displayPrice = serverQuote
    ? serverQuote.publicTotalUsd
    : localBom.totalPriceUsd + localExtrasSummary.totalExtrasUsd;

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      {/* Barra Superior */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-5 py-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white">
              DPB • Suite de Carpintería Paramétrica
            </h1>
            <p className="text-xs text-slate-400">{scene.space.name}</p>
          </div>
          <Link
            href="/projects"
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500 hover:text-white"
          >
            Proyectos
          </Link>
          <Link
            href="/catalog"
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-500 hover:text-white"
          >
            Catálogo Privado
          </Link>
          <button
            onClick={() => setScanOpen(true)}
            className="rounded-md border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
          >
            📷 Escanear Plano (IA)
          </button>
          <button
            onClick={() => setMaterialsOpen(true)}
            className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            Materiales ({carpentry?.global_config.fronts.finish.type ?? "FORMICA"})
          </button>
        </div>

        {/* Controles Centrales: Vista + Unidades */}
        <div className="flex items-center gap-3">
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

          <button
            onClick={() => setViewer3dOpen(true)}
            className="rounded-lg border border-sky-500/50 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500 hover:text-slate-950"
          >
            🔍 3D Pantalla Completa
          </button>

          {/* Selector de Unidades: cm / mm */}
          <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-1 text-xs">
            {(["cm", "mm"] as const).map((u) => (
              <button
                key={u}
                onClick={() => setDisplayUnit(u)}
                className={`rounded-md px-2.5 py-1 font-semibold uppercase transition ${
                  displayUnit === u
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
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

        {/* Panel Lateral */}
        <aside className="flex w-84 flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-900 p-4">
          {/* Presupuesto en Vivo */}
          <div className="rounded-xl border border-emerald-500/30 bg-slate-950 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-emerald-400">
                {serverQuote ? "Precio Oficial (BD)" : "Presupuesto Estimado"}
              </span>
              {quoteLoading && (
                <span className="text-[11px] text-slate-400">Calculando...</span>
              )}
            </div>

            <div className="mt-1 text-3xl font-extrabold text-white">
              ${displayPrice.toLocaleString("en-US")} USD
            </div>

            {authWarning && (
              <div className="mt-2 text-xs text-amber-400">
                <Link href="/login" className="underline">
                  Inicia sesión
                </Link>{" "}
                para cotizar con tu catálogo real.
              </div>
            )}

            <div className="mt-3 space-y-1 border-t border-slate-800 pt-2 text-xs text-slate-400">
              <div className="flex justify-between">
                <span>Tableros totales:</span>
                <span className="text-slate-200">
                  {serverQuote?.metrics?.totalBoardM2 ?? localBom.carcassM2 + localBom.frontsM2} m²
                </span>
              </div>
              <div className="flex justify-between">
                <span>Bisagras / Correderas:</span>
                <span className="text-slate-200">
                  {serverQuote?.metrics?.hingesCount ?? localBom.hingesCount} bis. /{" "}
                  {serverQuote?.metrics?.slidesPairs ?? localBom.drawerSlidesPairs} corr.
                </span>
              </div>
            </div>
          </div>

          {/* Espacio y Botones de Crear Módulos */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Pared ({displayUnit})
              </span>
              <input
                type="number"
                step={stepValue}
                value={toDisplay(wallLengthMm)}
                onChange={(e) => updateWallLength(toMm(Number(e.target.value)))}
                className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => addModule("LOWER")}
                className="rounded-lg bg-sky-500/20 border border-sky-500/40 px-2 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/30"
              >
                + Módulo Bajo
              </button>
              <button
                onClick={() => addModule("UPPER")}
                className="rounded-lg bg-indigo-500/20 border border-indigo-500/40 px-2 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/30"
              >
                + Módulo Aéreo
              </button>
            </div>
          </div>

          {/* Alerta de Candados */}
          {validationAlert && (
            <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
              ⚠️ {validationAlert}
            </div>
          )}

          {/* Inspector Editable del Módulo Seleccionado */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Módulo Seleccionado
              </h2>
              {selectedModule && (
                <button
                  onClick={() => removeModule(selectedModule.id)}
                  className="text-xs text-rose-400 hover:text-rose-300"
                >
                  Eliminar
                </button>
              )}
            </div>

            {selectedModule ? (
              <div className="mt-3 space-y-3">
                <div className="text-sm font-bold text-sky-400">
                  {selectedModule.id} ({selectedModule.zone})
                </div>

                {/* Medidas editables en cm o mm */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-500">Ancho ({displayUnit})</label>
                    <input
                      type="number"
                      step={stepValue}
                      value={toDisplay(selectedModule.dimensions.width)}
                      onChange={(e) =>
                        updateModuleDimensions(selectedModule.id, {
                          width: toMm(Number(e.target.value)),
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Alto ({displayUnit})</label>
                    <input
                      type="number"
                      step={stepValue}
                      value={toDisplay(selectedModule.dimensions.height)}
                      onChange={(e) =>
                        updateModuleDimensions(selectedModule.id, {
                          height: toMm(Number(e.target.value)),
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Prof. ({displayUnit})</label>
                    <input
                      type="number"
                      step={stepValue}
                      value={toDisplay(selectedModule.dimensions.depth)}
                      onChange={(e) =>
                        updateModuleDimensions(selectedModule.id, {
                          depth: toMm(Number(e.target.value)),
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                    />
                  </div>
                </div>

                {/* Posición X / Y editable */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-500">Posición X ({displayUnit})</label>
                    <input
                      type="number"
                      step={stepValue}
                      value={toDisplay(selectedModule.position.x)}
                      onChange={(e) =>
                        updateModulePosition(selectedModule.id, {
                          x: toMm(Number(e.target.value)),
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Altura piso Y ({displayUnit})</label>
                    <input
                      type="number"
                      step={stepValue}
                      value={toDisplay(selectedModule.position.y)}
                      onChange={(e) =>
                        updateModulePosition(selectedModule.id, {
                          y: toMm(Number(e.target.value)),
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                    />
                  </div>
                </div>

                {currentFunction !== "FILLER_STRIP" && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs text-slate-400">Función del espacio:</div>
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
                {(currentFunction === "DOORS_WITH_SHELVES" ||
                  currentFunction === "OPEN_SHELVES") && (() => {
                  const sec = selectedModule.sections[0];
                  const shelfCount =
                    sec?.config?.shelf_count ??
                    (currentFunction === "OPEN_SHELVES" ? 2 : 1);
                  const positions =
                    moduleShelfPositions[selectedModule.id] ??
                    Array.from({ length: shelfCount }, (_, i) =>
                      Math.round(((i + 1) * 100) / (shelfCount + 1))
                    );

                  return (
                    <div className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-300">
                          Entrepaños ({shelfCount})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setModuleShelfCount(selectedModule.id, 0)}
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                            title="Quitar todos para objetos grandes"
                          >
                            Vaciar (0)
                          </button>
                          <button
                            onClick={() =>
                              setModuleShelfCount(selectedModule.id, shelfCount - 1)
                            }
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-slate-200 hover:border-sky-500"
                          >
                            −
                          </button>
                          <button
                            onClick={() =>
                              setModuleShelfCount(selectedModule.id, shelfCount + 1)
                            }
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-slate-200 hover:border-sky-500"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {positions.length === 0 ? (
                        <div className="text-[11px] text-slate-500">
                          Espacio libre completo (sin entrepaños).
                        </div>
                      ) : (
                        <div className="space-y-2 pt-1">
                          {positions.map((pct, idx) => {
                            const heightMm = Math.round(
                              (pct / 100) * selectedModule.dimensions.height
                            );
                            return (
                              <div key={idx} className="space-y-0.5">
                                <div className="flex justify-between text-[11px] text-slate-400">
                                  <span>Entrepaño #{idx + 1}</span>
                                  <span className="font-semibold text-sky-300">
                                    a {toDisplay(heightMm)} {displayUnit} del piso
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={8}
                                  max={92}
                                  value={pct}
                                  onChange={(e) =>
                                    updateShelfPosition(
                                      selectedModule.id,
                                      idx,
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full accent-sky-500"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Haz clic en cualquier módulo del 2D o 3D para editarlo.
              </p>
            )}
          </div>

          {/* Guardar Proyecto en Supabase */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Guardar en Base de Datos
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre del cliente"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-sky-500"
            />
            <button
              onClick={handleSaveProject}
              disabled={saving}
              className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar Proyecto en Supabase"}
            </button>
            {saveMessage && <div className="text-xs text-sky-300">{saveMessage}</div>}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() =>
                  downloadQuotePdf({
                    scene,
                    clientName,
                    totalPriceUsd: displayPrice,
                    displayUnit,
                    moduleLed,
                    plinthConfig,
                  })
                }
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 py-2 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                📄 PDF Presupuesto
              </button>
              <button
                onClick={() => downloadCutlistCsv(scene, clientName, moduleLed, plinthConfig)}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 py-2 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                📐 Despiece CSV
              </button>
            </div>
          </div>
        </aside>
      </div>
      <MaterialsModal open={materialsOpen} onClose={() => setMaterialsOpen(false)} />
      <ScanPlanModal open={scanOpen} onClose={() => setScanOpen(false)} />
      <Viewer3DModal
        open={viewer3dOpen}
        onClose={() => setViewer3dOpen(false)}
        displayPrice={displayPrice}
        extrasBreakdown={extrasSummary}
        onOpenMaterials={() => setMaterialsOpen(true)}
      />
    </div>
  );
}
