"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ContactShadows } from "@react-three/drei";
import {
  normalizeWallId,
  type ArchitecturalDoor,
  type ArchitecturalWindow,
  type CarpentryModule,
  type CountertopStyle,
  type SpaceType,
  type WallId,
} from "@/verticals/carpentry/schemas/scene.schema";
import { getFormicaSwatchById } from "@/verticals/carpentry/catalog/visualCatalog";
import { getWoodCanvasTexture } from "@/verticals/carpentry/components/viewer3d/woodTextureGenerator";
import {
  getBacksplashTexture,
  getCountertopStyleMeta,
  getCountertopTexture,
  getFloorStyleMeta,
  getFloorStyleTexture,
  type BacksplashStyle,
  type BacksplashTextureStyle,
  type FloorStyleId,
} from "@/verticals/carpentry/components/viewer3d/architecturalTextures";
import {
  ROOM_PRESETS,
  type RoomPresetId,
} from "@/verticals/carpentry/components/viewer3d/roomPresets";

const MM_TO_M = 0.001;
const COUNTER_THICKNESS = 0.028;
const COUNTER_OVERHANG = 0.02;
const BACKSPLASH_HEIGHT = 0.6;
const BACKSPLASH_THICKNESS = 0.012;

type WallVisState = "opaque" | "ghost" | "hidden";

function applyGroupWallState(group: THREE.Group | null, next: WallVisState) {
  if (!group || group.userData.__visState === next) return;
  group.userData.__visState = next;

  if (next === "hidden") {
    group.visible = false;
    return;
  }

  group.visible = true;
  const isGhost = next === "ghost";
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    const prevTransparent = mat.transparent;
    mat.transparent = isGhost;
    mat.opacity = isGhost ? 0.06 : 1;
    mat.depthWrite = !isGhost;
    if (prevTransparent !== isGhost) {
      mat.needsUpdate = true;
    }
  });
}

interface WallCounterSpan {
  minOffset: number;
  maxOffset: number;
  width: number;
  centerOffset: number;
  topY: number;
  maxDepth: number;
}

function computeWallCounterSpan(pool: CarpentryModule[]): WallCounterSpan | null {
  const candidates = pool.filter(
    (m) =>
      m.zone === "LOWER" &&
      m.sections[0]?.function !== "APPLIANCE_SPACE" &&
      m.dimensions.height <= 1200
  );
  if (candidates.length === 0) return null;

  let minOffset = Infinity;
  let maxOffset = -Infinity;
  let maxTopY = -Infinity;
  let maxDepth = -Infinity;

  for (const mod of candidates) {
    const start = mod.position.x * MM_TO_M;
    const end = (mod.position.x + mod.dimensions.width) * MM_TO_M;
    const top = (mod.position.y + mod.dimensions.height) * MM_TO_M;
    const d = mod.dimensions.depth * MM_TO_M;

    if (start < minOffset) minOffset = start;
    if (end > maxOffset) maxOffset = end;
    if (top > maxTopY) maxTopY = top;
    if (d > maxDepth) maxDepth = d;
  }

  if (!Number.isFinite(minOffset) || !Number.isFinite(maxOffset) || maxOffset <= minOffset) {
    return null;
  }

  return {
    minOffset,
    maxOffset,
    width: maxOffset - minOffset,
    centerOffset: (minOffset + maxOffset) / 2,
    topY: maxTopY,
    maxDepth,
  };
}

