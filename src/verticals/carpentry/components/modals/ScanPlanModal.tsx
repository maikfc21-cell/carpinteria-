"use client";

import { useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import type { CarpentryModule } from "@/verticals/carpentry/schemas/scene.schema";

interface ScanResult {
  inputType: string;
  detectedUnit: string;
  totalWidthDetectedMm: number | null;
  sumLowerMm: number;
  wallLengthMm: number;
  mathCheckPassed: boolean;
  notes: string;
  modules: CarpentryModule[];
  confidenceMap: Record<string, number>;
  rawLabels: { id: string; label: string; confidence: number }[];
}

export default function ScanPlanModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  const loadScannedPlan = useSceneStore((s) => s.loadScannedPlan);
  const displayUnit = useSceneStore((s) => s.displayUnit);

  if (!open) return null;

  const fmt = (mm: number) =>
    displayUnit === "cm" ? `${Number((mm / 10).toFixed(1))} cm` : `${mm} mm`;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setResult(null);
    setError(null);
    if (selected) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleScan() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await fetch("/api/ai/scan-plan", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo analizar la imagen");
      } else {
        setResult(data as ScanResult);
      }
    } catch {
      setError("Error de red al conectar con el motor de IA");
    } finally {
      setLoading(false);
    }
  }

  function handleApplyToWorkspace() {
    if (!result) return;
    loadScannedPlan(
      result.wallLengthMm,
      result.modules,
      result.confidenceMap,
      `Escaneo IA (${result.inputType})`
    );
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Escáner de Planos con IA (Gemini)
            </h2>
            <p className="text-xs text-slate-400">
              Sube un boceto a mano, planta 2D o captura de arquitecto para generar los módulos.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Contenido */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 md:grid-cols-2">
          {/* Columna Izquierda: Carga y Vista Previa */}
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950 p-5 text-center transition hover:border-sky-500">
              <span className="text-xs font-semibold text-sky-400">
                {file ? file.name : "Haz clic para seleccionar foto del plano"}
              </span>
              <span className="mt-1 text-[11px] text-slate-500">
                JPG, PNG o WEBP
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Vista previa del plano"
                className="max-h-64 w-full rounded-xl border border-slate-800 object-contain bg-slate-950"
              />
            )}

            <button
              onClick={handleScan}
              disabled={!file || loading}
              className="w-full rounded-lg bg-sky-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {loading ? "Analizando plano con Gemini..." : "Analizar Plano con IA"}
            </button>

            {error && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
                ⚠️ {error}
              </div>
            )}
          </div>

          {/* Columna Derecha: Resultados y Semáforo */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="font-semibold uppercase tracking-wider text-slate-400">
              Resultado del Análisis
            </div>

            {!result ? (
              <p className="text-slate-500">
                Aquí verás la validación matemática y el semáforo de confianza antes de cargar el mueble al editor 2D/3D.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded bg-slate-800 px-2 py-1 text-[11px]">
                    Vista: <b>{result.inputType}</b>
                  </span>
                  <span
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${
                      result.mathCheckPassed
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {result.mathCheckPassed
                      ? "✓ Suma matemática cuadrada"
                      : "⚠ Revisar suma total"}
                  </span>
                </div>

                <div className="rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-300">
                  <div>Suma bajos: <b>{fmt(result.sumLowerMm)}</b></div>
                  {result.totalWidthDetectedMm && (
                    <div>Cota total leída: <b>{fmt(result.totalWidthDetectedMm)}</b></div>
                  )}
                  <div className="mt-1 text-slate-400">{result.notes}</div>
                </div>

                {/* Lista de módulos con semáforo */}
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {result.modules.map((mod) => {
                    const conf = result.confidenceMap[mod.id] ?? 0.7;
                    const label =
                      result.rawLabels.find((r) => r.id === mod.id)?.label ?? mod.id;
                    const badgeColor =
                      conf >= 0.85
                        ? "bg-emerald-500/20 text-emerald-300"
                        : conf >= 0.6
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-rose-500/20 text-rose-300";

                    return (
                      <div
                        key={mod.id}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {label} ({mod.zone})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {fmt(mod.dimensions.width)} × {fmt(mod.dimensions.height)} •{" "}
                            {mod.sections[0]?.function}
                          </div>
                        </div>
                        <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${badgeColor}`}>
                          {Math.round(conf * 100)}%
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={handleApplyToWorkspace}
                  className="w-full rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Cargar {result.modules.length} módulos al Editor 2D/3D →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
