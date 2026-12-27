"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

interface ServerQuote {
  totalPriceUsd: number;
  qualityTier: string;
  metrics?: {
    totalBoardM2: number;
    hingesCount: number;
    slidesPairs: number;
  };
}

export default function WorkspacePage() {
  const [viewMode, setViewMode] = useState<"2D" | "3D" | "SPLIT">("SPLIT");
  const [clientName, setClientName] = useState("Cliente Piloto");
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [authWarning, setAuthWarning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const validationAlert = useSceneStore((s) => s.validationAlert);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const updateModuleFunction = useSceneStore((s) => s.updateModuleFunction);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const currentFunction = selectedModule?.sections[0]?.function;

  // Fallback local instantáneo mientras responde el servidor
  const localBom = useMemo(() => calculateLiveBom(scene), [scene]);

  // Recálculo oficial en servidor (Caja Negra) con debounce de 300 ms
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
        // Ignorar abortos al cambiar rápido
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

  const displayPrice = serverQuote ? serverQuote.totalPriceUsd : localBom.totalPriceUsd;

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      {/* Barra Superior */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-5 py-3">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white">
              DPB • Suite de Carpintería Paramétrica
            </h1>
            <p className="text-xs text-slate-400">{scene.space.name} • v1 Borrador</p>
          </div>
          <Link
            href="/catalog"
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-500 hover:text-white"
          >
            Catálogo Privado
          </Link>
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

        {/* Panel Lateral: Presupuesto + Guardar + Inspector */}
        <aside className="flex w-80 flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-900 p-4">
          {/* Presupuesto en Vivo (Conectado a Supabase) */}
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
                para cotizar con tu catálogo real de Supabase.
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
            {saveMessage && (
              <div className="text-xs text-sky-300">{saveMessage}</div>
            )}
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