function ModuleBacksplashPanel({
  mod,
  roomW,
  roomD,
  style,
  hasCountertop,
}: {
  mod: CarpentryModule;
  roomW: number;
  roomD: number;
  style: BacksplashTextureStyle;
  hasCountertop: boolean;
}) {
  const texture = useMemo(() => getBacksplashTexture(style), [style]);
  const wallId = normalizeWallId(mod.wall_id);
  if (wallId === "center") return null;

  const w = mod.dimensions.width * MM_TO_M;
  const offsetAlongWall = (mod.position.x + mod.dimensions.width / 2) * MM_TO_M;
  const topY =
    (mod.position.y + mod.dimensions.height) * MM_TO_M +
    (hasCountertop ? COUNTER_THICKNESS : 0);
  const centerY = topY + BACKSPLASH_HEIGHT / 2;
  const isStone = style === "STONE_GREY";

  let position: [number, number, number];
  let args: [number, number, number];

  if (wallId === "w_left") {
    position = [-roomW / 2 + BACKSPLASH_THICKNESS / 2, centerY, roomD / 2 - offsetAlongWall];
    args = [BACKSPLASH_THICKNESS, BACKSPLASH_HEIGHT, w];
  } else if (wallId === "w_right") {
    position = [roomW / 2 - BACKSPLASH_THICKNESS / 2, centerY, -roomD / 2 + offsetAlongWall];
    args = [BACKSPLASH_THICKNESS, BACKSPLASH_HEIGHT, w];
  } else if (wallId === "w_front") {
    position = [roomW / 2 - offsetAlongWall, centerY, roomD / 2 - BACKSPLASH_THICKNESS / 2];
    args = [w, BACKSPLASH_HEIGHT, BACKSPLASH_THICKNESS];
  } else {
    position = [-roomW / 2 + offsetAlongWall, centerY, -roomD / 2 + BACKSPLASH_THICKNESS / 2];
    args = [w, BACKSPLASH_HEIGHT, BACKSPLASH_THICKNESS];
  }

  return (
    <mesh position={position} receiveShadow>
      <boxGeometry args={args} />
      <meshPhysicalMaterial
        key={`bs_mod_${mod.id}_${style}`}
        color="#ffffff"
        map={texture ?? undefined}
        roughness={isStone ? 0.72 : 0.16}
        metalness={0.03}
        clearcoat={isStone ? 0.1 : 0.6}
        clearcoatRoughness={isStone ? 0.3 : 0.08}
      />
    </mesh>
  );
}

