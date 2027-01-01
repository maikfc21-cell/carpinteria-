"use client";

import * as THREE from "three";
import {
  normalizeWallId,
  type SpaceFixture,
} from "@/verticals/carpentry/schemas/scene.schema";

const MM_TO_M = 0.001;

function getFixtureTransform3D(
  fix: SpaceFixture,
  roomW: number,
  roomD: number
): { x: number; y: number; z: number; rotY: number } {
  const w = fix.dimensions.width * MM_TO_M;
  const d = fix.dimensions.depth * MM_TO_M;
  const y = (fix.position.y + fix.dimensions.height / 2) * MM_TO_M;
  const offsetAlongWall = (fix.position.x + fix.dimensions.width / 2) * MM_TO_M;
  const wallId = normalizeWallId(fix.wall_id);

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
      z: -roomD / 2 + fix.position.z * MM_TO_M,
      rotY: ((fix.rotation_deg ?? 0) * Math.PI) / 180,
    };
  }

  return {
    x: -roomW / 2 + offsetAlongWall,
    y,
    z: -roomD / 2 + d / 2,
    rotY: 0,
  };
}

function FixtureGeometry({
  type,
  w,
  h,
  d,
}: {
  type: string;
  w: number;
  h: number;
  d: number;
}) {
  switch (type) {
    case "TOILET":
      return (
        <group>
          {/* Cisterna trasera */}
          <mesh position={[0, h * 0.14, -d * 0.32]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.88, h * 0.56, d * 0.32]} />
            <meshPhysicalMaterial color="#f8f8f6" roughness={0.14} clearcoat={0.75} clearcoatRoughness={0.06} />
          </mesh>
          {/* Tapa cisterna */}
          <mesh position={[0, h * 0.435, -d * 0.32]} castShadow>
            <boxGeometry args={[w * 0.92, 0.03, d * 0.35]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} clearcoat={0.8} clearcoatRoughness={0.05} />
          </mesh>
          {/* Botón descarga cromo */}
          <mesh position={[0, h * 0.455, -d * 0.32]}>
            <cylinderGeometry args={[0.025, 0.025, 0.012, 18]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
          </mesh>
          {/* Pedestal inferior */}
          <mesh position={[0, -h * 0.25, -d * 0.04]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.34, w * 0.28, h * 0.48, 22]} />
            <meshPhysicalMaterial color="#f5f5f2" roughness={0.16} clearcoat={0.65} clearcoatRoughness={0.08} />
          </mesh>
          {/* Taza ovalada */}
          <mesh position={[0, -h * 0.04, d * 0.08]} scale={[1, 1, 1.25]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.44, w * 0.3, h * 0.36, 26]} />
            <meshPhysicalMaterial color="#f8f8f6" roughness={0.14} clearcoat={0.75} clearcoatRoughness={0.06} />
          </mesh>
          {/* Asiento / tapa cerrada */}
          <mesh position={[0, h * 0.145, d * 0.09]} scale={[1, 1, 1.26]} castShadow>
            <cylinderGeometry args={[w * 0.45, w * 0.45, 0.032, 26]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.18} clearcoat={0.6} clearcoatRoughness={0.08} />
          </mesh>
        </group>
      );

    case "SHOWER_ENCLOSURE": {
      const glassH = h * 0.94;
      const trayH = 0.055;
      const frameT = 0.024;
      return (
        <group>
          {/* Plato de ducha */}
          <mesh position={[0, -h / 2 + trayH / 2, 0]} receiveShadow>
            <boxGeometry args={[w, trayH, d]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.48} />
          </mesh>
          {/* Desagüe lineal */}
          <mesh position={[0, -h / 2 + trayH + 0.002, -d * 0.36]}>
            <boxGeometry args={[w * 0.65, 0.004, 0.04]} />
            <meshStandardMaterial color="#71717a" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Cristal frontal semitransparente */}
          <mesh position={[0, -h / 2 + trayH + glassH / 2, d / 2 - 0.008]}>
            <boxGeometry args={[w, glassH, 0.01]} />
            <meshPhysicalMaterial
              color="#d1fae5"
              transparent
              opacity={0.26}
              roughness={0.06}
              metalness={0.08}
              clearcoat={1}
              clearcoatRoughness={0.05}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Cristal lateral derecho */}
          <mesh position={[w / 2 - 0.008, -h / 2 + trayH + glassH / 2, 0]}>
            <boxGeometry args={[0.01, glassH, d]} />
            <meshPhysicalMaterial
              color="#d1fae5"
              transparent
              opacity={0.26}
              roughness={0.06}
              metalness={0.08}
              clearcoat={1}
              clearcoatRoughness={0.05}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Perfilería negra superior / esquinas */}
          <mesh position={[0, -h / 2 + trayH + glassH, d / 2 - 0.01]}>
            <boxGeometry args={[w, frameT, frameT]} />
            <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[w / 2 - 0.01, -h / 2 + trayH + glassH, 0]}>
            <boxGeometry args={[frameT, frameT, d]} />
            <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[w / 2 - 0.01, -h / 2 + trayH + glassH / 2, d / 2 - 0.01]}>
            <boxGeometry args={[frameT, glassH, frameT]} />
            <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Tirador vertical puerta */}
          <mesh position={[-w * 0.12, -h / 2 + 1.05, d / 2 + 0.018]}>
            <boxGeometry args={[0.014, 0.34, 0.016]} />
            <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.28} />
          </mesh>
          {/* Columna de regadera y ducha lluvia */}
          <mesh position={[0, -h / 2 + 1.25, -d / 2 + 0.045]} castShadow>
            <cylinderGeometry args={[0.014, 0.014, 1.55, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, -h / 2 + 2.0, -d / 2 + 0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.36, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, -h / 2 + 1.97, -d / 2 + 0.38]} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.016, 28]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
          {/* Mezcladora */}
          <mesh position={[0, -h / 2 + 1.02, -d / 2 + 0.06]}>
            <boxGeometry args={[0.18, 0.045, 0.06]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );
    }

    case "MIRROR_LED":
    case "FULL_MIRROR": {
      const isLed = type === "MIRROR_LED";
      return (
        <group>
          {isLed && (
            <>
              <mesh position={[0, 0, -d * 0.25]}>
                <boxGeometry args={[w + 0.055, h + 0.055, Math.max(0.008, d * 0.35)]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#fbbf24"
                  emissiveIntensity={2.0}
                />
              </mesh>
              <pointLight
                position={[0, 0, 0.22]}
                color="#fde68a"
                intensity={1.1}
                distance={2.4}
                decay={2}
              />
            </>
          )}
          <mesh castShadow>
            <boxGeometry args={[w, h, Math.max(0.018, d * 0.5)]} />
            <meshStandardMaterial color="#18181b" metalness={0.55} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0, Math.max(0.011, d * 0.28)]}>
            <boxGeometry args={[Math.max(0.08, w - 0.024), Math.max(0.08, h - 0.024), 0.006]} />
            <meshPhysicalMaterial
              color="#dce4ea"
              metalness={0.92}
              roughness={0.06}
              clearcoat={0.9}
              clearcoatRoughness={0.04}
            />
          </mesh>
        </group>
      );
    }

    case "SINK_VESSEL":
      return (
        <group>
          {/* Lavamanos cerámico */}
          <mesh position={[0, 0, d * 0.08]} castShadow receiveShadow>
            <cylinderGeometry args={[Math.min(w, d) * 0.48, Math.min(w, d) * 0.36, h * 0.9, 32]} />
            <meshPhysicalMaterial
              color="#f8f8f6"
              roughness={0.14}
              clearcoat={0.75}
              clearcoatRoughness={0.06}
            />
          </mesh>
          <mesh position={[0, h * 0.42, d * 0.08]}>
            <cylinderGeometry args={[Math.min(w, d) * 0.42, Math.min(w, d) * 0.31, 0.02, 28]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.22} />
          </mesh>
          {/* Desagüe */}
          <mesh position={[0, h * 0.435, d * 0.08]}>
            <cylinderGeometry args={[0.024, 0.024, 0.006, 18]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Grifería alta */}
          <mesh position={[0, h * 0.65, -d * 0.36]} castShadow>
            <cylinderGeometry args={[0.014, 0.016, Math.max(0.24, h * 1.6), 16]} />
            <meshStandardMaterial color="#27272a" metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh
            position={[0, h * 0.65 + Math.max(0.11, h * 0.72), -d * 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.011, 0.011, 0.16, 14]} />
            <meshStandardMaterial color="#27272a" metalness={0.82} roughness={0.24} />
          </mesh>
        </group>
      );

    case "FRIDGE":
      return (
        <group>
          {/* Cuerpo acero inox */}
          <mesh position={[0, 0, -0.02]} castShadow receiveShadow>
            <boxGeometry args={[w, h, Math.max(0.2, d - 0.04)]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Puerta izquierda */}
          <mesh position={[-w * 0.252, 0, d / 2 - 0.022]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.485, h - 0.04, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Puerta derecha */}
          <mesh position={[w * 0.252, 0, d / 2 - 0.022]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.485, h - 0.04, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Dispensador agua/hielo */}
          <mesh position={[-w * 0.26, h * 0.08, d / 2 - 0.001]}>
            <boxGeometry args={[w * 0.2, h * 0.16, 0.01]} />
            <meshStandardMaterial color="#1f2937" roughness={0.45} metalness={0.3} />
          </mesh>
          {/* Manijas verticales */}
          <mesh position={[-0.032, 0.04, d / 2 + 0.02]}>
            <boxGeometry args={[0.016, h * 0.44, 0.02]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.032, 0.04, d / 2 + 0.02]}>
            <boxGeometry args={[0.016, h * 0.44, 0.02]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );

    case "STOVE":
      return (
        <group>
          {/* Cuerpo estufa */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#a1a1aa" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Cubierta vidrio negro */}
          <mesh position={[0, h / 2 + 0.006, 0]}>
            <boxGeometry args={[w - 0.02, 0.012, d - 0.02]} />
            <meshPhysicalMaterial color="#111827" roughness={0.12} clearcoat={0.8} clearcoatRoughness={0.08} />
          </mesh>
          {/* 4 quemadores */}
          {(
            [
              [-w * 0.24, -d * 0.18],
              [w * 0.24, -d * 0.18],
              [-w * 0.24, d * 0.18],
              [w * 0.24, d * 0.18],
            ] as [number, number][]
          ).map(([bx, bz], i) => (
            <mesh key={i} position={[bx, h / 2 + 0.016, bz]}>
              <cylinderGeometry args={[0.075, 0.075, 0.012, 20]} />
              <meshStandardMaterial color="#27272a" roughness={0.65} metalness={0.4} />
            </mesh>
          ))}
          {/* Panel perillas */}
          <mesh position={[0, h * 0.37, d / 2 + 0.006]}>
            <boxGeometry args={[w - 0.02, h * 0.14, 0.014]} />
            <meshStandardMaterial color="#18181b" metalness={0.4} roughness={0.45} />
          </mesh>
          {[-0.24, -0.12, 0, 0.12, 0.24].map((kx, i) => (
            <mesh key={i} position={[w * kx, h * 0.37, d / 2 + 0.022]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.02, 16]} />
              <meshStandardMaterial color="#d4d4d8" metalness={0.85} roughness={0.22} />
            </mesh>
          ))}
          {/* Puerta vidrio horno */}
          <mesh position={[0, -h * 0.08, d / 2 + 0.008]}>
            <boxGeometry args={[w * 0.88, h * 0.62, 0.016]} />
            <meshPhysicalMaterial color="#09090b" roughness={0.1} metalness={0.25} clearcoat={0.9} clearcoatRoughness={0.05} />
          </mesh>
          {/* Manija horno */}
          <mesh position={[0, h * 0.18, d / 2 + 0.036]}>
            <boxGeometry args={[w * 0.72, 0.018, 0.018]} />
            <meshStandardMaterial color="#e4e4e7" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );

    case "COOKTOP_GAS": {
      const glassH = Math.min(0.014, h * 0.28);
      const glassTopY = -h / 2 + glassH;
      const grateH = Math.max(0.022, h * 0.58);
      const grateY = glassTopY + grateH / 2;
      const grateBarT = 0.011;
      const burners = [
        { x: 0, z: -d * 0.04, r: 0.068, capR: 0.052, triple: true },
        { x: -w * 0.31, z: -d * 0.2, r: 0.044, capR: 0.036, triple: false },
        { x: w * 0.31, z: -d * 0.2, r: 0.05, capR: 0.041, triple: false },
        { x: -w * 0.31, z: d * 0.14, r: 0.05, capR: 0.041, triple: false },
        { x: w * 0.31, z: d * 0.14, r: 0.036, capR: 0.029, triple: false },
      ];
      const grateZonesX = [-w * 0.31, 0, w * 0.31];
      const zoneW = w * 0.29;
      const zoneD = d * 0.72;
      const zoneZ = -d * 0.04;
      const knobXs = [-0.28, -0.14, 0, 0.14, 0.28];

      return (
        <group>
          {/* Bisel metálico inferior */}
          <mesh position={[0, -h / 2 + 0.004, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.008, 0.008, d + 0.008]} />
            <meshStandardMaterial color="#3f3f46" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Placa base de vidrio templado negro brillante */}
          <mesh position={[0, -h / 2 + glassH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, glassH, d]} />
            <meshPhysicalMaterial
              color="#111317"
              roughness={0.12}
              metalness={0.15}
              clearcoat={0.9}
              clearcoatRoughness={0.05}
            />
          </mesh>
          {/* 5 quemadores circulares metálicos */}
          {burners.map((b, i) => (
            <group key={i} position={[b.x, glassTopY, b.z]}>
              <mesh position={[0, 0.007, 0]} castShadow>
                <cylinderGeometry args={[b.r, b.r * 1.06, 0.014, 24]} />
                <meshStandardMaterial color="#a1a1aa" metalness={0.85} roughness={0.26} />
              </mesh>
              <mesh position={[0, 0.016, 0]} castShadow>
                <cylinderGeometry args={[b.capR, b.capR * 1.02, 0.006, 24]} />
                <meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.62} />
              </mesh>
              {b.triple && (
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.022, 0.024, 0.005, 20]} />
                  <meshStandardMaterial color="#d4d4d8" metalness={0.85} roughness={0.24} />
                </mesh>
              )}
            </group>
          ))}
          {/* Rejillas/parrillas en cruz de hierro fundido */}
          {grateZonesX.map((gx, i) => (
            <group key={i} position={[gx, grateY, zoneZ]}>
              {/* Marco exterior parrilla */}
              <mesh position={[0, 0, -zoneD / 2]} castShadow>
                <boxGeometry args={[zoneW, grateH, grateBarT]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              <mesh position={[0, 0, zoneD / 2]} castShadow>
                <boxGeometry args={[zoneW, grateH, grateBarT]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              <mesh position={[-zoneW / 2, 0, 0]} castShadow>
                <boxGeometry args={[grateBarT, grateH, zoneD]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              <mesh position={[zoneW / 2, 0, 0]} castShadow>
                <boxGeometry args={[grateBarT, grateH, zoneD]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              {/* Brazos en cruz */}
              <mesh position={[0, grateH * 0.16, 0]} castShadow>
                <boxGeometry args={[zoneW, grateBarT * 1.1, grateBarT]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              <mesh position={[0, grateH * 0.16, 0]} castShadow>
                <boxGeometry args={[grateBarT, grateBarT * 1.1, zoneD]} />
                <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
              </mesh>
              {i !== 1 && (
                <>
                  <mesh position={[0, grateH * 0.16, -zoneD * 0.22]} castShadow>
                    <boxGeometry args={[zoneW, grateBarT * 0.9, grateBarT * 0.85]} />
                    <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
                  </mesh>
                  <mesh position={[0, grateH * 0.16, zoneD * 0.22]} castShadow>
                    <boxGeometry args={[zoneW, grateBarT * 0.9, grateBarT * 0.85]} />
                    <meshStandardMaterial color="#27272a" roughness={0.78} metalness={0.55} />
                  </mesh>
                </>
              )}
            </group>
          ))}
          {/* 5 perillas frontales cromadas/negras */}
          {knobXs.map((kx, i) => (
            <group key={i} position={[w * kx, glassTopY, d * 0.4]}>
              <mesh position={[0, 0.004, 0]}>
                <cylinderGeometry args={[0.022, 0.024, 0.008, 20]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.016, 0]} castShadow>
                <cylinderGeometry args={[0.017, 0.019, 0.02, 20]} />
                <meshStandardMaterial color="#18181b" metalness={0.4} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.027, -0.004]}>
                <boxGeometry args={[0.004, 0.003, 0.012]} />
                <meshStandardMaterial color="#e4e4e7" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    case "COOKTOP_INDUCTION": {
      const glassH = Math.max(0.01, h * 0.56);
      const glassTopY = -h / 2 + glassH;
      const zones = [
        { x: -w * 0.25, z: -d * 0.2, innerR: 0.072, outerR: 0.095 },
        { x: w * 0.25, z: -d * 0.2, innerR: 0.056, outerR: 0.076 },
        { x: -w * 0.25, z: d * 0.14, innerR: 0.056, outerR: 0.076 },
        { x: w * 0.25, z: d * 0.14, innerR: 0.072, outerR: 0.095 },
      ];

      return (
        <group>
          {/* Marco ultradelgado inferior */}
          <mesh position={[0, -h / 2 + 0.003, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.006, 0.006, d + 0.006]} />
            <meshStandardMaterial color="#27272a" metalness={0.78} roughness={0.28} />
          </mesh>
          {/* Placa vitrocerámica espejo negra */}
          <mesh position={[0, -h / 2 + glassH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, glassH, d]} />
            <meshPhysicalMaterial
              color="#0b0d10"
              roughness={0.08}
              metalness={0.18}
              clearcoat={1.0}
              clearcoatRoughness={0.03}
            />
          </mesh>
          {/* 4 zonas de cocción con anillos gris claro */}
          {zones.map((z, i) => (
            <group key={i} position={[z.x, glassTopY + 0.0012, z.z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[z.outerR - 0.004, z.outerR, 36]} />
                <meshStandardMaterial color="#71717a" roughness={0.45} metalness={0.3} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[z.innerR - 0.0025, z.innerR, 32]} />
                <meshStandardMaterial color="#52525b" roughness={0.5} metalness={0.2} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.016, 0.001, 0.002]} />
                <meshStandardMaterial color="#71717a" roughness={0.5} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.002, 0.001, 0.016]} />
                <meshStandardMaterial color="#71717a" roughness={0.5} />
              </mesh>
            </group>
          ))}
          {/* Franja de control táctil frontal */}
          <mesh position={[0, glassTopY + 0.0012, d * 0.34]}>
            <boxGeometry args={[w * 0.72, 0.001, 0.002]} />
            <meshStandardMaterial color="#52525b" roughness={0.4} />
          </mesh>
          {[-0.22, -0.14, -0.06, 0.06, 0.14, 0.22].map((tx, i) => (
            <mesh key={i} position={[w * tx, glassTopY + 0.0016, d * 0.4]}>
              <boxGeometry args={[0.012, 0.0015, 0.006]} />
              <meshStandardMaterial
                color={i === 0 || i === 5 ? "#ef4444" : "#e4e4e7"}
                emissive={i === 0 || i === 5 ? "#dc2626" : "#ffffff"}
                emissiveIntensity={i === 0 || i === 5 ? 1.5 : 0.45}
                roughness={0.3}
              />
            </mesh>
          ))}
          <mesh position={[0, glassTopY + 0.0016, d * 0.4]}>
            <boxGeometry args={[0.044, 0.0015, 0.004]} />
            <meshStandardMaterial color="#a1a1aa" roughness={0.35} />
          </mesh>
        </group>
      );
    }

    case "RANGE_HOOD":
      return (
        <group>
          {/* Visera inferior */}
          <mesh position={[0, -h * 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.24, d]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.84} roughness={0.26} />
          </mesh>
          {/* Filtro inferior oscuro */}
          <mesh position={[0, -h * 0.495, 0.02]}>
            <boxGeometry args={[w * 0.8, 0.012, d * 0.68]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.45} />
          </mesh>
          {/* Ducto chimenea */}
          <mesh position={[0, h * 0.12, -d * 0.18]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.36, h * 0.78, d * 0.56]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.84} roughness={0.26} />
          </mesh>
          {/* Tira LED cálida integrada */}
          <mesh position={[0, -h * 0.495, d * 0.32]}>
            <boxGeometry args={[w * 0.72, 0.01, 0.03]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.2} />
          </mesh>
        </group>
      );

    case "KITCHEN_SINK":
      return (
        <group>
          {/* Borde acero inox */}
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, Math.max(0.028, h * 0.5), d]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Poza oscura simulada */}
          <mesh position={[-w * 0.02, Math.max(0.016, h * 0.27), 0.02]}>
            <boxGeometry args={[w * 0.84, 0.008, d * 0.72]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Desagüe */}
          <mesh position={[-w * 0.02, Math.max(0.02, h * 0.34), 0.02]}>
            <cylinderGeometry args={[0.036, 0.036, 0.006, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>
          {/* Grifería cuello de cisne */}
          <mesh position={[0, 0.19, -d * 0.38]} castShadow>
            <cylinderGeometry args={[0.015, 0.018, 0.36, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
          <mesh position={[0, 0.35, -d * 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.1, 0.012, 10, 22, Math.PI]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
        </group>
      );

    case "TV_65":
    case "TV_75":
      return (
        <group>
          {/* Soporte de pared */}
          <mesh position={[0, 0, -Math.max(0.018, d * 0.3)]}>
            <boxGeometry args={[w * 0.38, h * 0.38, Math.max(0.024, d * 0.5)]} />
            <meshStandardMaterial color="#18181b" roughness={0.65} />
          </mesh>
          {/* Marco ultrafino */}
          <mesh castShadow>
            <boxGeometry args={[w, h, Math.max(0.024, d * 0.58)]} />
            <meshStandardMaterial color="#09090b" metalness={0.5} roughness={0.34} />
          </mesh>
          {/* Panel cristal negro brillante */}
          <mesh position={[0, 0, Math.max(0.014, d * 0.31)]}>
            <boxGeometry args={[Math.max(0.1, w - 0.022), Math.max(0.1, h - 0.022), 0.005]} />
            <meshPhysicalMaterial
              color="#050608"
              roughness={0.06}
              metalness={0.22}
              clearcoat={0.95}
              clearcoatRoughness={0.04}
            />
          </mesh>
        </group>
      );

    case "SOUNDBAR":
      return (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, d / 2 + 0.002]}>
            <boxGeometry args={[w * 0.94, h * 0.72, 0.006]} />
            <meshStandardMaterial color="#27272a" metalness={0.65} roughness={0.55} />
          </mesh>
          <mesh position={[w * 0.38, 0, d / 2 + 0.007]}>
            <boxGeometry args={[0.028, 0.006, 0.004]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
        </group>
      );

    case "FLOOR_PLANT":
      return (
        <group>
          {/* Maceta cerámica */}
          <mesh position={[0, -h * 0.34, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.34, w * 0.26, h * 0.3, 24]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.68} />
          </mesh>
          {/* Tierra */}
          <mesh position={[0, -h * 0.19, 0]}>
            <cylinderGeometry args={[w * 0.31, w * 0.31, 0.02, 22]} />
            <meshStandardMaterial color="#3f2e21" roughness={0.95} />
          </mesh>
          {/* Tronco */}
          <mesh position={[0, h * 0.02, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.028, h * 0.56, 10]} />
            <meshStandardMaterial color="#5c4033" roughness={0.9} />
          </mesh>
          {/* Follaje estilizado */}
          {[
            { pos: [0, h * 0.32, 0] as [number, number, number], r: w * 0.38, c: "#3f6212" },
            { pos: [-w * 0.18, h * 0.22, w * 0.1] as [number, number, number], r: w * 0.28, c: "#4d7c0f" },
            { pos: [w * 0.18, h * 0.26, -w * 0.08] as [number, number, number], r: w * 0.26, c: "#365314" },
            { pos: [w * 0.08, h * 0.4, w * 0.12] as [number, number, number], r: w * 0.24, c: "#65a30d" },
            { pos: [-w * 0.12, h * 0.14, -w * 0.14] as [number, number, number], r: w * 0.25, c: "#3f6212" },
          ].map((leaf, i) => (
            <mesh key={i} position={leaf.pos} castShadow>
              <sphereGeometry args={[leaf.r, 14, 12]} />
              <meshStandardMaterial color={leaf.c} roughness={0.78} />
            </mesh>
          ))}
        </group>
      );

    case "OTTOMAN":
      return (
        <group>
          {/* Base metálica / patas */}
          {(
            [
              [-w * 0.44, -d * 0.4],
              [w * 0.44, -d * 0.4],
              [-w * 0.44, d * 0.4],
              [w * 0.44, d * 0.4],
            ] as [number, number][]
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, -h * 0.22, lz]} castShadow>
              <boxGeometry args={[0.032, h * 0.56, 0.032]} />
              <meshStandardMaterial color="#18181b" metalness={0.72} roughness={0.32} />
            </mesh>
          ))}
          <mesh position={[0, -h * 0.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.032, d * 0.92]} />
            <meshStandardMaterial color="#18181b" metalness={0.72} roughness={0.32} />
          </mesh>
          {/* Cojín tapizado */}
          <mesh position={[0, h * 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.52, d]} />
            <meshStandardMaterial color="#e6dfd5" roughness={0.94} />
          </mesh>
        </group>
      );

    case "MICROWAVE":
      return (
        <group>
          {/* Marco acero inox */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* Ventana vidrio negro */}
          <mesh position={[-w * 0.1, 0, d / 2 + 0.005]}>
            <boxGeometry args={[w * 0.66, h * 0.72, 0.012]} />
            <meshPhysicalMaterial color="#09090b" roughness={0.08} metalness={0.25} clearcoat={0.95} clearcoatRoughness={0.04} />
          </mesh>
          {/* Panel táctil derecho */}
          <mesh position={[w * 0.34, 0, d / 2 + 0.004]}>
            <boxGeometry args={[w * 0.2, h * 0.72, 0.01]} />
            <meshStandardMaterial color="#18181b" roughness={0.35} />
          </mesh>
          {/* Display LED */}
          <mesh position={[w * 0.34, h * 0.22, d / 2 + 0.01]}>
            <boxGeometry args={[w * 0.13, h * 0.12, 0.003]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          {/* Manija vertical */}
          <mesh position={[w * 0.18, 0, d / 2 + 0.025]}>
            <boxGeometry args={[0.014, h * 0.6, 0.016]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );

    case "WALL_OVEN":
      return (
        <group>
          {/* Cuerpo empotrado */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Franja superior control */}
          <mesh position={[0, h * 0.38, d / 2 + 0.004]}>
            <boxGeometry args={[w * 0.96, h * 0.18, 0.012]} />
            <meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.35} />
          </mesh>
          {/* Reloj digital */}
          <mesh position={[0, h * 0.38, d / 2 + 0.012]}>
            <boxGeometry args={[w * 0.18, h * 0.07, 0.004]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.4} />
          </mesh>
          {/* Perillas laterales */}
          {[-w * 0.28, w * 0.28].map((kx, i) => (
            <mesh key={i} position={[kx, h * 0.38, d / 2 + 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.018, 16]} />
              <meshStandardMaterial color="#e4e4e7" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
          {/* Puerta vidrio negro */}
          <mesh position={[0, -h * 0.1, d / 2 + 0.006]}>
            <boxGeometry args={[w * 0.94, h * 0.72, 0.016]} />
            <meshPhysicalMaterial color="#09090b" roughness={0.08} metalness={0.25} clearcoat={0.95} clearcoatRoughness={0.04} />
          </mesh>
          {/* Manija horizontal */}
          <mesh position={[0, h * 0.19, d / 2 + 0.036]}>
            <boxGeometry args={[w * 0.76, 0.016, 0.018]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );

    case "DISHWASHER":
      return (
        <group>
          {/* Cuerpo acero cepillado */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* Zócalo inferior */}
          <mesh position={[0, -h * 0.44, d * 0.04]}>
            <boxGeometry args={[w * 0.96, h * 0.12, d * 0.9]} />
            <meshStandardMaterial color="#1f2937" roughness={0.6} />
          </mesh>
          {/* Panel superior oscuro */}
          <mesh position={[0, h * 0.42, d / 2 + 0.004]}>
            <boxGeometry args={[w * 0.96, h * 0.12, 0.012]} />
            <meshStandardMaterial color="#27272a" roughness={0.4} />
          </mesh>
          {/* Manija larga inox */}
          <mesh position={[0, h * 0.31, d / 2 + 0.028]}>
            <boxGeometry args={[w * 0.78, 0.015, 0.016]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
        </group>
      );

    case "BAR_STOOL":
      return (
        <group>
          {/* 4 patas metálicas delgadas */}
          {(
            [
              [-w * 0.34, -d * 0.34],
              [w * 0.34, -d * 0.34],
              [-w * 0.34, d * 0.34],
              [w * 0.34, d * 0.34],
            ] as [number, number][]
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, -h * 0.16, lz]} castShadow>
              <cylinderGeometry args={[0.014, 0.011, h * 0.68, 12]} />
              <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.32} />
            </mesh>
          ))}
          {/* Reposapiés */}
          <mesh position={[0, -h * 0.28, d * 0.32]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.01, 0.01, w * 0.68, 10]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Asiento tapizado */}
          <mesh position={[0, h * 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.9, 0.065, d * 0.85]} />
            <meshStandardMaterial color="#57534e" roughness={0.82} />
          </mesh>
          {/* Respaldo bajo curvo */}
          <mesh position={[0, h * 0.38, -d * 0.36]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.88, h * 0.26, 0.05]} />
            <meshStandardMaterial color="#57534e" roughness={0.82} />
          </mesh>
        </group>
      );

    case "BATHTUB":
      return (
        <group>
          {/* Base exterior bañera freestanding */}
          <mesh position={[0, -h * 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.9, d]} />
            <meshPhysicalMaterial color="#f8f8f6" roughness={0.14} clearcoat={0.8} clearcoatRoughness={0.06} />
          </mesh>
          {/* Interior hueco simulado */}
          <mesh position={[0, h * 0.39, 0]}>
            <boxGeometry args={[w - 0.12, 0.04, d - 0.12]} />
            <meshStandardMaterial color="#dbeafe" roughness={0.18} />
          </mesh>
          {/* Borde superior redondeado */}
          <mesh position={[0, h * 0.42, -d / 2 + 0.035]}>
            <boxGeometry args={[w, 0.04, 0.07]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} clearcoat={0.85} />
          </mesh>
          <mesh position={[0, h * 0.42, d / 2 - 0.035]}>
            <boxGeometry args={[w, 0.04, 0.07]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} clearcoat={0.85} />
          </mesh>
          {/* Grifería de pie cromada */}
          <mesh position={[w * 0.4, h * 0.25, -d * 0.48]} castShadow>
            <cylinderGeometry args={[0.016, 0.02, h * 1.45, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
          <mesh position={[w * 0.32, h * 0.94, -d * 0.38]} rotation={[Math.PI / 2, 0, Math.PI / 4]}>
            <cylinderGeometry args={[0.012, 0.012, 0.24, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
          </mesh>
        </group>
      );

    case "BIDET":
      return (
        <group>
          {/* Pedestal */}
          <mesh position={[0, -h * 0.16, -d * 0.06]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.38, w * 0.3, h * 0.68, 22]} />
            <meshPhysicalMaterial color="#f8f8f6" roughness={0.15} clearcoat={0.75} clearcoatRoughness={0.06} />
          </mesh>
          {/* Cuerpo ovalado */}
          <mesh position={[0, h * 0.18, d * 0.04]} scale={[1, 1, 1.24]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.44, w * 0.34, h * 0.38, 24]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.14} clearcoat={0.8} clearcoatRoughness={0.06} />
          </mesh>
          {/* Monomando cromado */}
          <mesh position={[0, h * 0.44, -d * 0.3]} castShadow>
            <cylinderGeometry args={[0.016, 0.02, 0.12, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.16} />
          </mesh>
        </group>
      );

    case "TOWEL_RACK":
      return (
        <group>
          {/* Montantes verticales */}
          {[-w * 0.42, w * 0.42].map((vx, i) => (
            <mesh key={i} position={[vx, 0, 0]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, h, 14]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
          {/* Barras horizontales calefactoras */}
          {[0.38, 0.22, 0.06, -0.1, -0.26, -0.38].map((ry, i) => (
            <mesh key={i} position={[0, h * ry, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.01, 0.01, w * 0.84, 12]} />
              <meshStandardMaterial color="#f1f5f9" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
          {/* Toalla doblada */}
          <mesh position={[0, h * 0.14, 0.045]} castShadow>
            <boxGeometry args={[w * 0.62, h * 0.22, 0.036]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.92} />
          </mesh>
        </group>
      );

    case "VANITY_MIRROR_ROUND": {
      const radius = Math.min(w, h) / 2;
      return (
        <group>
          {/* Halo LED posterior */}
          <mesh position={[0, 0, -d * 0.22]}>
            <cylinderGeometry args={[radius + 0.03, radius + 0.03, 0.012, 36]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={2.0} />
          </mesh>
          <pointLight position={[0, 0, 0.22]} color="#fde68a" intensity={1.1} distance={2.2} decay={2} />
          {/* Aro metálico */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[radius, radius, Math.max(0.018, d * 0.5), 36]} />
            <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.32} />
          </mesh>
          {/* Superficie espejo */}
          <mesh position={[0, 0, Math.max(0.012, d * 0.28)]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[radius - 0.014, radius - 0.014, 0.006, 36]} />
            <meshPhysicalMaterial color="#dce4ea" metalness={0.94} roughness={0.05} clearcoat={0.95} clearcoatRoughness={0.03} />
          </mesh>
        </group>
      );
    }

    case "SOFA_3SEAT":
      return (
        <group>
          {/* Base / patas */}
          {(
            [
              [-w * 0.45, -d * 0.4],
              [w * 0.45, -d * 0.4],
              [-w * 0.45, d * 0.4],
              [w * 0.45, d * 0.4],
            ] as [number, number][]
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, -h * 0.42, lz]} castShadow>
              <boxGeometry args={[0.045, h * 0.16, 0.045]} />
              <meshStandardMaterial color="#44403c" roughness={0.7} />
            </mesh>
          ))}
          {/* Estructura inferior */}
          <mesh position={[0, -h * 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.28, d]} />
            <meshStandardMaterial color="#a8a29e" roughness={0.9} />
          </mesh>
          {/* 3 cojines asiento */}
          {[-w * 0.28, 0, w * 0.28].map((cx, i) => (
            <mesh key={i} position={[cx, 0, d * 0.06]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.27, h * 0.18, d * 0.72]} />
              <meshStandardMaterial color="#d6d3d1" roughness={0.92} />
            </mesh>
          ))}
          {/* Respaldo */}
          <mesh position={[0, h * 0.2, -d * 0.36]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, h * 0.56, d * 0.24]} />
            <meshStandardMaterial color="#a8a29e" roughness={0.92} />
          </mesh>
          {/* 3 cojines respaldo */}
          {[-w * 0.28, 0, w * 0.28].map((cx, i) => (
            <mesh key={i} position={[cx, h * 0.22, -d * 0.2]} castShadow>
              <boxGeometry args={[w * 0.26, h * 0.42, d * 0.14]} />
              <meshStandardMaterial color="#e7e5e4" roughness={0.95} />
            </mesh>
          ))}
          {/* Brazos laterales */}
          {[-w * 0.45, w * 0.45].map((ax, i) => (
            <mesh key={i} position={[ax, h * 0.06, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.1, h * 0.56, d * 0.98]} />
              <meshStandardMaterial color="#a8a29e" roughness={0.9} />
            </mesh>
          ))}
        </group>
      );

    case "COFFEE_TABLE":
      return (
        <group>
          {/* Tablero superior madera/mármol */}
          <mesh position={[0, h * 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.045, d]} />
            <meshPhysicalMaterial color="#a17b5b" roughness={0.42} clearcoat={0.18} />
          </mesh>
          {/* Repisa inferior */}
          <mesh position={[0, -h * 0.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.88, 0.025, d * 0.82]} />
            <meshStandardMaterial color="#27272a" roughness={0.55} />
          </mesh>
          {/* 4 patas negras */}
          {(
            [
              [-w * 0.44, -d * 0.4],
              [w * 0.44, -d * 0.4],
              [-w * 0.44, d * 0.4],
              [w * 0.44, d * 0.4],
            ] as [number, number][]
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, -h * 0.02, lz]} castShadow>
              <boxGeometry args={[0.032, h * 0.88, 0.032]} />
              <meshStandardMaterial color="#18181b" metalness={0.72} roughness={0.35} />
            </mesh>
          ))}
        </group>
      );

    case "FLOOR_LAMP":
      return (
        <group>
          {/* Base pesada */}
          <mesh position={[0, -h / 2 + 0.02, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.36, w * 0.38, 0.04, 24]} />
            <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Tija delgada */}
          <mesh position={[0, -h * 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.014, h * 0.86, 14]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Pantalla textil cilíndrica */}
          <mesh position={[0, h * 0.38, 0]} castShadow>
            <cylinderGeometry args={[w * 0.42, w * 0.48, h * 0.22, 24, 1, true]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={0.45} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, h * 0.34, 0]} color="#fde68a" intensity={1.0} distance={3.2} decay={2} />
        </group>
      );

    case "DRESSING_ISLAND_STOOL":
      return (
        <group>
          {/* Base dorada/negra */}
          <mesh position={[0, -h * 0.4, 0]} castShadow>
            <cylinderGeometry args={[w * 0.46, w * 0.48, h * 0.16, 28]} />
            <meshStandardMaterial color="#d4af37" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Cuerpo puff redondo tapizado */}
          <mesh position={[0, h * 0.06, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.48, w * 0.46, h * 0.8, 30]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.94} />
          </mesh>
        </group>
      );

    case "CLOTHES_RACK":
      return (
        <group>
          {/* Base inferior */}
          <mesh position={[0, -h / 2 + 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.96, 0.03, d * 0.8]} />
            <meshStandardMaterial color="#27272a" roughness={0.5} />
          </mesh>
          {/* Postes laterales */}
          {[-w * 0.46, w * 0.46].map((px, i) => (
            <mesh key={i} position={[px, 0, 0]} castShadow>
              <cylinderGeometry args={[0.014, 0.014, h * 0.96, 12]} />
              <meshStandardMaterial color="#18181b" metalness={0.8} roughness={0.28} />
            </mesh>
          ))}
          {/* Barra superior colgador */}
          <mesh position={[0, h * 0.46, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.015, 0.015, w * 0.94, 14]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* 3 prendas estilizadas colgadas */}
          {[
            { x: -w * 0.24, c: "#475569", len: h * 0.46 },
            { x: 0, c: "#d6d3d1", len: h * 0.4 },
            { x: w * 0.24, c: "#78350f", len: h * 0.5 },
          ].map((g, i) => (
            <mesh key={i} position={[g.x, h * 0.44 - g.len / 2 - 0.06, 0]} castShadow>
              <boxGeometry args={[0.16, g.len, d * 0.42]} />
              <meshStandardMaterial color={g.c} roughness={0.9} />
            </mesh>
          ))}
        </group>
      );

    case "BOOKSHELF_DECOR":
      return (
        <group>
          {/* Repisa madera flotante */}
          <mesh position={[0, -h * 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.036, d]} />
            <meshStandardMaterial color="#8d5b34" roughness={0.55} />
          </mesh>
          {/* Libros decorativos */}
          {[-w * 0.32, -w * 0.26, -w * 0.2, -w * 0.14].map((bx, i) => (
            <mesh key={i} position={[bx, -h * 0.06 + (i % 2) * 0.018, 0]} castShadow>
              <boxGeometry args={[0.032, h * 0.62 - (i % 2) * 0.03, d * 0.65]} />
              <meshStandardMaterial color={["#334155", "#78350f", "#d6d3d1", "#0f766e"][i]} roughness={0.8} />
            </mesh>
          ))}
          {/* Jarrón cerámico */}
          <mesh position={[w * 0.28, -h * 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.06, h * 0.56, 18]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.55} />
          </mesh>
        </group>
      );

    case "DESK_LAMP":
      return (
        <group>
          {/* Base circular */}
          <mesh position={[0, -h / 2 + 0.016, 0]} castShadow>
            <cylinderGeometry args={[w * 0.36, w * 0.4, 0.032, 22]} />
            <meshStandardMaterial color="#18181b" metalness={0.78} roughness={0.3} />
          </mesh>
          {/* Brazo inclinado */}
          <mesh position={[0, 0, -d * 0.1]} rotation={[0.25, 0, 0]} castShadow>
            <cylinderGeometry args={[0.009, 0.01, h * 0.85, 12]} />
            <meshStandardMaterial color="#27272a" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* Cabezal cónico */}
          <mesh position={[0, h * 0.38, d * 0.12]} rotation={[0.5, 0, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.075, 0.11, 20]} />
            <meshStandardMaterial color="#18181b" metalness={0.7} roughness={0.35} />
          </mesh>
          <pointLight position={[0, h * 0.28, d * 0.15]} color="#fde68a" intensity={0.7} distance={1.5} decay={2} />
        </group>
      );

    case "MONITOR_SETUP":
      return (
        <group>
          {/* Base */}
          <mesh position={[0, -h / 2 + 0.01, -d * 0.1]} castShadow>
            <boxGeometry args={[Math.min(0.24, w * 0.34), 0.018, Math.min(0.16, d * 0.72)]} />
            <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Columna */}
          <mesh position={[0, -h * 0.12, -d * 0.26]} castShadow>
            <boxGeometry args={[0.038, h * 0.56, 0.024]} />
            <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Pantalla widescreen */}
          <mesh position={[0, h * 0.12, -d * 0.16]} castShadow>
            <boxGeometry args={[w * 0.92, h * 0.7, 0.024]} />
            <meshStandardMaterial color="#18181b" metalness={0.48} roughness={0.34} />
          </mesh>
          <mesh position={[0, h * 0.12, -d * 0.16 + 0.014]}>
            <boxGeometry args={[w * 0.88, h * 0.64, 0.004]} />
            <meshPhysicalMaterial
              color="#0b1120"
              roughness={0.1}
              clearcoat={0.85}
              clearcoatRoughness={0.06}
            />
          </mesh>
          {/* Teclado compacto */}
          <mesh position={[0, -h / 2 + 0.01, d * 0.34]} castShadow>
            <boxGeometry args={[Math.min(0.36, w * 0.5), 0.012, Math.min(0.12, d * 0.48)]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.55} />
          </mesh>
        </group>
      );

    case "OFFICE_CHAIR":
      return (
        <group>
          {/* Base estrella 5 patas */}
          {[0, 72, 144, 216, 288].map((deg, i) => {
            const rad = (deg * Math.PI) / 180;
            const len = w * 0.44;
            return (
              <mesh
                key={i}
                position={[Math.sin(rad) * len * 0.5, -h / 2 + 0.06, Math.cos(rad) * len * 0.5]}
                rotation={[0, rad, 0]}
                castShadow
              >
                <boxGeometry args={[0.036, 0.028, len]} />
                <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.35} />
              </mesh>
            );
          })}
          {/* Pistón neumático */}
          <mesh position={[0, -h * 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.034, h * 0.44, 16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Asiento */}
          <mesh position={[0, -h * 0.03, d * 0.04]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.82, 0.075, d * 0.78]} />
            <meshStandardMaterial color="#27272a" roughness={0.85} />
          </mesh>
          {/* Respaldo ergonómico */}
          <mesh position={[0, h * 0.26, -d * 0.32]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.76, h * 0.52, 0.055]} />
            <meshStandardMaterial color="#18181b" roughness={0.8} />
          </mesh>
          {/* Apoyabrazos */}
          {[-w * 0.42, w * 0.42].map((ax, i) => (
            <group key={i}>
              <mesh position={[ax, h * 0.08, 0]} castShadow>
                <boxGeometry args={[0.03, h * 0.22, 0.035]} />
                <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[ax, h * 0.19, d * 0.04]} castShadow>
                <boxGeometry args={[0.065, 0.026, d * 0.42]} />
                <meshStandardMaterial color="#18181b" roughness={0.75} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "PENDANT_LAMP": {
      const cordHeight = Math.max(0.18, h - 0.16);
      const lampY = -h / 2 + 0.15;
      return (
        <group>
          {/* Florón de techo */}
          <mesh position={[0, h / 2 - 0.012, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.024, 20]} />
            <meshStandardMaterial color="#232529" roughness={0.55} metalness={0.35} />
          </mesh>
          {/* Cable colgante */}
          <mesh position={[0, lampY + cordHeight / 2, 0]}>
            <cylinderGeometry args={[0.003, 0.003, cordHeight, 8]} />
            <meshStandardMaterial color="#18191c" roughness={0.7} />
          </mesh>
          {/* Casquillo superior */}
          <mesh position={[0, lampY + 0.025, 0]}>
            <cylinderGeometry args={[0.024, 0.036, 0.05, 20]} />
            <meshStandardMaterial color="#2d2f33" roughness={0.45} metalness={0.35} />
          </mesh>
          {/* Pantalla exterior */}
          <mesh position={[0, lampY - 0.075, 0]} castShadow>
            <cylinderGeometry args={[0.036, Math.min(w * 0.48, 0.155), 0.155, 28, 1, true]} />
            <meshStandardMaterial
              color="#2d2f33"
              roughness={0.48}
              metalness={0.28}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Reflector cálido interior */}
          <mesh position={[0, lampY - 0.076, 0]}>
            <cylinderGeometry args={[0.034, Math.min(w * 0.46, 0.15), 0.15, 24, 1, true]} />
            <meshStandardMaterial
              color="#fde68a"
              emissive="#fde68a"
              emissiveIntensity={1.6}
              roughness={0.35}
              side={THREE.BackSide}
            />
          </mesh>
          {/* Bombillo */}
          <mesh position={[0, lampY - 0.085, 0]}>
            <sphereGeometry args={[0.026, 14, 14]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fde68a"
              emissiveIntensity={2.4}
            />
          </mesh>
        </group>
      );
    }

    case "CUTTING_BOARD_SET":
      return (
        <group>
          {/* Tabla de madera apoyada */}
          <group position={[-w * 0.2, -h * 0.06, -d * 0.18]} rotation={[-0.14, 0.08, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.24, 0.29, 0.018]} />
              <meshStandardMaterial color="#b07d4f" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.185, 0]} castShadow>
              <boxGeometry args={[0.062, 0.09, 0.018]} />
              <meshStandardMaterial color="#a06f42" roughness={0.68} />
            </mesh>
          </group>
          {/* Frasco cerámico con tapa de madera */}
          <group position={[w * 0.14, -h / 2, -0.02]}>
            <mesh position={[0, 0.072, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.144, 22]} />
              <meshStandardMaterial color="#f6f5f2" roughness={0.28} metalness={0.02} />
            </mesh>
            <mesh position={[0, 0.15, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.046, 0.016, 22]} />
              <meshStandardMaterial color="#c49a6c" roughness={0.65} />
            </mesh>
          </group>
          {/* Taza cerámica */}
          <group position={[w * 0.3, -h / 2, 0.03]}>
            <mesh position={[0, 0.046, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.038, 0.034, 0.092, 22]} />
              <meshStandardMaterial color="#edeae3" roughness={0.32} metalness={0.02} />
            </mesh>
            <mesh position={[0.038, 0.048, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.022, 0.0055, 8, 16, Math.PI]} />
              <meshStandardMaterial color="#edeae3" roughness={0.32} />
            </mesh>
          </group>
        </group>
      );

    case "CERAMIC_VASE": {
      const vasePoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.048, 0.0),
        new THREE.Vector2(0.068, 0.06),
        new THREE.Vector2(0.072, 0.115),
        new THREE.Vector2(0.056, 0.175),
        new THREE.Vector2(0.032, 0.215),
        new THREE.Vector2(0.035, 0.245),
      ];
      const leaves: {
        pos: [number, number, number];
        rot: [number, number, number];
        scale: number;
      }[] = [
        { pos: [-0.045, 0.34, 0.01], rot: [0.3, 0.4, 0.85], scale: 1.0 },
        { pos: [-0.072, 0.41, -0.015], rot: [-0.2, 0.2, 1.1], scale: 0.9 },
        { pos: [0.038, 0.33, 0.022], rot: [0.4, -0.3, -0.8], scale: 1.05 },
        { pos: [0.068, 0.42, -0.012], rot: [-0.25, -0.4, -1.0], scale: 0.85 },
        { pos: [0.01, 0.46, 0.025], rot: [0.35, 0.1, -0.2], scale: 0.92 },
        { pos: [-0.02, 0.49, -0.02], rot: [-0.3, 0.5, 0.35], scale: 0.8 },
      ];
      return (
        <group position={[0, -h / 2, 0]}>
          <mesh castShadow receiveShadow>
            <latheGeometry args={[vasePoints, 24]} />
            <meshStandardMaterial color="#f0ede6" roughness={0.62} metalness={0.02} />
          </mesh>
          <mesh position={[-0.028, 0.33, 0]} rotation={[0.04, 0.1, 0.22]}>
            <cylinderGeometry args={[0.0028, 0.0045, 0.28, 6]} />
            <meshStandardMaterial color="#5c4938" roughness={0.85} />
          </mesh>
          <mesh position={[0.026, 0.34, 0.005]} rotation={[-0.05, -0.1, -0.2]}>
            <cylinderGeometry args={[0.0026, 0.0042, 0.3, 6]} />
            <meshStandardMaterial color="#5c4938" roughness={0.85} />
          </mesh>
          <mesh position={[0.002, 0.36, -0.006]} rotation={[0.06, 0, 0.04]}>
            <cylinderGeometry args={[0.0024, 0.004, 0.33, 6]} />
            <meshStandardMaterial color="#5c4938" roughness={0.85} />
          </mesh>
          {leaves.map((leaf, idx) => (
            <mesh
              key={idx}
              position={leaf.pos}
              rotation={leaf.rot}
              scale={[0.026 * leaf.scale, 0.004, 0.048 * leaf.scale]}
              castShadow
            >
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color="#5c735e" roughness={0.72} />
            </mesh>
          ))}
        </group>
      );
    }

    default:
      return (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#06b6d4" roughness={0.45} metalness={0.1} transparent opacity={0.8} />
        </mesh>
      );
  }
}

export default function SpaceFixtures3D({
  fixtures,
  roomW,
  roomD,
  selectedFixtureId,
  capturingClean = false,
  onSelectFixture,
}: {
  fixtures: SpaceFixture[];
  roomW: number;
  roomD: number;
  selectedFixtureId: string | null;
  capturingClean?: boolean;
  onSelectFixture: (id: string) => void;
}) {
  if (!fixtures || fixtures.length === 0) return null;

  return (
    <group>
      {fixtures.map((fix) => {
        const w = fix.dimensions.width * MM_TO_M;
        const h = fix.dimensions.height * MM_TO_M;
        const d = fix.dimensions.depth * MM_TO_M;
        const t = getFixtureTransform3D(fix, roomW, roomD);
        const isSelected = !capturingClean && fix.id === selectedFixtureId;

        return (
          <group
            key={fix.id}
            position={[t.x, t.y, t.z]}
            rotation={[0, t.rotY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectFixture(fix.id);
            }}
          >
            <FixtureGeometry type={fix.type} w={w} h={h} d={d} />

            {isSelected && (
              <mesh>
                <boxGeometry args={[w + 0.02, h + 0.02, d + 0.02]} />
                <meshBasicMaterial color="#06b6d4" wireframe />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
