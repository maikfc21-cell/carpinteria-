"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Grid, OrbitControls } from "@react-three/drei";
import { useSceneStore, type LedStrip, type PlinthConfig } from "@/store/useSceneStore";
import {
  normalizeWallId,
  type CarpentryModule,
  type CountertopStyle,
  type HandleFinish,
  type HandleStyle,
  type SpaceType,
} from "@/verticals/carpentry/schemas/scene.schema";
import {
  findFormicaSwatchById,
  getFormicaSwatchById,
  getHandleFinishById,
  type HandleFinishOption,
} from "@/verticals/carpentry/catalog/visualCatalog";
import { getWoodCanvasTexture } from "@/verticals/carpentry/components/viewer3d/woodTextureGenerator";
import ArchitecturalStage from "@/verticals/carpentry/components/viewer3d/ArchitecturalStage";
import SpaceFixtures3D from "@/verticals/carpentry/components/viewer3d/SpaceFixtures3D";
import type {
  BacksplashStyle,
  FloorStyleId,
} from "@/verticals/carpentry/components/viewer3d/architecturalTextures";
import {
  ROOM_PRESETS,
  type RoomPresetId,
} from "@/verticals/carpentry/components/viewer3d/roomPresets";

const MM_TO_M = 0.001;

interface FaceMaterialProps {
  color: string;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  metalness: number;
  map: THREE.CanvasTexture | null;
  swatchKey: string;
}

interface ResolvedFinishStyle {
  front: FaceMaterialProps;
  carcass: FaceMaterialProps;
}

function getFinishStyle(
  finishType: string,
  carcassId: string,
  swatchId?: string,
  fullBodyLaminate?: boolean
): ResolvedFinishStyle {
  const baseCarcassColor =
    carcassId === "cat_melamina_color"
      ? "#d6d3d1"
      : carcassId === "cat_mdf_crudo"
      ? "#c4a484"
      : "#f1f5f9";

  let frontColor = "#f8fafc";
  let roughness = 0.48;
  let clearcoat = 0;
  let clearcoatRoughness = 0.08;
  let metalness = 0.03;
  let frontMap: THREE.CanvasTexture | null = null;
  let swatchKey = "solid_default";

  if (finishType === "FORMICA") {
    const swatch = getFormicaSwatchById(swatchId);
    frontColor = swatch.hex;
    roughness = swatch.roughness;
    clearcoat = swatch.clearcoat;
    clearcoatRoughness = 0.08;
    metalness = swatch.finish === "GLOSS" ? 0.06 : 0.03;
    frontMap = getWoodCanvasTexture(swatch.id, "VERTICAL");
    swatchKey = `${swatch.id}::VERTICAL`;
  } else if (finishType === "VENEER") {
    frontColor = "#a47551";
    roughness = 0.55;
    clearcoat = 0.08;
    clearcoatRoughness = 0.14;
    metalness = 0.04;
  }

  const laminateCarcass = Boolean(fullBodyLaminate && finishType === "FORMICA");

  const front: FaceMaterialProps = {
    color: frontColor,
    roughness,
    clearcoat,
    clearcoatRoughness,
    metalness,
    map: frontMap,
    swatchKey,
  };

  const carcass: FaceMaterialProps = laminateCarcass
    ? { ...front }
    : {
        color: baseCarcassColor,
        roughness: 0.6,
        clearcoat: 0,
        clearcoatRoughness: 0.08,
        metalness: 0.02,
        map: null,
        swatchKey: "carcass_base",
      };

  return { front, carcass };
}

function resolveFaceMaterial(
  overrideSwatchId: string | null | undefined,
  fallback: FaceMaterialProps,
  orientation: "VERTICAL" | "HORIZONTAL",
  globalFinishType: string,
  globalSwatchId?: string
): FaceMaterialProps {
  const overrideSwatch = findFormicaSwatchById(overrideSwatchId);
  if (overrideSwatch) {
    const map = getWoodCanvasTexture(overrideSwatch.id, orientation);
    return {
      color: overrideSwatch.hex,
      roughness: overrideSwatch.roughness,
      clearcoat: overrideSwatch.clearcoat,
      clearcoatRoughness: 0.08,
      metalness: overrideSwatch.finish === "GLOSS" ? 0.06 : 0.03,
      map,
      swatchKey: `${overrideSwatch.id}::${orientation}`,
    };
  }
  if (fallback.map && globalFinishType === "FORMICA" && globalSwatchId) {
    const map = getWoodCanvasTexture(globalSwatchId, orientation);
    return {
      ...fallback,
      map,
      swatchKey: `${globalSwatchId}::${orientation}`,
    };
  }
  return fallback;
}

function DoorHandleMesh({
  handleStyle,
  handleFinish,
  handleX,
  doorCenterOffset,
  doorW,
  h,
  thickness,
  zone,
}: {
  handleStyle: HandleStyle;
  handleFinish: HandleFinishOption;
  handleX: number;
  doorCenterOffset: number;
  doorW: number;
  h: number;
  thickness: number;
  zone: CarpentryModule["zone"];
}) {
  const isUpper = zone === "UPPER";
  const zFront = thickness / 2;

  if (handleStyle === "GOLA_NONE") {
    const golaY = isUpper ? -h / 2 + 0.008 : h / 2 - 0.008;
    return (
      <mesh position={[doorCenterOffset, golaY, zFront - 0.002]}>
        <boxGeometry args={[Math.max(0.04, doorW - 0.004), 0.006, 0.006]} />
        <meshStandardMaterial color="#09090b" metalness={0.3} roughness={0.7} />
      </mesh>
    );
  }

  if (handleStyle === "EDGE_PULL") {
    const edgeY = isUpper ? -h / 2 + 0.01 : h / 2 - 0.01;
    const lipW = Math.min(0.18, doorW * 0.65);
    return (
      <group position={[doorCenterOffset, edgeY, zFront]}>
        <mesh position={[0, 0, 0.006]}>
          <boxGeometry args={[lipW, 0.016, 0.014]} />
          <meshStandardMaterial
            color={handleFinish.hex}
            metalness={handleFinish.metalness}
            roughness={handleFinish.roughness}
          />
        </mesh>
        <mesh position={[0, isUpper ? -0.008 : 0.008, 0.015]}>
          <boxGeometry args={[lipW, 0.005, 0.022]} />
          <meshStandardMaterial
            color={handleFinish.hex}
            metalness={handleFinish.metalness}
            roughness={handleFinish.roughness}
          />
        </mesh>
      </group>
    );
  }

  if (handleStyle === "KNOB") {
    const knobY = h >= 1.2 ? 0 : isUpper ? -h / 2 + 0.075 : h / 2 - 0.075;
    return (
      <mesh position={[handleX, knobY, zFront + 0.012]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.009, 0.024, 18]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
    );
  }

  // BAR (default) — más largo y centrado ergonómicamente en puertas altas de closet
  const isTall = h >= 1.2;
  const barY = isTall ? 0 : isUpper ? -h / 2 + 0.12 : h / 2 - 0.12;
  const barLen = isTall ? Math.min(0.42, h * 0.24) : 0.14;
  const standoffY = barLen * 0.34;
  return (
    <group position={[handleX, barY, zFront]}>
      <mesh position={[0, 0, 0.016]}>
        <boxGeometry args={[0.012, barLen, 0.012]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
      <mesh position={[0, standoffY, 0.008]}>
        <boxGeometry args={[0.009, 0.009, 0.016]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
      <mesh position={[0, -standoffY, 0.008]}>
        <boxGeometry args={[0.009, 0.009, 0.016]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
    </group>
  );
}

function DrawerHandleMesh({
  handleStyle,
  handleFinish,
  w,
  drawerH,
  thickness,
}: {
  handleStyle: HandleStyle;
  handleFinish: HandleFinishOption;
  w: number;
  drawerH: number;
  thickness: number;
}) {
  const zFront = thickness / 2;

  if (handleStyle === "GOLA_NONE") {
    return (
      <mesh position={[0, drawerH / 2 - 0.007, zFront - 0.002]}>
        <boxGeometry args={[Math.max(0.06, w - 0.012), 0.006, 0.006]} />
        <meshStandardMaterial color="#09090b" metalness={0.3} roughness={0.7} />
      </mesh>
    );
  }

  if (handleStyle === "EDGE_PULL") {
    const lipW = Math.min(0.24, w * 0.45);
    return (
      <group position={[0, drawerH / 2 - 0.009, zFront]}>
        <mesh position={[0, 0, 0.006]}>
          <boxGeometry args={[lipW, 0.014, 0.012]} />
          <meshStandardMaterial
            color={handleFinish.hex}
            metalness={handleFinish.metalness}
            roughness={handleFinish.roughness}
          />
        </mesh>
        <mesh position={[0, 0.007, 0.014]}>
          <boxGeometry args={[lipW, 0.005, 0.022]} />
          <meshStandardMaterial
            color={handleFinish.hex}
            metalness={handleFinish.metalness}
            roughness={handleFinish.roughness}
          />
        </mesh>
      </group>
    );
  }

  if (handleStyle === "KNOB") {
    return (
      <mesh position={[0, 0, zFront + 0.012]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.009, 0.024, 18]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
    );
  }

  // BAR (default)
  const barW = Math.min(0.22, w * 0.35);
  return (
    <group position={[0, 0, zFront]}>
      <mesh position={[0, 0, 0.016]}>
        <boxGeometry args={[barW, 0.012, 0.012]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
      <mesh position={[-barW * 0.35, 0, 0.008]}>
        <boxGeometry args={[0.009, 0.009, 0.016]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
      <mesh position={[barW * 0.35, 0, 0.008]}>
        <boxGeometry args={[0.009, 0.009, 0.016]} />
        <meshStandardMaterial
          color={handleFinish.hex}
          metalness={handleFinish.metalness}
          roughness={handleFinish.roughness}
        />
      </mesh>
    </group>
  );
}

function LedStripMesh({
  strip,
  w,
  h,
  d,
  dBox,
  tc,
  tb,
}: {
  strip: LedStrip;
  w: number;
  h: number;
  d: number;
  dBox: number;
  tc: number;
  tb: number;
}) {
  const zExt = -d / 2 + 0.02 + (strip.depthPct / 100) * Math.max(0.02, dBox - 0.04);
  const zInt = -d / 2 + tb + 0.02 + (strip.depthPct / 100) * Math.max(0.02, dBox - tb - 0.04);

  if (strip.face === "BOTTOM") {
    return (
      <group position={[0, -h / 2 - 0.006, zExt]}>
        <mesh>
          <boxGeometry args={[Math.max(0.04, w - 0.04), 0.012, 0.02]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.006, 0]}>
          <boxGeometry args={[Math.max(0.04, w - 0.05), 0.005, 0.012]} />
          <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.8} />
        </mesh>
        <pointLight position={[0, -0.06, 0]} color="#fde68a" intensity={1.3} distance={1.7} decay={2} />
      </group>
    );
  }

  if (strip.face === "TOP") {
    return (
      <group position={[0, h / 2 + 0.006, zExt]}>
        <mesh>
          <boxGeometry args={[Math.max(0.04, w - 0.04), 0.012, 0.02]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.006, 0]}>
          <boxGeometry args={[Math.max(0.04, w - 0.05), 0.005, 0.012]} />
          <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.8} />
        </mesh>
        <pointLight position={[0, 0.07, 0]} color="#fde68a" intensity={1.3} distance={1.7} decay={2} />
      </group>
    );
  }

  if (strip.face === "LEFT" || strip.face === "RIGHT") {
    const dir = strip.face === "LEFT" ? -1 : 1;
    return (
      <group position={[dir * (w / 2 + 0.006), 0, zExt]}>
        <mesh>
          <boxGeometry args={[0.012, Math.max(0.04, h - 0.04), 0.02]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[dir * 0.006, 0, 0]}>
          <boxGeometry args={[0.005, Math.max(0.04, h - 0.05), 0.012]} />
          <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.8} />
        </mesh>
        <pointLight position={[dir * 0.07, 0, 0]} color="#fde68a" intensity={1.2} distance={1.5} decay={2} />
      </group>
    );
  }

  if (strip.orientation === "HORIZONTAL") {
    const yInt = -h / 2 + tc + 0.015 + (strip.posPct / 100) * Math.max(0.02, h - tc * 2 - 0.03);
    return (
      <group position={[0, yInt, zInt]}>
        <mesh>
          <boxGeometry args={[Math.max(0.04, w - tc * 2 - 0.02), 0.012, 0.018]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.007, 0]}>
          <boxGeometry args={[Math.max(0.04, w - tc * 2 - 0.03), 0.005, 0.012]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.8} />
        </mesh>
        <pointLight position={[0, -0.05, 0]} color="#fde68a" intensity={1.2} distance={1.3} decay={2} />
      </group>
    );
  }

  const xInt = -w / 2 + tc + 0.01 + (strip.posPct / 100) * Math.max(0.02, w - tc * 2 - 0.02);
  return (
    <group position={[xInt, 0, zInt]}>
      <mesh>
        <boxGeometry args={[0.012, Math.max(0.05, h - tc * 2 - 0.03), 0.016]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.008]}>
        <boxGeometry args={[0.008, Math.max(0.05, h - tc * 2 - 0.04), 0.005]} />
        <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.8} />
      </mesh>
      <pointLight position={[0, 0, 0.05]} color="#fde68a" intensity={1.2} distance={1.3} decay={2} />
    </group>
  );
}