function ArchitecturalDoor3D({
  door,
  roomW,
  roomD,
  isSelected,
  onSelectDoor,
}: {
  door: ArchitecturalDoor;
  roomW: number;
  roomD: number;
  isSelected: boolean;
  onSelectDoor?: (doorId: string) => void;
}) {
  const sw = getFormicaSwatchById(door.swatch_id);
  const map = useMemo(
    () => getWoodCanvasTexture(sw.id, "VERTICAL"),
    [sw.id]
  );

  const dw = door.width_mm * MM_TO_M;
  const dh = door.height_mm * MM_TO_M;
  const off = door.offset_mm * MM_TO_M;
  const frameT = 0.055;
  const leafT = 0.04;
  const isLeftHandle =
    door.swing_dir === "IN_RIGHT" || door.swing_dir === "OUT_RIGHT";
  const handleX = isLeftHandle ? -dw / 2 + 0.08 : dw / 2 - 0.08;
  const extraRotY = ((door.rotation_deg ?? 0) * Math.PI) / 180;

  let pos: [number, number, number];
  let rotY = 0;

  if (door.free_pos) {
    pos = [
      -roomW / 2 + door.free_pos.x_mm * MM_TO_M,
      dh / 2,
      -roomD / 2 + door.free_pos.z_mm * MM_TO_M,
    ];
    rotY = extraRotY;
  } else if (door.wall_id === "w_left") {
    pos = [-roomW / 2 + leafT / 2 + 0.004, dh / 2, -roomD / 2 + off + dw / 2];
    rotY = Math.PI / 2 + extraRotY;
  } else if (door.wall_id === "w_right") {
    pos = [roomW / 2 - leafT / 2 - 0.004, dh / 2, -roomD / 2 + off + dw / 2];
    rotY = -Math.PI / 2 + extraRotY;
  } else if (door.wall_id === "w_front") {
    pos = [-roomW / 2 + off + dw / 2, dh / 2, roomD / 2 - leafT / 2 - 0.004];
    rotY = Math.PI + extraRotY;
  } else {
    pos = [-roomW / 2 + off + dw / 2, dh / 2, -roomD / 2 + leafT / 2 + 0.004];
    rotY = extraRotY;
  }

  return (
    <group
      position={pos}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectDoor?.(door.id);
      }}
    >
      {/* Marco / Chambranas */}
      {door.include_frame && (
        <>
          <mesh position={[-dw / 2 - frameT / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[frameT, dh + frameT, leafT + 0.025]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.55} />
          </mesh>
          <mesh position={[dw / 2 + frameT / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[frameT, dh + frameT, leafT + 0.025]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.55} />
          </mesh>
          <mesh position={[0, dh / 2 + frameT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[dw + frameT * 2, frameT, leafT + 0.025]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.55} />
          </mesh>
        </>
      )}

      {/* Hoja entamborada */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[dw, dh, leafT]} />
        <meshPhysicalMaterial
          key={`adoor_${door.id}_${sw.id}`}
          color={map ? "#ffffff" : sw.hex}
          map={map ?? undefined}
          roughness={sw.roughness}
          clearcoat={sw.clearcoat}
          clearcoatRoughness={0.1}
        />
      </mesh>

      {/* Resaltado ámbar al seleccionar la puerta en 3D */}
      {isSelected && (
        <mesh>
          <boxGeometry args={[dw + frameT * 2 + 0.04, dh + frameT + 0.04, leafT + 0.08]} />
          <meshBasicMaterial color="#f59e0b" wireframe />
        </mesh>
      )}

      {/* Manilla / Cerradura metálica */}
      <group position={[handleX, -dh / 2 + 0.98, leafT / 2 + 0.012]}>
        <mesh>
          <boxGeometry args={[0.045, 0.14, 0.008]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[isLeftHandle ? 0.04 : -0.04, 0, 0.032]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.009, 0.009, 0.11, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}

function ArchitecturalWindow3D({
  win,
  roomW,
  roomD,
  isSelected,
  onSelectWindow,
}: {
  win: ArchitecturalWindow;
  roomW: number;
  roomD: number;
  isSelected: boolean;
  onSelectWindow?: (id: string) => void;
}) {
  const w = win.width_mm * MM_TO_M;
  const h = win.height_mm * MM_TO_M;
  const off = win.offset_mm * MM_TO_M;
  const sillY = win.sill_height_mm * MM_TO_M;
  const centerY = sillY + h / 2;
  const frameColor =
    win.frame_color === "WHITE"
      ? "#f8fafc"
      : win.frame_color === "ALUMINUM"
      ? "#cbd5e1"
      : "#18181b";
  const frameT = 0.045;
  const frameD = 0.075;

  let pos: [number, number, number];
  let rotY = 0;

  if (win.wall_id === "w_left") {
    pos = [-roomW / 2 + 0.015, centerY, roomD / 2 - (off + w / 2)];
    rotY = Math.PI / 2;
  } else if (win.wall_id === "w_right") {
    pos = [roomW / 2 - 0.015, centerY, -roomD / 2 + (off + w / 2)];
    rotY = -Math.PI / 2;
  } else if (win.wall_id === "w_front") {
    pos = [roomW / 2 - (off + w / 2), centerY, roomD / 2 - 0.015];
    rotY = Math.PI;
  } else {
    pos = [-roomW / 2 + (off + w / 2), centerY, -roomD / 2 + 0.015];
    rotY = 0;
  }

  return (
    <group
      position={pos}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectWindow?.(win.id);
      }}
    >
      {/* Marco perimetral metálico */}
      <mesh position={[0, h / 2 - frameT / 2, 0]} castShadow>
        <boxGeometry args={[w, frameT, frameD]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, -h / 2 + frameT / 2, 0]} castShadow>
        <boxGeometry args={[w, frameT, frameD]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[-w / 2 + frameT / 2, 0, 0]} castShadow>
        <boxGeometry args={[frameT, Math.max(0.08, h - frameT * 2), frameD]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[w / 2 - frameT / 2, 0, 0]} castShadow>
        <boxGeometry args={[frameT, Math.max(0.08, h - frameT * 2), frameD]} />
        <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.35} />
      </mesh>

      {/* Parteluz vertical central si es corrediza */}
      {win.style === "SLIDING" && (
        <mesh position={[0, 0, 0.008]} castShadow>
          <boxGeometry args={[0.036, Math.max(0.08, h - frameT * 2), frameD * 0.7]} />
          <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.35} />
        </mesh>
      )}

      {/* Panel de vidrio celeste claro luminoso */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[Math.max(0.1, w - frameT * 2), Math.max(0.1, h - frameT * 2), 0.014]} />
        <meshPhysicalMaterial
          color="#dbeafe"
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          emissive="#e0f2fe"
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* Resaltado ámbar al seleccionar */}
      {isSelected && (
        <mesh>
          <boxGeometry args={[w + 0.06, h + 0.06, frameD + 0.06]} />
          <meshBasicMaterial color="#f59e0b" wireframe />
        </mesh>
      )}
    </group>
  );
}

