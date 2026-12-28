"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import { useSceneStore, type LedMode } from "@/store/useSceneStore";
import type { CarpentryModule } from "@/verticals/carpentry/schemas/scene.schema";

const MM_TO_M = 0.001;

function getFinishStyle(finishType: string, carcassId: string) {
  const carcassColor =
    carcassId === "cat_melamina_color"
      ? "#d6d3d1"
      : carcassId === "cat_mdf_crudo"
      ? "#c4a484"
      : "#f8fafc";

  if (finishType === "MELAMINE") {
    return { frontColor: "#f1f5f9", roughness: 0.45, metalness: 0.05, carcassColor };
  }
  if (finishType === "VENEER") {
    return { frontColor: "#a47551", roughness: 0.55, metalness: 0.05, carcassColor };
  }
  return { frontColor: "#6f4e37", roughness: 0.3, metalness: 0.08, carcassColor };
}

function ModuleMesh({
  mod,
  isSelected,
  onSelect,
  finishType,
  carcassId,
  doorsOpen,
  ledMode,
}: {
  mod: CarpentryModule;
  isSelected: boolean;
  onSelect: () => void;
  finishType: string;
  carcassId: string;
  doorsOpen: boolean;
  ledMode: LedMode;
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
  const gap = 0.004;

  const hasUnderLed = ledMode === "UNDER" || ledMode === "BOTH";
  const hasInteriorLed = ledMode === "INTERIOR" || ledMode === "BOTH";

  return (
    <group
      position={[x, y, z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Zócalo inferior si es módulo bajo */}
      {mod.zone === "LOWER" && mod.position.y > 0 && fn !== "APPLIANCE_SPACE" && (
        <mesh
          position={[0, -h / 2 - (mod.position.y * MM_TO_M) / 2, -0.04]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[w, mod.position.y * MM_TO_M, Math.max(0.1, d - 0.08)]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
      )}

      {/* Cuerpo principal */}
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
          {/* Caja interna (si puertas abiertas, se ve ligeramente más clara por dentro) */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w - 0.002, h - 0.002, d - thickness]} />
            <meshStandardMaterial
              color={hasInteriorLed ? "#fef3c7" : style.carcassColor}
              roughness={0.6}
            />
          </mesh>

          {/* LED INTERNA (Tira superior interna + luz cálida) */}
          {hasInteriorLed && (
            <group position={[0, h / 2 - 0.025, d / 2 - 0.04]}>
              <mesh>
                <boxGeometry args={[w - 0.05, 0.012, 0.018]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[0, -0.007, 0]}>
                <boxGeometry args={[w - 0.06, 0.005, 0.012]} />
                <meshStandardMaterial
                  color="#fef08a"
                  emissive="#fde047"
                  emissiveIntensity={2.5}
                />
              </mesh>
              <pointLight color="#fde68a" intensity={1.2} distance={1.2} decay={2} />
            </group>
          )}

          {/* LED INFERIOR (Ranura + Riel de Aluminio + Brillo cálido) */}
          {hasUnderLed && (
            <group position={[0, -h / 2 - 0.006, 0]}>
              {/* Riel de aluminio */}
              <mesh>
                <boxGeometry args={[w - 0.04, 0.012, 0.022]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
              </mesh>
              {/* Difusor LED encendido */}
              <mesh position={[0, -0.006, 0]}>
                <boxGeometry args={[w - 0.05, 0.005, 0.014]} />
                <meshStandardMaterial
                  color="#fef08a"
                  emissive="#fbbf24"
                  emissiveIntensity={2.8}
                />
              </mesh>
              <pointLight
                position={[0, -0.06, 0.04]}
                color="#fde68a"
                intensity={1.6}
                distance={1.8}
                decay={2}
              />
            </group>
          )}

          {/* Puertas (con apertura animada si doorsOpen === true) */}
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
                const openRotY = doorsOpen ? (isLeft ? -1.15 : 1.15) : 0;

                return (
                  <group
                    key={idx}
                    position={[hingeX, 0, d / 2]}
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

          {/* Gavetas */}
          {fn === "DRAWERS" &&
            (() => {
              const count = sec?.config?.count ?? 3;
              const drawerH = (h - gap * (count + 1)) / count;
              return Array.from({ length: count }).map((_, idx) => {
                const offsetY = h / 2 - gap - drawerH / 2 - idx * (drawerH + gap);
                const pullZ = doorsOpen && idx === 0 ? 0.18 : 0;
                return (
                  <group key={idx} position={[0, offsetY, d / 2 + pullZ]}>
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

          {/* Entrepaños abiertos */}
          {fn === "OPEN_SHELVES" &&
            (() => {
              const shelves = sec?.config?.shelf_count ?? 2;
              return Array.from({ length: shelves }).map((_, idx) => {
                const shelfY = -h / 2 + ((idx + 1) * h) / (shelves + 1);
                return (
                  <mesh key={idx} position={[0, shelfY, 0.01]} castShadow>
                    <boxGeometry args={[w - 0.036, 0.018, d - 0.02]} />
                    <meshStandardMaterial color={frontMatColor} roughness={style.roughness} />
                  </mesh>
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
        Vista 3D Interactiva • Arrastra para rotar • Rueda para zoom • Clic en módulo para editar LED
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
            ledMode={moduleLed[mod.id] ?? "NONE"}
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
