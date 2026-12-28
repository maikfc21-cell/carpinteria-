"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import { useSceneStore, type LedStrip, type PlinthConfig } from "@/store/useSceneStore";
import type { CarpentryModule } from "@/verticals/carpentry/schemas/scene.schema";

const MM_TO_M = 0.001;

function getFinishStyle(finishType: string, carcassId: string) {
  const carcassColor =
    carcassId === "cat_melamina_color"
      ? "#d6d3d1"
      : carcassId === "cat_mdf_crudo"
      ? "#c4a484"
      : "#f1f5f9";

  if (finishType === "MELAMINE") {
    return { frontColor: "#f8fafc", roughness: 0.45, metalness: 0.05, carcassColor };
  }
  if (finishType === "VENEER") {
    return { frontColor: "#a47551", roughness: 0.55, metalness: 0.05, carcassColor };
  }
  return { frontColor: "#6f4e37", roughness: 0.3, metalness: 0.08, carcassColor };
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
  // Coordenada Z común (Fondo/Pared <-> Frente)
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

  // INTERIOR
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

  // INTERIOR VERTICAL (se puede ubicar en costado izq, centro o costado der)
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

function ModuleMesh({
  mod,
  isSelected,
  onSelect,
  finishType,
  carcassId,
  doorsOpen,
  ledStrips,
  shelfPositions,
  plinthConfig,
}: {
  mod: CarpentryModule;
  isSelected: boolean;
  onSelect: () => void;
  finishType: string;
  carcassId: string;
  doorsOpen: boolean;
  ledStrips: LedStrip[];
  shelfPositions?: number[];
  plinthConfig: PlinthConfig;
}) {
  const w = mod.dimensions.width * MM_TO_M;
  const h = mod.dimensions.height * MM_TO_M;
  const d = mod.dimensions.depth * MM_TO_M;

  const x = (mod.position.x + mod.dimensions.width / 2) * MM_TO_M;
  const y = (mod.position.y + mod.dimensions.height / 2) * MM_TO_M;
  const z = d / 2;

  const sec = mod.sections[0];
  const fn = sec?.function ?? "DOORS_WITH_SHELVES";
  const style = getFinishStyle(finishType, carcassId);
  const frontMatColor = isSelected ? "#38bdf8" : style.frontColor;

  const thickness = 0.018;
  const tc = 0.018;
  const tb = 0.008;
  const gap = 0.004;
  const dBox = Math.max(0.08, d - thickness);

  const hasInteriorLed = ledStrips.some((s) => s.face === "INTERIOR");
  const shelfCount =
    fn === "DOORS_WITH_SHELVES"
      ? sec?.config?.shelf_count ?? 1
      : fn === "OPEN_SHELVES"
      ? sec?.config?.shelf_count ?? 2
      : 0;

  return (
    <group
      position={[x, y, z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Rodapié de madera (Pino/Cedro) opcionalmente forrado en Fórmica */}
      {mod.zone === "LOWER" &&
        plinthConfig.enabled &&
        plinthConfig.heightMm > 0 &&
        fn !== "APPLIANCE_SPACE" && (() => {
          const plinthH = plinthConfig.heightMm * MM_TO_M;
          const plinthColor = plinthConfig.laminatedWithFormica
            ? style.frontColor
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
              <meshStandardMaterial
                color={plinthColor}
                roughness={plinthConfig.laminatedWithFormica ? 0.32 : 0.72}
                metalness={plinthConfig.laminatedWithFormica ? 0.06 : 0.02}
              />
            </mesh>
          );
        })()}

      {fn === "FILLER_STRIP" ? (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={frontMatColor}
            roughness={style.roughness}
            metalness={style.metalness}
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
              <meshStandardMaterial color={style.carcassColor} roughness={0.6} />
            </mesh>
            <mesh position={[w / 2 - tc / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[tc, h, dBox]} />
              <meshStandardMaterial color={style.carcassColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, -h / 2 + tc / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[Math.max(0.02, w - tc * 2), tc, dBox]} />
              <meshStandardMaterial color={style.carcassColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, h / 2 - tc / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[Math.max(0.02, w - tc * 2), tc, dBox]} />
              <meshStandardMaterial color={style.carcassColor} roughness={0.6} />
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
                return (
                  <mesh key={idx} position={[0, shelfY, tb / 2 - 0.01]} castShadow receiveShadow>
                    <boxGeometry
                      args={[
                        Math.max(0.02, w - tc * 2 - 0.002),
                        0.018,
                        Math.max(0.04, dBox - tb - 0.025),
                      ]}
                    />
                    <meshStandardMaterial
                      color={fn === "OPEN_SHELVES" ? frontMatColor : style.carcassColor}
                      roughness={0.55}
                    />
                  </mesh>
                );
              });
            })()}
          </group>

          {/* TODAS LAS TIRAS LED CONFIGURADAS EN ESTE MÓDULO */}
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
          {fn === "DOORS_WITH_SHELVES" &&
            (() => {
              const doors = sec?.config?.door_count ?? (mod.dimensions.width > 600 ? 2 : 1);
              const doorW = (w - gap * (doors + 1)) / doors;
              return Array.from({ length: doors }).map((_, idx) => {
                const isLeft = idx === 0;
                const hingeX = isLeft
                  ? -w / 2 + gap
                  : -w / 2 + gap + doorW + gap + doorW;
                const doorCenterOffset = isLeft ? doorW / 2 : -doorW / 2;
                const handleX = isLeft ? doorW - 0.035 : -doorW + 0.035;
                const openRotY = doorsOpen ? (isLeft ? -1.35 : 1.35) : 0;

                return (
                  <group
                    key={idx}
                    position={[hingeX, 0, d / 2 - thickness / 2]}
                    rotation={[0, openRotY, 0]}
                  >
                    <mesh position={[doorCenterOffset, 0, 0]} castShadow receiveShadow>
                      <boxGeometry args={[doorW, h - gap * 2, thickness]} />
                      <meshStandardMaterial
                        color={frontMatColor}
                        roughness={style.roughness}
                        metalness={style.metalness}
                      />
                    </mesh>
                    <mesh
                      position={[
                        handleX,
                        mod.zone === "UPPER" ? -h / 2 + 0.12 : h / 2 - 0.12,
                        thickness / 2 + 0.01,
                      ]}
                    >
                      <boxGeometry args={[0.012, 0.14, 0.018]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
                    </mesh>
                  </group>
                );
              });
            })()}

          {/* GAVETAS */}
          {fn === "DRAWERS" &&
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
                      <meshStandardMaterial
                        color={frontMatColor}
                        roughness={style.roughness}
                        metalness={style.metalness}
                      />
                    </mesh>
                    <mesh position={[0, 0, thickness / 2 + 0.01]}>
                      <boxGeometry args={[Math.min(0.22, w * 0.35), 0.012, 0.018]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
                    </mesh>
                  </group>
                );
              });
            })()}
        </>
      )}
    </group>
  );
}

