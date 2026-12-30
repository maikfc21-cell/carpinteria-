import { create } from "zustand";
import type {
  CarpentryModule,
  LedStripSchemaType,
  QualityTier,
  SceneMaster,
  SectionFunction,
} from "@/verticals/carpentry/schemas/scene.schema";

export type DisplayUnit = "cm" | "mm";
export type LedFace = "BOTTOM" | "TOP" | "LEFT" | "RIGHT" | "INTERIOR";
export type LedOrientation = "HORIZONTAL" | "VERTICAL";
export type PlinthWood = "PINO" | "CEDRO";

export interface ActiveProjectMeta {
  projectId: string;
  shareToken: string | null;
  status: string;
  versionNumber: number;
  isLocked: boolean;
  approvedAt: string | null;
  approvedByName: string | null;
}

export interface PlinthConfig {
  enabled: boolean;
  wood: PlinthWood;
  heightMm: number;
  laminatedWithFormica: boolean;
}

export interface LedStrip {
  id: string;
  face: LedFace;
  orientation: LedOrientation; // Usado en INTERIOR (Horizontal o Vertical)
  depthPct: number;            // 5% (Pared/Fondo) a 95% (Frente/Puerta)
  posPct: number;              // En INTERIOR: altura (Horizontal) o posición izq-der (Vertical)
}

function fromSchemaLed(s: LedStripSchemaType): LedStrip {
  return {
    id: s.id,
    face: s.face,
    orientation: s.orientation,
    depthPct: s.depth_pct,
    posPct: s.pos_pct,
  };
}

function toSchemaLed(s: LedStrip): LedStripSchemaType {
  return {
    id: s.id,
    face: s.face,
    orientation: s.orientation,
    depth_pct: s.depthPct,
    pos_pct: s.posPct,
  };
}

function deriveModuleLed(scene: SceneMaster): Record<string, LedStrip[]> {
  const map: Record<string, LedStrip[]> = {};
  for (const mod of scene.layers.carpentry?.modules ?? []) {
    if (mod.led_strips && mod.led_strips.length > 0) {
      map[mod.id] = mod.led_strips.map(fromSchemaLed);
    }
  }
  return map;
}

function deriveModuleShelfPositions(scene: SceneMaster): Record<string, number[]> {
  const map: Record<string, number[]> = {};
  for (const mod of scene.layers.carpentry?.modules ?? []) {
    if (mod.shelf_positions !== undefined) {
      map[mod.id] = mod.shelf_positions;
    }
  }
  return map;
}

function derivePlinthConfig(scene: SceneMaster): PlinthConfig {
  const p = scene.layers.carpentry?.global_config.plinth;
  return {
    enabled: p?.enabled ?? true,
    wood: p?.wood ?? "PINO",
    heightMm: p?.height_mm ?? 100,
    laminatedWithFormica: p?.laminated_with_formica ?? true,
  };
}