function getModuleTransform3D(
  mod: CarpentryModule,
  roomW: number,
  roomD: number
): { x: number; y: number; z: number; rotY: number } {
  const w = mod.dimensions.width * MM_TO_M;
  const d = mod.dimensions.depth * MM_TO_M;
  const y = (mod.position.y + mod.dimensions.height / 2) * MM_TO_M;
  const offsetAlongWall = (mod.position.x + mod.dimensions.width / 2) * MM_TO_M;
  const wallId = normalizeWallId(mod.wall_id);

  if (wallId === "w_left") {
    return {
      x: -roomW / 2 + d / 2,
      y,
      z: roomD / 2 - offsetAlongWall,
      rotY: Math.PI / 2,
    };
  }

  if (wallId === "w_right") {
    return {
      x: roomW / 2 - d / 2,
      y,
      z: -roomD / 2 + offsetAlongWall,
      rotY: -Math.PI / 2,
    };
  }

  if (wallId === "w_front") {
    return {
      x: roomW / 2 - offsetAlongWall,
      y,
      z: roomD / 2 - d / 2,
      rotY: Math.PI,
    };
  }

  if (wallId === "center") {
    return {
      x: -roomW / 2 + offsetAlongWall,
      y,
      z: -roomD / 2 + mod.position.z * MM_TO_M,
      rotY: ((mod.rotation_deg ?? 0) * Math.PI) / 180,
    };
  }

  // w_back (incluye w1 legacy)
  return {
    x: -roomW / 2 + offsetAlongWall,
    y,
    z: -roomD / 2 + d / 2,
    rotY: 0,
  };
}

function normalizeExtrudeUVs(geom: THREE.ExtrudeGeometry, w: number, h: number, d: number) {
  geom.computeVertexNormals();
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  if (!pos || !norm || !uv) return geom;

  const spanX = Math.max(0.1, w);
  const spanY = Math.max(0.1, h);
  const spanZ = Math.max(0.1, d);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (nz >= nx && nz >= ny) {
      uv.setXY(i, x / spanX + 0.5, y / spanZ + 0.5);
    } else if (nx >= ny) {
      uv.setXY(i, y / spanZ + 0.5, z / spanY);
    } else {
      uv.setXY(i, x / spanX + 0.5, z / spanY);
    }
  }
  uv.needsUpdate = true;
  return geom;
}