export default function CarpentryViewer3D() {
  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectModule = useSceneStore((s) => s.selectModule);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  const wallLengthM = (scene.space.walls[0]?.length ?? 2600) * MM_TO_M;
  const centerX = wallLengthM / 2;
  const finishType = carpentry.global_config.fronts.finish.type;
  const carcassId = carpentry.global_config.carcass.material_id;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: "480px",
        background: "linear-gradient(to bottom, #0f172a, #020617)",
      }}
    >
      <div
        style={{
          pointerEvents: "none",
          position: "absolute",
          left: "16px",
          top: "12px",
          zIndex: 10,
          padding: "4px 12px",
          borderRadius: "6px",
          backgroundColor: "rgba(2, 6, 23, 0.7)",
          fontSize: "11px",
          color: "#cbd5e1",
        }}
      >
        Vista 3D Interactiva • Arrastra para rotar • Rueda para zoom • Clic en módulo para gestionar tiras LED
      </div>

      <Canvas
        shadows
        style={{ width: "100%", height: "100%", display: "block" }}
        camera={{ position: [centerX + 1.1, 1.55, 2.6], fov: 40 }}
        onPointerMissed={() => selectModule(null)}
      >
        <ambientLight intensity={0.6} />
        <hemisphereLight args={["#f8fafc", "#1e293b", 0.45]} />
        <directionalLight
          position={[centerX + 2.5, 4.5, 4]}
          intensity={1.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />

        {/* Pared trasera */}
        <mesh position={[centerX, 1.3, -0.03]} receiveShadow>
          <boxGeometry args={[wallLengthM + 0.6, 2.6, 0.06]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>

        {carpentry.modules.map((mod) => (
          <ModuleMesh
            key={mod.id}
            mod={mod}
            isSelected={mod.id === selectedModuleId}
            onSelect={() => selectModule(mod.id)}
            finishType={finishType}
            carcassId={carcassId}
            doorsOpen={doorsOpen}
            ledStrips={moduleLed[mod.id] ?? []}
            shelfPositions={moduleShelfPositions[mod.id]}
            plinthConfig={plinthConfig}
          />
        ))}

        <ContactShadows
          position={[centerX, 0.002, 0.5]}
          opacity={0.45}
          scale={8}
          blur={1.8}
          far={2}
        />
        <Grid
          position={[centerX, 0, 0.5]}
          args={[10, 10]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#334155"
          sectionSize={1}
          sectionThickness={1}
          sectionColor="#475569"
          fadeDistance={10}
        />

        <OrbitControls target={[centerX, 1.0, 0.2]} makeDefault />
      </Canvas>
    </div>
  );
}
