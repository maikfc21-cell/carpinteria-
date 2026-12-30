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
import type { SectionFunction } from "@/verticals/carpentry/schemas/scene.schema";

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
  const [viewer3dTab, setViewer3dTab] = useState<"LED" | "SHELVES" | "PLINTH">("SHELVES");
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
  const [shareCopied, setShareCopied] = useState(false);
  const [approvedBasePrice, setApprovedBasePrice] = useState<number | null>(null);
  const [changeOrderActive, setChangeOrderActive] = useState(false);

  const scene = useSceneStore((s) => s.scene);
  const activeProject = useSceneStore((s) => s.activeProject);
  const setActiveProject = useSceneStore((s) => s.setActiveProject);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const validationAlert = useSceneStore((s) => s.validationAlert);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);

  const setDisplayUnit = useSceneStore((s) => s.setDisplayUnit);
  const selectModule = useSceneStore((s) => s.selectModule);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const updateWallLength = useSceneStore((s) => s.updateWallLength);
  const addModule = useSceneStore((s) => s.addModule);
  const removeModule = useSceneStore((s) => s.removeModule);
  const updateModuleDimensions = useSceneStore((s) => s.updateModuleDimensions);
  const updateModulePosition = useSceneStore((s) => s.updateModulePosition);
  const updateModuleFunction = useSceneStore((s) => s.updateModuleFunction);
  const toggleDoorsOpen = useSceneStore((s) => s.toggleDoorsOpen);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);
  const updatePlinthConfig = useSceneStore((s) => s.updatePlinthConfig);
  const setModuleShelfCount = useSceneStore((s) => s.setModuleShelfCount);
  const updateShelfPosition = useSceneStore((s) => s.updateShelfPosition);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const currentFunction = selectedModule?.sections[0]?.function;
  const selectedLedCount = selectedModule ? (moduleLed[selectedModule.id]?.length ?? 0) : 0;
  const wallLengthMm = scene.space.walls[0]?.length ?? 2600;
  const finishType = carpentry?.global_config.fronts.finish.type ?? "FORMICA";

  // Conversión limpia mm <-> cm para los inputs
  const toDisplay = (mm: number) =>
    displayUnit === "cm" ? Number((mm / 10).toFixed(1)) : Math.round(mm);
  const toMm = (val: number) => (displayUnit === "cm" ? val * 10 : val);
  const stepValue = displayUnit === "cm" ? 0.5 : 5;

  const isProjectLocked = Boolean(activeProject?.isLocked);
  const isReadOnlyLocked = isProjectLocked && !changeOrderActive;
  const activeProjectKey = `${activeProject?.projectId ?? ""}:${activeProject?.versionNumber ?? ""}:${activeProject?.isLocked ? "1" : "0"}`;

  useEffect(() => {
    setApprovedBasePrice(null);
    setChangeOrderActive(false);
  }, [activeProjectKey]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (viewer3dOpen || scanOpen || materialsOpen || isReadOnlyLocked) return;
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
  }, [
    selectedModule,
    wallLengthMm,
    scene.space.ceiling_height,
    viewer3dOpen,
    scanOpen,
    materialsOpen,
    isReadOnlyLocked,
    updateModulePosition,
    selectModule,
  ]);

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
        body: JSON.stringify({
          scene,
          clientName,
          projectId: activeProject?.projectId ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveMessage(`Error: ${data.error ?? "No se pudo guardar"}`);
      } else {
        setActiveProject({
          projectId: String(data.projectId),
          shareToken: data.shareToken ? String(data.shareToken) : null,
          status: activeProject?.status ?? "DRAFT",
          versionNumber: Number(data.versionNumber ?? 1),
          isLocked: Boolean(data.isLocked ?? false),
          approvedAt: null,
          approvedByName: null,
        });
        setSaveMessage(`✓ Guardado (${String(data.projectId).slice(0, 8)})`);
      }
    } catch {
      setSaveMessage("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyShareLink() {
    if (!activeProject?.shareToken) return;
    const shareUrl = `${window.location.origin}/share/${activeProject.shareToken}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setSaveMessage("Error: no se pudo copiar el enlace");
    }
  }

  function handleStartChangeOrder() {
    setApprovedBasePrice(displayPrice);
    setChangeOrderActive(true);
  }

  function handleQuickAdd(
    zone: "LOWER" | "UPPER",
    fn: SectionFunction,
    options?: { count?: number; widthMm?: number }
  ) {
    addModule(zone);
    const newId = useSceneStore.getState().selectedModuleId;
    if (!newId) return;
    if (options?.widthMm) {
      updateModuleDimensions(newId, { width: options.widthMm });
    }
    if (fn !== "DOORS_WITH_SHELVES") {
      updateModuleFunction(newId, fn, options?.count);
    }
  }

  function openViewer3D(tab: "LED" | "SHELVES" | "PLINTH" = "SHELVES") {
    setViewer3dTab(tab);
    setViewer3dOpen(true);
  }

  const localExtrasSummary = useMemo(
    () => calculateExtrasPricing(scene, moduleLed, plinthConfig),
    [scene, moduleLed, plinthConfig]
  );
  const extrasSummary = serverQuote?.extrasBreakdown ?? localExtrasSummary;
  const displayPrice = serverQuote
    ? serverQuote.publicTotalUsd
    : localBom.totalPriceUsd + localExtrasSummary.totalExtrasUsd;
  const changeOrderDelta =
    approvedBasePrice !== null ? displayPrice - approvedBasePrice : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Topbar compacta */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/90 px-4">
        {/* Izquierda: Identidad + Nombre editable */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-zinc-950 shadow-sm">
              DP
            </span>
            <span className="text-sm font-bold tracking-tight text-zinc-100">
              DPB Studio
            </span>
          </div>
          <span className="h-5 w-px shrink-0 bg-zinc-800" />
          <div className="flex min-w-0 flex-col">
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre del cliente..."
              aria-label="Nombre del cliente"
              className="w-44 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs font-medium text-zinc-200 outline-none transition hover:border-zinc-700 hover:bg-zinc-950/60 focus:border-amber-500/70 focus:bg-zinc-950"
            />
            <span className="truncate px-1.5 text-[10px] text-zinc-500">
              {scene.space.name}
            </span>
          </div>
        </div>

        {/* Centro: Segmented control Vista + Toggle Unidades */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            {(
              [
                { id: "2D", label: "2D" },
                { id: "3D", label: "3D" },
                { id: "SPLIT", label: "Dividido" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setViewMode(item.id)}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  viewMode === item.id
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            {(["cm", "mm"] as const).map((u) => (
              <button
                key={u}
                onClick={() => setDisplayUnit(u)}
                className={`rounded-md px-2.5 py-1 font-semibold uppercase transition ${
                  displayUnit === u
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Derecha: Acciones principales */}
        <div className="flex shrink-0 items-center gap-2">
          {saveMessage && (
            <span
              className={`max-w-36 truncate rounded-md border px-2 py-1 text-[11px] font-medium ${
                saveMessage.startsWith("Error")
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              }`}
              title={saveMessage}
            >
              {saveMessage}
            </span>
          )}
          <button
            onClick={() => setScanOpen(true)}
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300"
          >
            ✨ Escanear IA
          </button>
          <Link
            href="/projects"
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
          >
            📁 Proyectos
          </Link>
          <Link
            href="/catalog"
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
          >
            ⚙️ Catálogo
          </Link>
          <button
            onClick={handleCopyShareLink}
            disabled={!activeProject?.shareToken}
            title={
              activeProject?.shareToken
                ? "Copiar enlace compartido para el cliente"
                : "Guarda el proyecto para generar un enlace compartido"
            }
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
              shareCopied
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700/80 bg-zinc-950 text-zinc-200 hover:border-amber-500/60 hover:text-amber-300"
            }`}
          >
            {shareCopied ? "✓ Enlace copiado" : "🔗 Compartir"}
          </button>
          <button
            onClick={handleSaveProject}
            disabled={saving || isReadOnlyLocked}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Guardando..." : "💾 Guardar"}
          </button>
        </div>
      </header>

      {/* Cuerpo de 3 columnas */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar Izquierda */}
        <aside
          className={`flex w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r border-zinc-800 bg-zinc-900/60 p-3 ${
            isReadOnlyLocked ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {/* Sección: Pared y Rodapié */}
          <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Pared y Rodapié
            </h2>

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="wall-length-input"
                className="text-xs text-zinc-300"
              >
                Largo ({displayUnit})
              </label>
              <input
                id="wall-length-input"
                type="number"
                step={stepValue}
                value={toDisplay(wallLengthMm)}
                onChange={(e) => updateWallLength(toMm(Number(e.target.value)))}
                className="w-24 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-zinc-100 outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
              <button
                onClick={() => updatePlinthConfig({ enabled: !plinthConfig.enabled })}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  plinthConfig.enabled
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span>🪵 Rodapié</span>
                <span className="text-[10px] font-bold uppercase">
                  {plinthConfig.enabled ? "Activo" : "Off"}
                </span>
              </button>

              {plinthConfig.enabled && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["PINO", "CEDRO"] as const).map((wood) => (
                      <button
                        key={wood}
                        onClick={() => updatePlinthConfig({ wood })}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          plinthConfig.wood === wood
                            ? "border-amber-500/70 bg-amber-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {wood === "PINO" ? "Pino" : "Cedro"}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() =>
                      updatePlinthConfig({
                        laminatedWithFormica: !plinthConfig.laminatedWithFormica,
                      })
                    }
                    className={`w-full rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      plinthConfig.laminatedWithFormica
                        ? "border-zinc-600 bg-zinc-800 text-zinc-100"
                        : "border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {plinthConfig.laminatedWithFormica
                      ? "✓ Forrado en Fórmica"
                      : "Madera vista (sin Fórmica)"}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Sección: Librería de Módulos */}
          <section className="space-y-2.5">
            <h2 className="px-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Librería de Módulos
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleQuickAdd("LOWER", "DOORS_WITH_SHELVES")}
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">🚪</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Base Puertas
                </span>
              </button>

              <button
                onClick={() => handleQuickAdd("LOWER", "DRAWERS", { count: 3 })}
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">🗄️</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Base Gavetas
                </span>
              </button>

              <button
                onClick={() => handleQuickAdd("UPPER", "DOORS_WITH_SHELVES")}
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">⬆️</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Aéreo
                </span>
              </button>

              <button
                onClick={() => handleQuickAdd("UPPER", "OPEN_SHELVES", { count: 2 })}
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">📚</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Entrepaños
                </span>
              </button>

              <button
                onClick={() =>
                  handleQuickAdd("LOWER", "FILLER_STRIP", { widthMm: 50 })
                }
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">📏</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Regleta
                </span>
              </button>

              <button
                onClick={() => handleQuickAdd("LOWER", "APPLIANCE_SPACE")}
                className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
              >
                <span className="text-base leading-none">🔥</span>
                <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                  + Electrodom.
                </span>
              </button>
            </div>
          </section>

          <div className="mt-auto rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-2.5 text-[10px] leading-relaxed text-zinc-500">
            <div className="font-semibold text-zinc-400">Consejo CAD</div>
            Arrastra módulos en 2D con imán automático o haz clic en 3D para editar entrepaños y LED.
          </div>
        </aside>

        {/* Lienzo Central */}
        <main className="relative flex flex-1 min-w-0 flex-col bg-zinc-950">
          {isProjectLocked && !changeOrderActive && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs">
              <span className="font-semibold text-emerald-300">
                🔒 Diseño Aprobado — Presupuesto base congelado: $
                {displayPrice.toLocaleString("en-US")} USD
              </span>
              <button
                onClick={handleStartChangeOrder}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-bold text-zinc-950 transition hover:bg-amber-400"
              >
                + Crear Orden de Cambio
              </button>
            </div>
          )}
          <div className="flex flex-1 min-h-0 w-full overflow-hidden">
            {(viewMode === "2D" || viewMode === "SPLIT") && (
              <div
                className={
                  viewMode === "SPLIT"
                    ? "h-full w-1/2 min-w-0 border-r border-zinc-800"
                    : "h-full w-full min-w-0"
                }
              >
                <CarpentryEditor2D />
              </div>
            )}
            {(viewMode === "3D" || viewMode === "SPLIT") && (
              <div
                className={
                  viewMode === "SPLIT"
                    ? "h-full w-1/2 min-w-0"
                    : "h-full w-full min-w-0"
                }
              >
                <CarpentryViewer3D />
              </div>
            )}
          </div>

          {/* Dock flotante inferior centrado */}
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/90 px-3 py-1.5 shadow-2xl backdrop-blur">
            <button
              onClick={() => openViewer3D("SHELVES")}
              className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-800 hover:text-amber-300"
            >
              🔍 3D Pantalla Completa
            </button>
            <span className="h-4 w-px bg-zinc-700/80" />
            <button
              onClick={() => setMaterialsOpen(true)}
              className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/15"
            >
              🎨 Materiales
              <span className="ml-1.5 hidden text-[10px] font-medium text-zinc-400 sm:inline">
                ({finishType})
              </span>
            </button>
            <span className="h-4 w-px bg-zinc-700/80" />
            <button
              onClick={toggleDoorsOpen}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                doorsOpen
                  ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  : "text-zinc-200 hover:bg-zinc-800"
              }`}
            >
              {doorsOpen ? "🚪 Cerrar Puertas" : "🚪 Abrir Puertas"}
            </button>
          </div>
        </main>

        {/* Inspector Derecho */}
        <aside className="flex w-80 shrink-0 flex-col min-h-0 border-l border-zinc-800 bg-zinc-900/80">
          {/* Zona superior scrollable: Propiedades */}
          <div
            className={`flex-1 space-y-4 overflow-y-auto p-4 ${
              isReadOnlyLocked ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {validationAlert && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
                ⚠️ {validationAlert}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Inspector
              </h2>
              {selectedModule && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openViewer3D("LED")}
                    className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    💡 LED{selectedLedCount > 0 ? ` (${selectedLedCount})` : ""}
                  </button>
                  <button
                    onClick={() => removeModule(selectedModule.id)}
                    className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </div>

            {selectedModule ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2">
                  <div>
                    <div className="text-xs font-bold text-zinc-100">
                      {selectedModule.id}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Zona {selectedModule.zone}
                    </div>
                  </div>
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    {toDisplay(selectedModule.dimensions.width)} ×{" "}
                    {toDisplay(selectedModule.dimensions.height)} {displayUnit}
                  </span>
                </div>

                {/* Dimensiones */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Dimensiones ({displayUnit})
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-500">Ancho</label>
                      <input
                        type="number"
                        step={stepValue}
                        value={toDisplay(selectedModule.dimensions.width)}
                        onChange={(e) =>
                          updateModuleDimensions(selectedModule.id, {
                            width: toMm(Number(e.target.value)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Alto</label>
                      <input
                        type="number"
                        step={stepValue}
                        value={toDisplay(selectedModule.dimensions.height)}
                        onChange={(e) =>
                          updateModuleDimensions(selectedModule.id, {
                            height: toMm(Number(e.target.value)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Prof.</label>
                      <input
                        type="number"
                        step={stepValue}
                        value={toDisplay(selectedModule.dimensions.depth)}
                        onChange={(e) =>
                          updateModuleDimensions(selectedModule.id, {
                            depth: toMm(Number(e.target.value)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Posición X / Y */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Posición ({displayUnit})
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-500">Eje X</label>
                      <input
                        type="number"
                        step={stepValue}
                        value={toDisplay(selectedModule.position.x)}
                        onChange={(e) =>
                          updateModulePosition(selectedModule.id, {
                            x: toMm(Number(e.target.value)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Altura piso Y</label>
                      <input
                        type="number"
                        step={stepValue}
                        value={toDisplay(selectedModule.position.y)}
                        onChange={(e) =>
                          updateModulePosition(selectedModule.id, {
                            y: toMm(Number(e.target.value)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Función del espacio */}
                {currentFunction !== "FILLER_STRIP" && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-zinc-400">
                      Función del espacio
                    </div>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DOORS_WITH_SHELVES")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DOORS_WITH_SHELVES"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Puertas con Bisagras + Entrepaño
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DRAWERS", 3)
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DRAWERS"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Gavetas (3 cajones)
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "OPEN_SHELVES", 2)
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "OPEN_SHELVES"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Solo Entrepaños Abiertos
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "APPLIANCE_SPACE")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "APPLIANCE_SPACE"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Espacio para Electrodoméstico
                    </button>
                  </div>
                )}

                {/* Entrepaños */}
                {(currentFunction === "DOORS_WITH_SHELVES" ||
                  currentFunction === "OPEN_SHELVES") &&
                  (() => {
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
                      <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-300">
                            Entrepaños ({shelfCount})
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setModuleShelfCount(selectedModule.id, 0)}
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                              title="Quitar todos para objetos grandes"
                            >
                              Vaciar (0)
                            </button>
                            <button
                              onClick={() =>
                                setModuleShelfCount(selectedModule.id, shelfCount - 1)
                              }
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:border-amber-500"
                            >
                              −
                            </button>
                            <button
                              onClick={() =>
                                setModuleShelfCount(selectedModule.id, shelfCount + 1)
                              }
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:border-amber-500"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {positions.length === 0 ? (
                          <div className="text-[11px] text-zinc-500">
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
                                  <div className="flex justify-between text-[11px] text-zinc-400">
                                    <span>Entrepaño #{idx + 1}</span>
                                    <span className="font-semibold text-amber-300">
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
                                    className="w-full accent-amber-500"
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
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-8 text-center">
                <span className="text-2xl opacity-70">🎯</span>
                <p className="mt-2 text-xs font-medium text-zinc-300">
                  Ningún módulo seleccionado
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Haz clic en un módulo del lienzo 2D o 3D para editar sus medidas, función y extras.
                </p>

                <div className="mt-5 w-full space-y-1.5 border-t border-zinc-800/80 pt-3 text-left text-[11px] text-zinc-400">
                  <div className="flex items-center justify-between">
                    <span>Mover 1 cm</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      ↑ ↓ ← →
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Mover 5 cm</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      Shift + ↑↓←→
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Deseleccionar</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      Esc
                    </kbd>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Zona inferior fija: Tarjeta Financiera Oficial */}
          <div className="shrink-0 space-y-3 border-t border-zinc-800 bg-zinc-950/90 p-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  {serverQuote ? "Precio Oficial (BD)" : "Presupuesto Estimado"}
                </span>
                {quoteLoading && (
                  <span className="text-[10px] text-zinc-500">Calculando...</span>
                )}
              </div>

              <div className="text-3xl font-extrabold tracking-tight text-white">
                ${displayPrice.toLocaleString("en-US")}
                <span className="ml-1.5 text-xs font-semibold text-zinc-400">USD</span>
              </div>

              {changeOrderDelta !== null && (
                <div
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    changeOrderDelta > 0
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      : changeOrderDelta < 0
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  <span>Orden de Cambio:</span>
                  <span>
                    {changeOrderDelta > 0 ? "+" : changeOrderDelta < 0 ? "-" : ""}$
                    {Math.abs(changeOrderDelta).toLocaleString("en-US")} USD
                  </span>
                </div>
              )}

              {authWarning && (
                <div className="text-[11px] text-amber-400">
                  <Link href="/login" className="underline hover:text-amber-300">
                    Inicia sesión
                  </Link>{" "}
                  para cotizar con tu catálogo real.
                </div>
              )}

              {extrasSummary.totalExtrasUsd > 0 && (
                <div className="space-y-0.5 rounded-lg border border-zinc-800/80 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] text-zinc-400">
                  {extrasSummary.led.totalUsd > 0 && (
                    <div className="flex justify-between">
                      <span>LED ({extrasSummary.led.linearMeters} ml)</span>
                      <span className="font-medium text-amber-300">
                        +${extrasSummary.led.totalUsd} USD
                      </span>
                    </div>
                  )}
                  {extrasSummary.plinth.totalUsd > 0 && (
                    <div className="flex justify-between">
                      <span>Rodapié ({extrasSummary.plinth.linearMeters} ml)</span>
                      <span className="font-medium text-amber-300">
                        +${extrasSummary.plinth.totalUsd} USD
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between pt-0.5 text-[10px] text-zinc-500">
                <span>
                  {serverQuote?.metrics?.totalBoardM2 ??
                    localBom.carcassM2 + localBom.frontsM2}{" "}
                  m² tableros
                </span>
                <span>
                  {serverQuote?.metrics?.hingesCount ?? localBom.hingesCount} bis. ·{" "}
                  {serverQuote?.metrics?.slidesPairs ?? localBom.drawerSlidesPairs} corr.
                </span>
              </div>
            </div>

            {/* Conmutador Calidad */}
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1 text-xs">
              <button
                onClick={() => setQualityTier("STANDARD")}
                disabled={isReadOnlyLocked}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "STANDARD"
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Estándar
              </button>
              <button
                onClick={() => setQualityTier("PREMIUM")}
                disabled={isReadOnlyLocked}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "PREMIUM"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                ★ Premium
              </button>
            </div>

            {/* Exportación PDF y CSV */}
            <div className="grid grid-cols-2 gap-2">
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
                className="rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-xs font-semibold text-zinc-100 transition hover:border-amber-500/60 hover:text-amber-300"
              >
                📄 PDF
              </button>
              <button
                onClick={() =>
                  downloadCutlistCsv(scene, clientName, moduleLed, plinthConfig)
                }
                className="rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-xs font-semibold text-zinc-100 transition hover:border-emerald-500/60 hover:text-emerald-300"
              >
                📐 CSV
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
        initialTab={viewer3dTab}
      />
    </div>
  );
}