export const INITIAL_DEMO_SCENE: SceneMaster = {
  schema_version: "2.0.0",
  units: "mm",
  space: {
    id: "spc_01",
    name: "Cocina Principal (Demo)",
    ceiling_height: 2600,
    walls: [{ id: "w1", length: 2600, height: 2600, angle_deg: 0 }],
    openings: [],
  },
  layers: {
    carpentry: {
      supplier_tenant_id: "ten_dpb_01",
      global_config: {
        quality_tier: "PREMIUM",
        carcass: { material_id: "cat_melamina_blanca_15", thickness_mm: 15 },
        fronts: {
          material_id: "cat_mdf_18",
          thickness_mm: 18,
          finish: {
            type: "FORMICA",
            finish_item_id: "cat_formica_nogal",
            faces: 2,
          },
        },
        back_panel: { material_id: "cat_mdf_6_blanco", thickness_mm: 6 },
        plinth: {
          type: "LEGS_WITH_PVC_TOE_KICK",
          height_mm: 100,
          enabled: true,
          wood: "PINO",
          laminated_with_formica: true,
        },
      },
      modules: [
        {
          id: "filler_left",
          wall_id: "w1",
          zone: "LOWER",
          position: { x: 0, y: 100, z: 0 },
          dimensions: { width: 50, height: 720, depth: 580 },
          overrides: null,
          led_strips: [],
          sections: [{ id: "sec_fill", function: "FILLER_STRIP" }],
        },
        {
          id: "mod_base_01",
          wall_id: "w1",
          zone: "LOWER",
          position: { x: 50, y: 100, z: 0 },
          dimensions: { width: 800, height: 720, depth: 580 },
          overrides: null,
          led_strips: [],
          sections: [
            {
              id: "sec_01",
              bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
              function: "DRAWERS",
              config: {
                count: 3,
                heights_ratio: [0.25, 0.35, 0.4],
                slide_type: "AUTO_FROM_QUALITY_TIER",
              },
            },
          ],
        },
        {
          id: "mod_base_02",
          wall_id: "w1",
          zone: "LOWER",
          position: { x: 850, y: 100, z: 0 },
          dimensions: { width: 900, height: 720, depth: 580 },
          overrides: null,
          led_strips: [],
          sections: [
            {
              id: "sec_02",
              bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
              function: "DOORS_WITH_SHELVES",
              config: {
                door_count: 2,
                hinge_side: "BOTH",
                shelf_count: 1,
                hinge_type: "AUTO_FROM_QUALITY_TIER",
              },
            },
          ],
        },
        {
          id: "mod_upper_01",
          wall_id: "w1",
          zone: "UPPER",
          position: { x: 50, y: 1450, z: 0 },
          dimensions: { width: 800, height: 700, depth: 340 },
          overrides: null,
          led_strips: [
            {
              id: "led_demo_1",
              face: "BOTTOM",
              orientation: "HORIZONTAL",
              depth_pct: 80,
              pos_pct: 95,
            },
          ],
          sections: [
            {
              id: "sec_u1",
              bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
              function: "DOORS_WITH_SHELVES",
              config: {
                door_count: 2,
                hinge_side: "BOTH",
                shelf_count: 1,
                hinge_type: "AUTO_FROM_QUALITY_TIER",
              },
            },
          ],
        },
      ],
      extras: [
        {
          type: "LED_STRIP",
          length_mm: 1700,
          includes_profile: true,
          includes_sensor: true,
        },
      ],
    },
    painting: null,
    electrical: null,
  },
};

interface SceneState {
  scene: SceneMaster;
  displayUnit: DisplayUnit;
  selectedModuleId: string | null;
  activeClientName: string;
  activeProject: ActiveProjectMeta | null;
  setActiveProject: (meta: ActiveProjectMeta | null) => void;
  validationAlert: string | null;
  moduleConfidence: Record<string, number>;
  doorsOpen: boolean;
  moduleLed: Record<string, LedStrip[]>;
  moduleShelfPositions: Record<string, number[]>;
  plinthConfig: PlinthConfig;
  updatePlinthConfig: (patch: Partial<PlinthConfig>) => void;
  setModuleShelfCount: (moduleId: string, count: number) => void;
  updateShelfPosition: (moduleId: string, shelfIndex: number, heightPct: number) => void;
  setDisplayUnit: (unit: DisplayUnit) => void;
  selectModule: (moduleId: string | null) => void;
  clearAlert: () => void;
  toggleDoorsOpen: () => void;
  addModuleLed: (moduleId: string, face: LedFace) => void;
  updateModuleLed: (moduleId: string, stripId: string, patch: Partial<LedStrip>) => void;
  removeModuleLed: (moduleId: string, stripId: string) => void;
  setQualityTier: (tier: QualityTier) => void;
  updateGlobalConfig: (config: {
    carcassThickness?: 15 | 18;
    carcassMaterialId?: string;
    frontsThickness?: 15 | 18;
    frontsFinishType?: "MELAMINE" | "FORMICA" | "VENEER";
    frontsFaces?: 1 | 2;
    backThickness?: 5 | 6;
  }) => void;
  updateWallLength: (lengthMm: number) => void;
  addModule: (zone: "LOWER" | "UPPER") => void;
  removeModule: (moduleId: string) => void;
  updateModuleDimensions: (
    moduleId: string,
    dims: Partial<{ width: number; height: number; depth: number }>
  ) => void;
  updateModulePosition: (
    moduleId: string,
    pos: Partial<{ x: number; y: number }>
  ) => void;
  updateModuleFunction: (
    moduleId: string,
    newFunction: SectionFunction,
    count?: number
  ) => void;
  loadScannedPlan: (
    wallLengthMm: number,
    modules: CarpentryModule[],
    confidenceMap: Record<string, number>,
    spaceName?: string
  ) => void;
  loadFullScene: (
    scene: SceneMaster,
    clientName: string,
    projectMeta?: ActiveProjectMeta | null
  ) => void;
}

