import { create } from "zustand";
import type {
  QualityTier,
  SceneMaster,
  SectionFunction,
} from "@/verticals/carpentry/schemas/scene.schema";

export const INITIAL_DEMO_SCENE: SceneMaster = {
  schema_version: "1.0.0",
  units: "mm",
  space: {
    id: "spc_01",
    name: "Cocina Principal (Demo)",
    ceiling_height: 2600,
    walls: [
      { id: "w1", length: 2600, height: 2600, angle_deg: 0 },
    ],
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
        plinth: { type: "LEGS_WITH_PVC_TOE_KICK", height_mm: 100 },
      },
      modules: [
        {
          id: "filler_left",
          wall_id: "w1",
          zone: "LOWER",
          position: { x: 0, y: 100, z: 0 },
          dimensions: { width: 50, height: 720, depth: 580 },
          overrides: null,
          sections: [{ id: "sec_fill", function: "FILLER_STRIP" }],
        },
        {
          id: "mod_base_01",
          wall_id: "w1",
          zone: "LOWER",
          position: { x: 50, y: 100, z: 0 },
          dimensions: { width: 800, height: 720, depth: 580 },
          overrides: null,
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
  selectedModuleId: string | null;
  validationAlert: string | null;
  selectModule: (moduleId: string | null) => void;
  clearAlert: () => void;
  setQualityTier: (tier: QualityTier) => void;
  updateModuleFunction: (
    moduleId: string,
    newFunction: SectionFunction,
    count?: number
  ) => void;
}

export const useSceneStore = create<SceneState>((set, get) => ({
  scene: INITIAL_DEMO_SCENE,
  selectedModuleId: "mod_base_02",
  validationAlert: null,

  selectModule: (moduleId) =>
    set({ selectedModuleId: moduleId, validationAlert: null }),

  clearAlert: () => set({ validationAlert: null }),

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

  updateModuleFunction: (moduleId, newFunction, count) => {
    const { scene } = get();
    const carpentry = scene.layers.carpentry;
    if (!carpentry) return;

    const target = carpentry.modules.find((m) => m.id === moduleId);
    if (!target) return;

    const tier = carpentry.global_config.quality_tier;
    const maxDrawerWidth = tier === "PREMIUM" ? 1200 : 1000;

    // Candado 1: Profundidad mínima para gavetas (>= 350 mm)
    if (newFunction === "DRAWERS" && target.dimensions.depth < 350) {
      set({
        validationAlert: `Bloqueado: profundidad insuficiente (${target.dimensions.depth} mm). Las gavetas requieren al menos 350 mm.`,
      });
      return;
    }

    // Candado 2: Ancho máximo de gaveta según calidad
    if (newFunction === "DRAWERS" && target.dimensions.width > maxDrawerWidth) {
      set({
        validationAlert: `Bloqueado: el ancho (${target.dimensions.width} mm) supera el máximo de ${maxDrawerWidth} mm para gavetas en calidad ${tier}.`,
      });
      return;
    }

    // Configuración automática según función elegida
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
              heights_ratio: Array.from(
                { length: drawerCount },
                () => Number((1 / drawerCount).toFixed(2))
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
}));
