"use client";

import { Arc, Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import { useSceneStore } from "@/store/useSceneStore";
import {
  normalizeWallId,
  type ArchitecturalDoor,
  type SpaceType,
  type WallId,
} from "@/verticals/carpentry/schemas/scene.schema";

const SPACE_ICONS: Record<SpaceType, string> = {
  KITCHEN: "🍳",
  BATHROOM: "🚿",
  CLOSET: "👗",
  ENTERTAINMENT: "📺",
  OFFICE: "💻",
};

const SCALE = 0.085; // 1000 mm = 85 px
const SNAP_MM = 200; // Imán de 20 cm entre habitaciones
const PAD_PX = 80;
const WALL_STROKE = 6;

function fmtM(mm: number) {
  return `${(mm / 1000).toFixed(2)} m`;
}

function getRoomPerimeterRect(
  wallId: WallId,
  posX: number,
  widthMm: number,
  depthMm: number,
  roomW: number,
  roomD: number
) {
  if (wallId === "w_left") {
    return { x: 0, y: Math.max(0, roomD - (posX + widthMm)), w: depthMm, h: widthMm };
  }
  if (wallId === "w_right") {
    return { x: roomW - depthMm, y: posX, w: depthMm, h: widthMm };
  }
  return { x: posX, y: 0, w: widthMm, h: depthMm };
}

function ArchitecturalDoorSymbol({
  door,
  roomWm,
  roomDm,
  isSelected,
  onSelect,
  onDragCommit,
}: {
  door: ArchitecturalDoor;
  roomWm: number;
  roomDm: number;
  isSelected: boolean;
  onSelect: () => void;
  onDragCommit: (xMm: number, zMm: number) => void;
}) {
  const roomWpx = roomWm * SCALE;
  const roomDpx = roomDm * SCALE;
  const r = Math.max(12, door.width_mm * SCALE);
  const strokeColor = isSelected ? "#0284c7" : "#18181b";
  const arcColor = isSelected ? "#0284c7" : "#64748b";
  const extraRot = door.rotation_deg ?? 0;

  let anchorX = 0;
  let anchorY = 0;
  let baseRot = 0;
  let isWallMounted = true;

  if (door.free_pos) {
    anchorX = door.free_pos.x_mm * SCALE;
    anchorY = door.free_pos.z_mm * SCALE;
    baseRot = extraRot;
    isWallMounted = false;
  } else {
    const off = door.offset_mm * SCALE;
    if (door.wall_id === "w_back") {
      anchorX = off;
      anchorY = 0;
      baseRot = extraRot;
    } else if (door.wall_id === "w_front") {
      anchorX = off;
      anchorY = roomDpx;
      baseRot = 180 + extraRot;
    } else if (door.wall_id === "w_left") {
      anchorX = 0;
      anchorY = off;
      baseRot = 90 + extraRot;
    } else {
      anchorX = roomWpx;
      anchorY = off;
      baseRot = -90 + extraRot;
    }
  }

  let hingeX = 0;
  let leafX = 0;
  let leafY = r;
  let arcRotation = 0;

  if (door.swing_dir === "IN_LEFT") {
    hingeX = 0;
    leafX = 0;
    leafY = r;
    arcRotation = 0;
  } else if (door.swing_dir === "IN_RIGHT") {
    hingeX = r;
    leafX = r;
    leafY = r;
    arcRotation = 90;
  } else if (door.swing_dir === "OUT_LEFT") {
    hingeX = 0;
    leafX = 0;
    leafY = -r;
    arcRotation = 270;
  } else {
    hingeX = r;
    leafX = r;
    leafY = -r;
    arcRotation = 180;
  }

  return (
    <Group
      x={anchorX}
      y={anchorY}
      rotation={baseRot}
      draggable
      onDragStart={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onDragMove={(e) => {
        e.cancelBubble = true;
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        const nextXmm = Math.round(e.target.x() / SCALE);
        const nextZmm = Math.round(e.target.y() / SCALE);
        onDragCommit(nextXmm, nextZmm);
      }}
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
    >
      {/* Corte blanco cuando la puerta está sobre el muro */}
      {isWallMounted && (
        <Rect
          x={0}
          y={-WALL_STROKE / 2 - 2}
          width={r}
          height={WALL_STROKE + 4}
          fill="#f8fafc"
        />
      )}
      {/* Arco de abatimiento 90° punteado */}
      <Arc
        x={hingeX}
        y={0}
        innerRadius={0}
        outerRadius={r}
        angle={90}
        rotation={arcRotation}
        stroke={arcColor}
        strokeWidth={isSelected ? 2 : 1.1}
        dash={[4, 3]}
        fill={isSelected ? "rgba(2, 132, 199, 0.14)" : "rgba(100, 116, 139, 0.06)"}
      />
      {/* Hoja de la puerta */}
      <Line
        points={[hingeX, 0, leafX, leafY]}
        stroke={strokeColor}
        strokeWidth={isSelected ? 4 : 3}
      />
      {/* Área táctil sutil para arrastrar fácil */}
      <Rect
        x={0}
        y={-8}
        width={r}
        height={16}
        fill="transparent"
      />
      {door.quote_door && (
        <Rect
          x={hingeX - 3}
          y={-3}
          width={6}
          height={6}
          fill="#10b981"
          cornerRadius={2}
          listening={false}
        />
      )}
    </Group>
  );
}

export default function MasterFloorPlan2D({
  onOpenRoom,
}: {
  onOpenRoom?: () => void;
}) {
  const rooms = useSceneStore((s) => s.rooms);
  const scene = useSceneStore((s) => s.scene);
  const activeRoomIndex = useSceneStore((s) => s.activeRoomIndex);
  const selectedDoorId = useSceneStore((s) => s.selectedDoorId);
  const selectedWindowId = useSceneStore((s) => s.selectedWindowId);
  const switchRoom = useSceneStore((s) => s.switchRoom);
  const selectDoor = useSceneStore((s) => s.selectDoor);
  const selectWindow = useSceneStore((s) => s.selectWindow);
  const updateRoomFloorPlanPos = useSceneStore((s) => s.updateRoomFloorPlanPos);
  const updateArchitecturalDoor = useSceneStore((s) => s.updateArchitecturalDoor);
  const updateArchitecturalWindow = useSceneStore((s) => s.updateArchitecturalWindow);
  const rotateSelectedElement = useSceneStore((s) => s.rotateSelectedElement);
  const flipSelectedDoorSwing = useSceneStore((s) => s.flipSelectedDoorSwing);

  const resolvedRooms = rooms.map((r, i) => (i === activeRoomIndex ? scene : r));

  // Auto-disposición horizontal limpia para habitaciones sin floor_plan_pos previo
  let fallbackCursorX = 0;
  const positionsMm = resolvedRooms.map((r) => {
    const w = r.space.walls[0]?.length ?? 2600;
    const saved = r.space.floor_plan_pos;
    if (saved) return saved;
    const p = { x_mm: fallbackCursorX, y_mm: 0 };
    fallbackCursorX += w;
    return p;
  });

  const maxRightMm = Math.max(
    6000,
    ...resolvedRooms.map((r, i) => positionsMm[i]!.x_mm + (r.space.walls[0]?.length ?? 2600))
  );
  const maxBottomMm = Math.max(
    4500,
    ...resolvedRooms.map((r, i) => positionsMm[i]!.y_mm + (r.space.room_depth_mm ?? 3600))
  );

  const stageW = Math.max(920, maxRightMm * SCALE + PAD_PX * 2);
  const stageH = Math.max(580, maxBottomMm * SCALE + PAD_PX * 2);

  function snapRoomPos(roomIdx: number, rawXmm: number, rawYmm: number) {
    const current = resolvedRooms[roomIdx]!;
    const cw = current.space.walls[0]?.length ?? 2600;
    const cd = current.space.room_depth_mm ?? 3600;
    let sx = Math.max(0, rawXmm);
    let sy = Math.max(0, rawYmm);

    for (let i = 0; i < resolvedRooms.length; i++) {
      if (i === roomIdx) continue;
      const nw = resolvedRooms[i]!.space.walls[0]?.length ?? 2600;
      const nd = resolvedRooms[i]!.space.room_depth_mm ?? 3600;
      const np = positionsMm[i]!;

      const xCandidates = [
        np.x_mm,
        np.x_mm + nw,
        np.x_mm - cw,
        np.x_mm + nw - cw,
      ];
      for (const c of xCandidates) {
        if (Math.abs(sx - c) <= SNAP_MM) {
          sx = Math.max(0, c);
          break;
        }
      }

      const yCandidates = [
        np.y_mm,
        np.y_mm + nd,
        np.y_mm - cd,
        np.y_mm + nd - cd,
      ];
      for (const c of yCandidates) {
        if (Math.abs(sy - c) <= SNAP_MM) {
          sy = Math.max(0, c);
          break;
        }
      }
    }

    return { x_mm: Math.round(sx / 50) * 50, y_mm: Math.round(sy / 50) * 50 };
  }

  return (
    <div className="flex h-full w-full flex-col overflow-auto bg-slate-100 p-4 text-zinc-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
        <span className="font-bold text-zinc-900">
          🗺️ Plano Arquitectónico de la Casa ({resolvedRooms.length} espacios)
        </span>
        <div className="flex items-center gap-2">
          {selectedDoorId && (
            <div className="flex items-center gap-1 rounded-md border border-sky-400 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
              <button
                type="button"
                onClick={() => rotateSelectedElement()}
                className="rounded px-1.5 py-0.5 hover:bg-sky-200"
              >
                ↻ Rotar 90° (R)
              </button>
              <button
                type="button"
                onClick={() => flipSelectedDoorSwing()}
                className="rounded px-1.5 py-0.5 hover:bg-sky-200"
              >
                ⇄ Abatimiento (F)
              </button>
            </div>
          )}
          <span>
            Arrastra habitaciones (20 cm) o puertas (18 cm snap) • Doble clic para diseñar muebles
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-xl border border-zinc-300 bg-[#f8fafc] shadow-inner">
        <Stage
          width={stageW}
          height={stageH}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) selectDoor(null);
          }}
        >
          <Layer>
            {/* Cuadrícula arquitectónica sutil cada 1m */}
            {Array.from({ length: Math.ceil(stageW / (1000 * SCALE)) + 1 }).map((_, idx) => (
              <Line
                key={`gx_${idx}`}
                points={[PAD_PX + idx * 1000 * SCALE, 0, PAD_PX + idx * 1000 * SCALE, stageH]}
                stroke="#e2e8f0"
                strokeWidth={1}
                listening={false}
              />
            ))}
            {Array.from({ length: Math.ceil(stageH / (1000 * SCALE)) + 1 }).map((_, idx) => (
              <Line
                key={`gy_${idx}`}
                points={[0, PAD_PX + idx * 1000 * SCALE, stageW, PAD_PX + idx * 1000 * SCALE]}
                stroke="#e2e8f0"
                strokeWidth={1}
                listening={false}
              />
            ))}

            {resolvedRooms.map((room, idx) => {
              const wMm = room.space.walls[0]?.length ?? 2600;
              const dMm = room.space.room_depth_mm ?? 3600;
              const wPx = wMm * SCALE;
              const dPx = dMm * SCALE;
              const pos = positionsMm[idx]!;
              const xPx = PAD_PX + pos.x_mm * SCALE;
              const yPx = PAD_PX + pos.y_mm * SCALE;
              const isActive = idx === activeRoomIndex;
              const rType = room.space.space_type ?? "KITCHEN";
              const areaM2 = ((wMm / 1000) * (dMm / 1000)).toFixed(1);
              const mods = room.layers.carpentry?.modules ?? [];
              const fixtures = room.space.fixtures ?? [];
              const doors = room.space.architectural_doors ?? [];

              return (
                <Group
                  key={`${room.space.id}_${idx}`}
                  x={xPx}
                  y={yPx}
                  draggable
                  onDragEnd={(e) => {
                    const rawXmm = (e.target.x() - PAD_PX) / SCALE;
                    const rawYmm = (e.target.y() - PAD_PX) / SCALE;
                    const snapped = snapRoomPos(idx, rawXmm, rawYmm);
                    e.target.x(PAD_PX + snapped.x_mm * SCALE);
                    e.target.y(PAD_PX + snapped.y_mm * SCALE);
                    updateRoomFloorPlanPos(idx, snapped);
                  }}
                  onClick={() => {
                    if (idx !== activeRoomIndex) switchRoom(idx);
                  }}
                  onDblClick={() => {
                    switchRoom(idx);
                    onOpenRoom?.();
                  }}
                  onDblTap={() => {
                    switchRoom(idx);
                    onOpenRoom?.();
                  }}
                >
                  {/* Fondo habitación */}
                  <Rect
                    width={wPx}
                    height={dPx}
                    fill={isActive ? "#fffbeb" : "#ffffff"}
                    stroke="#18181b"
                    strokeWidth={WALL_STROKE}
                  />

                  {/* Resaltado de selección de habitación */}
                  {isActive && (
                    <Rect
                      x={4}
                      y={4}
                      width={Math.max(4, wPx - 8)}
                      height={Math.max(4, dPx - 8)}
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      dash={[6, 4]}
                      listening={false}
                    />
                  )}

                  {/* Siluetas de muebles ya diseñados */}
                  {mods.map((m) => {
                    const wId = normalizeWallId(m.wall_id);
                    const rect =
                      wId === "center"
                        ? {
                            x: m.position.x,
                            y: m.position.z - m.dimensions.depth / 2,
                            w: m.dimensions.width,
                            h: m.dimensions.depth,
                          }
                        : getRoomPerimeterRect(
                            wId,
                            m.position.x,
                            m.dimensions.width,
                            m.dimensions.depth,
                            wMm,
                            dMm
                          );
                    return (
                      <Rect
                        key={`fp_m_${m.id}`}
                        x={rect.x * SCALE}
                        y={rect.y * SCALE}
                        width={Math.max(4, rect.w * SCALE)}
                        height={Math.max(4, rect.h * SCALE)}
                        fill={
                          m.zone === "UPPER"
                            ? "rgba(120, 81, 52, 0.22)"
                            : "rgba(120, 81, 52, 0.45)"
                        }
                        stroke="#785134"
                        strokeWidth={0.8}
                        dash={m.zone === "UPPER" ? [3, 2] : undefined}
                        listening={false}
                      />
                    );
                  })}

                  {/* Siluetas de fixtures */}
                  {fixtures.map((f) => {
                    const wId = normalizeWallId(f.wall_id);
                    const rect =
                      wId === "center"
                        ? {
                            x: f.position.x,
                            y: f.position.z - f.dimensions.depth / 2,
                            w: f.dimensions.width,
                            h: f.dimensions.depth,
                          }
                        : getRoomPerimeterRect(
                            wId,
                            f.position.x,
                            f.dimensions.width,
                            f.dimensions.depth,
                            wMm,
                            dMm
                          );
                    return (
                      <Rect
                        key={`fp_f_${f.id}`}
                        x={rect.x * SCALE}
                        y={rect.y * SCALE}
                        width={Math.max(4, rect.w * SCALE)}
                        height={Math.max(4, rect.h * SCALE)}
                        fill="rgba(6, 182, 212, 0.16)"
                        stroke="#0891b2"
                        strokeWidth={0.8}
                        dash={[3, 2]}
                        listening={false}
                      />
                    );
                  })}

                  {/* Etiqueta central de habitación */}
                  <Text
                    x={0}
                    y={dPx / 2 - 18}
                    width={wPx}
                    align="center"
                    text={`${SPACE_ICONS[rType]} ${room.space.name}`}
                    fontSize={12}
                    fontStyle="bold"
                    fill="#18181b"
                    listening={false}
                  />
                  <Text
                    x={0}
                    y={dPx / 2}
                    width={wPx}
                    align="center"
                    text={`${fmtM(wMm)} × ${fmtM(dMm)} (${areaM2} m²)`}
                    fontSize={10}
                    fill="#52525b"
                    listening={false}
                  />

                  {/* Cota superior */}
                  <Text
                    x={0}
                    y={-18}
                    width={wPx}
                    align="center"
                    text={fmtM(wMm)}
                    fontSize={10}
                    fill="#334155"
                    listening={false}
                  />

                  {/* Ventanas arquitectónicas (corte blanco + doble línea paralela celeste) */}
                  {(room.space.architectural_windows ?? []).map((win) => {
                    const ww = Math.max(16, win.width_mm * SCALE);
                    const off = win.offset_mm * SCALE;
                    const isSelected = selectedWindowId === win.id && isActive;
                    let ax = 0;
                    let ay = 0;
                    let rot = 0;
                    if (win.wall_id === "w_back") {
                      ax = off;
                      ay = 0;
                      rot = 0;
                    } else if (win.wall_id === "w_front") {
                      ax = Math.max(0, wPx - (off + ww));
                      ay = dPx;
                      rot = 0;
                    } else if (win.wall_id === "w_left") {
                      ax = 0;
                      ay = Math.max(0, dPx - (off + ww));
                      rot = 90;
                    } else {
                      ax = wPx;
                      ay = off;
                      rot = 90;
                    }
                    const isVertical = win.wall_id === "w_left" || win.wall_id === "w_right";
                    return (
                      <Group
                        key={`fp_win_${win.id}`}
                        x={ax}
                        y={ay}
                        rotation={rot}
                        draggable
                        onDragStart={(e) => {
                          e.cancelBubble = true;
                          if (idx !== activeRoomIndex) switchRoom(idx);
                          selectWindow(win.id);
                        }}
                        onDragEnd={(e) => {
                          e.cancelBubble = true;
                          const wallLen = isVertical ? dMm : wMm;
                          const rawOff = isVertical
                            ? win.wall_id === "w_left"
                              ? dMm - e.target.y() / SCALE - win.width_mm
                              : e.target.y() / SCALE
                            : win.wall_id === "w_front"
                            ? wMm - e.target.x() / SCALE - win.width_mm
                            : e.target.x() / SCALE;
                          const clamped = Math.max(
                            0,
                            Math.min(Math.max(0, wallLen - win.width_mm), Math.round(rawOff / 50) * 50)
                          );
                          updateArchitecturalWindow(win.id, { offset_mm: clamped });
                        }}
                        onClick={(e) => {
                          e.cancelBubble = true;
                          if (idx !== activeRoomIndex) switchRoom(idx);
                          selectWindow(win.id);
                        }}
                      >
                        <Rect
                          x={0}
                          y={-WALL_STROKE / 2 - 2}
                          width={ww}
                          height={WALL_STROKE + 4}
                          fill="#f8fafc"
                        />
                        <Line
                          points={[0, -2, ww, -2]}
                          stroke={isSelected ? "#f59e0b" : "#0284c7"}
                          strokeWidth={isSelected ? 2.2 : 1.6}
                        />
                        <Line
                          points={[0, 2, ww, 2]}
                          stroke={isSelected ? "#f59e0b" : "#38bdf8"}
                          strokeWidth={isSelected ? 2.2 : 1.6}
                        />
                      </Group>
                    );
                  })}

                  {/* Puertas arquitectónicas con arco de abatimiento (arrastrables y rotables) */}
                  {doors.map((door) => (
                    <ArchitecturalDoorSymbol
                      key={door.id}
                      door={door}
                      roomWm={wMm}
                      roomDm={dMm}
                      isSelected={selectedDoorId === door.id && isActive}
                      onSelect={() => {
                        if (idx !== activeRoomIndex) switchRoom(idx);
                        selectDoor(door.id);
                      }}
                      onDragCommit={(xMm, zMm) => {
                        if (idx !== activeRoomIndex) switchRoom(idx);
                        const SNAP = 180;
                        const dBack = Math.abs(zMm);
                        const dFront = Math.abs(zMm - dMm);
                        const dLeft = Math.abs(xMm);
                        const dRight = Math.abs(xMm - wMm);
                        const minD = Math.min(dBack, dFront, dLeft, dRight);
                        if (minD <= SNAP) {
                          if (minD === dBack) {
                            updateArchitecturalDoor(door.id, {
                              wall_id: "w_back",
                              offset_mm: Math.max(0, Math.min(Math.max(0, wMm - door.width_mm), xMm)),
                              free_pos: null,
                            });
                          } else if (minD === dFront) {
                            updateArchitecturalDoor(door.id, {
                              wall_id: "w_front",
                              offset_mm: Math.max(0, Math.min(Math.max(0, wMm - door.width_mm), xMm)),
                              free_pos: null,
                            });
                          } else if (minD === dLeft) {
                            updateArchitecturalDoor(door.id, {
                              wall_id: "w_left",
                              offset_mm: Math.max(0, Math.min(Math.max(0, dMm - door.width_mm), zMm)),
                              free_pos: null,
                            });
                          } else {
                            updateArchitecturalDoor(door.id, {
                              wall_id: "w_right",
                              offset_mm: Math.max(0, Math.min(Math.max(0, dMm - door.width_mm), zMm)),
                              free_pos: null,
                            });
                          }
                        } else {
                          updateArchitecturalDoor(door.id, {
                            free_pos: {
                              x_mm: Math.max(0, Math.min(wMm, xMm)),
                              z_mm: Math.max(0, Math.min(dMm, zMm)),
                            },
                          });
                        }
                      }}
                    />
                  ))}
                </Group>
              );
            })}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
