"use client";

import { useSceneStore } from "@/store/useSceneStore";
import {
  FORMICA_SWATCHES,
  HANDLE_FINISHES,
  HANDLE_STYLES,
} from "@/verticals/carpentry/catalog/visualCatalog";

export default function MaterialsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const scene = useSceneStore((s) => s.scene);
  const updateGlobalConfig = useSceneStore((s) => s.updateGlobalConfig);

  if (!open) return null;
  const g = scene.layers.carpentry?.global_config;
  if (!g) return null;

  const isLaminated = g.fronts.finish.type !== "MELAMINE";
  const isFormica = g.fronts.finish.type === "FORMICA";
  const activeSwatchId = g.fronts.finish.swatch_id ?? "formica_nogal";
  const fullBodyLaminate = Boolean(g.fronts.finish.full_body_laminate);
  const activeHandleStyle = g.handles?.style ?? "BAR";
  const activeHandleFinish = g.handles?.finish ?? "INOX";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Configuración Global de Materiales
            </h2>
            <p className="text-xs text-zinc-400">
              Aplica a toda la cocina y recalcula tableros, fórmica y tiradores en vivo.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4 text-xs">
          {/* 1. Estructura / Cajas */}
          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="font-semibold uppercase tracking-wider text-zinc-300">
              1. Estructura / Cajas Internas
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-zinc-400">Espesor de tablero</label>
                <div className="mt-1 flex gap-2">
                  {([15, 18] as const).map((mm) => (
                    <button
                      key={mm}
                      onClick={() => updateGlobalConfig({ carcassThickness: mm })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                        g.carcass.thickness_mm === mm
                          ? "bg-amber-500 text-zinc-950"
                          : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {mm} mm
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-zinc-400">Material base</label>
                <select
                  value={g.carcass.material_id}
                  onChange={(e) =>
                    updateGlobalConfig({ carcassMaterialId: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white outline-none focus:border-amber-500"
                >
                  <option value="cat_melamina_blanca_15">Melamina Blanca</option>
                  <option value="cat_melamina_color">Melamina de Color</option>
                  <option value="cat_mdf_crudo">MDF Crudo + Laminado</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Frentes y Vistas */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="font-semibold uppercase tracking-wider text-amber-400">
              2. Frentes (Puertas, Gavetas y Vistas)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-zinc-400">Espesor de frentes</label>
                <div className="mt-1 flex gap-2">
                  {([15, 18] as const).map((mm) => (
                    <button
                      key={mm}
                      onClick={() => updateGlobalConfig({ frontsThickness: mm })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                        g.fronts.thickness_mm === mm
                          ? "bg-amber-500 text-zinc-950"
                          : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {mm} mm
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-zinc-400">Acabado / Revestimiento</label>
                <select
                  value={g.fronts.finish.type}
                  onChange={(e) =>
                    updateGlobalConfig({
                      frontsFinishType: e.target.value as "MELAMINE" | "FORMICA" | "VENEER",
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white outline-none focus:border-amber-500"
                >
                  <option value="MELAMINE">Melamina (Lista para corte)</option>
                  <option value="FORMICA">MDF + Fórmica</option>
                  <option value="VENEER">MDF + Chapilla Natural</option>
                </select>
              </div>
            </div>

            {isFormica && (
              <div className="space-y-3 border-t border-zinc-800/80 pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-300">
                    Catálogo de Fórmicas (Mate / Brillante)
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    Reflejo realista en 3D Estudio
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FORMICA_SWATCHES.map((swatch) => {
                    const selected = activeSwatchId === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => updateGlobalConfig({ frontsSwatchId: swatch.id })}
                        className={`flex flex-col items-start gap-1.5 rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? "border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40"
                            : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-600"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span
                            className="h-7 w-7 rounded-full border border-zinc-600/80 shadow-inner"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              swatch.finish === "GLOSS"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {swatch.finish === "GLOSS" ? "Brillante" : "Mate"}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold leading-tight text-zinc-100">
                          {swatch.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Toggle Forrado Integral */}
                <button
                  type="button"
                  onClick={() =>
                    updateGlobalConfig({ fullBodyLaminate: !fullBodyLaminate })
                  }
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    fullBodyLaminate
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">
                      Forrar todo el mueble en este color (Cajas + Frentes)
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      Desactivado mantiene las cajas internas en blanco económico.
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      fullBodyLaminate
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {fullBodyLaminate ? "Integral" : "Solo Frentes"}
                  </span>
                </button>
              </div>
            )}

            {isLaminated && (
              <div className="pt-1">
                <label className="text-zinc-400">
                  Caras forradas (afecta consumo de lámina y pega de contacto):
                </label>
                <div className="mt-1 flex gap-2">
                  {([1, 2] as const).map((faces) => (
                    <button
                      key={faces}
                      onClick={() => updateGlobalConfig({ frontsFaces: faces })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                        g.fronts.finish.faces === faces
                          ? "bg-emerald-500 text-zinc-950"
                          : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {faces === 1 ? "1 Cara (Interior blanco)" : "2 Caras (Doble forro)"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Estilo y Acabado de Tiradores */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="font-semibold uppercase tracking-wider text-emerald-400">
              3. Estilo y Acabado de Tiradores
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {HANDLE_STYLES.map((style) => {
                const selected = activeHandleStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => updateGlobalConfig({ handleStyle: style.id })}
                    className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-semibold transition ${
                      selected
                        ? "border-amber-500 bg-amber-500 text-zinc-950"
                        : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    {style.shortName}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-zinc-400">Acabado:</span>
              {HANDLE_FINISHES.map((finish) => {
                const selected = activeHandleFinish === finish.id;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => updateGlobalConfig({ handleFinish: finish.id })}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-zinc-600"
                      style={{ backgroundColor: finish.hex }}
                    />
                    {finish.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Respaldo */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <div>
              <div className="font-semibold uppercase tracking-wider text-zinc-300">
                4. Respaldo (Fondo trasero)
              </div>
              <div className="text-[11px] text-zinc-500">MDF ranurado o clavado</div>
            </div>
            <div className="flex gap-2">
              {([5, 6] as const).map((mm) => (
                <button
                  key={mm}
                  onClick={() => updateGlobalConfig({ backThickness: mm })}
                  className={`rounded-lg px-4 py-1.5 font-semibold transition ${
                    g.back_panel.thickness_mm === mm
                      ? "bg-amber-500 text-zinc-950"
                      : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  {mm} mm
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-zinc-800 px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-400"
          >
            Aplicar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