function CornerDiagonalMesh({
  w,
  h,
  d,
  thickness,
  gap,
  isSelected,
  selectedFrontColor,
  frontMat,
  carcassMat,
  topMat,
  handleStyle,
  handleFinish,
  doorsOpen,
  zone,
  plinthConfig,
  ledStrips,
  dBox,
  tc,
  tb,
}: {
  w: number;
  h: number;
  d: number;
  thickness: number;
  gap: number;
  isSelected: boolean;
  selectedFrontColor: string;
  frontMat: FaceMaterialProps;
  carcassMat: FaceMaterialProps;
  topMat: FaceMaterialProps;
  handleStyle: HandleStyle;
  handleFinish: HandleFinishOption;
  doorsOpen: boolean;
  zone: CarpentryModule["zone"];
  plinthConfig: PlinthConfig;
  ledStrips: LedStrip[];
  dBox: number;
  tc: number;
  tb: number;
}) {
  const chamfer = Math.min(w * 0.55, d * 0.55);
  const bodyGeom = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, d / 2);
    shape.lineTo(-w / 2, -d / 2);
    shape.lineTo(w / 2 - chamfer, -d / 2);
    shape.lineTo(w / 2, -d / 2 + chamfer);
    shape.lineTo(w / 2, d / 2);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    return normalizeExtrudeUVs(g, w, h, d);
  }, [w, h, d, chamfer]);

  const plinthH = plinthConfig.heightMm * MM_TO_M;
  const plinthGeom = useMemo(() => {
    const inset = 0.035;
    const pw = Math.max(0.1, w - inset);
    const pd = Math.max(0.1, d - inset);
    const pc = Math.min(pw * 0.55, pd * 0.55);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, d / 2);
    shape.lineTo(-w / 2, -d / 2 + inset);
    shape.lineTo(w / 2 - pc - inset * 0.4, -d / 2 + inset);
    shape.lineTo(w / 2 - inset, -d / 2 + pc + inset * 0.4);
    shape.lineTo(w / 2 - inset, d / 2);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, plinthH),
      bevelEnabled: false,
    });
    return normalizeExtrudeUVs(g, w, Math.max(0.02, plinthH), d);
  }, [w, d, plinthH]);

  const topCapGeom = useMemo(() => {
    const overhang = 0.015;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, d / 2);
    shape.lineTo(-w / 2, -d / 2 - overhang);
    shape.lineTo(w / 2 - chamfer, -d / 2 - overhang);
    shape.lineTo(w / 2 + overhang, -d / 2 + chamfer);
    shape.lineTo(w / 2 + overhang, d / 2);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 });
    return normalizeExtrudeUVs(g, w, 0.022, d);
  }, [w, d, chamfer]);

  useEffect(() => {
    return () => {
      bodyGeom.dispose();
      plinthGeom.dispose();
      topCapGeom.dispose();
    };
  }, [bodyGeom, plinthGeom, topCapGeom]);

  const diagLen = chamfer * Math.SQRT2;
  const doorW = Math.max(0.18, diagLen - gap * 2);
  const flatFrontW = Math.max(0, w - chamfer - gap * 2);
  const hingeX = w / 2 - chamfer + Math.SQRT1_2 * (thickness * 0.55);
  const hingeZ = d / 2 + Math.SQRT1_2 * (thickness * 0.55);
  const openRotY = doorsOpen ? -1.15 : 0;
  const useFormicaPlinth = plinthConfig.laminatedWithFormica;
  const plinthColor = useFormicaPlinth
    ? frontMat.map
      ? "#ffffff"
      : frontMat.color
    : plinthConfig.wood === "CEDRO"
    ? "#8d4e2a"
    : "#d4a373";

  return (
    <group>
      {/* Cuerpo pentagonal con chaflán a 45° */}
      <mesh
        geometry={bodyGeom}
        position={[0, -h / 2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          key={isSelected ? "diag_sel" : carcassMat.map ? `diag_${carcassMat.swatchKey}` : "diag_solid"}
          color={isSelected ? selectedFrontColor : carcassMat.map ? "#ffffff" : carcassMat.color}
          map={isSelected ? null : carcassMat.map}
          roughness={carcassMat.roughness}
          metalness={carcassMat.metalness}
          clearcoat={carcassMat.clearcoat}
          clearcoatRoughness={carcassMat.clearcoatRoughness}
        />
      </mesh>

      {/* Cubierta superior sutil */}
      <mesh
        geometry={topCapGeom}
        position={[0, h / 2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          key={topMat.map ? `diagtop_${topMat.swatchKey}` : "diagtop_solid"}
          color={topMat.map ? "#ffffff" : topMat.color}
          map={topMat.map}
          roughness={topMat.roughness}
          metalness={topMat.metalness}
          clearcoat={topMat.clearcoat}
          clearcoatRoughness={topMat.clearcoatRoughness}
        />
      </mesh>

      {/* Frente recto izquierdo con acabado frontal */}
      {flatFrontW > 0.04 && (
        <mesh position={[-w / 2 + flatFrontW / 2 + gap, 0, d / 2 + thickness / 2]} castShadow receiveShadow>
          <boxGeometry args={[flatFrontW, h - gap * 2, thickness]} />
          <meshPhysicalMaterial
            key={isSelected ? "diagf_sel" : frontMat.map ? `diagf_${frontMat.swatchKey}` : "diagf_solid"}
            color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
            map={isSelected ? null : frontMat.map}
            roughness={frontMat.roughness}
            metalness={frontMat.metalness}
            clearcoat={frontMat.clearcoat}
            clearcoatRoughness={frontMat.clearcoatRoughness}
          />
        </mesh>
      )}

      {/* Puerta en chaflán 45° */}
      <group position={[hingeX, 0, hingeZ]} rotation={[0, Math.PI / 4 + openRotY, 0]}>
        <mesh position={[diagLen / 2, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[doorW, h - gap * 2, thickness]} />
          <meshPhysicalMaterial
            key={isSelected ? "diagd_sel" : frontMat.map ? `diagd_${frontMat.swatchKey}` : "diagd_solid"}
            color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
            map={isSelected ? null : frontMat.map}
            roughness={frontMat.roughness}
            metalness={frontMat.metalness}
            clearcoat={frontMat.clearcoat}
            clearcoatRoughness={frontMat.clearcoatRoughness}
          />
        </mesh>
        <DoorHandleMesh
          handleStyle={handleStyle}
          handleFinish={handleFinish}
          handleX={doorW - 0.035}
          doorCenterOffset={diagLen / 2}
          doorW={doorW}
          h={h}
          thickness={thickness}
          zone={zone}
        />
      </group>

      {/* Rodapié en chaflán */}
      {zone === "LOWER" && plinthConfig.enabled && plinthH > 0 && (
        <mesh
          geometry={plinthGeom}
          position={[0, -h / 2 - plinthH, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            key={useFormicaPlinth && frontMat.map ? `diagpl_${frontMat.swatchKey}` : "diagpl_solid"}
            color={plinthColor}
            map={useFormicaPlinth ? frontMat.map : null}
            roughness={useFormicaPlinth ? frontMat.roughness : 0.72}
            metalness={useFormicaPlinth ? frontMat.metalness : 0.02}
            clearcoat={useFormicaPlinth ? frontMat.clearcoat : 0}
            clearcoatRoughness={0.08}
          />
        </mesh>
      )}

      {ledStrips.map((strip) => (
        <LedStripMesh key={strip.id} strip={strip} w={w} h={h} d={d} dBox={dBox} tc={tc} tb={tb} />
      ))}
    </group>
  );
}

function RoundedEndMesh({
  w,
  h,
  d,
  thickness,
  gap,
  isSelected,
  selectedFrontColor,
  frontMat,
  topMat,
  handleStyle,
  handleFinish,
  doorsOpen,
  zone,
  modY,
  plinthConfig,
  ledStrips,
  dBox,
  tc,
  tb,
}: {
  w: number;
  h: number;
  d: number;
  thickness: number;
  gap: number;
  isSelected: boolean;
  selectedFrontColor: string;
  frontMat: FaceMaterialProps;
  topMat: FaceMaterialProps;
  handleStyle: HandleStyle;
  handleFinish: HandleFinishOption;
  doorsOpen: boolean;
  zone: CarpentryModule["zone"];
  modY: number;
  plinthConfig: PlinthConfig;
  ledStrips: LedStrip[];
  dBox: number;
  tc: number;
  tb: number;
}) {
  const r = d / 2;
  const straightW = Math.max(0.06, w - r);
  const xEnd = -w / 2 + straightW;

  const bodyGeom = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, r);
    shape.lineTo(-w / 2, -r);
    shape.lineTo(xEnd, -r);
    shape.absarc(xEnd, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, curveSegments: 28, bevelEnabled: false });
    return normalizeExtrudeUVs(g, w, h, d);
  }, [w, h, d, r, xEnd]);

  const topCapGeom = useMemo(() => {
    const topR = r + 0.018;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, topR);
    shape.lineTo(-w / 2, -topR);
    shape.lineTo(xEnd, -topR);
    shape.absarc(xEnd, 0, topR, -Math.PI / 2, Math.PI / 2, false);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.024, curveSegments: 28, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 });
    return normalizeExtrudeUVs(g, w, 0.024, d);
  }, [w, d, r, xEnd]);

  const plinthH = plinthConfig.heightMm * MM_TO_M;
  const plinthGeom = useMemo(() => {
    const pr = Math.max(0.06, r - 0.035);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, pr);
    shape.lineTo(-w / 2, -pr);
    shape.lineTo(xEnd - 0.015, -pr);
    shape.absarc(xEnd - 0.015, 0, pr, -Math.PI / 2, Math.PI / 2, false);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, plinthH),
      curveSegments: 24,
      bevelEnabled: false,
    });
    return normalizeExtrudeUVs(g, w, Math.max(0.02, plinthH), d);
  }, [w, d, r, xEnd, plinthH]);

  useEffect(() => {
    return () => {
      bodyGeom.dispose();
      topCapGeom.dispose();
      plinthGeom.dispose();
    };
  }, [bodyGeom, topCapGeom, plinthGeom]);

  const useFormicaPlinth = plinthConfig.laminatedWithFormica;
  const plinthColor = useFormicaPlinth
    ? frontMat.map
      ? "#ffffff"
      : frontMat.color
    : plinthConfig.wood === "CEDRO"
    ? "#8d4e2a"
    : "#d4a373";
  const floorLegH = Math.max(0.08, plinthConfig.enabled ? plinthH : modY * MM_TO_M);
  const doorW = Math.max(0.18, straightW - gap * 2);
  const showFlatDoor = straightW > 0.22;
  const openRotY = doorsOpen ? -1.25 : 0;

  return (
    <group>
      {/* Cuerpo curvo redondeado */}
      <mesh
        geometry={bodyGeom}
        position={[0, -h / 2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          key={isSelected ? "rnd_sel" : frontMat.map ? `rnd_${frontMat.swatchKey}` : "rnd_solid"}
          color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
          map={isSelected ? null : frontMat.map}
          roughness={frontMat.roughness}
          metalness={frontMat.metalness}
          clearcoat={frontMat.clearcoat}
          clearcoatRoughness={frontMat.clearcoatRoughness}
        />
      </mesh>

      {/* Cubierta superior barra/península con borde redondeado */}
      <mesh
        geometry={topCapGeom}
        position={[0, h / 2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          key={topMat.map ? `rndtop_${topMat.swatchKey}` : "rndtop_solid"}
          color={topMat.map ? "#ffffff" : topMat.color}
          map={topMat.map}
          roughness={topMat.roughness}
          metalness={topMat.metalness}
          clearcoat={Math.max(0.15, topMat.clearcoat)}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Puerta en sección frontal plana */}
      {showFlatDoor && (
        <group position={[-w / 2 + gap, 0, d / 2 + thickness / 2]} rotation={[0, openRotY, 0]}>
          <mesh position={[doorW / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[doorW, h - gap * 2, thickness]} />
            <meshPhysicalMaterial
              key={isSelected ? "rndd_sel" : frontMat.map ? `rndd_${frontMat.swatchKey}` : "rndd_solid"}
              color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
              map={isSelected ? null : frontMat.map}
              roughness={frontMat.roughness}
              metalness={frontMat.metalness}
              clearcoat={frontMat.clearcoat}
              clearcoatRoughness={frontMat.clearcoatRoughness}
            />
          </mesh>
          <DoorHandleMesh
            handleStyle={handleStyle}
            handleFinish={handleFinish}
            handleX={doorW - 0.035}
            doorCenterOffset={doorW / 2}
            doorW={doorW}
            h={h}
            thickness={thickness}
            zone={zone}
          />
        </group>
      )}

      {/* Rodapié curvo o patas cilíndricas cromadas (estilo barra/península) */}
      {zone === "LOWER" && plinthConfig.enabled && plinthH > 0 && (
        <mesh
          geometry={plinthGeom}
          position={[0, -h / 2 - plinthH, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            key={useFormicaPlinth && frontMat.map ? `rndpl_${frontMat.swatchKey}` : "rndpl_solid"}
            color={plinthColor}
            map={useFormicaPlinth ? frontMat.map : null}
            roughness={useFormicaPlinth ? frontMat.roughness : 0.72}
            metalness={useFormicaPlinth ? frontMat.metalness : 0.02}
            clearcoat={useFormicaPlinth ? frontMat.clearcoat : 0}
            clearcoatRoughness={0.08}
          />
        </mesh>
      )}

      {zone === "LOWER" && floorLegH > 0.03 && (
        <group>
          {/* Pata cromada principal en el extremo semicircular libre */}
          <mesh position={[xEnd + r * 0.52, -h / 2 - floorLegH / 2, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, floorLegH, 20]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} />
          </mesh>
          {/* Placa/base cromada al piso */}
          <mesh position={[xEnd + r * 0.52, -h / 2 - floorLegH + 0.008, 0]}>
            <cylinderGeometry args={[0.042, 0.046, 0.016, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
          {!plinthConfig.enabled && (
            <>
              <mesh position={[-w / 2 + 0.08, -h / 2 - floorLegH / 2, -r + 0.08]} castShadow>
                <cylinderGeometry args={[0.02, 0.02, floorLegH, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} />
              </mesh>
              <mesh position={[-w / 2 + 0.08, -h / 2 - floorLegH / 2, r - 0.08]} castShadow>
                <cylinderGeometry args={[0.02, 0.02, floorLegH, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} />
              </mesh>
            </>
          )}
        </group>
      )}

      {ledStrips.map((strip) => (
        <LedStripMesh key={strip.id} strip={strip} w={w} h={h} d={d} dBox={dBox} tc={tc} tb={tb} />
      ))}
    </group>
  );
}

function ModuleMesh({
  mod,
  roomW,
  roomD,
  isSelected,
  onSelect,
  style,
  globalFinishType,
  globalSwatchId,
  handleStyle,
  handleFinish,
  doorsOpen,
  ledStrips,
  shelfPositions,
  plinthConfig,
}: {
  mod: CarpentryModule;
  roomW: number;
  roomD: number;
  isSelected: boolean;
  onSelect: () => void;
  style: ResolvedFinishStyle;
  globalFinishType: string;
  globalSwatchId?: string;
  handleStyle: HandleStyle;
  handleFinish: HandleFinishOption;
  doorsOpen: boolean;
  ledStrips: LedStrip[];
  shelfPositions?: number[];
  plinthConfig: PlinthConfig;
}) {
  const w = mod.dimensions.width * MM_TO_M;
  const h = mod.dimensions.height * MM_TO_M;
  const d = mod.dimensions.depth * MM_TO_M;

  const transform = getModuleTransform3D(mod, roomW, roomD);

  const sec = mod.sections[0];
  const fn = sec?.function ?? "DOORS_WITH_SHELVES";
  const cornerStyle = mod.corner_style ?? "NONE";
  const ov = mod.face_overrides;
  const grainOrientation = ov?.grain_orientation ?? "VERTICAL";

  const frontMat = resolveFaceMaterial(
    ov?.fronts,
    style.front,
    grainOrientation,
    globalFinishType,
    globalSwatchId
  );
  const leftMat = resolveFaceMaterial(
    ov?.left_side,
    style.carcass,
    grainOrientation,
    globalFinishType,
    globalSwatchId
  );
  const rightMat = resolveFaceMaterial(
    ov?.right_side,
    style.carcass,
    grainOrientation,
    globalFinishType,
    globalSwatchId
  );
  const topMat = resolveFaceMaterial(
    ov?.top,
    style.carcass,
    grainOrientation,
    globalFinishType,
    globalSwatchId
  );
  const interiorBase = fn === "OPEN_SHELVES" ? frontMat : style.carcass;
  const interiorMat = resolveFaceMaterial(
    ov?.interior,
    interiorBase,
    grainOrientation,
    globalFinishType,
    globalSwatchId
  );

  const selectedFrontColor = "#38bdf8";

  const thickness = 0.018;
  const tc = 0.018;
  const tb = 0.008;
  const gap = 0.004;
  const dBox = Math.max(0.08, d - thickness);

  const hasInteriorLed = ledStrips.some((s) => s.face === "INTERIOR");
  const shelfCount =
    fn === "DOORS_WITH_SHELVES" || fn === "SLIDING_DOORS"
      ? sec?.config?.shelf_count ?? 1
      : fn === "OPEN_SHELVES"
      ? sec?.config?.shelf_count ?? 2
      : 0;
  const hangingRods = mod.hanging_rods ?? [];
  const internalDrawersCount =
    fn !== "DRAWERS" ? Math.max(0, Math.min(4, mod.internal_drawers ?? 0)) : 0;

  return (
    <group
      position={[transform.x, transform.y, transform.z]}
      rotation={[0, transform.rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {cornerStyle === "CORNER_DIAGONAL" ? (
        <CornerDiagonalMesh
          w={w}
          h={h}
          d={d}
          thickness={thickness}
          gap={gap}
          isSelected={isSelected}
          selectedFrontColor={selectedFrontColor}
          frontMat={frontMat}
          carcassMat={style.carcass}
          topMat={topMat}
          handleStyle={handleStyle}
          handleFinish={handleFinish}
          doorsOpen={doorsOpen}
          zone={mod.zone}
          plinthConfig={plinthConfig}
          ledStrips={ledStrips}
          dBox={dBox}
          tc={tc}
          tb={tb}
        />
      ) : cornerStyle === "ROUNDED_END" ? (
        <RoundedEndMesh
          w={w}
          h={h}
          d={d}
          thickness={thickness}
          gap={gap}
          isSelected={isSelected}
          selectedFrontColor={selectedFrontColor}
          frontMat={frontMat}
          topMat={topMat}
          handleStyle={handleStyle}
          handleFinish={handleFinish}
          doorsOpen={doorsOpen}
          zone={mod.zone}
          modY={mod.position.y}
          plinthConfig={plinthConfig}
          ledStrips={ledStrips}
          dBox={dBox}
          tc={tc}
          tb={tb}
        />
      ) : (
      <>
      {/* Rodapié de madera (Pino/Cedro) opcionalmente forrado en Fórmica */}
      {mod.zone === "LOWER" &&
        plinthConfig.enabled &&
        plinthConfig.heightMm > 0 &&
        fn !== "APPLIANCE_SPACE" && (() => {
          const plinthH = plinthConfig.heightMm * MM_TO_M;
          const useFormica = plinthConfig.laminatedWithFormica;
          const plinthColor = useFormica
            ? frontMat.map
              ? "#ffffff"
              : frontMat.color
            : plinthConfig.wood === "CEDRO"
            ? "#8d4e2a"
            : "#d4a373";
          return (
            <mesh
              position={[0, -h / 2 - plinthH / 2, -0.035]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[w, plinthH, Math.max(0.1, d - 0.07)]} />
              <meshPhysicalMaterial
                key={useFormica && frontMat.map ? `plinth_${frontMat.swatchKey}` : "plinth_solid"}
                color={plinthColor}
                map={useFormica ? frontMat.map : null}
                roughness={useFormica ? frontMat.roughness : 0.72}
                metalness={useFormica ? frontMat.metalness : 0.02}
                clearcoat={useFormica ? frontMat.clearcoat : 0}
                clearcoatRoughness={0.08}
              />
            </mesh>
          );
        })()}

      {fn === "FILLER_STRIP" ? (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshPhysicalMaterial
            key={isSelected ? "selected" : frontMat.map ? frontMat.swatchKey : "solid"}
            color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
            map={isSelected ? null : frontMat.map}
            roughness={frontMat.roughness}
            metalness={frontMat.metalness}
            clearcoat={frontMat.clearcoat}
            clearcoatRoughness={frontMat.clearcoatRoughness}
          />
        </mesh>
      ) : fn === "APPLIANCE_SPACE" ? (
        <mesh>
          <boxGeometry args={[w - 0.01, h - 0.01, d - 0.02]} />
          <meshStandardMaterial color="#334155" transparent opacity={0.35} />
        </mesh>
      ) : (
        <>
          {/* CAJA HUECA REAL */}
          <group position={[0, 0, -thickness / 2]}>
            <mesh position={[-w / 2 + tc / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[tc, h, dBox]} />
              <meshPhysicalMaterial
                key={leftMat.map ? `left_${leftMat.swatchKey}` : "left_solid"}
                color={leftMat.map ? "#ffffff" : leftMat.color}
                map={leftMat.map}
                roughness={leftMat.roughness}
                metalness={leftMat.metalness}
                clearcoat={leftMat.clearcoat}
                clearcoatRoughness={leftMat.clearcoatRoughness}
              />
            </mesh>
            <mesh position={[w / 2 - tc / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[tc, h, dBox]} />
              <meshPhysicalMaterial
                key={rightMat.map ? `right_${rightMat.swatchKey}` : "right_solid"}
                color={rightMat.map ? "#ffffff" : rightMat.color}
                map={rightMat.map}
                roughness={rightMat.roughness}
                metalness={rightMat.metalness}
                clearcoat={rightMat.clearcoat}
                clearcoatRoughness={rightMat.clearcoatRoughness}
              />
            </mesh>
            <mesh position={[0, -h / 2 + tc / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[Math.max(0.02, w - tc * 2), tc, dBox]} />
              <meshPhysicalMaterial
                key={style.carcass.map ? `bot_${style.carcass.swatchKey}` : "bot_solid"}
                color={style.carcass.map ? "#ffffff" : style.carcass.color}
                map={style.carcass.map}
                roughness={style.carcass.roughness}
                metalness={style.carcass.metalness}
                clearcoat={style.carcass.clearcoat}
                clearcoatRoughness={style.carcass.clearcoatRoughness}
              />
            </mesh>
            <mesh position={[0, h / 2 - tc / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[Math.max(0.02, w - tc * 2), tc, dBox]} />
              <meshPhysicalMaterial
                key={topMat.map ? `top_${topMat.swatchKey}` : "top_solid"}
                color={topMat.map ? "#ffffff" : topMat.color}
                map={topMat.map}
                roughness={topMat.roughness}
                metalness={topMat.metalness}
                clearcoat={topMat.clearcoat}
                clearcoatRoughness={topMat.clearcoatRoughness}
              />
            </mesh>
            <mesh position={[0, 0, -dBox / 2 + tb / 2]} receiveShadow>
              <boxGeometry args={[Math.max(0.02, w - tc * 2), Math.max(0.02, h - tc * 2), tb]} />
              <meshStandardMaterial
                color={hasInteriorLed ? "#fef9c3" : "#e2e8f0"}
                roughness={0.7}
              />
            </mesh>

            {/* ENTREPAÑOS INTERNOS */}
            {(() => {
              const positions =
                shelfPositions !== undefined
                  ? shelfPositions
                  : Array.from({ length: shelfCount }, (_, i) => ((i + 1) * 100) / (shelfCount + 1));
              return positions.map((pct, idx) => {
                const usableH = Math.max(0.04, h - tc * 2);
                const shelfY = -h / 2 + tc + (pct / 100) * usableH;
                const useSelectedTint = isSelected && fn === "OPEN_SHELVES" && !ov?.interior;
                return (
                  <mesh key={idx} position={[0, shelfY, tb / 2 - 0.01]} castShadow receiveShadow>
                    <boxGeometry
                      args={[
                        Math.max(0.02, w - tc * 2 - 0.002),
                        0.018,
                        Math.max(0.04, dBox - tb - 0.025),
                      ]}
                    />
                    <meshPhysicalMaterial
                      key={useSelectedTint ? "sel_shelf" : interiorMat.map ? `int_${interiorMat.swatchKey}` : "int_solid"}
                      color={
                        useSelectedTint
                          ? selectedFrontColor
                          : interiorMat.map
                          ? "#ffffff"
                          : interiorMat.color
                      }
                      map={useSelectedTint ? null : interiorMat.map}
                      roughness={interiorMat.roughness}
                      metalness={interiorMat.metalness}
                      clearcoat={interiorMat.clearcoat}
                      clearcoatRoughness={0.08}
                    />
                  </mesh>
                );
              });
            })()}

            {/* TUBOS PERCHEROS (hanging_rods) */}
            {hangingRods.map((pct, idx) => {
              const usableH = Math.max(0.08, h - tc * 2);
              const rodY = -h / 2 + tc + (pct / 100) * usableH;
              const rodLen = Math.max(0.04, w - tc * 2 - 0.006);
              const rodZ = tb / 2 - 0.01;
              const rodColor =
                handleStyle === "GOLA_NONE" ? "#d4d4d8" : handleFinish.hex;
              return (
                <group key={`rod_${idx}`} position={[0, rodY, rodZ]}>
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.012, 0.012, rodLen, 18]} />
                    <meshStandardMaterial
                      color={rodColor}
                      metalness={0.85}
                      roughness={0.2}
                    />
                  </mesh>
                  {/* Soporte izquierdo */}
                  <mesh position={[-(w - tc * 2) / 2 + 0.008, 0.006, 0]}>
                    <boxGeometry args={[0.014, 0.036, 0.028]} />
                    <meshStandardMaterial
                      color="#94a3b8"
                      metalness={0.8}
                      roughness={0.28}
                    />
                  </mesh>
                  {/* Soporte derecho */}
                  <mesh position={[(w - tc * 2) / 2 - 0.008, 0.006, 0]}>
                    <boxGeometry args={[0.014, 0.036, 0.028]} />
                    <meshStandardMaterial
                      color="#94a3b8"
                      metalness={0.8}
                      roughness={0.28}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* GAVETAS INTERNAS PROPORCIONADAS (máx 190 mm cada una) */}
            {internalDrawersCount > 0 &&
              (() => {
                const maxPerDrawer = Math.min(
                  0.19,
                  Math.max(0.11, (h - tc * 2 - 0.08) / internalDrawersCount)
                );
                const drawerGap = 0.005;
                const drawerW = Math.max(0.08, w - tc * 2 - 0.016);
                const drawerZ =
                  dBox / 2 - thickness / 2 - (fn === "SLIDING_DOORS" ? 0.055 : 0.025);
                return Array.from({ length: internalDrawersCount }).map((_, idx) => {
                  const dy =
                    -h / 2 + tc + drawerGap + maxPerDrawer / 2 + idx * (maxPerDrawer + drawerGap);
                  const pullZ =
                    doorsOpen && idx === internalDrawersCount - 1 ? 0.14 : 0;
                  return (
                    <group key={`int_drw_${idx}`} position={[0, dy, drawerZ + pullZ]}>
                      <mesh castShadow receiveShadow>
                        <boxGeometry args={[drawerW, maxPerDrawer, thickness]} />
                        <meshPhysicalMaterial
                          key={interiorMat.map ? `idrw_${interiorMat.swatchKey}` : "idrw_solid"}
                          color={interiorMat.map ? "#ffffff" : interiorMat.color}
                          map={interiorMat.map}
                          roughness={interiorMat.roughness}
                          metalness={interiorMat.metalness}
                          clearcoat={interiorMat.clearcoat}
                          clearcoatRoughness={0.08}
                        />
                      </mesh>
                      {/* Tirador / uñero interno */}
                      <mesh position={[0, maxPerDrawer / 2 - 0.018, thickness / 2 + 0.006]}>
                        <boxGeometry args={[Math.min(0.14, drawerW * 0.35), 0.01, 0.01]} />
                        <meshStandardMaterial
                          color={handleFinish.hex}
                          metalness={0.8}
                          roughness={0.28}
                        />
                      </mesh>
                    </group>
                  );
                });
              })()}
          </group>

          {/* TIRAS LED */}
          {ledStrips.map((strip) => (
            <LedStripMesh
              key={strip.id}
              strip={strip}
              w={w}
              h={h}
              d={d}
              dBox={dBox}
              tc={tc}
              tb={tb}
            />
          ))}

          {/* PUERTAS */}
          {cornerStyle === "CORNER_L" &&
            (() => {
              const blindW = Math.min(w * 0.44, Math.max(0.18, d * 0.58));
              const activeDoorW = Math.max(0.2, w - blindW - gap * 3);
              const hingeX = -w / 2 + blindW + gap * 2 + activeDoorW;
              const openRotY = doorsOpen ? 1.25 : 0;
              return (
                <>
                  {/* Panel ciego lateral para encuentro en L a 90° */}
                  <mesh
                    position={[-w / 2 + blindW / 2, 0, d / 2 - thickness / 2]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[blindW, h - gap * 2, thickness]} />
                    <meshPhysicalMaterial
                      key={isSelected ? "clblind_sel" : frontMat.map ? `clblind_${frontMat.swatchKey}` : "clblind_solid"}
                      color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                      map={isSelected ? null : frontMat.map}
                      roughness={frontMat.roughness}
                      metalness={frontMat.metalness}
                      clearcoat={frontMat.clearcoat}
                      clearcoatRoughness={frontMat.clearcoatRoughness}
                    />
                  </mesh>
                  {/* Regleta vertical de encuentro 90° (holgura anti-choque) */}
                  <mesh
                    position={[-w / 2 + blindW + gap, 0, d / 2 + 0.008]}
                    castShadow
                  >
                    <boxGeometry args={[0.042, h - gap * 2, 0.036]} />
                    <meshPhysicalMaterial
                      key={isSelected ? "clpost_sel" : frontMat.map ? `clpost_${frontMat.swatchKey}` : "clpost_solid"}
                      color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                      map={isSelected ? null : frontMat.map}
                      roughness={frontMat.roughness}
                      metalness={frontMat.metalness}
                      clearcoat={frontMat.clearcoat}
                      clearcoatRoughness={frontMat.clearcoatRoughness}
                    />
                  </mesh>
                  {/* Puerta abatible libre */}
                  <group
                    position={[hingeX, 0, d / 2 - thickness / 2]}
                    rotation={[0, openRotY, 0]}
                  >
                    <mesh position={[-activeDoorW / 2, 0, 0]} castShadow receiveShadow>
                      <boxGeometry args={[activeDoorW, h - gap * 2, thickness]} />
                      <meshPhysicalMaterial
                        key={isSelected ? "cldoor_sel" : frontMat.map ? `cldoor_${frontMat.swatchKey}` : "cldoor_solid"}
                        color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                        map={isSelected ? null : frontMat.map}
                        roughness={frontMat.roughness}
                        metalness={frontMat.metalness}
                        clearcoat={frontMat.clearcoat}
                        clearcoatRoughness={frontMat.clearcoatRoughness}
                      />
                    </mesh>
                    <DoorHandleMesh
                      handleStyle={handleStyle}
                      handleFinish={handleFinish}
                      handleX={-activeDoorW + 0.035}
                      doorCenterOffset={-activeDoorW / 2}
                      doorW={activeDoorW}
                      h={h}
                      thickness={thickness}
                      zone={mod.zone}
                    />
                  </group>
                </>
              );
            })()}

          {cornerStyle !== "CORNER_L" && fn === "DOORS_WITH_SHELVES" &&
            (() => {
              const doors =
                mod.door_count ??
                sec?.config?.door_count ??
                (mod.dimensions.width <= 600 ? 1 : 2);
              const doorW = (w - gap * (doors + 1)) / doors;
              return Array.from({ length: doors }).map((_, idx) => {
                const isRightHinged = doors === 2 ? idx === 1 : doors === 3 ? idx === 2 : false;
                const leftEdge = -w / 2 + gap + idx * (doorW + gap);
                const hingeX = isRightHinged ? leftEdge + doorW : leftEdge;
                const doorCenterOffset = isRightHinged ? -doorW / 2 : doorW / 2;
                const handleX = isRightHinged ? -doorW + 0.035 : doorW - 0.035;
                const openRotY = doorsOpen ? (isRightHinged ? 1.35 : -1.35) : 0;

                return (
                  <group
                    key={idx}
                    position={[hingeX, 0, d / 2 - thickness / 2]}
                    rotation={[0, openRotY, 0]}
                  >
                    <mesh position={[doorCenterOffset, 0, 0]} castShadow receiveShadow>
                      <boxGeometry args={[doorW, h - gap * 2, thickness]} />
                      <meshPhysicalMaterial
                        key={isSelected ? "door_sel" : frontMat.map ? `door_${frontMat.swatchKey}` : "door_solid"}
                        color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                        map={isSelected ? null : frontMat.map}
                        roughness={frontMat.roughness}
                        metalness={frontMat.metalness}
                        clearcoat={frontMat.clearcoat}
                        clearcoatRoughness={frontMat.clearcoatRoughness}
                      />
                    </mesh>
                    <DoorHandleMesh
                      handleStyle={handleStyle}
                      handleFinish={handleFinish}
                      handleX={handleX}
                      doorCenterOffset={doorCenterOffset}
                      doorW={doorW}
                      h={h}
                      thickness={thickness}
                      zone={mod.zone}
                    />
                  </group>
                );
              });
            })()}

          {/* PUERTAS ELEVADIZAS (LIFT_UP_DOORS) — Pivote en borde superior + pistones */}
          {cornerStyle !== "CORNER_L" && fn === "LIFT_UP_DOORS" &&
            (() => {
              const doorW = w - gap * 2;
              const doorH = h - gap * 2;
              const openRotX = doorsOpen ? -Math.PI * 0.42 : 0;
              return (
                <group>
                  {doorsOpen && (
                    <>
                      {/* Brazo neumático izquierdo */}
                      <mesh
                        position={[-w / 2 + tc + 0.014, h * 0.14, dBox * 0.16]}
                        rotation={[0.68, 0, 0]}
                        castShadow
                      >
                        <cylinderGeometry args={[0.007, 0.009, Math.min(0.28, h * 0.72), 12]} />
                        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
                      </mesh>
                      {/* Brazo neumático derecho */}
                      <mesh
                        position={[w / 2 - tc - 0.014, h * 0.14, dBox * 0.16]}
                        rotation={[0.68, 0, 0]}
                        castShadow
                      >
                        <cylinderGeometry args={[0.007, 0.009, Math.min(0.28, h * 0.72), 12]} />
                        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
                      </mesh>
                    </>
                  )}
                  <group
                    position={[0, h / 2 - gap, d / 2 - thickness / 2]}
                    rotation={[openRotX, 0, 0]}
                  >
                    <mesh position={[0, -doorH / 2, 0]} castShadow receiveShadow>
                      <boxGeometry args={[doorW, doorH, thickness]} />
                      <meshPhysicalMaterial
                        key={isSelected ? "lift_sel" : frontMat.map ? `lift_${frontMat.swatchKey}` : "lift_solid"}
                        color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                        map={isSelected ? null : frontMat.map}
                        roughness={frontMat.roughness}
                        metalness={frontMat.metalness}
                        clearcoat={frontMat.clearcoat}
                        clearcoatRoughness={frontMat.clearcoatRoughness}
                      />
                    </mesh>
                    {/* Tirador horizontal inferior */}
                    <group position={[0, -doorH + 0.045, thickness / 2]}>
                      <mesh position={[0, 0, 0.016]}>
                        <boxGeometry args={[Math.min(0.24, doorW * 0.35), 0.012, 0.012]} />
                        <meshStandardMaterial
                          color={handleFinish.hex}
                          metalness={handleFinish.metalness}
                          roughness={handleFinish.roughness}
                        />
                      </mesh>
                      <mesh position={[-Math.min(0.08, doorW * 0.12), 0, 0.008]}>
                        <boxGeometry args={[0.009, 0.009, 0.016]} />
                        <meshStandardMaterial
                          color={handleFinish.hex}
                          metalness={handleFinish.metalness}
                          roughness={handleFinish.roughness}
                        />
                      </mesh>
                      <mesh position={[Math.min(0.08, doorW * 0.12), 0, 0.008]}>
                        <boxGeometry args={[0.009, 0.009, 0.016]} />
                        <meshStandardMaterial
                          color={handleFinish.hex}
                          metalness={handleFinish.metalness}
                          roughness={handleFinish.roughness}
                        />
                      </mesh>
                    </group>
                  </group>
                </group>
              );
            })()}

          {/* PUERTAS CORREDIZAS SOBRE RIELES DE ALUMINIO */}
          {cornerStyle !== "CORNER_L" && fn === "SLIDING_DOORS" &&
            (() => {
              const doors =
                mod.door_count ?? (mod.dimensions.width >= 1800 ? 3 : 2);
              const trackH = 0.035;
              const overlap = 0.035;
              const panelW = (w + overlap * (doors - 1)) / doors;
              const panelH = Math.max(0.1, h - 0.045);
              const zFront = d / 2 - thickness / 2;
              const zBack = zFront - thickness - 0.008;

              return (
                <group>
                  {/* Riel superior de aluminio */}
                  <mesh position={[0, h / 2 - trackH / 2, zFront - thickness * 0.45]}>
                    <boxGeometry args={[Math.max(0.08, w - tc * 0.4), trackH, thickness * 2 + 0.018]} />
                    <meshStandardMaterial color="#a1a1aa" metalness={0.85} roughness={0.25} />
                  </mesh>
                  {/* Riel inferior de aluminio */}
                  <mesh position={[0, -h / 2 + trackH / 2, zFront - thickness * 0.45]}>
                    <boxGeometry args={[Math.max(0.08, w - tc * 0.4), trackH, thickness * 2 + 0.018]} />
                    <meshStandardMaterial color="#a1a1aa" metalness={0.85} roughness={0.25} />
                  </mesh>

                  {Array.from({ length: doors }).map((_, idx) => {
                    const isFrontPlane = idx % 2 === 0;
                    const closedX =
                      -w / 2 + panelW / 2 + idx * (panelW - overlap);
                    // Al abrir, desliza lateralmente sobre el riel dejando despejado el interior
                    const targetX =
                      idx === 0
                        ? w / 2 - panelW / 2 - 0.01
                        : -w / 2 + panelW / 2 + 0.01;
                    const slideX = doorsOpen ? targetX : closedX;
                    const zPos = isFrontPlane ? zFront : zBack;
                    const edgeHandleX = isFrontPlane ? -panelW / 2 + 0.018 : panelW / 2 - 0.018;

                    return (
                      <group key={`sl_${idx}`} position={[slideX, 0, zPos]}>
                        <mesh castShadow receiveShadow>
                          <boxGeometry args={[panelW, panelH, thickness]} />
                          <meshPhysicalMaterial
                            key={
                              isSelected
                                ? `sl_sel_${idx}`
                                : frontMat.map
                                ? `sl_${idx}_${frontMat.swatchKey}`
                                : `sl_solid_${idx}`
                            }
                            color={
                              isSelected
                                ? selectedFrontColor
                                : frontMat.map
                                ? "#ffffff"
                                : frontMat.color
                            }
                            map={isSelected ? null : frontMat.map}
                            roughness={frontMat.roughness}
                            metalness={frontMat.metalness}
                            clearcoat={frontMat.clearcoat}
                            clearcoatRoughness={frontMat.clearcoatRoughness}
                          />
                        </mesh>
                        {/* Perfil vertical de aluminio / tirador embutido */}
                        <mesh position={[edgeHandleX, 0, thickness / 2 + 0.002]}>
                          <boxGeometry args={[0.014, panelH - 0.01, 0.008]} />
                          <meshStandardMaterial
                            color="#a1a1aa"
                            metalness={0.85}
                            roughness={0.25}
                          />
                        </mesh>
                      </group>
                    );
                  })}
                </group>
              );
            })()}

          {/* GAVETAS */}
          {cornerStyle !== "CORNER_L" && fn === "DRAWERS" &&
            (() => {
              const count = sec?.config?.count ?? 3;
              const drawerH = (h - gap * (count + 1)) / count;
              return Array.from({ length: count }).map((_, idx) => {
                const offsetY = h / 2 - gap - drawerH / 2 - idx * (drawerH + gap);
                const pullZ = doorsOpen && idx === 0 ? 0.22 : 0;
                return (
                  <group key={idx} position={[0, offsetY, d / 2 - thickness / 2 + pullZ]}>
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[w - gap * 2, drawerH, thickness]} />
                      <meshPhysicalMaterial
                        key={isSelected ? "drw_sel" : frontMat.map ? `drw_${frontMat.swatchKey}` : "drw_solid"}
                        color={isSelected ? selectedFrontColor : frontMat.map ? "#ffffff" : frontMat.color}
                        map={isSelected ? null : frontMat.map}
                        roughness={frontMat.roughness}
                        metalness={frontMat.metalness}
                        clearcoat={frontMat.clearcoat}
                        clearcoatRoughness={frontMat.clearcoatRoughness}
                      />
                    </mesh>
                    <DrawerHandleMesh
                      handleStyle={handleStyle}
                      handleFinish={handleFinish}
                      w={w}
                      drawerH={drawerH}
                      thickness={thickness}
                    />
                  </group>
                );
              });
            })()}
        </>
      )}
      </>
      )}
    </group>
  );
}

function ExposureController({ exposure }: { exposure: number }) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    gl.toneMappingExposure = exposure;
    gl.render(scene, camera);
  }, [gl, scene, camera, exposure]);

  return null;
}

function StudioCaptureBridge({
  isModal,
  setStudioMode,
  setCapturingClean,
}: {
  isModal: boolean;
  setStudioMode: (on: boolean) => void;
  setCapturingClean: (on: boolean) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    function handleCapture(e: Event) {
      const custom = e as CustomEvent<{ source?: string }>;
      const source = custom.detail?.source;
      if (source === "modal" && !isModal) return;
      if (source !== "modal" && isModal) return;

      setStudioMode(true);
      setCapturingClean(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try {
            const prevSize = new THREE.Vector2();
            gl.getSize(prevSize);
            const prevDpr = gl.getPixelRatio();
            const isPerspective = camera instanceof THREE.PerspectiveCamera;
            const prevAspect = isPerspective ? camera.aspect : 1;

            const maxTex = gl.capabilities.maxTextureSize || 4096;
            const targetW = Math.min(3840, maxTex);
            const targetH = Math.min(2160, Math.round((targetW * 9) / 16));

            try {
              gl.setPixelRatio(1);
              gl.setSize(targetW, targetH, false);
              if (isPerspective) {
                camera.aspect = targetW / targetH;
                camera.updateProjectionMatrix();
              }
              gl.render(scene, camera);

              const offscreen = document.createElement("canvas");
              offscreen.width = targetW;
              offscreen.height = targetH;
              const offCtx = offscreen.getContext("2d");

              let ultra4kDataUrl: string;
              let pdfDataUrl: string;

              if (offCtx) {
                offCtx.filter = "contrast(1.10) saturate(1.06)";
                offCtx.drawImage(gl.domElement, 0, 0, targetW, targetH);
                offCtx.filter = "none";
                ultra4kDataUrl = offscreen.toDataURL("image/png", 1.0);

                // Versión optimizada 1920x1080 PNG para mantener PDF liviano y compatible
                const pdfW = Math.min(1920, targetW);
                const pdfH = Math.min(1080, targetH);
                const pdfCanvas = document.createElement("canvas");
                pdfCanvas.width = pdfW;
                pdfCanvas.height = pdfH;
                const pdfCtx = pdfCanvas.getContext("2d");
                if (pdfCtx) {
                  pdfCtx.imageSmoothingEnabled = true;
                  pdfCtx.imageSmoothingQuality = "high";
                  pdfCtx.drawImage(offscreen, 0, 0, pdfW, pdfH);
                  pdfDataUrl = pdfCanvas.toDataURL("image/png");
                } else {
                  pdfDataUrl = ultra4kDataUrl;
                }
              } else {
                ultra4kDataUrl = gl.domElement.toDataURL("image/png", 1.0);
                pdfDataUrl = ultra4kDataUrl;
              }

              const store = useSceneStore.getState();
              store.setLastRenderDataUrl(pdfDataUrl);

              const safeName =
                store.activeClientName.replace(/[^a-zA-Z0-9_-]/g, "_") || "Cliente";
              const a = document.createElement("a");
              a.href = ultra4kDataUrl;
              a.download = `Render_4K_${safeName}.png`;
              a.click();
            } finally {
              gl.setPixelRatio(prevDpr);
              gl.setSize(prevSize.x, prevSize.y, false);
              if (isPerspective) {
                camera.aspect = prevAspect;
                camera.updateProjectionMatrix();
              }
              gl.render(scene, camera);
            }
          } finally {
            setCapturingClean(false);
            setStudioMode(false);
            window.dispatchEvent(new CustomEvent("dpb:capture-render-done"));
          }
        });
      });
    }

    window.addEventListener("dpb:capture-render", handleCapture);
    return () => window.removeEventListener("dpb:capture-render", handleCapture);
  }, [gl, scene, camera, isModal, setStudioMode, setCapturingClean]);

  return null;
}

const ROOM_BG_CLASSES: Record<RoomPresetId, string> = {
  DARK_CHARCOAL: "bg-[#18191C]",
  BROWN_WHITE: "bg-[#ECE6DC]",
  WHITE_GRAY: "bg-[#EAECEF]",
  WARM_BEIGE: "bg-[#EFE7DC]",
};

export default function CarpentryViewer3D({
  isModal = false,
  showroomEnabled = true,
  showProps = false,
  backsplashStyle = "MARBLE_GREEN",
  roomPreset: roomPresetProp,
  floorStyle: floorStyleProp,
  countertopStyle: countertopStyleProp,
  spaceType: spaceTypeProp,
}: {
  isModal?: boolean;
  showroomEnabled?: boolean;
  showProps?: boolean;
  backsplashStyle?: BacksplashStyle;
  roomPreset?: RoomPresetId;
  floorStyle?: FloorStyleId;
  countertopStyle?: CountertopStyle;
  spaceType?: SpaceType;
}) {
  const [studioMode, setStudioMode] = useState(false);
  const [capturingClean, setCapturingClean] = useState(false);

  const scene = useSceneStore((s) => s.scene);
  const rooms = useSceneStore((s) => s.rooms);
  const activeRoomIndex = useSceneStore((s) => s.activeRoomIndex);
  const view3DScope = useSceneStore((s) => s.view3DScope);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectedFixtureId = useSceneStore((s) => s.selectedFixtureId);
  const selectedDoorId = useSceneStore((s) => s.selectedDoorId);
  const selectedWindowId = useSceneStore((s) => s.selectedWindowId);
  const selectModule = useSceneStore((s) => s.selectModule);
  const selectFixture = useSceneStore((s) => s.selectFixture);
  const selectDoor = useSceneStore((s) => s.selectDoor);
  const selectWindow = useSceneStore((s) => s.selectWindow);
  const switchRoom = useSceneStore((s) => s.switchRoom);
  const nudgeSelectedElement = useSceneStore((s) => s.nudgeSelectedElement);
  const rotateSelectedElement = useSceneStore((s) => s.rotateSelectedElement);
  const flipSelectedDoorSwing = useSceneStore((s) => s.flipSelectedDoorSwing);
  const deleteSelectedElement = useSceneStore((s) => s.deleteSelectedElement);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  const isHouseView = view3DScope === "HOUSE" && rooms.length > 1;
  const resolvedRooms = rooms.map((r, i) => (i === activeRoomIndex ? scene : r));

  // Posiciones 3D de cada habitación (fallback horizontal si falta floor_plan_pos)
  let fbX = 0;
  const roomPlacements = resolvedRooms.map((r) => {
    const rw = Math.max((r.space.walls[0]?.length ?? 2600) * MM_TO_M, 2.0);
    const rd = Math.max((r.space.room_depth_mm ?? 3600) * MM_TO_M, 2.0);
    const posMm = r.space.floor_plan_pos ?? { x_mm: fbX, y_mm: 0 };
    if (!r.space.floor_plan_pos) fbX += r.space.walls[0]?.length ?? 2600;
    const cx = posMm.x_mm * MM_TO_M + rw / 2;
    const cz = posMm.y_mm * MM_TO_M + rd / 2;
    return { room: r, rw, rd, cx, cz };
  });

  const minX = Math.min(...roomPlacements.map((p) => p.cx - p.rw / 2));
  const maxX = Math.max(...roomPlacements.map((p) => p.cx + p.rw / 2));
  const minZ = Math.min(...roomPlacements.map((p) => p.cz - p.rd / 2));
  const maxZ = Math.max(...roomPlacements.map((p) => p.cz + p.rd / 2));
  const houseMidX = (minX + maxX) / 2;
  const houseMidZ = (minZ + maxZ) / 2;
  const houseSpan = Math.max(maxX - minX, maxZ - minZ, 4.0);

  const roomPreset: RoomPresetId =
    roomPresetProp ?? (scene.space.room_preset as RoomPresetId | undefined) ?? "WHITE_GRAY";
  const floorStyle: FloorStyleId =
    floorStyleProp ?? (scene.space.floor_style as FloorStyleId | undefined) ?? "AUTO";
  const spaceType: SpaceType =
    spaceTypeProp ?? scene.space.space_type ?? "KITCHEN";
  const countertopStyle: CountertopStyle =
    countertopStyleProp ??
    scene.space.countertop_style ??
    (spaceType === "KITCHEN" || spaceType === "BATHROOM" ? "QUARTZ_WHITE" : "NONE");

  const preset = ROOM_PRESETS[roomPreset];
  const isDarkRoom = showroomEnabled && roomPreset === "DARK_CHARCOAL";
  const targetExposure = showroomEnabled
    ? preset.exposure
    : studioMode
    ? 0.94
    : 1.05;

  const roomW = Math.max((scene.space.walls[0]?.length ?? 2600) * MM_TO_M, 2.0);
  const roomD = Math.max((scene.space.room_depth_mm ?? 3600) * MM_TO_M, 2.0);
  const maxModTopM = carpentry.modules.reduce(
    (max, m) => Math.max(max, (m.position.y + m.dimensions.height) * MM_TO_M),
    0
  );
  const wallHeightM = Math.max(2.65, maxModTopM + 0.35);

  const g = carpentry.global_config;
  const finishType = g.fronts.finish.type;
  const carcassId = g.carcass.material_id;
  const resolvedStyle = getFinishStyle(
    finishType,
    carcassId,
    g.fronts.finish.swatch_id,
    g.fronts.finish.full_body_laminate
  );
  const handleStyle: HandleStyle = g.handles?.style ?? "BAR";
  const handleFinish: HandleFinishOption = getHandleFinishById(
    (g.handles?.finish ?? "INOX") as HandleFinish
  );

  const camPosition: [number, number, number] = isHouseView
    ? [houseSpan * 0.48, Math.max(4.4, houseSpan * 0.58), Math.max(5.5, houseSpan * 0.85)]
    : [Math.min(roomW * 0.4, 1.45), 1.72, roomD * 0.92];

  return (
    <div
      className={`relative h-full min-h-[480px] w-full ${
        showroomEnabled
          ? ROOM_BG_CLASSES[roomPreset]
          : "bg-gradient-to-b from-slate-900 to-slate-950"
      }`}
    >
      <div
        className={`pointer-events-none absolute left-4 top-3 z-10 rounded-md px-3 py-1 text-[11px] backdrop-blur-sm ${
          showroomEnabled
            ? isDarkRoom
              ? "border border-zinc-700/80 bg-zinc-950/70 text-zinc-200"
              : "border border-stone-300/80 bg-white/75 text-stone-700"
            : "bg-slate-950/70 text-slate-300"
        }`}
      >
        {isHouseView
          ? `Vista 3D Toda la Casa (${rooms.length} espacios) • Arrastra para rotar • Clic en mueble o puerta para editar`
          : "Vista 3D Interactiva • Arrastra para rotar • Rueda para zoom • Clic en módulo o puerta para editar"}
      </div>

      {/* Controles flotantes para mover/rotar puerta seleccionada en 3D */}
      {selectedDoorId && !capturingClean && (
        <div className="absolute left-1/2 top-12 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-amber-500/60 bg-zinc-950/90 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 shadow-2xl backdrop-blur">
          <span className="mr-1 text-amber-300">🚪 Puerta:</span>
          <button
            type="button"
            onClick={() => nudgeSelectedElement(-50, 0)}
            className="rounded-md bg-zinc-800 px-2 py-0.5 hover:bg-zinc-700"
            title="Mover izquierda"
          >
            ⬅️
          </button>
          <button
            type="button"
            onClick={() => nudgeSelectedElement(50, 0)}
            className="rounded-md bg-zinc-800 px-2 py-0.5 hover:bg-zinc-700"
            title="Mover derecha"
          >
            ➡️
          </button>
          <button
            type="button"
            onClick={() => nudgeSelectedElement(0, -50)}
            className="rounded-md bg-zinc-800 px-2 py-0.5 hover:bg-zinc-700"
            title="Mover adelante / fondo"
          >
            ⬆️
          </button>
          <button
            type="button"
            onClick={() => nudgeSelectedElement(0, 50)}
            className="rounded-md bg-zinc-800 px-2 py-0.5 hover:bg-zinc-700"
            title="Mover atrás / frente"
          >
            ⬇️
          </button>
          <span className="mx-0.5 h-4 w-px bg-zinc-700" />
          <button
            type="button"
            onClick={() => rotateSelectedElement()}
            className="rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-300 hover:bg-amber-500/30"
          >
            ↻ Rotar 90°
          </button>
          <button
            type="button"
            onClick={() => flipSelectedDoorSwing()}
            className="rounded-md bg-zinc-800 px-2 py-0.5 hover:bg-zinc-700"
          >
            ⇄ Abatimiento
          </button>
          <button
            type="button"
            onClick={() => deleteSelectedElement()}
            className="rounded-md bg-rose-500/20 px-2 py-0.5 text-rose-300 hover:bg-rose-500/30"
          >
            🗑️
          </button>
        </div>
      )}

      <Canvas
        dpr={[1, 2]}
        shadows
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: targetExposure,
        }}
        className="block h-full w-full"
        camera={{
          position: camPosition,
          fov: 44,
        }}
        onPointerMissed={() => {
          selectModule(null);
          selectDoor(null);
          selectWindow(null);
        }}
      >
        <ExposureController exposure={targetExposure} />

        {showroomEnabled ? (
          <>
            <hemisphereLight
              args={["#ffffff", preset.floorBase, preset.hemiIntensity]}
            />
            <directionalLight
              position={[Math.max(roomW, houseSpan) + 3, 6, Math.max(roomD, houseSpan) + 1.5]}
              color="#fff4e6"
              intensity={preset.keyIntensity}
              castShadow
              shadow-mapSize={[4096, 4096]}
              shadow-bias={-0.0002}
              shadow-normalBias={0.02}
              shadow-camera-left={isHouseView ? -houseSpan : -5}
              shadow-camera-right={isHouseView ? houseSpan : 5}
              shadow-camera-top={isHouseView ? houseSpan : 5}
              shadow-camera-bottom={-1}
              shadow-camera-near={0.5}
              shadow-camera-far={24}
            />
            <directionalLight
              position={[-Math.max(roomW, houseSpan), 2.4, Math.max(roomD, houseSpan) * 0.8]}
              color="#f8fafc"
              intensity={preset.fillIntensity}
            />
            <Environment preset="apartment" resolution={256} environmentIntensity={0.65} />
          </>
        ) : (
          <>
            <ambientLight intensity={studioMode ? 0.85 : 0.55} />
            <hemisphereLight args={["#f8fafc", "#1e293b", studioMode ? 0.65 : 0.45]} />
            <directionalLight
              position={[2.5, 4.5, 4]}
              intensity={studioMode ? 1.65 : 1.2}
              castShadow
              shadow-mapSize={[studioMode ? 2048 : 1024, studioMode ? 2048 : 1024]}
            />
            {studioMode && (
              <directionalLight
                position={[-2.5, 2.6, 3.0]}
                intensity={0.75}
                color="#fef3c7"
              />
            )}
            <Environment
              preset="apartment"
              resolution={256}
              environmentIntensity={studioMode ? 0.95 : 0.65}
            />
          </>
        )}

        <StudioCaptureBridge
          isModal={isModal}
          setStudioMode={setStudioMode}
          setCapturingClean={setCapturingClean}
        />

        {isHouseView ? (
          <>
            {roomPlacements.map(({ room, rw, rd, cx, cz }, idx) => {
              const rCarp = room.layers.carpentry;
              if (!rCarp) return null;
              const isActive = idx === activeRoomIndex;
              const rPreset = (room.space.room_preset as RoomPresetId | undefined) ?? roomPreset;
              const rFloor = (room.space.floor_style as FloorStyleId | undefined) ?? floorStyle;
              const rSpaceType = room.space.space_type ?? "KITCHEN";
              const rCountertop =
                room.space.countertop_style ??
                (rSpaceType === "KITCHEN" || rSpaceType === "BATHROOM" ? "QUARTZ_WHITE" : "NONE");
              const rWallH = Math.max(
                2.65,
                (room.space.ceiling_height ?? 2600) * MM_TO_M
              );
              const rg = rCarp.global_config;
              const rStyle = getFinishStyle(
                rg.fronts.finish.type,
                rg.carcass.material_id,
                rg.fronts.finish.swatch_id,
                rg.fronts.finish.full_body_laminate
              );
              const rHandleStyle: HandleStyle = rg.handles?.style ?? "BAR";
              const rHandleFinish: HandleFinishOption = getHandleFinishById(
                (rg.handles?.finish ?? "INOX") as HandleFinish
              );

              return (
                <group
                  key={`house_room_${room.space.id}_${idx}`}
                  position={[cx - houseMidX, 0, cz - houseMidZ]}
                >
                  {showroomEnabled ? (
                    <ArchitecturalStage
                      wallWidthM={rw}
                      roomDepthM={rd}
                      wallHeightM={rWallH}
                      modules={rCarp.modules}
                      architecturalDoors={room.space.architectural_doors ?? []}
                      architecturalWindows={room.space.architectural_windows ?? []}
                      selectedDoorId={isActive && !capturingClean ? selectedDoorId : null}
                      selectedWindowId={isActive && !capturingClean ? selectedWindowId : null}
                      onSelectDoor={(doorId) => {
                        if (!isActive) switchRoom(idx);
                        selectDoor(doorId);
                      }}
                      onSelectWindow={(winId) => {
                        if (!isActive) switchRoom(idx);
                        selectWindow(winId);
                      }}
                      renderEnvironmentBg={isActive}
                      renderContactShadows={isActive}
                      showroomEnabled={showroomEnabled}
                      showProps={showProps}
                      backsplashStyle={backsplashStyle}
                      roomPreset={rPreset}
                      floorStyle={rFloor}
                      countertopStyle={rCountertop}
                      spaceType={rSpaceType}
                    />
                  ) : (
                    <mesh position={[0, 1.3, -rd / 2 - 0.03]} receiveShadow>
                      <boxGeometry args={[rw + 0.2, 2.6, 0.06]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.9} />
                    </mesh>
                  )}

                  {rCarp.modules.map((mod) => (
                    <ModuleMesh
                      key={mod.id}
                      mod={mod}
                      roomW={rw}
                      roomD={rd}
                      isSelected={isActive && !capturingClean ? mod.id === selectedModuleId : false}
                      onSelect={() => {
                        if (!isActive) switchRoom(idx);
                        selectModule(mod.id);
                      }}
                      style={rStyle}
                      globalFinishType={rg.fronts.finish.type}
                      globalSwatchId={rg.fronts.finish.swatch_id}
                      handleStyle={rHandleStyle}
                      handleFinish={rHandleFinish}
                      doorsOpen={doorsOpen}
                      ledStrips={isActive ? (moduleLed[mod.id] ?? []) : []}
                      shelfPositions={isActive ? moduleShelfPositions[mod.id] : mod.shelf_positions}
                      plinthConfig={plinthConfig}
                    />
                  ))}

                  <SpaceFixtures3D
                    fixtures={room.space.fixtures ?? []}
                    roomW={rw}
                    roomD={rd}
                    selectedFixtureId={isActive ? selectedFixtureId : null}
                    capturingClean={capturingClean}
                    onSelectFixture={(id) => {
                      if (!isActive) switchRoom(idx);
                      selectFixture(id);
                    }}
                  />
                </group>
              );
            })}
            <OrbitControls target={[0, 0.9, 0]} makeDefault />
          </>
        ) : (
          <>
            {showroomEnabled ? (
              <ArchitecturalStage
                wallWidthM={roomW}
                roomDepthM={roomD}
                wallHeightM={wallHeightM}
                modules={carpentry.modules}
                architecturalDoors={scene.space.architectural_doors ?? []}
                architecturalWindows={scene.space.architectural_windows ?? []}
                selectedDoorId={!capturingClean ? selectedDoorId : null}
                selectedWindowId={!capturingClean ? selectedWindowId : null}
                onSelectDoor={(id) => selectDoor(id)}
                onSelectWindow={(id) => selectWindow(id)}
                showroomEnabled={showroomEnabled}
                showProps={showProps}
                backsplashStyle={backsplashStyle}
                roomPreset={roomPreset}
                floorStyle={floorStyle}
                countertopStyle={countertopStyle}
                spaceType={spaceType}
              />
            ) : (
              <>
                {/* Pared trasera modo técnico */}
                <mesh position={[0, 1.3, -roomD / 2 - 0.03]} receiveShadow>
                  <boxGeometry args={[roomW + 0.6, 2.6, 0.06]} />
                  <meshStandardMaterial color="#1e293b" roughness={0.9} />
                </mesh>
                <ContactShadows
                  position={[0, 0.002, 0]}
                  opacity={0.45}
                  scale={Math.max(roomW, roomD) + 4}
                  blur={1.8}
                  far={2}
                />
                <Grid
                  position={[0, 0, 0]}
                  args={[12, 12]}
                  cellSize={0.5}
                  cellThickness={0.5}
                  cellColor="#334155"
                  sectionSize={1}
                  sectionThickness={1}
                  sectionColor="#475569"
                  fadeDistance={12}
                />
              </>
            )}

            {carpentry.modules.map((mod) => (
              <ModuleMesh
                key={mod.id}
                mod={mod}
                roomW={roomW}
                roomD={roomD}
                isSelected={capturingClean ? false : mod.id === selectedModuleId}
                onSelect={() => selectModule(mod.id)}
                style={resolvedStyle}
                globalFinishType={finishType}
                globalSwatchId={g.fronts.finish.swatch_id}
                handleStyle={handleStyle}
                handleFinish={handleFinish}
                doorsOpen={doorsOpen}
                ledStrips={moduleLed[mod.id] ?? []}
                shelfPositions={moduleShelfPositions[mod.id]}
                plinthConfig={plinthConfig}
              />
            ))}

            <SpaceFixtures3D
              fixtures={scene.space.fixtures ?? []}
              roomW={roomW}
              roomD={roomD}
              selectedFixtureId={selectedFixtureId}
              capturingClean={capturingClean}
              onSelectFixture={(id) => selectFixture(id)}
            />

            <OrbitControls target={[0, 0.98, -roomD * 0.14]} makeDefault />
          </>
        )}
      </Canvas>
    </div>
  );
}
