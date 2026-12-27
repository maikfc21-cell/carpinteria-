"use client";

import { Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import { useSceneStore } from "@/store/useSceneStore";

const SCALE = 0.22; // 1 mm = 0.22 px
const PADDING_X = 40;
const FLOOR_Y = 480;

export default function CarpentryEditor2D() {
  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectModule = useSceneStore((s) => s.selectModule);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-slate-950 p-4">
      <div className="mb-2 flex w-full max-w-[660px] items-center justify-between text-xs text-slate-400">
        <span>Alzado Frontal 2D (Escala en mm)</span>
        <span>Haz clic en un módulo para editarlo</span>
      </div>

      <Stage
        width={660}
        height={520}
        className="rounded-xl border border-slate-800 bg-slate-900 shadow-inner"
      >
        <Layer>
          {/* Línea de piso */}
          <Line
            points={[20, FLOOR_Y, 640, FLOOR_Y]}
            stroke="#475569"
            strokeWidth={2}
          />

          {carpentry.modules.map((mod) => {
            const x = PADDING_X + mod.position.x * SCALE;
            const w = mod.dimensions.width * SCALE;
            const h = mod.dimensions.height * SCALE;
            const y = FLOOR_Y - (mod.position.y + mod.dimensions.height) * SCALE;
            const isSelected = mod.id === selectedModuleId;
            const section = mod.sections[0];
            const fn = section?.function ?? "DOORS_WITH_SHELVES";

            return (
              <Group
                key={mod.id}
                x={x}
                y={y}
                onClick={() => selectModule(mod.id)}
                onTap={() => selectModule(mod.id)}
              >
                {/* Cuerpo del módulo */}
                <Rect
                  width={w}
                  height={h}
                  fill={
                    fn === "FILLER_STRIP"
                      ? "#334155"
                      : fn === "OPEN_SHELVES"
                      ? "#1e293b"
                      : "#785134"
                  }
                  stroke={isSelected ? "#38bdf8" : "#cbd5e1"}
                  strokeWidth={isSelected ? 3 : 1}
                  cornerRadius={2}
                />

                {/* Simbología: Gavetas */}
                {fn === "DRAWERS" &&
                  Array.from({ length: section?.config?.count ?? 3 }).map((_, idx, arr) => {
                    const rowH = h / arr.length;
                    const rowY = idx * rowH;
                    return (
                      <Group key={idx}>
                        <Line
                          points={[0, rowY, w, rowY]}
                          stroke="#e2e8f0"
                          strokeWidth={1}
                        />
                        <Line
                          points={[w * 0.35, rowY + rowH / 2, w * 0.65, rowY + rowH / 2]}
                          stroke="#f8fafc"
                          strokeWidth={2}
                        />
                      </Group>
                    );
                  })}

                {/* Simbología: Puertas */}
                {fn === "DOORS_WITH_SHELVES" && (
                  <>
                    {(section?.config?.door_count ?? 2) === 2 && (
                      <Line
                        points={[w / 2, 0, w / 2, h]}
                        stroke="#e2e8f0"
                        strokeWidth={1.5}
                      />
                    )}
                    <Line
                      points={[6, 6, w / 2 - 4, h / 2, 6, h - 6]}
                      stroke="#cbd5e1"
                      strokeWidth={1}
                      dash={[4, 4]}
                    />
                  </>
                )}

                {/* Simbología: Solo Entrepaños */}
                {fn === "OPEN_SHELVES" &&
                  Array.from({ length: section?.config?.shelf_count ?? 2 }).map((_, idx, arr) => {
                    const shelfY = ((idx + 1) * h) / (arr.length + 1);
                    return (
                      <Line
                        key={idx}
                        points={[4, shelfY, w - 4, shelfY]}
                        stroke="#94a3b8"
                        strokeWidth={2}
                      />
                    );
                  })}

                {/* Etiqueta de cota */}
                {w > 30 && (
                  <Text
                    text={`${mod.dimensions.width} mm`}
                    y={-18}
                    width={w}
                    align="center"
                    fontSize={11}
                    fill={isSelected ? "#38bdf8" : "#94a3b8"}
                  />
                )}
              </Group>
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
}
