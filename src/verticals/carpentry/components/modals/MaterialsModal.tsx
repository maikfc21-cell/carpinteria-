"use client";

import { useSceneStore } from "@/store/useSceneStore";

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Configuración Global de Materiales
            </h2>
            <p className="text-xs text-slate-400">
              Aplica a toda la cocina y recalcula tableros, pega y laminado en vivo.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-5 text-xs">
          {/* 1. Estructura / Cajas */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="font-semibold uppercase tracking-wider text-sky-400">
              1. Estructura / Cajas Internas
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Espesor de tablero</label>
                <div className="mt-1 flex gap-2">
                  {([15, 18] as const).map((mm) => (
                    <button
                      key={mm}
                      onClick={() => updateGlobalConfig({ carcassThickness: mm })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        g.carcass.thickness_mm === mm
                          ? "bg-sky-500 text-slate-950"
                          : "border border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {mm} mm
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-slate-400">Material base</label>
                <select
                  value={g.carcass.material_id}
                  onChange={(e) =>
                    updateGlobalConfig({ carcassMaterialId: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                >
                  <option value="cat_melamina_blanca_15">Melamina Blanca</option>
                  <option value="cat_melamina_color">Melamina de Color</option>
                  <option value="cat_mdf_crudo">MDF Crudo + Laminado</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Frentes y Vistas */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="font-semibold uppercase tracking-wider text-amber-400">
              2. Frentes (Puertas, Gavetas y Vistas)
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Espesor de frentes</label>
                <div className="mt-1 flex gap-2">
                  {([15, 18] as const).map((mm) => (
                    <button
                      key={mm}
                      onClick={() => updateGlobalConfig({ frontsThickness: mm })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        g.fronts.thickness_mm === mm
                          ? "bg-amber-500 text-slate-950"
                          : "border border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {mm} mm
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-400">Acabado / Revestimiento</label>
                <select
                  value={g.fronts.finish.type}
                  onChange={(e) =>
                    updateGlobalConfig({
                      frontsFinishType: e.target.value as "MELAMINE" | "FORMICA" | "VENEER",
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                >
                  <option value="MELAMINE">Melamina (Lista para corte)</option>
                  <option value="FORMICA">MDF + Fórmica</option>
                  <option value="VENEER">MDF + Chapilla Natural</option>
                </select>
              </div>
            </div>

            {isLaminated && (
              <div className="pt-1">
                <label className="text-slate-400">
                  Caras forradas (afecta consumo de lámina y pega de contacto):
                </label>
                <div className="mt-1 flex gap-2">
                  {([1, 2] as const).map((faces) => (
                    <button
                      key={faces}
                      onClick={() => updateGlobalConfig({ frontsFaces: faces })}
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        g.fronts.finish.faces === faces
                          ? "bg-emerald-500 text-slate-950"
                          : "border border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {faces === 1 ? "1 Cara (Interior blanco)" : "2 Caras (Doble forro)"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Respaldo */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div>
              <div className="font-semibold uppercase tracking-wider text-slate-300">
                3. Respaldo (Fondo trasero)
              </div>
              <div className="text-[11px] text-slate-500">MDF ranurado o clavado</div>
            </div>
            <div className="flex gap-2">
              {([5, 6] as const).map((mm) => (
                <button
                  key={mm}
                  onClick={() => updateGlobalConfig({ backThickness: mm })}
                  className={`rounded-lg px-4 py-1.5 font-semibold ${
                    g.back_panel.thickness_mm === mm
                      ? "bg-indigo-500 text-white"
                      : "border border-slate-700 bg-slate-900 text-slate-300"
                  }`}
                >
                  {mm} mm
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            Aplicar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