export default function ArchitecturalStage({
  wallWidthM,
  roomDepthM = 3.6,
  wallHeightM,
  modules,
  lowerModules,
  architecturalDoors = [],
  architecturalWindows = [],
  selectedDoorId = null,
  selectedWindowId = null,
  onSelectDoor,
  onSelectWindow,
  renderEnvironmentBg = true,
  renderContactShadows = true,
  showroomEnabled,
  backsplashStyle,
  roomPreset = "WHITE_GRAY",
  floorStyle = "AUTO",
  countertopStyle,
  spaceType = "KITCHEN",
}: {
  wallWidthM: number;
  roomDepthM?: number;
  wallHeightM: number;
  modules?: CarpentryModule[];
  lowerModules?: CarpentryModule[];
  architecturalDoors?: ArchitecturalDoor[];
  architecturalWindows?: ArchitecturalWindow[];
  selectedDoorId?: string | null;
  selectedWindowId?: string | null;
  onSelectDoor?: (doorId: string) => void;
  onSelectWindow?: (windowId: string) => void;
  renderEnvironmentBg?: boolean;
  renderContactShadows?: boolean;
  showroomEnabled: boolean;
  showProps?: boolean;
  backsplashStyle: BacksplashStyle;
  roomPreset?: RoomPresetId;
  floorStyle?: FloorStyleId;
  countertopStyle?: CountertopStyle;
  spaceType?: SpaceType;
}) {
  const preset = ROOM_PRESETS[roomPreset];
  const floorMeta = getFloorStyleMeta(floorStyle);

  const effectiveCountertop: CountertopStyle =
    countertopStyle ??
    (spaceType === "KITCHEN" || spaceType === "BATHROOM" ? "QUARTZ_WHITE" : "NONE");
  const counterMeta = getCountertopStyleMeta(effectiveCountertop);

  const floorTexture = useMemo(
    () =>
      showroomEnabled
        ? getFloorStyleTexture(floorStyle, preset.floorBase, preset.floorGrout)
        : null,
    [showroomEnabled, floorStyle, preset.floorBase, preset.floorGrout]
  );

  const countertopTexture = useMemo(
    () =>
      showroomEnabled && effectiveCountertop !== "NONE"
        ? getCountertopTexture(effectiveCountertop)
        : null,
    [showroomEnabled, effectiveCountertop]
  );

  const allModules = useMemo(
    () => modules ?? lowerModules ?? [],
    [modules, lowerModules]
  );

  const wallGroups = useMemo(() => {
    const map: Record<WallId, CarpentryModule[]> = {
      w_back: [],
      w_left: [],
      w_right: [],
      w_front: [],
      center: [],
    };
    for (const m of allModules) {
      map[normalizeWallId(m.wall_id)].push(m);
    }
    return map;
  }, [allModules]);

  const backSpan = useMemo(
    () => computeWallCounterSpan(wallGroups.w_back),
    [wallGroups.w_back]
  );
  const leftSpan = useMemo(
    () => computeWallCounterSpan(wallGroups.w_left),
    [wallGroups.w_left]
  );
  const rightSpan = useMemo(
    () => computeWallCounterSpan(wallGroups.w_right),
    [wallGroups.w_right]
  );
  const frontSpan = useMemo(
    () => computeWallCounterSpan(wallGroups.w_front),
    [wallGroups.w_front]
  );

  const backsplashModules = useMemo(
    () =>
      allModules.filter(
        (m) => m.has_backsplash === true && normalizeWallId(m.wall_id) !== "center"
      ),
    [allModules]
  );

  const centerBaseModules = useMemo(
    () =>
      wallGroups.center.filter(
        (m) =>
          m.zone === "LOWER" &&
          m.sections[0]?.function !== "APPLIANCE_SPACE" &&
          m.dimensions.height <= 1200
      ),
    [wallGroups.center]
  );

  const stageRootRef = useRef<THREE.Group>(null);
  const localCamPosRef = useMemo(() => new THREE.Vector3(), []);
  const leftWallGroupRef = useRef<THREE.Group>(null);
  const rightWallGroupRef = useRef<THREE.Group>(null);
  const backWallGroupRef = useRef<THREE.Group>(null);
  const frontWallGroupRef = useRef<THREE.Group>(null);
  const ceilingGroupRef = useRef<THREE.Group>(null);

  const roomW = Math.max(wallWidthM, 2.0);
  const roomD = Math.max(roomDepthM, 2.0);

  useFrame(({ camera }) => {
    if (!showroomEnabled) return;
    localCamPosRef.copy(camera.position);
    if (stageRootRef.current) {
      stageRootRef.current.worldToLocal(localCamPosRef);
    }
    const { x, y, z } = localCamPosRef;
    const leftEdge = -roomW / 2;
    const rightEdge = roomW / 2;
    const backEdge = -roomD / 2;
    const frontEdge = roomD / 2;

    const leftState: WallVisState =
      x < leftEdge ? "hidden" : x < leftEdge + 0.35 ? "ghost" : "opaque";
    const rightState: WallVisState =
      x > rightEdge ? "hidden" : x > rightEdge - 0.35 ? "ghost" : "opaque";
    const backState: WallVisState =
      z < backEdge ? "hidden" : z < backEdge + 0.35 ? "ghost" : "opaque";
    const frontState: WallVisState =
      z > frontEdge ? "hidden" : z > frontEdge - 0.35 ? "ghost" : "opaque";

    applyGroupWallState(leftWallGroupRef.current, leftState);
    applyGroupWallState(rightWallGroupRef.current, rightState);
    applyGroupWallState(backWallGroupRef.current, backState);
    applyGroupWallState(frontWallGroupRef.current, frontState);

    const hideCeiling = y > wallHeightM - 0.25;
    if (ceilingGroupRef.current && ceilingGroupRef.current.visible === hideCeiling) {
      ceilingGroupRef.current.visible = !hideCeiling;
    }
  });

  if (!showroomEnabled) return null;

  const wallT = 0.12;
  const backWallZ = -roomD / 2;
  const frontWallZ = roomD / 2;
  const leftWallX = -roomW / 2;
  const rightWallX = roomW / 2;

  const backWallColor = preset.backWall;
  const sideWallColor = preset.sideWalls;
  const ceilingColor = preset.ceiling;
  const baseboardColor = preset.baseboard;
  const baseboardH = 0.09;
  const baseboardD = 0.014;

  const backWindows = architecturalWindows.filter((w) => w.wall_id === "w_back");
  const leftWindows = architecturalWindows.filter((w) => w.wall_id === "w_left");
  const rightWindows = architecturalWindows.filter((w) => w.wall_id === "w_right");
  const frontWindows = architecturalWindows.filter((w) => w.wall_id === "w_front");

  // Focos empotrados en el techo
  const spotRows = spaceType === "CLOSET" ? [-roomD * 0.24, roomD * 0.18] : [-roomD * 0.2];
  const spotXs = [-roomW * 0.28, 0, roomW * 0.28];

  // Tope / Encimera controlado desde store
  const showCountertop = effectiveCountertop !== "NONE";
  const counterColor = countertopTexture ? "#ffffff" : counterMeta.hex;
  const globalBacksplashFallback: BacksplashTextureStyle =
    backsplashStyle !== "NONE" ? backsplashStyle : "MARBLE_GREEN";

  return (
    <group ref={stageRootRef}>
      {renderEnvironmentBg && <color attach="background" args={[preset.background]} />}

      {/* Piso amplio con textura independiente */}
      <mesh position={[0, 0, 0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[roomW + 6, roomD + 6]} />
        <meshPhysicalMaterial
          key={`floor_${preset.id}_${floorStyle}`}
          color="#ffffff"
          map={floorTexture ?? undefined}
          roughness={floorMeta.roughness}
          clearcoat={floorMeta.clearcoat}
          clearcoatRoughness={0.14}
          metalness={0.04}
        />
      </mesh>

      {/* Pared trasera (lisa + ventanas propias) */}
      <group ref={backWallGroupRef}>
        <mesh position={[0, wallHeightM / 2, backWallZ - wallT / 2]} receiveShadow>
          <boxGeometry args={[roomW + wallT * 2, wallHeightM, wallT]} />
          <meshStandardMaterial color={backWallColor} roughness={0.88} />
        </mesh>
        <mesh position={[0, baseboardH / 2, backWallZ + baseboardD / 2]} receiveShadow>
          <boxGeometry args={[roomW, baseboardH, baseboardD]} />
          <meshStandardMaterial color={baseboardColor} roughness={0.45} />
        </mesh>
        {backWindows.map((win) => (
          <ArchitecturalWindow3D
            key={win.id}
            win={win}
            roomW={roomW}
            roomD={roomD}
            isSelected={selectedWindowId === win.id}
            onSelectWindow={onSelectWindow}
          />
        ))}
      </group>

      {/* Pared lateral izquierda (lisa + ventanas propias) */}
      <group ref={leftWallGroupRef}>
        <mesh position={[leftWallX - wallT / 2, wallHeightM / 2, 0]} receiveShadow>
          <boxGeometry args={[wallT, wallHeightM, roomD]} />
          <meshStandardMaterial color={sideWallColor} roughness={0.92} />
        </mesh>
        <mesh position={[leftWallX + baseboardD / 2, baseboardH / 2, 0]} receiveShadow>
          <boxGeometry args={[baseboardD, baseboardH, roomD]} />
          <meshStandardMaterial color={baseboardColor} roughness={0.45} />
        </mesh>
        {leftWindows.map((win) => (
          <ArchitecturalWindow3D
            key={win.id}
            win={win}
            roomW={roomW}
            roomD={roomD}
            isSelected={selectedWindowId === win.id}
            onSelectWindow={onSelectWindow}
          />
        ))}
      </group>

      {/* Pared lateral derecha (lisa + ventanas propias, sin ventana fija quemada) */}
      <group ref={rightWallGroupRef}>
        <mesh position={[rightWallX + wallT / 2, wallHeightM / 2, 0]} receiveShadow>
          <boxGeometry args={[wallT, wallHeightM, roomD]} />
          <meshStandardMaterial color={sideWallColor} roughness={0.92} />
        </mesh>
        <mesh position={[rightWallX - baseboardD / 2, baseboardH / 2, 0]} receiveShadow>
          <boxGeometry args={[baseboardD, baseboardH, roomD]} />
          <meshStandardMaterial color={baseboardColor} roughness={0.45} />
        </mesh>
        {rightWindows.map((win) => (
          <ArchitecturalWindow3D
            key={win.id}
            win={win}
            roomW={roomW}
            roomD={roomD}
            isSelected={selectedWindowId === win.id}
            onSelectWindow={onSelectWindow}
          />
        ))}
      </group>

      {/* Pared frontal (4ta pared con cutaway 360° + ventanas propias) */}
      <group ref={frontWallGroupRef}>
        <mesh position={[0, wallHeightM / 2, frontWallZ + wallT / 2]} receiveShadow>
          <boxGeometry args={[roomW + wallT * 2, wallHeightM, wallT]} />
          <meshStandardMaterial color={sideWallColor} roughness={0.88} />
        </mesh>
        <mesh position={[0, baseboardH / 2, frontWallZ - baseboardD / 2]} receiveShadow>
          <boxGeometry args={[roomW, baseboardH, baseboardD]} />
          <meshStandardMaterial color={baseboardColor} roughness={0.45} />
        </mesh>
        {frontWindows.map((win) => (
          <ArchitecturalWindow3D
            key={win.id}
            win={win}
            roomW={roomW}
            roomD={roomD}
            isSelected={selectedWindowId === win.id}
            onSelectWindow={onSelectWindow}
          />
        ))}
      </group>

      {/* Techo y focos empotrados */}
      <group ref={ceilingGroupRef}>
        <mesh position={[0, wallHeightM + 0.04, 0]} receiveShadow>
          <boxGeometry args={[roomW + wallT * 2, 0.08, roomD + 0.2]} />
          <meshStandardMaterial color={ceilingColor} roughness={0.95} />
        </mesh>

        {/* Focos empotrados cálidos en techo */}
        {spotRows.map((sz, rIdx) =>
          spotXs.map((sx, cIdx) => (
            <group key={`${rIdx}_${cIdx}`} position={[sx, wallHeightM - 0.002, sz]}>
              <mesh>
                <cylinderGeometry args={[0.062, 0.062, 0.008, 22]} />
                <meshStandardMaterial color="#e5e7eb" roughness={0.4} metalness={0.2} />
              </mesh>
              <mesh position={[0, -0.003, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.006, 20]} />
                <meshStandardMaterial
                  color="#fffbeb"
                  emissive="#fde68a"
                  emissiveIntensity={2.2}
                />
              </mesh>
            </group>
          ))
        )}
      </group>

      {renderContactShadows && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={preset.contactOpacity}
          scale={Math.max(roomW, roomD) + 5}
          blur={1.75}
          far={2.4}
          resolution={1024}
        />
      )}

      {/* Topes continuos por pared */}
      {showCountertop && backSpan && (
        <mesh
          position={[
            -roomW / 2 + backSpan.centerOffset,
            backSpan.topY + COUNTER_THICKNESS / 2,
            backWallZ + (backSpan.maxDepth + COUNTER_OVERHANG) / 2,
          ]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              backSpan.width,
              COUNTER_THICKNESS,
              backSpan.maxDepth + COUNTER_OVERHANG,
            ]}
          />
          <meshPhysicalMaterial
            key={`ct_back_${effectiveCountertop}`}
            color={counterColor}
            map={countertopTexture ?? undefined}
            roughness={counterMeta.roughness}
            metalness={0.04}
            clearcoat={counterMeta.clearcoat}
            clearcoatRoughness={0.12}
          />
        </mesh>
      )}

      {showCountertop && leftSpan && (
        <mesh
          position={[
            leftWallX + (leftSpan.maxDepth + COUNTER_OVERHANG) / 2,
            leftSpan.topY + COUNTER_THICKNESS / 2,
            roomD / 2 - leftSpan.centerOffset,
          ]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              leftSpan.maxDepth + COUNTER_OVERHANG,
              COUNTER_THICKNESS,
              leftSpan.width,
            ]}
          />
          <meshPhysicalMaterial
            key={`ct_left_${effectiveCountertop}`}
            color={counterColor}
            map={countertopTexture ?? undefined}
            roughness={counterMeta.roughness}
            metalness={0.04}
            clearcoat={counterMeta.clearcoat}
            clearcoatRoughness={0.12}
          />
        </mesh>
      )}

      {showCountertop && rightSpan && (
        <mesh
          position={[
            rightWallX - (rightSpan.maxDepth + COUNTER_OVERHANG) / 2,
            rightSpan.topY + COUNTER_THICKNESS / 2,
            backWallZ + rightSpan.centerOffset,
          ]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              rightSpan.maxDepth + COUNTER_OVERHANG,
              COUNTER_THICKNESS,
              rightSpan.width,
            ]}
          />
          <meshPhysicalMaterial
            key={`ct_right_${effectiveCountertop}`}
            color={counterColor}
            map={countertopTexture ?? undefined}
            roughness={counterMeta.roughness}
            metalness={0.04}
            clearcoat={counterMeta.clearcoat}
            clearcoatRoughness={0.12}
          />
        </mesh>
      )}

      {showCountertop && frontSpan && (
        <mesh
          position={[
            rightWallX - frontSpan.centerOffset,
            frontSpan.topY + COUNTER_THICKNESS / 2,
            frontWallZ - (frontSpan.maxDepth + COUNTER_OVERHANG) / 2,
          ]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[
              frontSpan.width,
              COUNTER_THICKNESS,
              frontSpan.maxDepth + COUNTER_OVERHANG,
            ]}
          />
          <meshPhysicalMaterial
            key={`ct_front_${effectiveCountertop}`}
            color={counterColor}
            map={countertopTexture ?? undefined}
            roughness={counterMeta.roughness}
            metalness={0.04}
            clearcoat={counterMeta.clearcoat}
            clearcoatRoughness={0.12}
          />
        </mesh>
      )}

      {/* Tope en islas / módulos de centro */}
      {showCountertop &&
        centerBaseModules.map((mod) => {
          const w = mod.dimensions.width * MM_TO_M;
          const d = mod.dimensions.depth * MM_TO_M;
          const x = -roomW / 2 + (mod.position.x + mod.dimensions.width / 2) * MM_TO_M;
          const z = backWallZ + mod.position.z * MM_TO_M;
          const topY = (mod.position.y + mod.dimensions.height) * MM_TO_M;
          const rotY = ((mod.rotation_deg ?? 0) * Math.PI) / 180;
          return (
            <mesh
              key={`island_top_${mod.id}`}
              position={[x, topY + COUNTER_THICKNESS / 2, z]}
              rotation={[0, rotY, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[w + 0.008, COUNTER_THICKNESS, d + COUNTER_OVERHANG * 2]}
              />
              <meshPhysicalMaterial
                key={`ct_island_${mod.id}_${effectiveCountertop}`}
                color={counterColor}
                map={countertopTexture ?? undefined}
                roughness={counterMeta.roughness}
                metalness={0.04}
                clearcoat={counterMeta.clearcoat}
                clearcoatRoughness={0.12}
              />
            </mesh>
          );
        })}

      {/* Salpicadero manual por módulo */}
      {backsplashModules.map((mod) => (
        <ModuleBacksplashPanel
          key={`mod_bs_${mod.id}`}
          mod={mod}
          roomW={roomW}
          roomD={roomD}
          style={(mod.backsplash_style ?? globalBacksplashFallback) as BacksplashTextureStyle}
          hasCountertop={showCountertop}
        />
      ))}

      {/* Puertas entamboradas / de paso en 3D */}
      {architecturalDoors.map((door) => (
        <ArchitecturalDoor3D
          key={`ad3d_${door.id}`}
          door={door}
          roomW={roomW}
          roomD={roomD}
          isSelected={selectedDoorId === door.id}
          onSelectDoor={onSelectDoor}
        />
      ))}

      {spaceType === "CLOSET" && (
        <group>
          {/* Alfombra rectangular suave centrada en el vestidor */}
          <mesh position={[0, 0.005, 0.1]} receiveShadow>
            <boxGeometry args={[Math.min(roomW * 0.65, 2.2), 0.01, Math.min(roomD * 0.55, 1.8)]} />
            <meshStandardMaterial color="#e6dfd5" roughness={0.98} metalness={0} />
          </mesh>
          <mesh position={[0, 0.007, 0.1]} receiveShadow>
            <boxGeometry
              args={[
                Math.max(0.8, Math.min(roomW * 0.65, 2.2) - 0.14),
                0.008,
                Math.max(0.8, Math.min(roomD * 0.55, 1.8) - 0.14),
              ]}
            />
            <meshStandardMaterial color="#d8cfc2" roughness={0.98} metalness={0} />
          </mesh>
        </group>
      )}
    </group>
  );
}
