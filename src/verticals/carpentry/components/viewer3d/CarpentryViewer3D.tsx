"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useSceneStore } from "@/store/useSceneStore";
import type { CarpentryModule } from "@/verticals/carpentry/schemas/scene.schema";

function ModuleMesh({
  mod,
  isSelected,
  onSelect,
}: {
  mod: CarpentryModule;
  isSelected: boolean;
  onSelect: () => void;
}) {
  // Convertir mm a metros para Three.js
  const w = mod.dimensions.width / 1000;
  const h = mod.dimensions.height / 1000;
  const d = mod.dimensions.depth / 1000;

  const x = mod.position.x / 1000 + w / 2 - 1.1;
  const y = mod.position.y / 1000 + h / 2;
  const z = mod.position.z / 1000 + d / 2;

  const section = mod.sections[0];
  const fn = section?.function ?? "DOORS_WITH_SHELVES";
  const frontColor = isSelected ? "#38bdf8" : "#8b5e3c";
  const carcassColor = "#e2e8f0";

  return (
    <group
      position={[x, y, z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Caja estructural */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={carcassColor} roughness={0.6} />
      </mesh>

      {/* Frentes: Gavetas */}
      {fn === "DRAWERS" &&
        Array.from({ length: section?.config?.count ?? 3 }).map((_, idx, arr) => {
          const gap = 0.004;
          const rowH = (h - gap * (arr.length + 1)) / arr.length;
          const rowY = h / 2 - gap - rowH / 2 - idx * (rowH + gap);
          return (
            <group key={idx} position={[0, rowY, d / 2 + 0.01]}>
              <mesh castShadow>
                <boxGeometry args={[w - 0.004, rowH, 0.018]} />
                <meshStandardMaterial color={frontColor} roughness={0.4} />
              </mesh>
              {/* Tirador */}
              <mesh position={[0, 0, 0.016]}>
                <boxGeometry args={[0.14, 0.012, 0.015]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.2} />
              </mesh>
            </group>
          );
        })}

      {/* Frentes: Puertas */}
      {fn === "DOORS_WITH_SHELVES" && (
        <group position={[0, 0, d / 2 + 0.01]}>
          {(section?.config?.door_count ?? 2) === 2 ? (
            <>
              <mesh position={[-w / 4, 0, 0]} castShadow>
                <boxGeometry args={[w / 2 - 0.004, h - 0.004, 0.018]} />
                <meshStandardMaterial color={frontColor} roughness={0.4} />
              </mesh>
              <mesh position={[w / 4, 0, 0]} castShadow>
                <boxGeometry args={[w / 2 - 0.004, h - 0.004, 0.018]} />
                <meshStandardMaterial color={frontColor} roughness={0.4} />
              </mesh>
            </>
          ) : (
            <mesh castShadow>
              <boxGeometry args={[w - 0.004, h - 0.004, 0.018]} />
              <meshStandardMaterial color={frontColor} roughness={0.4} />
            </mesh>
          )}
        </group>
      )}

      {/* Entrepaños abiertos */}
      {fn === "OPEN_SHELVES" &&
        Array.from({ length: section?.config?.shelf_count ?? 2 }).map((_, idx, arr) => {
          const shelfY = -h / 2 + ((idx + 1) * h) / (arr.length + 1);
          return (
            <mesh key={idx} position={[0, shelfY, 0.01]}>
              <boxGeometry args={[w - 0.03, 0.018, d - 0.02]} />
              <meshStandardMaterial color={frontColor} roughness={0.5} />
            </mesh>
          );
        })}
    </group>
  );
}

export default function CarpentryViewer3D() {
  const scene = useSceneStore((s) => s.scene);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectModule = useSceneStore((s) => s.selectModule);

  const carpentry = scene.layers.carpentry;
  if (!carpentry) return null;

  return (
    <div className="relative h-full w-full bg-slate-900">
      <div className="pointer-events-none absolute left-4 top-3 z-10 rounded-md bg-slate-950/70 px-3 py-1 text-xs text-slate-300">
        Visor 3D en Vivo • Arrastra para rotar • Rueda para zoom
      </div>

      <Canvas shadows camera={{ position: [1.8, 1.8, 2.8], fov: 45 }}>
        <color attach="background" args={["#0f172a"]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[4, 6, 5]} intensity={1.2} castShadow />

        {/* Piso */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>

        {/* Pared trasera */}
        <mesh position={[0, 1.3, -0.02]} receiveShadow>
          <boxGeometry args={[4, 2.6, 0.04]} />
          <meshStandardMaterial color="#334155" />
        </mesh>

        {carpentry.modules.map((mod) => (
          <ModuleMesh
            key={mod.id}
            mod={mod}
            isSelected={mod.id === selectedModuleId}
            onSelect={() => selectModule(mod.id)}
          />
        ))}

        <OrbitControls target={[0, 0.9, 0]} makeDefault />
      </Canvas>
    </div>
  );
}
