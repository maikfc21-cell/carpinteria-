"use client";

import { Arc, Circle, Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import { useSceneStore } from "@/store/useSceneStore";
import { normalizeWallId, type WallId } from "@/verticals/carpentry/schemas/scene.schema";

const WALL_LABELS: Record<WallId, string> = {
  w_back: "Pared Trasera",
  w_left: "Pared Izquierda",
  w_right: "Pared Derecha",
  w_front: "Pared Frontal",
  center: "Centro / Isla",
};

const SCALE = 0.2; // 1 mm = 0.2 px
const PADDING_X = 35;
const TOP_PADDING_Y = 24;
const SNAP_THRESHOLD_MM = 20; // Imán de 2 cm contra vecinos
const GRID_STEP_MM = 10; // Cuadrícula de 1 cm

export type Editor2DViewMode = "ELEVATION" | "TOP_DOWN";

interface CarpentryEditor2DProps {
  viewMode?: Editor2DViewMode;
}

function formatUnit(mm: number, unit: "cm" | "mm") {
  if (unit === "cm") {
    const cm = Number((mm / 10).toFixed(1));
    return `${cm} cm`;
  }
  return `${Math.round(mm)} mm`;
}

export default function CarpentryEditor2D({ viewMode }: CarpentryEditor2DProps) {
  const scene = useSceneStore((s) => s.scene);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const activeWallId = useSceneStore((s) => s.activeWallId);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectedFixtureId = useSceneStore((s) => s.selectedFixtureId);
  const selectedDoorId = useSceneStore((s) => s.selectedDoorId);
  const selectedWindowId = useSceneStore((s) => s.selectedWindowId);
  const moduleConfidence = useSceneStore((s) => s.moduleConfidence);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const selectModule = useSceneStore((s) => s.selectModule);
  const selectFixture = useSceneStore((s) => s.selectFixture);
  const selectDoor = useSceneStore((s) => s.selectDoor);
  const selectWindow = useSceneStore((s) => s.selectWindow);
  const updateModulePosition = useSceneStore((s) => s.updateModulePosition);
  const updateModulePlacement = useSceneStore((s) => s.updateModulePlacement);
  const updateFixture = useSceneStore((s) => s.updateFixture);
  const updateArchitecturalDoor = useSceneStore((s) => s.updateArchitecturalDoor);
  const updateArchitecturalWindow = useSceneStore((s) => s.updateArchitecturalWindow);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  const normalizedActiveWall = normalizeWallId(activeWallId);
  const effectiveViewMode: Editor2DViewMode =
    viewMode ?? (normalizedActiveWall === "center" ? "TOP_DOWN" : "ELEVATION");
  const isTopDown = effectiveViewMode === "TOP_DOWN";

  const backWallLengthMm = scene.space.walls[0]?.length ?? 2600;
  const roomDepthMm = scene.space.room_depth_mm ?? 3600;
  const ceilingHeightMm = Math.max(2400, scene.space.ceiling_height ?? 2600);
  const wallLengthMm =
    normalizedActiveWall === "w_left" || normalizedActiveWall === "w_right"
      ? roomDepthMm
      : backWallLengthMm;
  const wallWidthPx = wallLengthMm * SCALE;
  const wallHeightPx = ceilingHeightMm * SCALE;
  const elevationStageH = Math.max(520, wallHeightPx + TOP_PADDING_Y + 40);
  const floorY = elevationStageH - 40;

  const allFixtures = scene.space.fixtures ?? [];
  const visibleModules = carpentry.modules.filter(
    (m) => normalizeWallId(m.wall_id) === normalizedActiveWall
  );
  const visibleFixtures = allFixtures.filter(
    (f) => normalizeWallId(f.wall_id) === normalizedActiveWall
  );

  function snapXWithMagnet(
    modId: string,
    zone: string,
    widthMm: number,
    rawMm: number
  ): number {
    const clamped = Math.max(0, Math.min(wallLengthMm - widthMm, rawMm));
    const neighbors = visibleModules.filter(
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

  // ===== VISTA DE PLANTA TOP-DOWN (HABITACIÓN COMPLETA / CENTRO: X horizontal × Z vertical) =====
  if (isTopDown) {
    const stageW = 700;
    const stageH = 520;
    const planPadX = 64;
    const planPadY = 48;
    const planScale = Math.max(
      0.06,
      Math.min(
        0.16,
        (stageW - planPadX * 2) / Math.max(backWallLengthMm, 1200),
        (stageH - planPadY * 2) / Math.max(roomDepthMm, 1200)
      )
    );
    const roomWpx = backWallLengthMm * planScale;
    const roomDpx = roomDepthMm * planScale;
    const originX = (stageW - roomWpx) / 2;
    const originY = (stageH - roomDpx) / 2;

    const isCenterActive = normalizedActiveWall === "center";
    const perimeterModules = carpentry.modules.filter(
      (m) => normalizeWallId(m.wall_id) !== "center"
    );
    const centerModules = carpentry.modules.filter(
      (m) => normalizeWallId(m.wall_id) === "center"
    );
    const perimeterFixtures = allFixtures.filter(
      (f) => normalizeWallId(f.wall_id) !== "center"
    );
    const centerFixtures = allFixtures.filter(
      (f) => normalizeWallId(f.wall_id) === "center"
    );

    const gridLines: number[][] = [];
    for (let gx = 500; gx < backWallLengthMm; gx += 500) {
      gridLines.push([
        originX + gx * planScale,
        originY,
        originX + gx * planScale,
        originY + roomDpx,
      ]);
    }
    for (let gz = 500; gz < roomDepthMm; gz += 500) {
      gridLines.push([
        originX,
        originY + gz * planScale,
        originX + roomWpx,
        originY + gz * planScale,
      ]);
    }

    function getPerimeterRect(
      wallId: WallId,
      posX: number,
      widthMm: number,
      depthMm: number
    ) {
      if (wallId === "w_left") {
        return {
          x: 0,
          z: Math.max(0, roomDepthMm - (posX + widthMm)),
          w: depthMm,
          d: widthMm,
        };
      }
      if (wallId === "w_right") {
        return { x: backWallLengthMm - depthMm, z: posX, w: depthMm, d: widthMm };
      }
      if (wallId === "w_front") {
        return {
          x: Math.max(0, backWallLengthMm - (posX + widthMm)),
          z: roomDepthMm - depthMm,
          w: widthMm,
          d: depthMm,
        };
      }
      return { x: posX, z: 0, w: widthMm, d: depthMm };
    }

    return (
      <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-zinc-950 p-4">
        <div className="mb-2 flex w-full max-w-[700px] items-center justify-between text-xs text-zinc-400">
          <span className="text-emerald-400">
            Vista de Planta (Top-Down) • {formatUnit(backWallLengthMm, displayUnit)} ×{" "}
            {formatUnit(roomDepthMm, displayUnit)}
            {!isCenterActive ? ` • Foco: ${WALL_LABELS[normalizedActiveWall]}` : ""}
          </span>
          <span>
            {isCenterActive
              ? "Arrastra libremente en X / Z (altura Y fija)"
              : "Distribución completa • Selecciona Centro para mover en X / Z"}
          </span>
        </div>

        <Stage
          width={stageW}
          height={stageH}
          className="rounded-xl border border-zinc-800 bg-zinc-900 shadow-inner"
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) selectModule(null);
          }}
        >
          <Layer>
            {/* Piso de la habitación */}
            <Rect
              x={originX}
              y={originY}
              width={roomWpx}
              height={roomDpx}
              fill="#18181b"
              stroke="#10b981"
              strokeWidth={2}
            />

            {/* Indicador visual de pared activa en Planta */}
            {normalizedActiveWall === "w_back" && (
              <Line
                points={[originX, originY, originX + roomWpx, originY]}
                stroke="#f59e0b"
                strokeWidth={4}
                listening={false}
              />
            )}
            {normalizedActiveWall === "w_left" && (
              <Line
                points={[originX, originY, originX, originY + roomDpx]}
                stroke="#f59e0b"
                strokeWidth={4}
                listening={false}
              />
            )}
            {normalizedActiveWall === "w_right" && (
              <Line
                points={[originX + roomWpx, originY, originX + roomWpx, originY + roomDpx]}
                stroke="#f59e0b"
                strokeWidth={4}
                listening={false}
              />
            )}
            {normalizedActiveWall === "w_front" && (
              <Line
                points={[originX, originY + roomDpx, originX + roomWpx, originY + roomDpx]}
                stroke="#f59e0b"
                strokeWidth={4}
                listening={false}
              />
            )}

            {/* Cuadrícula de referencia cada 50 cm */}
            {gridLines.map((pts, idx) => (
              <Line
                key={`g_${idx}`}
                points={pts}
                stroke="#27272a"
                strokeWidth={1}
                listening={false}
              />
            ))}

            {/* Etiquetas de orientación de paredes */}
            <Text
              x={originX}
              y={originY - 20}
              width={roomWpx}
              align="center"
              text={`Pared Trasera • Z = 0 (${formatUnit(backWallLengthMm, displayUnit)})`}
              fontSize={11}
              fill="#94a3b8"
              listening={false}
            />
            <Text
              x={originX}
              y={originY + roomDpx + 8}
              width={roomWpx}
              align="center"
              text="Frente / Acceso"
              fontSize={10}
              fill="#52525b"
              listening={false}
            />
            <Text
              x={originX - 42}
              y={originY + roomDpx / 2 - 6}
              text="Izq."
              fontSize={10}
              fill="#71717a"
              listening={false}
            />
            <Text
              x={originX + roomWpx + 10}
              y={originY + roomDpx / 2 - 6}
              text="Der."
              fontSize={10}
              fill="#71717a"
              listening={false}
            />

            {/* Referencias semitransparentes (no arrastrables) de módulos perimetrales */}
            {perimeterModules.map((mod) => {
              const wId = normalizeWallId(mod.wall_id);
              const isFocusedWall = !isCenterActive && wId === normalizedActiveWall;
              const r = getPerimeterRect(
                wId,
                mod.position.x,
                mod.dimensions.width,
                mod.dimensions.depth
              );
              return (
                <Group key={`ref_mod_${mod.id}`} listening={false}>
                  <Rect
                    x={originX + r.x * planScale}
                    y={originY + r.z * planScale}
                    width={r.w * planScale}
                    height={r.d * planScale}
                    fill={
                      isFocusedWall
                        ? mod.zone === "UPPER"
                          ? "rgba(245, 158, 11, 0.22)"
                          : "rgba(245, 158, 11, 0.40)"
                        : mod.zone === "UPPER"
                        ? "rgba(148, 163, 184, 0.10)"
                        : "rgba(148, 163, 184, 0.24)"
                    }
                    stroke={isFocusedWall ? "#f59e0b" : "#64748b"}
                    strokeWidth={isFocusedWall ? 2 : 1}
                    dash={mod.zone === "UPPER" ? [4, 3] : undefined}
                  />
                </Group>
              );
            })}

            {/* Referencias semitransparentes de fixtures perimetrales */}
            {perimeterFixtures.map((fix) => {
              const wId = normalizeWallId(fix.wall_id);
              const isFocusedWall = !isCenterActive && wId === normalizedActiveWall;
              const r = getPerimeterRect(
                wId,
                fix.position.x,
                fix.dimensions.width,
                fix.dimensions.depth
              );
              return (
                <Group key={`ref_fix_${fix.id}`} listening={false}>
                  <Rect
                    x={originX + r.x * planScale}
                    y={originY + r.z * planScale}
                    width={Math.max(4, r.w * planScale)}
                    height={Math.max(4, r.d * planScale)}
                    fill={
                      isFocusedWall
                        ? "rgba(34, 211, 238, 0.25)"
                        : "rgba(6, 182, 212, 0.12)"
                    }
                    stroke={isFocusedWall ? "#22d3ee" : "#0891b2"}
                    strokeWidth={isFocusedWall ? 1.5 : 1}
                    dash={[4, 3]}
                  />
                </Group>
              );
            })}

            {(isCenterActive
              ? centerModules.length === 0 && centerFixtures.length === 0
              : carpentry.modules.length === 0 && allFixtures.length === 0) && (
              <Text
                x={originX}
                y={originY + roomDpx / 2 - 8}
                width={roomWpx}
                align="center"
                text="Agrega módulos o elementos de centro desde la barra izquierda."
                fontSize={12}
                fill="#71717a"
                listening={false}
              />
            )}

            {/* Módulos en Centro / Isla (arrastre X + Z, Y bloqueado) */}
            {centerModules.map((mod) => {
              const rot = mod.rotation_deg ?? 0;
              const swapped = rot === 90 || rot === 270;
              const effW = swapped ? mod.dimensions.depth : mod.dimensions.width;
              const effD = swapped ? mod.dimensions.width : mod.dimensions.depth;
              const effWpx = effW * planScale;
              const effDpx = effD * planScale;

              const cxMm = mod.position.x + mod.dimensions.width / 2;
              const czMm = mod.position.z;
              const cxPx = originX + cxMm * planScale;
              const czPx = originY + czMm * planScale;

              const minCxMm = Math.max(effW / 2, mod.dimensions.width / 2);
              const maxCxMm = Math.max(minCxMm, backWallLengthMm - effW / 2);
              const minCzMm = effD / 2;
              const maxCzMm = Math.max(minCzMm, roomDepthMm - effD / 2);

              const isSelected = mod.id === selectedModuleId;
              const frontEdgeLocal = (() => {
                const hw = effWpx / 2;
                const hd = effDpx / 2;
                if (rot === 90) return [hw, -hd, hw, hd];
                if (rot === 180) return [-hw, -hd, hw, -hd];
                if (rot === 270) return [-hw, -hd, -hw, hd];
                return [-hw, hd, hw, hd];
              })();

              return (
                <Group key={mod.id}>
                  {isSelected && (
                    <Group listening={false}>
                      {/* Guía distancia pared trasera (Z) */}
                      <Line
                        points={[cxPx, originY, cxPx, czPx - effDpx / 2]}
                        stroke="#10b981"
                        strokeWidth={1}
                        dash={[4, 3]}
                      />
                      <Text
                        x={cxPx + 6}
                        y={(originY + (czPx - effDpx / 2)) / 2 - 6}
                        text={`Z: ${formatUnit(Math.max(0, czMm - effD / 2), displayUnit)}`}
                        fontSize={10}
                        fill="#34d399"
                      />
                      {/* Guía distancia pared izquierda (X) */}
                      <Line
                        points={[originX, czPx, cxPx - effWpx / 2, czPx]}
                        stroke="#10b981"
                        strokeWidth={1}
                        dash={[4, 3]}
                      />
                      <Text
                        x={(originX + (cxPx - effWpx / 2)) / 2 - 22}
                        y={czPx - 14}
                        text={formatUnit(Math.max(0, cxMm - effW / 2), displayUnit)}
                        fontSize={10}
                        fill="#34d399"
                      />
                    </Group>
                  )}

                  <Group
                    x={cxPx}
                    y={czPx}
                    draggable={isCenterActive}
                    listening={isCenterActive}
                    dragBoundFunc={(pos) => ({
                      x: Math.max(
                        originX + minCxMm * planScale,
                        Math.min(originX + maxCxMm * planScale, pos.x)
                      ),
                      y: Math.max(
                        originY + minCzMm * planScale,
                        Math.min(originY + maxCzMm * planScale, pos.y)
                      ),
                    })}
                    onDragStart={() => selectModule(mod.id)}
                    onDragEnd={(e) => {
                      const rawCxMm = (e.target.x() - originX) / planScale;
                      const rawCzMm = (e.target.y() - originY) / planScale;
                      const snappedCx = Math.max(
                        minCxMm,
                        Math.min(maxCxMm, Math.round(rawCxMm / GRID_STEP_MM) * GRID_STEP_MM)
                      );
                      const snappedCz = Math.max(
                        minCzMm,
                        Math.min(maxCzMm, Math.round(rawCzMm / GRID_STEP_MM) * GRID_STEP_MM)
                      );
                      e.target.x(originX + snappedCx * planScale);
                      e.target.y(originY + snappedCz * planScale);
                      const nextX = Math.max(
                        0,
                        Math.round(snappedCx - mod.dimensions.width / 2)
                      );
                      const nextZ = Math.max(0, Math.round(snappedCz));
                      // Solo actualiza X y Z; NUNCA modifica position.y
                      updateModulePosition(mod.id, { x: nextX });
                      updateModulePlacement(mod.id, { z: nextZ });
                    }}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      selectModule(mod.id);
                    }}
                    onTap={(e) => {
                      e.cancelBubble = true;
                      selectModule(mod.id);
                    }}
                  >
                    <Rect
                      x={-effWpx / 2}
                      y={-effDpx / 2}
                      width={effWpx}
                      height={effDpx}
                      fill="#785134"
                      stroke={isSelected ? "#38bdf8" : "#cbd5e1"}
                      strokeWidth={isSelected ? 3 : 1.5}
                      cornerRadius={2}
                    />
                    <Line
                      points={frontEdgeLocal}
                      stroke={isSelected ? "#7dd3fc" : "#fbbf24"}
                      strokeWidth={3}
                    />
                    <Text
                      x={-effWpx / 2}
                      y={-7}
                      width={effWpx}
                      align="center"
                      text={`${formatUnit(effW, displayUnit)}×${formatUnit(effD, displayUnit)}`}
                      fontSize={9}
                      fill="#f8fafc"
                      listening={false}
                    />
                  </Group>
                </Group>
              );
            })}

            {/* Fixtures en Centro / Isla (arrastre X + Z, Y bloqueado) */}
            {centerFixtures.map((fix) => {
              const rot = fix.rotation_deg ?? 0;
              const swapped = rot === 90 || rot === 270;
              const effW = swapped ? fix.dimensions.depth : fix.dimensions.width;
              const effD = swapped ? fix.dimensions.width : fix.dimensions.depth;
              const effWpx = Math.max(12, effW * planScale);
              const effDpx = Math.max(12, effD * planScale);

              const cxMm = fix.position.x + fix.dimensions.width / 2;
              const czMm = fix.position.z;
              const cxPx = originX + cxMm * planScale;
              const czPx = originY + czMm * planScale;

              const minCxMm = Math.max(effW / 2, fix.dimensions.width / 2);
              const maxCxMm = Math.max(minCxMm, backWallLengthMm - effW / 2);
              const minCzMm = effD / 2;
              const maxCzMm = Math.max(minCzMm, roomDepthMm - effD / 2);

              const isSelected = fix.id === selectedFixtureId;

              return (
                <Group
                  key={fix.id}
                  x={cxPx}
                  y={czPx}
                  draggable={isCenterActive}
                  listening={isCenterActive}
                  dragBoundFunc={(pos) => ({
                    x: Math.max(
                      originX + minCxMm * planScale,
                      Math.min(originX + maxCxMm * planScale, pos.x)
                    ),
                    y: Math.max(
                      originY + minCzMm * planScale,
                      Math.min(originY + maxCzMm * planScale, pos.y)
                    ),
                  })}
                  onDragStart={() => selectFixture(fix.id)}
                  onDragEnd={(e) => {
                    const rawCxMm = (e.target.x() - originX) / planScale;
                    const rawCzMm = (e.target.y() - originY) / planScale;
                    const snappedCx = Math.max(
                      minCxMm,
                      Math.min(maxCxMm, Math.round(rawCxMm / GRID_STEP_MM) * GRID_STEP_MM)
                    );
                    const snappedCz = Math.max(
                      minCzMm,
                      Math.min(maxCzMm, Math.round(rawCzMm / GRID_STEP_MM) * GRID_STEP_MM)
                    );
                    e.target.x(originX + snappedCx * planScale);
                    e.target.y(originY + snappedCz * planScale);
                    const nextX = Math.max(
                      0,
                      Math.round(snappedCx - fix.dimensions.width / 2)
                    );
                    const nextZ = Math.max(0, Math.round(snappedCz));
                    // Solo actualiza X y Z; NUNCA modifica position.y
                    updateFixture(fix.id, { position: { x: nextX, z: nextZ } });
                  }}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    selectFixture(fix.id);
                  }}
                  onTap={(e) => {
                    e.cancelBubble = true;
                    selectFixture(fix.id);
                  }}
                >
                  <Rect
                    x={-effWpx / 2}
                    y={-effDpx / 2}
                    width={effWpx}
                    height={effDpx}
                    fill="rgba(6, 182, 212, 0.18)"
                    stroke={isSelected ? "#22d3ee" : "#06b6d4"}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    dash={[6, 4]}
                    cornerRadius={3}
                  />
                  <Text
                    x={-Math.max(40, effWpx / 2)}
                    y={-effDpx / 2 - 14}
                    width={Math.max(80, effWpx)}
                    align="center"
                    text={fix.label}
                    fontSize={9}
                    fill={isSelected ? "#22d3ee" : "#67e8f9"}
                    listening={false}
                  />
                </Group>
              );
            })}

            {/* Puertas arquitectónicas en Planta (arrastrables con snap a muros o free_pos) */}
            {(scene.space.architectural_doors ?? []).map((door) => {
              const r = Math.max(14, door.width_mm * planScale);
              const isSelected = door.id === selectedDoorId;
              const anchorMm = door.free_pos
                ? door.free_pos
                : door.wall_id === "w_left"
                ? { x_mm: 0, z_mm: door.offset_mm }
                : door.wall_id === "w_right"
                ? { x_mm: backWallLengthMm, z_mm: door.offset_mm }
                : door.wall_id === "w_front"
                ? { x_mm: door.offset_mm, z_mm: roomDepthMm }
                : { x_mm: door.offset_mm, z_mm: 0 };
              const baseRot = door.free_pos
                ? door.rotation_deg ?? 0
                : door.wall_id === "w_left"
                ? 90 + (door.rotation_deg ?? 0)
                : door.wall_id === "w_right"
                ? -90 + (door.rotation_deg ?? 0)
                : door.wall_id === "w_front"
                ? 180 + (door.rotation_deg ?? 0)
                : door.rotation_deg ?? 0;

              return (
                <Group
                  key={`td_door_${door.id}`}
                  x={originX + anchorMm.x_mm * planScale}
                  y={originY + anchorMm.z_mm * planScale}
                  rotation={baseRot}
                  draggable
                  onDragStart={(e) => {
                    e.cancelBubble = true;
                    selectDoor(door.id);
                  }}
                  onDragEnd={(e) => {
                    e.cancelBubble = true;
                    const xMm = Math.round((e.target.x() - originX) / planScale);
                    const zMm = Math.round((e.target.y() - originY) / planScale);
                    const SNAP = 180;
                    const dBack = Math.abs(zMm);
                    const dFront = Math.abs(zMm - roomDepthMm);
                    const dLeft = Math.abs(xMm);
                    const dRight = Math.abs(xMm - backWallLengthMm);
                    const minD = Math.min(dBack, dFront, dLeft, dRight);
                    if (minD <= SNAP) {
                      if (minD === dBack) {
                        updateArchitecturalDoor(door.id, {
                          wall_id: "w_back",
                          offset_mm: Math.max(0, Math.min(Math.max(0, backWallLengthMm - door.width_mm), xMm)),
                          free_pos: null,
                        });
                      } else if (minD === dFront) {
                        updateArchitecturalDoor(door.id, {
                          wall_id: "w_front",
                          offset_mm: Math.max(0, Math.min(Math.max(0, backWallLengthMm - door.width_mm), xMm)),
                          free_pos: null,
                        });
                      } else if (minD === dLeft) {
                        updateArchitecturalDoor(door.id, {
                          wall_id: "w_left",
                          offset_mm: Math.max(0, Math.min(Math.max(0, roomDepthMm - door.width_mm), zMm)),
                          free_pos: null,
                        });
                      } else {
                        updateArchitecturalDoor(door.id, {
                          wall_id: "w_right",
                          offset_mm: Math.max(0, Math.min(Math.max(0, roomDepthMm - door.width_mm), zMm)),
                          free_pos: null,
                        });
                      }
                    } else {
                      updateArchitecturalDoor(door.id, {
                        free_pos: {
                          x_mm: Math.max(0, Math.min(backWallLengthMm, xMm)),
                          z_mm: Math.max(0, Math.min(roomDepthMm, zMm)),
                        },
                      });
                    }
                  }}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    selectDoor(door.id);
                  }}
                >
                  <Arc
                    x={0}
                    y={0}
                    innerRadius={0}
                    outerRadius={r}
                    angle={90}
                    rotation={door.swing_dir === "IN_RIGHT" ? 90 : door.swing_dir === "OUT_LEFT" ? 270 : door.swing_dir === "OUT_RIGHT" ? 180 : 0}
                    stroke={isSelected ? "#f59e0b" : "#10b981"}
                    strokeWidth={isSelected ? 2 : 1.2}
                    dash={[4, 3]}
                    fill={isSelected ? "rgba(245, 158, 11, 0.16)" : "rgba(16, 185, 129, 0.08)"}
                  />
                  <Line
                    points={[0, 0, 0, r]}
                    stroke={isSelected ? "#f59e0b" : "#10b981"}
                    strokeWidth={3}
                  />
                </Group>
              );
            })}
          </Layer>
        </Stage>
      </div>
    );
  }

  // ===== VISTA DE ALZADO FRONTAL 2D (PARED TRASERA, IZQUIERDA, DERECHA) =====
  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-zinc-950 p-4">
      <div className="mb-2 flex w-full max-w-[700px] items-center justify-between text-xs text-zinc-400">
        <span>
          Alzado 2D • {WALL_LABELS[normalizedActiveWall]}:{" "}
          {formatUnit(wallLengthMm, displayUnit)} ×{" "}
          {formatUnit(ceilingHeightMm, displayUnit)}
        </span>
        <span>Arrastra ←/→ con imán • Flechas ↑↓←→ (Shift = 5 cm)</span>
      </div>

      <Stage
        width={Math.max(700, wallWidthPx + PADDING_X * 2)}
        height={elevationStageH}
        className="rounded-xl border border-zinc-800 bg-zinc-900 shadow-inner"
        onMouseDown={(e) => {
          if (e.target === e.target.getStage()) selectModule(null);
        }}
      >
        <Layer>
          {/* Contorno de la pared */}
          <Rect
            x={PADDING_X}
            y={floorY - wallHeightPx}
            width={wallWidthPx}
            height={wallHeightPx}
            stroke="#3f3f46"
            strokeWidth={1}
            dash={[6, 4]}
            listening={false}
          />

          {/* Línea de piso */}
          <Line
            points={[15, floorY, Math.max(685, wallWidthPx + PADDING_X + 20), floorY]}
            stroke="#52525b"
            strokeWidth={2}
            listening={false}
          />

          {/* Proyección de espacios ocupados por paredes adyacentes (umbral 650 mm de la esquina) */}
          {(() => {
            const CORNER_PROXIMITY_MM = 650;
            interface AdjacentProjection {
              key: string;
              xMm: number;
              yMm: number;
              widthMm: number;
              heightMm: number;
              side: "LEFT" | "RIGHT";
            }

            const projections: AdjacentProjection[] = [];
            const pushItems = (
              side: "LEFT" | "RIGHT",
              items: Array<{
                id: string;
                position: { x: number; y: number };
                dimensions: { width: number; height: number; depth: number };
              }>,
              filterFn: (item: {
                position: { x: number; y: number };
                dimensions: { width: number; height: number; depth: number };
              }) => boolean
            ) => {
              for (const item of items) {
                if (!filterFn(item)) continue;
                const projW = Math.min(wallLengthMm, item.dimensions.depth);
                const xMm = side === "LEFT" ? 0 : Math.max(0, wallLengthMm - projW);
                projections.push({
                  key: `${side}_${item.id}`,
                  xMm,
                  yMm: item.position.y,
                  widthMm: projW,
                  heightMm: item.dimensions.height,
                  side,
                });
              }
            };

            const isFloorFixture = (f: (typeof allFixtures)[number]) =>
              f.position.y <= 150;

            if (normalizedActiveWall === "w_left") {
              // Borde derecho de w_left toca el lado izquierdo de w_back (x <= 650)
              const backMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_back"
              );
              const backFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_back" && isFloorFixture(f)
              );
              pushItems("RIGHT", backMods, (m) => m.position.x <= CORNER_PROXIMITY_MM);
              pushItems("RIGHT", backFloorFix, (f) => f.position.x <= CORNER_PROXIMITY_MM);
            } else if (normalizedActiveWall === "w_right") {
              // Borde izquierdo de w_right toca el lado derecho de w_back
              const backMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_back"
              );
              const backFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_back" && isFloorFixture(f)
              );
              pushItems(
                "LEFT",
                backMods,
                (m) => m.position.x + m.dimensions.width >= backWallLengthMm - CORNER_PROXIMITY_MM
              );
              pushItems(
                "LEFT",
                backFloorFix,
                (f) => f.position.x + f.dimensions.width >= backWallLengthMm - CORNER_PROXIMITY_MM
              );
            } else if (normalizedActiveWall === "w_front") {
              // Vista desde adentro hacia +Z: derecha (w_right) queda a la izquierda, izquierda (w_left) a la derecha
              const rightMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_right"
              );
              const rightFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_right" && isFloorFixture(f)
              );
              pushItems(
                "LEFT",
                rightMods,
                (m) => m.position.x + m.dimensions.width >= roomDepthMm - CORNER_PROXIMITY_MM
              );
              pushItems(
                "LEFT",
                rightFloorFix,
                (f) => f.position.x + f.dimensions.width >= roomDepthMm - CORNER_PROXIMITY_MM
              );

              const leftMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_left"
              );
              const leftFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_left" && isFloorFixture(f)
              );
              pushItems("RIGHT", leftMods, (m) => m.position.x <= CORNER_PROXIMITY_MM);
              pushItems("RIGHT", leftFloorFix, (f) => f.position.x <= CORNER_PROXIMITY_MM);
            } else if (normalizedActiveWall === "w_back") {
              // Borde izquierdo de w_back toca el borde derecho de w_left (x + width >= roomDepth - 650)
              const leftMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_left"
              );
              const leftFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_left" && isFloorFixture(f)
              );
              pushItems(
                "LEFT",
                leftMods,
                (m) => m.position.x + m.dimensions.width >= roomDepthMm - CORNER_PROXIMITY_MM
              );
              pushItems(
                "LEFT",
                leftFloorFix,
                (f) => f.position.x + f.dimensions.width >= roomDepthMm - CORNER_PROXIMITY_MM
              );

              // Borde derecho de w_back toca el borde izquierdo de w_right (x <= 650)
              const rightMods = carpentry.modules.filter(
                (m) => normalizeWallId(m.wall_id) === "w_right"
              );
              const rightFloorFix = allFixtures.filter(
                (f) => normalizeWallId(f.wall_id) === "w_right" && isFloorFixture(f)
              );
              pushItems("RIGHT", rightMods, (m) => m.position.x <= CORNER_PROXIMITY_MM);
              pushItems("RIGHT", rightFloorFix, (f) => f.position.x <= CORNER_PROXIMITY_MM);
            }

            return projections.map((p) => {
              const px = PADDING_X + p.xMm * SCALE;
              const pw = Math.max(8, p.widthMm * SCALE);
              const ph = Math.max(8, p.heightMm * SCALE);
              const py = floorY - (p.yMm + p.heightMm) * SCALE;

              return (
                <Group key={`adj_${p.key}`} listening={false}>
                  <Rect
                    x={px}
                    y={py}
                    width={pw}
                    height={ph}
                    fill="rgba(245, 158, 11, 0.16)"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    dash={[6, 4]}
                    listening={false}
                  />
                  {pw >= 52 && ph >= 28 && (
                    <Text
                      x={px + 2}
                      y={py + ph / 2 - 11}
                      width={pw - 4}
                      align="center"
                      text={"Ocupado\n(otra pared)"}
                      fontSize={9}
                      fill="#fbbf24"
                      listening={false}
                    />
                  )}
                </Group>
              );
            });
          })()}

          {visibleModules.length === 0 && visibleFixtures.length === 0 && (
            <Text
              x={PADDING_X}
              y={floorY - wallHeightPx / 2}
              width={Math.max(300, wallWidthPx)}
              align="center"
              text={`Sin módulos en ${WALL_LABELS[normalizedActiveWall]}. Agrega uno desde la librería izquierda.`}
              fontSize={13}
              fill="#71717a"
              listening={false}
            />
          )}

          {visibleModules.map((mod) => {
            const x = PADDING_X + mod.position.x * SCALE;
            const w = mod.dimensions.width * SCALE;
            const h = mod.dimensions.height * SCALE;
            const y = floorY - (mod.position.y + mod.dimensions.height) * SCALE;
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
                onClick={(e) => {
                  e.cancelBubble = true;
                  selectModule(mod.id);
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  selectModule(mod.id);
                }}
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

                {fn === "DOORS_WITH_SHELVES" &&
                  (() => {
                    const doors =
                      mod.door_count ??
                      section?.config?.door_count ??
                      (mod.dimensions.width <= 600 ? 1 : 2);
                    const leafW = w / doors;
                    return (
                      <>
                        {Array.from({ length: doors - 1 }).map((_, idx) => (
                          <Line
                            key={`div_${idx}`}
                            points={[leafW * (idx + 1), 0, leafW * (idx + 1), h]}
                            stroke="#e2e8f0"
                            strokeWidth={1.5}
                          />
                        ))}
                        <Line
                          points={[6, 6, leafW - 4, h / 2, 6, h - 6]}
                          stroke="#cbd5e1"
                          strokeWidth={1}
                          dash={[4, 4]}
                        />
                      </>
                    );
                  })()}

                {fn === "LIFT_UP_DOORS" && (
                  <>
                    {/* Simbología de puerta elevadiza hacia el borde superior */}
                    <Line
                      points={[5, h - 5, w / 2, 5, w - 5, h - 5]}
                      stroke="#e2e8f0"
                      strokeWidth={1.2}
                      dash={[4, 3]}
                      listening={false}
                    />
                    <Line
                      points={[w * 0.35, h - 8, w * 0.65, h - 8]}
                      stroke="#fbbf24"
                      strokeWidth={2.5}
                      listening={false}
                    />
                  </>
                )}

                {fn === "SLIDING_DOORS" &&
                  (() => {
                    const doors =
                      mod.door_count ?? (mod.dimensions.width >= 1800 ? 3 : 2);
                    const leafW = w / doors;
                    return (
                      <>
                        {/* Rieles superior e inferior */}
                        <Line points={[0, 4, w, 4]} stroke="#a1a1aa" strokeWidth={3} />
                        <Line points={[0, h - 4, w, h - 4]} stroke="#a1a1aa" strokeWidth={3} />
                        {Array.from({ length: doors }).map((_, idx) => (
                          <Group key={`sld_${idx}`}>
                            {idx > 0 && (
                              <Line
                                points={[leafW * idx, 4, leafW * idx, h - 4]}
                                stroke="#e2e8f0"
                                strokeWidth={1.5}
                                dash={[5, 3]}
                              />
                            )}
                            {leafW >= 28 && (
                              <Text
                                x={leafW * idx}
                                y={h / 2 - 7}
                                width={leafW}
                                align="center"
                                text="←  →"
                                fontSize={11}
                                fill="#e2e8f0"
                                listening={false}
                              />
                            )}
                          </Group>
                        ))}
                      </>
                    );
                  })()}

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

                {/* Tubos percheros (hanging_rods) distintos a entrepaños */}
                {(mod.hanging_rods ?? []).map((pct, idx) => {
                  const rodY = h - (pct / 100) * h;
                  return (
                    <Group key={`rod2d_${idx}`} listening={false}>
                      <Line
                        points={[6, rodY, Math.max(8, w - 6), rodY]}
                        stroke="#22d3ee"
                        strokeWidth={3.2}
                      />
                      <Circle x={6} y={rodY} radius={2.6} fill="#e2e8f0" stroke="#0891b2" strokeWidth={1} />
                      <Circle
                        x={Math.max(8, w - 6)}
                        y={rodY}
                        radius={2.6}
                        fill="#e2e8f0"
                        stroke="#0891b2"
                        strokeWidth={1}
                      />
                    </Group>
                  );
                })}

                {/* Gavetas internas proporcionadas (máx 190 mm cada una) */}
                {fn !== "DRAWERS" &&
                  (mod.internal_drawers ?? 0) > 0 &&
                  Array.from({ length: Math.min(4, mod.internal_drawers ?? 0) }).map((_, idx) => {
                    const rowH = Math.min(190 * SCALE, (h * 0.45) / Math.min(4, mod.internal_drawers ?? 1));
                    const rowY = h - 4 - (idx + 1) * rowH;
                    return (
                      <Group key={`idrw2d_${idx}`} listening={false}>
                        <Rect
                          x={5}
                          y={rowY}
                          width={Math.max(8, w - 10)}
                          height={Math.max(6, rowH - 2)}
                          fill="rgba(226, 232, 240, 0.14)"
                          stroke="#94a3b8"
                          strokeWidth={1}
                          dash={[3, 2]}
                        />
                        <Line
                          points={[w * 0.38, rowY + rowH / 2 - 1, w * 0.62, rowY + rowH / 2 - 1]}
                          stroke="#cbd5e1"
                          strokeWidth={1.5}
                        />
                      </Group>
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

                {mod.corner_style && mod.corner_style !== "NONE" && w > 24 && (
                  <Text
                    text={
                      mod.corner_style === "CORNER_DIAGONAL"
                        ? "45°"
                        : mod.corner_style === "ROUNDED_END"
                        ? "◠ Curvo"
                        : "L 90°"
                    }
                    y={h - 14}
                    width={w}
                    align="center"
                    fontSize={9}
                    fill="#fbbf24"
                    listening={false}
                  />
                )}
              </Group>
            );
          })}

          {/* Fixtures / Elementos de área (cian punteado, arrastre libre en X/Y) */}
          {visibleFixtures.map((fix) => {
            const w = Math.max(12, fix.dimensions.width * SCALE);
            const h = Math.max(10, fix.dimensions.height * SCALE);
            const x = PADDING_X + fix.position.x * SCALE;
            const y = floorY - (fix.position.y + fix.dimensions.height) * SCALE;
            const isSelected = fix.id === selectedFixtureId;

            return (
              <Group
                key={fix.id}
                x={x}
                y={y}
                draggable
                dragBoundFunc={(pos) => {
                  const minX = PADDING_X;
                  const maxX =
                    PADDING_X +
                    Math.max(0, wallLengthMm - fix.dimensions.width) * SCALE;
                  const minY = floorY - ceilingHeightMm * SCALE;
                  const maxY = floorY - fix.dimensions.height * SCALE;
                  return {
                    x: Math.max(minX, Math.min(maxX, pos.x)),
                    y: Math.max(minY, Math.min(maxY, pos.y)),
                  };
                }}
                onDragStart={() => selectFixture(fix.id)}
                onDragEnd={(e) => {
                  const rawX = (e.target.x() - PADDING_X) / SCALE;
                  const rawY =
                    (floorY - e.target.y()) / SCALE - fix.dimensions.height;
                  const snappedX = Math.max(
                    0,
                    Math.min(
                      Math.max(0, wallLengthMm - fix.dimensions.width),
                      Math.round(rawX / GRID_STEP_MM) * GRID_STEP_MM
                    )
                  );
                  const snappedY = Math.max(
                    0,
                    Math.min(
                      Math.max(0, ceilingHeightMm - fix.dimensions.height),
                      Math.round(rawY / GRID_STEP_MM) * GRID_STEP_MM
                    )
                  );
                  e.target.x(PADDING_X + snappedX * SCALE);
                  e.target.y(
                    floorY - (snappedY + fix.dimensions.height) * SCALE
                  );
                  updateFixture(fix.id, {
                    position: { x: snappedX, y: snappedY },
                  });
                }}
                onClick={(e) => {
                  e.cancelBubble = true;
                  selectFixture(fix.id);
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  selectFixture(fix.id);
                }}
              >
                <Rect
                  width={w}
                  height={h}
                  fill="rgba(6, 182, 212, 0.14)"
                  stroke={isSelected ? "#22d3ee" : "#06b6d4"}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  dash={[6, 4]}
                  cornerRadius={2}
                />
                <Text
                  y={h >= 24 ? h / 2 - 6 : -15}
                  width={Math.max(w, 60)}
                  x={h >= 24 ? 0 : (w - Math.max(w, 60)) / 2}
                  align="center"
                  text={fix.label}
                  fontSize={10}
                  fill={isSelected ? "#22d3ee" : "#67e8f9"}
                  listening={false}
                />
                {isSelected && (
                  <Text
                    y={-15}
                    width={w}
                    align="center"
                    text={`${formatUnit(fix.dimensions.width, displayUnit)}`}
                    fontSize={10}
                    fill="#22d3ee"
                    listening={false}
                  />
                )}
              </Group>
            );
          })}

          {/* Puertas arquitectónicas en Alzado 2D (arrastrables en X) */}
          {(scene.space.architectural_doors ?? [])
            .filter((d) => !d.free_pos && d.wall_id === normalizedActiveWall)
            .map((door) => {
              const dw = Math.max(18, door.width_mm * SCALE);
              const dh = Math.max(40, door.height_mm * SCALE);
              const dx = PADDING_X + door.offset_mm * SCALE;
              const dy = floorY - dh;
              const isSelected = door.id === selectedDoorId;
              return (
                <Group
                  key={`el_door_${door.id}`}
                  x={dx}
                  y={dy}
                  draggable
                  dragBoundFunc={(pos) => ({
                    x: Math.max(
                      PADDING_X,
                      Math.min(
                        PADDING_X + Math.max(0, wallLengthMm - door.width_mm) * SCALE,
                        pos.x
                      )
                    ),
                    y: dy,
                  })}
                  onDragStart={(e) => {
                    e.cancelBubble = true;
                    selectDoor(door.id);
                  }}
                  onDragEnd={(e) => {
                    e.cancelBubble = true;
                    const rawMm = (e.target.x() - PADDING_X) / SCALE;
                    const clamped = Math.max(
                      0,
                      Math.min(
                        Math.max(0, wallLengthMm - door.width_mm),
                        Math.round(rawMm / GRID_STEP_MM) * GRID_STEP_MM
                      )
                    );
                    e.target.x(PADDING_X + clamped * SCALE);
                    updateArchitecturalDoor(door.id, { offset_mm: clamped });
                  }}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    selectDoor(door.id);
                  }}
                >
                  <Rect
                    width={dw}
                    height={dh}
                    fill="rgba(16, 185, 129, 0.14)"
                    stroke={isSelected ? "#f59e0b" : "#10b981"}
                    strokeWidth={isSelected ? 3 : 2}
                    cornerRadius={2}
                  />
                  {/* Manilla */}
                  <Circle
                    x={door.swing_dir.endsWith("RIGHT") ? 10 : dw - 10}
                    y={dh - 980 * SCALE}
                    radius={3.5}
                    fill="#fbbf24"
                    listening={false}
                  />
                  <Text
                    y={10}
                    width={dw}
                    align="center"
                    text={`Puerta\n${formatUnit(door.width_mm, displayUnit)}`}
                    fontSize={10}
                    fill={isSelected ? "#fbbf24" : "#6ee7b7"}
                    listening={false}
                  />
                </Group>
              );
            })}
          {/* Ventanas arquitectónicas en Alzado 2D (arrastrables en X e Y) */}
          {(scene.space.architectural_windows ?? [])
            .filter((win) => win.wall_id === normalizedActiveWall)
            .map((win) => {
              const ww = Math.max(20, win.width_mm * SCALE);
              const wh = Math.max(20, win.height_mm * SCALE);
              const wx = PADDING_X + win.offset_mm * SCALE;
              const wy = floorY - (win.sill_height_mm + win.height_mm) * SCALE;
              const isSelected = win.id === selectedWindowId;
              return (
                <Group
                  key={`el_win_${win.id}`}
                  x={wx}
                  y={wy}
                  draggable
                  dragBoundFunc={(pos) => ({
                    x: Math.max(
                      PADDING_X,
                      Math.min(
                        PADDING_X + Math.max(0, wallLengthMm - win.width_mm) * SCALE,
                        pos.x
                      )
                    ),
                    y: Math.max(
                      floorY - ceilingHeightMm * SCALE,
                      Math.min(floorY - win.height_mm * SCALE, pos.y)
                    ),
                  })}
                  onDragStart={(e) => {
                    e.cancelBubble = true;
                    selectWindow(win.id);
                  }}
                  onDragEnd={(e) => {
                    e.cancelBubble = true;
                    const rawX = (e.target.x() - PADDING_X) / SCALE;
                    const rawSill =
                      (floorY - e.target.y()) / SCALE - win.height_mm;
                    const clampedX = Math.max(
                      0,
                      Math.min(
                        Math.max(0, wallLengthMm - win.width_mm),
                        Math.round(rawX / GRID_STEP_MM) * GRID_STEP_MM
                      )
                    );
                    const clampedSill = Math.max(
                      0,
                      Math.min(
                        Math.max(0, ceilingHeightMm - win.height_mm),
                        Math.round(rawSill / GRID_STEP_MM) * GRID_STEP_MM
                      )
                    );
                    e.target.x(PADDING_X + clampedX * SCALE);
                    e.target.y(floorY - (clampedSill + win.height_mm) * SCALE);
                    updateArchitecturalWindow(win.id, {
                      offset_mm: clampedX,
                      sill_height_mm: clampedSill,
                    });
                  }}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    selectWindow(win.id);
                  }}
                >
                  <Rect
                    width={ww}
                    height={wh}
                    fill="rgba(186, 230, 253, 0.25)"
                    stroke={isSelected ? "#f59e0b" : "#38bdf8"}
                    strokeWidth={isSelected ? 3 : 2}
                    cornerRadius={2}
                  />
                  {/* Doble línea de vidrio + parteluz si es corrediza */}
                  <Rect
                    x={4}
                    y={4}
                    width={Math.max(4, ww - 8)}
                    height={Math.max(4, wh - 8)}
                    stroke={isSelected ? "#fbbf24" : "#7dd3fc"}
                    strokeWidth={1}
                    listening={false}
                  />
                  {win.style === "SLIDING" && (
                    <Line
                      points={[ww / 2, 0, ww / 2, wh]}
                      stroke={isSelected ? "#fbbf24" : "#bae6fd"}
                      strokeWidth={1.5}
                      listening={false}
                    />
                  )}
                  <Text
                    y={Math.max(6, wh / 2 - 11)}
                    width={ww}
                    align="center"
                    text={`Ventana\n${formatUnit(win.width_mm, displayUnit)}×${formatUnit(win.height_mm, displayUnit)}`}
                    fontSize={9}
                    fill={isSelected ? "#fbbf24" : "#bae6fd"}
                    listening={false}
                  />
                </Group>
              );
            })}

        </Layer>
      </Stage>
    </div>
  );
}