export const useSceneStore = create<SceneState>((set, get) => ({
  scene: INITIAL_DEMO_SCENE,
  displayUnit: "cm",
  selectedModuleId: "mod_base_02",
  activeClientName: "Cliente Piloto",
  activeProject: null,
  setActiveProject: (meta) => set({ activeProject: meta }),
  validationAlert: null,
  moduleConfidence: {},
  doorsOpen: false,
  moduleShelfPositions: deriveModuleShelfPositions(INITIAL_DEMO_SCENE),
  plinthConfig: derivePlinthConfig(INITIAL_DEMO_SCENE),
  moduleLed: deriveModuleLed(INITIAL_DEMO_SCENE),

  setDisplayUnit: (unit) => set({ displayUnit: unit }),

  selectModule: (moduleId) =>
    set({ selectedModuleId: moduleId, validationAlert: null }),

  clearAlert: () => set({ validationAlert: null }),

  toggleDoorsOpen: () => set((s) => ({ doorsOpen: !s.doorsOpen })),

  addModuleLed: (moduleId, face) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const existing = mod.led_strips ?? [];
        const sameFaceCount = existing.filter((l) => l.face === face).length;
        // Si agregas una 2da tira en la misma cara, la ubica en el extremo opuesto (ej. 15% pared vs 85% frente)
        const defaultDepth = sameFaceCount % 2 === 0 ? 82 : 15;
        const defaultPos = sameFaceCount % 2 === 0 ? 94 : 50;

        const newStrip: LedStripSchemaType = {
          id: `led_${Date.now().toString().slice(-5)}_${Math.floor(Math.random() * 99)}`,
          face,
          orientation: "HORIZONTAL",
          depth_pct: defaultDepth,
          pos_pct: defaultPos,
        };
        return {
          ...mod,
          led_strips: [...existing, newStrip],
        };
      });

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: { ...carpentry, modules: updatedModules },
        },
      };

      return {
        scene: nextScene,
        moduleLed: deriveModuleLed(nextScene),
      };
    }),

  updateModuleLed: (moduleId, stripId, patch) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const updatedStrips = (mod.led_strips ?? []).map((strip) =>
          strip.id === stripId
            ? {
                ...strip,
                ...(patch.face !== undefined ? { face: patch.face } : {}),
                ...(patch.orientation !== undefined ? { orientation: patch.orientation } : {}),
                ...(patch.depthPct !== undefined ? { depth_pct: patch.depthPct } : {}),
                ...(patch.posPct !== undefined ? { pos_pct: patch.posPct } : {}),
              }
            : strip
        );
        return { ...mod, led_strips: updatedStrips };
      });

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: { ...carpentry, modules: updatedModules },
        },
      };

      return {
        scene: nextScene,
        moduleLed: deriveModuleLed(nextScene),
      };
    }),

  removeModuleLed: (moduleId, stripId) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          led_strips: (mod.led_strips ?? []).filter((strip) => strip.id !== stripId),
        };
      });

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: { ...carpentry, modules: updatedModules },
        },
      };

      return {
        scene: nextScene,
        moduleLed: deriveModuleLed(nextScene),
      };
    }),

  updatePlinthConfig: (patch) =>
    set((state) => {
      const nextPlinth: PlinthConfig = { ...state.plinthConfig, ...patch };
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return { plinthConfig: nextPlinth };

      const targetY = nextPlinth.enabled ? nextPlinth.heightMm : 0;
      const updatedModules = carpentry.modules.map((mod) =>
        mod.zone === "LOWER"
          ? { ...mod, position: { ...mod.position, y: targetY } }
          : mod
      );

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: {
            ...carpentry,
            global_config: {
              ...carpentry.global_config,
              plinth: {
                ...carpentry.global_config.plinth,
                enabled: nextPlinth.enabled,
                wood: nextPlinth.wood,
                height_mm: targetY,
                laminated_with_formica: nextPlinth.laminatedWithFormica,
              },
            },
            modules: updatedModules,
          },
        },
      };

      return {
        plinthConfig: derivePlinthConfig(nextScene),
        scene: nextScene,
      };
    }),

  setModuleShelfCount: (moduleId, count) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const safeCount = Math.max(0, Math.min(8, Math.round(count)));

      // Distribución uniforme inicial según la cantidad elegida
      const evenPositions = Array.from({ length: safeCount }, (_, i) =>
        Math.round(((i + 1) * 100) / (safeCount + 1))
      );

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const sec = mod.sections[0];
        if (!sec) return mod;
        if (sec.function !== "DOORS_WITH_SHELVES" && sec.function !== "OPEN_SHELVES") {
          return mod;
        }
        return {
          ...mod,
          shelf_positions: evenPositions,
          sections: [
            {
              ...sec,
              config: {
                ...sec.config,
                shelf_count: safeCount,
              },
            },
            ...mod.sections.slice(1),
          ],
        };
      });

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: {
            ...carpentry,
            modules: updatedModules,
          },
        },
      };

      return {
        moduleShelfPositions: deriveModuleShelfPositions(nextScene),
        scene: nextScene,
      };
    }),

  updateShelfPosition: (moduleId, shelfIndex, heightPct) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const clamped = Math.max(8, Math.min(92, Math.round(heightPct)));
      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const sec = mod.sections[0];
        const count = sec?.config?.shelf_count ?? 1;
        const current =
          mod.shelf_positions ??
          Array.from({ length: count }, (_, i) =>
            Math.round(((i + 1) * 100) / (count + 1))
          );
        const nextPositions = current.map((val, idx) =>
          idx === shelfIndex ? clamped : val
        );
        return {
          ...mod,
          shelf_positions: nextPositions,
        };
      });

      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: {
            ...carpentry,
            modules: updatedModules,
          },
        },
      };

      return {
        moduleShelfPositions: deriveModuleShelfPositions(nextScene),
        scene: nextScene,
      };
    }),

  setQualityTier: (tier) =>
    set((state) => {
      if (!state.scene.layers.carpentry) return state;
      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...state.scene.layers.carpentry,
              global_config: {
                ...state.scene.layers.carpentry.global_config,
                quality_tier: tier,
              },
            },
          },
        },
      };
    }),

  updateGlobalConfig: (cfg) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const g = carpentry.global_config;
      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              global_config: {
                ...g,
                carcass: {
                  material_id: cfg.carcassMaterialId ?? g.carcass.material_id,
                  thickness_mm: cfg.carcassThickness ?? g.carcass.thickness_mm,
                },
                fronts: {
                  ...g.fronts,
                  thickness_mm: cfg.frontsThickness ?? g.fronts.thickness_mm,
                  finish: {
                    ...g.fronts.finish,
                    type: cfg.frontsFinishType ?? g.fronts.finish.type,
                    faces: cfg.frontsFaces ?? g.fronts.finish.faces,
                  },
                },
                back_panel: {
                  ...g.back_panel,
                  thickness_mm: cfg.backThickness ?? g.back_panel.thickness_mm,
                },
              },
            },
          },
        },
      };
    }),

  updateWallLength: (lengthMm) =>
    set((state) => {
      if (!Number.isFinite(lengthMm) || lengthMm < 600) return state;
      const firstWall = state.scene.space.walls[0];
      if (!firstWall) return state;
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            walls: [
              { ...firstWall, length: Math.round(lengthMm) },
              ...state.scene.space.walls.slice(1),
            ],
          },
        },
      };
    }),

  addModule: (zone) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const sameZone = carpentry.modules.filter((m) => m.zone === zone);
      const nextX = sameZone.reduce(
        (max, m) => Math.max(max, m.position.x + m.dimensions.width),
        50
      );

      const newId = `mod_${zone.toLowerCase()}_${Date.now().toString().slice(-4)}`;
      const lowerY = state.plinthConfig.enabled ? state.plinthConfig.heightMm : 0;
      const newMod: CarpentryModule = {
        id: newId,
        wall_id: "w1",
        zone,
        position: { x: nextX, y: zone === "LOWER" ? lowerY : 1450, z: 0 },
        dimensions:
          zone === "LOWER"
            ? { width: 600, height: 720, depth: 580 }
            : { width: 600, height: 700, depth: 340 },
        overrides: null,
        led_strips: [],
        sections: [
          {
            id: `sec_${Date.now().toString().slice(-4)}`,
            bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
            function: "DOORS_WITH_SHELVES",
            config: {
              door_count: 1,
              hinge_side: "LEFT",
              shelf_count: 1,
              hinge_type: "AUTO_FROM_QUALITY_TIER",
            },
          },
        ],
      };

      return {
        selectedModuleId: newId,
        validationAlert: null,
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: [...carpentry.modules, newMod],
            },
          },
        },
      };
    }),

  removeModule: (moduleId) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const filtered = carpentry.modules.filter((m) => m.id !== moduleId);
      const nextScene: SceneMaster = {
        ...state.scene,
        layers: {
          ...state.scene.layers,
          carpentry: {
            ...carpentry,
            modules: filtered,
          },
        },
      };
      return {
        selectedModuleId: filtered[0]?.id ?? null,
        validationAlert: null,
        moduleLed: deriveModuleLed(nextScene),
        moduleShelfPositions: deriveModuleShelfPositions(nextScene),
        scene: nextScene,
      };
    }),

  updateModuleDimensions: (moduleId, dims) => {
    const { scene, displayUnit } = get();
    const carpentry = scene.layers.carpentry;
    if (!carpentry) return;

    const target = carpentry.modules.find((m) => m.id === moduleId);
    if (!target) return;

    const nextWidth = Math.max(50, Math.round(dims.width ?? target.dimensions.width));
    const nextHeight = Math.max(100, Math.round(dims.height ?? target.dimensions.height));
    const nextDepth = Math.max(150, Math.round(dims.depth ?? target.dimensions.depth));

    const firstSection = target.sections[0];
    const tier = carpentry.global_config.quality_tier;
    const maxDrawerWidth = tier === "PREMIUM" ? 1200 : 1000;

    if (firstSection?.function === "DRAWERS" && nextDepth < 350) {
      const minLabel = displayUnit === "cm" ? "35 cm" : "350 mm";
      set({
        validationAlert: `Bloqueado: las gavetas requieren una profundidad mínima de ${minLabel}.`,
      });
      return;
    }

    if (firstSection?.function === "DRAWERS" && nextWidth > maxDrawerWidth) {
      const maxLabel =
        displayUnit === "cm" ? `${maxDrawerWidth / 10} cm` : `${maxDrawerWidth} mm`;
      set({
        validationAlert: `Bloqueado: el ancho máximo para gavetas en ${tier} es ${maxLabel}.`,
      });
      return;
    }

    const updatedModules = carpentry.modules.map((mod) => {
      if (mod.id !== moduleId) return mod;
      const sec = mod.sections[0];
      const updatedSections =
        sec && sec.function === "DOORS_WITH_SHELVES"
          ? [
              {
                ...sec,
                config: {
                  ...sec.config,
                  door_count: nextWidth > 600 ? 2 : 1,
                  hinge_side: nextWidth > 600 ? ("BOTH" as const) : ("LEFT" as const),
                },
              },
              ...mod.sections.slice(1),
            ]
          : mod.sections;

      return {
        ...mod,
        dimensions: { width: nextWidth, height: nextHeight, depth: nextDepth },
        sections: updatedSections,
      };
    });

    set({
      validationAlert: null,
      scene: {
        ...scene,
        layers: {
          ...scene.layers,
          carpentry: { ...carpentry, modules: updatedModules },
        },
      },
    });
  },

  updateModulePosition: (moduleId, pos) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          position: {
            ...mod.position,
            x: Math.max(0, Math.round(pos.x ?? mod.position.x)),
            y: Math.max(0, Math.round(pos.y ?? mod.position.y)),
          },
        };
      });
      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: { ...carpentry, modules: updatedModules },
          },
        },
      };
    }),

  updateModuleFunction: (moduleId, newFunction, count) => {
    const { scene, displayUnit } = get();
    const carpentry = scene.layers.carpentry;
    if (!carpentry) return;

    const target = carpentry.modules.find((m) => m.id === moduleId);
    if (!target) return;

    const tier = carpentry.global_config.quality_tier;
    const maxDrawerWidth = tier === "PREMIUM" ? 1200 : 1000;

    if (newFunction === "DRAWERS" && target.dimensions.depth < 350) {
      const depthStr =
        displayUnit === "cm"
          ? `${target.dimensions.depth / 10} cm`
          : `${target.dimensions.depth} mm`;
      const minStr = displayUnit === "cm" ? "35 cm" : "350 mm";
      set({
        validationAlert: `Bloqueado: profundidad insuficiente (${depthStr}). Las gavetas requieren al menos ${minStr}.`,
      });
      return;
    }

    if (newFunction === "DRAWERS" && target.dimensions.width > maxDrawerWidth) {
      const maxStr =
        displayUnit === "cm" ? `${maxDrawerWidth / 10} cm` : `${maxDrawerWidth} mm`;
      set({
        validationAlert: `Bloqueado: el ancho supera el máximo de ${maxStr} para gavetas en calidad ${tier}.`,
      });
      return;
    }

    const doorCount = target.dimensions.width > 600 ? 2 : 1;
    const drawerCount = count ?? 3;
    const shelfCount = count ?? 2;

    const updatedModules = carpentry.modules.map((mod) => {
      if (mod.id !== moduleId) return mod;
      const firstSection = mod.sections[0];
      if (!firstSection) return mod;

      const newConfig =
        newFunction === "DRAWERS"
          ? {
              count: drawerCount,
              heights_ratio: Array.from({ length: drawerCount }, () =>
                Number((1 / drawerCount).toFixed(2))
              ),
              slide_type: "AUTO_FROM_QUALITY_TIER",
            }
          : newFunction === "DOORS_WITH_SHELVES"
          ? {
              door_count: doorCount,
              hinge_side: doorCount === 2 ? ("BOTH" as const) : ("LEFT" as const),
              shelf_count: 1,
              hinge_type: "AUTO_FROM_QUALITY_TIER",
            }
          : newFunction === "OPEN_SHELVES"
          ? { shelf_count: shelfCount }
          : {};

      return {
        ...mod,
        sections: [
          {
            ...firstSection,
            function: newFunction,
            config: newConfig,
          },
          ...mod.sections.slice(1),
        ],
      };
    });

    set({
      validationAlert: null,
      scene: {
        ...scene,
        layers: {
          ...scene.layers,
          carpentry: {
            ...carpentry,
            modules: updatedModules,
          },
        },
      },
    });
  },

  loadScannedPlan: (wallLengthMm, modules, confidenceMap, spaceName) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      const firstWall = state.scene.space.walls[0];
      if (!carpentry || !firstWall) return state;
      const normalizedModules = modules.map((m) => ({
        ...m,
        led_strips: m.led_strips ?? [],
      }));
      const nextScene: SceneMaster = {
        ...state.scene,
        space: {
          ...state.scene.space,
          name: spaceName ?? "Plano Escaneado (IA)",
          walls: [
            { ...firstWall, length: Math.max(1000, Math.round(wallLengthMm)) },
            ...state.scene.space.walls.slice(1),
          ],
        },
        layers: {
          ...state.scene.layers,
          carpentry: {
            ...carpentry,
            modules: normalizedModules,
          },
        },
      };
      return {
        selectedModuleId: normalizedModules[0]?.id ?? null,
        validationAlert: null,
        moduleConfidence: confidenceMap,
        moduleLed: deriveModuleLed(nextScene),
        moduleShelfPositions: deriveModuleShelfPositions(nextScene),
        scene: nextScene,
      };
    }),

  loadFullScene: (newScene, clientName, projectMeta) => {
    const rawCarpentry = newScene.layers.carpentry;
    if (!rawCarpentry) {
      set({
        scene: newScene,
        activeClientName: clientName,
        activeProject: projectMeta ?? null,
        selectedModuleId: null,
        validationAlert: null,
        moduleConfidence: {},
        moduleLed: {},
        moduleShelfPositions: {},
      });
      return;
    }

    // Migración automática silenciosa desde proyectos antiguos con DPB_WORKSHOP_EXTRAS
    const rawExtras = (rawCarpentry.extras ?? []) as Array<Record<string, unknown>>;
    const meta = rawExtras.find((e) => e.type === "DPB_WORKSHOP_EXTRAS") as
      | {
          moduleLed?: Record<string, LedStrip[]>;
          plinthConfig?: PlinthConfig;
          moduleShelfPositions?: Record<string, number[]>;
        }
      | undefined;

    const cleanExtras = rawCarpentry.extras.filter(
      (e) => (e as { type: string }).type !== "DPB_WORKSHOP_EXTRAS"
    );

    const rawPlinth = rawCarpentry.global_config.plinth;
    const migratedPlinth = {
      ...rawPlinth,
      enabled: rawPlinth.enabled ?? meta?.plinthConfig?.enabled ?? true,
      wood: rawPlinth.wood ?? meta?.plinthConfig?.wood ?? ("PINO" as const),
      height_mm: rawPlinth.height_mm ?? meta?.plinthConfig?.heightMm ?? 100,
      laminated_with_formica:
        rawPlinth.laminated_with_formica ??
        meta?.plinthConfig?.laminatedWithFormica ??
        true,
    };

    const migratedModules = rawCarpentry.modules.map((mod) => {
      const hasV2Led = Array.isArray(mod.led_strips) && mod.led_strips.length > 0;
      const legacyLed = meta?.moduleLed?.[mod.id];
      const nextLed = hasV2Led
        ? mod.led_strips
        : legacyLed
        ? legacyLed.map(toSchemaLed)
        : [];

      const hasV2Shelves = mod.shelf_positions !== undefined;
      const legacyShelves = meta?.moduleShelfPositions?.[mod.id];
      const nextShelves = hasV2Shelves ? mod.shelf_positions : legacyShelves;

      return {
        ...mod,
        led_strips: nextLed,
        ...(nextShelves !== undefined ? { shelf_positions: nextShelves } : {}),
      };
    });

    const migratedScene: SceneMaster = {
      ...newScene,
      layers: {
        ...newScene.layers,
        carpentry: {
          ...rawCarpentry,
          global_config: {
            ...rawCarpentry.global_config,
            plinth: migratedPlinth,
          },
          modules: migratedModules,
          extras: cleanExtras,
        },
      },
    };

    set({
      scene: migratedScene,
      activeClientName: clientName,
      activeProject: projectMeta ?? null,
      selectedModuleId: migratedModules[0]?.id ?? null,
      validationAlert: null,
      moduleConfidence: {},
      moduleLed: deriveModuleLed(migratedScene),
      moduleShelfPositions: deriveModuleShelfPositions(migratedScene),
      plinthConfig: derivePlinthConfig(migratedScene),
    });
  },
}));
