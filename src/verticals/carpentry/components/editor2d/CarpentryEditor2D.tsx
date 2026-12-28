"use client";

import { Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import { useSceneStore } from "@/store/useSceneStore";

const SCALE = 0.2; // 1 mm = 0.2 px
const PADDING_X = 35;
const FLOOR_Y = 480;
const SNAP_THRESHOLD_MM = 20; // Imán de 2 cm contra vecinos
const GRID_STEP_MM = 10; // Cuadrícula de 1 cm

function formatUnit(mm: number, unit: "cm" | "mm") {
  if (unit === "cm") {
    const cm = Number((mm / 10).toFixed(1));
    return `${cm} cm`;
  }
  return `${Math.round(mm)} mm`;
}

export default function CarpentryEditor2D() {
  const scene = useSceneStore((s) => s.scene);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const moduleConfidence = useSceneStore((s) => s.moduleConfidence);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const selectModule = useSceneStore((s) => s.selectModule);
  const updateModulePosition = useSceneStore((s) => s.updateModulePosition);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  const wallLengthMm = scene.space.walls[0]?.length ?? 2600;
  const wallWidthPx = wallLengthMm * SCALE;

  function snapXWithMagnet(
    modId: string,
    zone: string,
    widthMm: number,
    rawMm: number
  ): number {
    const clamped = Math.max(0, Math.min(wallLengthMm - widthMm, rawMm));
    const neighbors = carpentry!.modules.filter(
      (m) => m.id !== modId && m.zone === zone
    );

    // 1. Imán contra bordes de módulos vecinos de la misma zona
    for (const n of neighbors) {
      const rightEdge = n.position.x + n.dimensions.width;
      const leftEdge = n.position.x - widthMm;

      if (Math.abs(clamped - rightEdge) <= SNAP_THRESHOLD_MM) {
        return Math.max(0, Math.min(wallLengthMm - widthMm, rightEdge));
      }
      if (Math.abs(clamped - leftEdge) <= SNAP_THRESHOLD_MM) {
        return Math.max(0, Math.min(wallLengthMm - widthMm, leftEdge));
      }
    }

    // 2. Si no hay vecino cerca, redondear a cuadrícula de 1 cm (10 mm)
    return Math.round(clamped / GRID_STEP_MM) * GRID_STEP_MM;
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-slate-950 p-4">
      <div className="mb-2 flex w-full max-w-[700px] items-center justify-between text-xs text-slate-400">
        <span>
          Alzado Frontal 2D • Pared: {formatUnit(wallLengthMm, displayUnit)}
        </span>
        <span>Arrastra ←/→ con imán • Flechas ↑↓←→ (Shift = 5 cm)</span>
      </div>

      <Stage
        width={Math.max(700, wallWidthPx + PADDING_X * 2)}
        height={520}
        className="rounded-xl border border-slate-800 bg-slate-900 shadow-inner"
      >
        <Layer>
          {/* Contorno de la pared */}
          <Rect
            x={PADDING_X}
            y={FLOOR_Y - 2400 * SCALE}
            width={wallWidthPx}
            height={2400 * SCALE}
            stroke="#334155"
            strokeWidth={1}
            dash={[6, 4]}
          />

          {/* Línea de piso */}
          <Line
            points={[15, FLOOR_Y, Math.max(685, wallWidthPx + PADDING_X + 20), FLOOR_Y]}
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
                draggable
                dragBoundFunc={(pos) => {
                  const minX = PADDING_X;
                  const maxX = PADDING_X + Math.max(0, wallLengthMm - mod.dimensions.width) * SCALE;
                  return {
                    x: Math.max(minX, Math.min(maxX, pos.x)),
                    y, // Bloquea el eje Y al arrastrar (se sube/baja con ↑/↓)
                  };
                }}
                onDragStart={() => selectModule(mod.id)}
                onDragEnd={(e) => {
                  const rawMm = (e.target.x() - PADDING_X) / SCALE;
                  const snappedMm = snapXWithMagnet(
                    mod.id,
                    mod.zone,
                    mod.dimensions.width,
                    rawMm
                  );
                  e.target.x(PADDING_X + snappedMm * SCALE);
                  updateModulePosition(mod.id, { x: snappedMm });
                }}
                onClick={() => selectModule(mod.id)}
                onTap={() => selectModule(mod.id)}
              >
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
                  stroke={
                    isSelected
                      ? "#38bdf8"
                      : moduleConfidence[mod.id] !== undefined
                      ? (moduleConfidence[mod.id] ?? 1) >= 0.85
                        ? "#22c55e"
                        : (moduleConfidence[mod.id] ?? 1) >= 0.6
                        ? "#eab308"
                        : "#ef4444"
                      : "#cbd5e1"
                  }
                  strokeWidth={isSelected ? 3 : 1}
                  cornerRadius={2}
                />

                {fn === "DRAWERS" &&
                  Array.from({ length: section?.config?.count ?? 3 }).map((_, idx, arr) => {
                    const rowH = h / arr.length;
                    const rowY = idx * rowH;
                    return (
                      <Group key={idx}>
                        <Line points={[0, rowY, w, rowY]} stroke="#e2e8f0" strokeWidth={1} />
                        <Line
                          points={[w * 0.35, rowY + rowH / 2, w * 0.65, rowY + rowH / 2]}
                          stroke="#f8fafc"
                          strokeWidth={2}
                        />
                      </Group>
                    );
                  })}

                {fn === "DOORS_WITH_SHELVES" && (
                  <>
                    {(section?.config?.door_count ?? 2) === 2 && (
                      <Line points={[w / 2, 0, w / 2, h]} stroke="#e2e8f0" strokeWidth={1.5} />
                    )}
                    <Line
                      points={[6, 6, w / 2 - 4, h / 2, 6, h - 6]}
                      stroke="#cbd5e1"
                      strokeWidth={1}
                      dash={[4, 4]}
                    />
                  </>
                )}

                {fn === "OPEN_SHELVES" &&
                  (moduleShelfPositions[mod.id] ??
                    Array.from({ length: section?.config?.shelf_count ?? 2 }, (_, i) =>
                      ((i + 1) * 100) / ((section?.config?.shelf_count ?? 2) + 1)
                    )
                  ).map((pct, idx) => {
                    const shelfY = h - (pct / 100) * h;
                    return (
                      <Line
                        key={idx}
                        points={[4, shelfY, w - 4, shelfY]}
                        stroke="#94a3b8"
                        strokeWidth={2}
                      />
                    );
                  })}

                {w > 28 && (
                  <Text
                    text={formatUnit(mod.dimensions.width, displayUnit)}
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
