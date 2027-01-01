import { create } from "zustand";
import {
  normalizeWallId,
  type ArchitecturalDoor,
  type ArchitecturalWindow,
  type BacksplashStyleOption,
  type CarpentryModule,
  type CornerStyle,
  type CountertopStyle,
  type FloorStyle,
  type HandleFinish,
  type HandleStyle,
  type LedStripSchemaType,
  type QualityTier,
  type RoomPreset,
  type RotationDeg,
  type SceneMaster,
  type SectionFunction,
  type SpaceFixture,
  type SpaceType,
  type WallId,
} from "@/verticals/carpentry/schemas/scene.schema";
import { getFixtureCatalogItem } from "@/verticals/carpentry/catalog/fixturesCatalog";

export type DisplayUnit = "cm" | "mm";
export type View3DScope = "HOUSE" | "ACTIVE_ROOM";
export type LedFace = "BOTTOM" | "TOP" | "LEFT" | "RIGHT" | "INTERIOR";
export type LedOrientation = "HORIZONTAL" | "VERTICAL";
export type PlinthWood = "PINO" | "CEDRO";

interface HistorySnapshot {
  rooms: SceneMaster[];
  activeRoomIndex: number;
}

const MAX_HISTORY = 25;

function pushHistorySnapshot(state: {
  past: HistorySnapshot[];
  rooms: SceneMaster[];
  activeRoomIndex: number;
  scene: SceneMaster;
}): { past: HistorySnapshot[]; future: HistorySnapshot[] } {
  const syncedRooms = state.rooms.map((r, i) =>
    i === state.activeRoomIndex ? state.scene : r
  );
  const nextPast = [
    ...state.past.slice(-(MAX_HISTORY - 1)),
    { rooms: syncedRooms, activeRoomIndex: state.activeRoomIndex },
  ];
  return { past: nextPast, future: [] };
}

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
    walls: [{ id: "w_back", length: 2600, height: 2600, angle_deg: 0 }],
    openings: [],
    space_type: "KITCHEN",
    room_depth_mm: 3600,
    room_preset: "WHITE_GRAY",
    floor_style: "AUTO",
    countertop_style: "QUARTZ_WHITE",
    fixtures: [],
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
            swatch_id: "formica_nogal",
            full_body_laminate: false,
          },
        },
        handles: {
          style: "BAR",
          finish: "INOX",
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
          corner_style: "NONE",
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
          corner_style: "NONE",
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
          corner_style: "NONE",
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
          corner_style: "NONE",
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

const DEFAULT_COUNTERTOP_BY_SPACE: Record<SpaceType, CountertopStyle> = {
  KITCHEN: "QUARTZ_WHITE",
  BATHROOM: "MARBLE_CALACATTA",
  OFFICE: "WOOD_OAK",
  ENTERTAINMENT: "NONE",
  CLOSET: "NONE",
};

function migrateSingleScene(newScene: SceneMaster): SceneMaster {
  const rawCarpentry = newScene.layers.carpentry;
  if (!rawCarpentry) return newScene;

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
      wall_id: normalizeWallId(mod.wall_id),
      rotation_deg: mod.rotation_deg ?? 0,
      corner_style: mod.corner_style ?? "NONE",
      has_backsplash: mod.has_backsplash ?? false,
      backsplash_style: mod.backsplash_style ?? null,
      led_strips: nextLed,
      ...(nextShelves !== undefined ? { shelf_positions: nextShelves } : {}),
    };
  });

  const migratedSpaceType = newScene.space.space_type ?? "KITCHEN";
  return {
    ...newScene,
    space: {
      ...newScene.space,
      space_type: migratedSpaceType,
      room_depth_mm: newScene.space.room_depth_mm ?? 3600,
      room_preset: newScene.space.room_preset ?? "WHITE_GRAY",
      floor_style: newScene.space.floor_style ?? "AUTO",
      countertop_style:
        newScene.space.countertop_style ??
        (migratedSpaceType === "KITCHEN" || migratedSpaceType === "BATHROOM"
          ? "QUARTZ_WHITE"
          : "NONE"),
      fixtures: newScene.space.fixtures ?? [],
    },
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
}

interface SceneState {
  scene: SceneMaster;
  rooms: SceneMaster[];
  activeRoomIndex: number;
  roomTotalsUsd: Record<string, number>;
  view3DScope: View3DScope;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  displayUnit: DisplayUnit;
  activeWallId: WallId;
  selectedModuleId: string | null;
  selectedFixtureId: string | null;
  selectedDoorId: string | null;
  selectedWindowId: string | null;
  activeClientName: string;
  activeProject: ActiveProjectMeta | null;
  setActiveProject: (meta: ActiveProjectMeta | null) => void;
  validationAlert: string | null;
  moduleConfidence: Record<string, number>;
  doorsOpen: boolean;
  moduleLed: Record<string, LedStrip[]>;
  moduleShelfPositions: Record<string, number[]>;
  plinthConfig: PlinthConfig;
  lastRenderDataUrl: string | null;
  setLastRenderDataUrl: (url: string | null) => void;
  updatePlinthConfig: (patch: Partial<PlinthConfig>) => void;
  setModuleShelfCount: (moduleId: string, count: number) => void;
  updateShelfPosition: (moduleId: string, shelfIndex: number, heightPct: number) => void;
  setModuleHangingRods: (moduleId: string, rods: number[]) => void;
  setModuleDoorCount: (moduleId: string, count: 1 | 2 | 3 | undefined) => void;
  setModuleInternalDrawers: (moduleId: string, count: number) => void;
  updateModuleFaceOverrides: (
    moduleId: string,
    patch: Partial<NonNullable<CarpentryModule["face_overrides"]>>
  ) => void;
  resetModuleFaceOverrides: (moduleId: string) => void;
  setDisplayUnit: (unit: DisplayUnit) => void;
  setActiveWallId: (wallId: WallId) => void;
  setSpaceType: (spaceType: SpaceType) => void;
  setRoomDepth: (depthMm: number) => void;
  setRoomPreset: (preset: RoomPreset) => void;
  setFloorStyle: (floorStyle: FloorStyle) => void;
  setCountertopStyle: (style: CountertopStyle) => void;
  updateModuleBacksplash: (
    moduleId: string,
    patch: {
      has_backsplash?: boolean;
      backsplash_style?: BacksplashStyleOption | null;
    }
  ) => void;
  updateModulePlacement: (
    moduleId: string,
    patch: { wall_id?: WallId; z?: number; rotation_deg?: RotationDeg }
  ) => void;
  selectModule: (moduleId: string | null) => void;
  selectFixture: (fixtureId: string | null) => void;
  selectDoor: (doorId: string | null) => void;
  selectWindow: (windowId: string | null) => void;
  addArchitecturalWindow: (
    params?: Partial<Omit<ArchitecturalWindow, "id">>
  ) => void;
  updateArchitecturalWindow: (
    windowId: string,
    patch: Partial<Omit<ArchitecturalWindow, "id">>
  ) => void;
  removeArchitecturalWindow: (windowId: string) => void;
  updateRoomFloorPlanPos: (
    roomIndex: number,
    pos: { x_mm: number; y_mm: number }
  ) => void;
  addArchitecturalDoor: (
    params?: Partial<Omit<ArchitecturalDoor, "id">>
  ) => void;
  updateArchitecturalDoor: (
    doorId: string,
    patch: Partial<Omit<ArchitecturalDoor, "id">>
  ) => void;
  removeArchitecturalDoor: (doorId: string) => void;
  setView3DScope: (scope: View3DScope) => void;
  rotateSelectedElement: () => void;
  flipSelectedDoorSwing: () => void;
  duplicateSelectedElement: () => void;
  nudgeSelectedElement: (
    dxMm: number,
    dyOrZMm: number,
    verticalMode?: boolean
  ) => void;
  deleteSelectedElement: () => void;
  undo: () => void;
  redo: () => void;
  addFixture: (fixtureType: string) => void;
  updateFixture: (
    fixtureId: string,
    patch: {
      label?: string;
      wall_id?: WallId;
      position?: Partial<{ x: number; y: number; z: number }>;
      dimensions?: Partial<{ width: number; height: number; depth: number }>;
      rotation_deg?: RotationDeg;
    }
  ) => void;
  removeFixture: (fixtureId: string) => void;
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
    frontsSwatchId?: string;
    fullBodyLaminate?: boolean;
    handleStyle?: HandleStyle;
    handleFinish?: HandleFinish;
    backThickness?: 5 | 6;
  }) => void;
  updateWallLength: (lengthMm: number) => void;
  updateCeilingHeight: (heightMm: number) => void;
  switchRoom: (index: number) => void;
  addRoom: (params: {
    name: string;
    spaceType: SpaceType;
    widthMm: number;
    depthMm: number;
    ceilingMm: number;
  }) => void;
  renameRoom: (index: number, name: string) => void;
  removeRoom: (index: number) => void;
  setRoomTotalUsd: (spaceId: string, total: number) => void;
  loadProjectRooms: (
    rooms: SceneMaster[],
    clientName?: string,
    projectMeta?: ActiveProjectMeta | null
  ) => void;
  addModule: (
    zone: "LOWER" | "UPPER" | "TALL",
    options?: {
      corner_style?: CornerStyle;
      widthMm?: number;
      heightMm?: number;
      depthMm?: number;
      fn?: SectionFunction;
      count?: number;
      hanging_rods?: number[];
      door_count?: 1 | 2 | 3;
      internal_drawers?: number;
    }
  ) => void;
  updateModuleCornerStyle: (moduleId: string, cornerStyle: CornerStyle) => void;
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

export const useSceneStore = create<SceneState>((rawSet, get) => {
  const set: typeof rawSet = (partial, replace) =>
    rawSet((state) => {
      const patch =
        typeof partial === "function" ? partial(state) : partial;
      if (
        patch &&
        typeof patch === "object" &&
        "scene" in patch &&
        patch.scene &&
        !("rooms" in patch)
      ) {
        const nextRooms = [...state.rooms];
        if (
          state.activeRoomIndex >= 0 &&
          state.activeRoomIndex < nextRooms.length
        ) {
          nextRooms[state.activeRoomIndex] = patch.scene;
        } else {
          nextRooms.push(patch.scene);
        }
        return { ...patch, rooms: nextRooms };
      }
      return patch;
    }, replace as never);

  return ({
  scene: INITIAL_DEMO_SCENE,
  rooms: [INITIAL_DEMO_SCENE],
  activeRoomIndex: 0,
  roomTotalsUsd: {},
  view3DScope: "HOUSE",
  past: [],
  future: [],
  displayUnit: "cm",
  activeWallId: "w_back",
  selectedModuleId: "mod_base_02",
  selectedFixtureId: null,
  selectedDoorId: null,
  selectedWindowId: null,
  activeClientName: "Cliente Piloto",
  activeProject: null,
  setActiveProject: (meta) => set({ activeProject: meta }),
  validationAlert: null,
  moduleConfidence: {},
  doorsOpen: false,
  moduleShelfPositions: deriveModuleShelfPositions(INITIAL_DEMO_SCENE),
  plinthConfig: derivePlinthConfig(INITIAL_DEMO_SCENE),
  lastRenderDataUrl: null,
  setLastRenderDataUrl: (url) => set({ lastRenderDataUrl: url }),
  moduleLed: deriveModuleLed(INITIAL_DEMO_SCENE),

  setDisplayUnit: (unit) => set({ displayUnit: unit }),

  setActiveWallId: (wallId) => set({ activeWallId: normalizeWallId(wallId) }),

  setSpaceType: (spaceType) =>
    set((state) => {
      const defaultCountertopBySpace: Record<SpaceType, CountertopStyle> = {
        KITCHEN: "QUARTZ_WHITE",
        BATHROOM: "MARBLE_CALACATTA",
        OFFICE: "WOOD_OAK",
        ENTERTAINMENT: "NONE",
        CLOSET: "NONE",
      };
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            space_type: spaceType,
            countertop_style: defaultCountertopBySpace[spaceType],
          },
        },
      };
    }),

  setRoomDepth: (depthMm) =>
    set((state) => {
      if (!Number.isFinite(depthMm) || depthMm < 1200) return state;
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            room_depth_mm: Math.min(12000, Math.round(depthMm)),
          },
        },
      };
    }),

  setRoomPreset: (preset) =>
    set((state) => ({
      scene: {
        ...state.scene,
        space: {
          ...state.scene.space,
          room_preset: preset,
        },
      },
    })),

  setFloorStyle: (floorStyle) =>
    set((state) => ({
      scene: {
        ...state.scene,
        space: {
          ...state.scene.space,
          floor_style: floorStyle,
        },
      },
    })),

  setCountertopStyle: (style) =>
    set((state) => ({
      scene: {
        ...state.scene,
        space: {
          ...state.scene.space,
          countertop_style: style,
        },
      },
    })),

  updateModuleBacksplash: (moduleId, patch) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          ...(patch.has_backsplash !== undefined
            ? { has_backsplash: patch.has_backsplash }
            : {}),
          ...(patch.backsplash_style !== undefined
            ? { backsplash_style: patch.backsplash_style }
            : {}),
        };
      });
      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: updatedModules,
            },
          },
        },
      };
    }),

  updateModulePlacement: (moduleId, patch) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const roomDepth = state.scene.space.room_depth_mm ?? 3600;
      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const prevWall = normalizeWallId(mod.wall_id);
        const nextWall = patch.wall_id ? normalizeWallId(patch.wall_id) : prevWall;
        const wallChanged = nextWall !== prevWall;

        let nextZ = mod.position.z;
        if (patch.z !== undefined && Number.isFinite(patch.z)) {
          nextZ = Math.max(0, Math.round(patch.z));
        } else if (wallChanged) {
          nextZ = nextWall === "center" ? Math.round(roomDepth / 2) : 0;
        }

        let nextRot: RotationDeg = (mod.rotation_deg ?? 0) as RotationDeg;
        if (patch.rotation_deg !== undefined) {
          nextRot = patch.rotation_deg;
        } else if (wallChanged && nextWall !== "center") {
          nextRot = 0;
        }

        return {
          ...mod,
          wall_id: nextWall,
          rotation_deg: nextRot,
          position: {
            ...mod.position,
            z: nextZ,
          },
        };
      });

      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: updatedModules,
            },
          },
        },
      };
    }),

  selectModule: (moduleId) =>
    set({
      selectedModuleId: moduleId,
      selectedFixtureId: null,
      selectedDoorId: null,
      selectedWindowId: null,
      validationAlert: null,
    }),

  selectFixture: (fixtureId) =>
    set({
      selectedFixtureId: fixtureId,
      selectedModuleId: null,
      selectedDoorId: null,
      selectedWindowId: null,
      validationAlert: null,
    }),

  selectDoor: (doorId) =>
    set({
      selectedDoorId: doorId,
      selectedModuleId: null,
      selectedFixtureId: null,
      selectedWindowId: null,
      validationAlert: null,
    }),

  selectWindow: (windowId) =>
    set({
      selectedWindowId: windowId,
      selectedModuleId: null,
      selectedFixtureId: null,
      selectedDoorId: null,
      validationAlert: null,
    }),

  addArchitecturalWindow: (params) =>
    set((state) => {
      const existing = state.scene.space.architectural_windows ?? [];
      const activeWall = state.activeWallId;
      const wallId =
        params?.wall_id ??
        (activeWall === "center" ? "w_right" : activeWall);
      const wallLen =
        wallId === "w_left" || wallId === "w_right"
          ? state.scene.space.room_depth_mm ?? 3600
          : state.scene.space.walls[0]?.length ?? 2600;
      const widthMm = params?.width_mm ?? 1200;
      const heightMm = params?.height_mm ?? 1100;
      const sillMm = params?.sill_height_mm ?? 950;
      const defaultOffset = Math.max(0, Math.round((wallLen - widthMm) / 2));
      const id = `win_${Date.now().toString(36)}_${Math.floor(Math.random() * 99)}`;
      const newWin: ArchitecturalWindow = {
        id,
        wall_id: wallId,
        offset_mm: params?.offset_mm ?? defaultOffset,
        sill_height_mm: sillMm,
        width_mm: widthMm,
        height_mm: heightMm,
        style: params?.style ?? "SLIDING",
        frame_color: params?.frame_color ?? "BLACK",
      };
      return {
        ...pushHistorySnapshot(state),
        selectedWindowId: id,
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_windows: [...existing, newWin],
          },
        },
      };
    }),

  updateArchitecturalWindow: (windowId, patch) =>
    set((state) => {
      const existing = state.scene.space.architectural_windows ?? [];
      const updated = existing.map((w) =>
        w.id === windowId ? { ...w, ...patch } : w
      );
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_windows: updated,
          },
        },
      };
    }),

  removeArchitecturalWindow: (windowId) =>
    set((state) => {
      const existing = state.scene.space.architectural_windows ?? [];
      return {
        ...pushHistorySnapshot(state),
        selectedWindowId:
          state.selectedWindowId === windowId ? null : state.selectedWindowId,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_windows: existing.filter((w) => w.id !== windowId),
          },
        },
      };
    }),

  updateRoomFloorPlanPos: (roomIndex, pos) =>
    set((state) => {
      if (roomIndex < 0 || roomIndex >= state.rooms.length) return state;
      const clampedPos = {
        x_mm: Math.round(pos.x_mm),
        y_mm: Math.round(pos.y_mm),
      };
      const nextRooms = state.rooms.map((r, i) =>
        i === roomIndex
          ? { ...r, space: { ...r.space, floor_plan_pos: clampedPos } }
          : r
      );
      return {
        rooms: nextRooms,
        ...(roomIndex === state.activeRoomIndex
          ? {
              scene: {
                ...state.scene,
                space: { ...state.scene.space, floor_plan_pos: clampedPos },
              },
            }
          : {}),
      };
    }),

  addArchitecturalDoor: (params) =>
    set((state) => {
      const existing = state.scene.space.architectural_doors ?? [];
      const wallId = params?.wall_id ?? "w_back";
      const wallLen =
        wallId === "w_left" || wallId === "w_right"
          ? state.scene.space.room_depth_mm ?? 3600
          : state.scene.space.walls[0]?.length ?? 2600;
      const widthMm = params?.width_mm ?? 800;
      const defaultOffset = Math.max(
        0,
        Math.round((wallLen - widthMm) / 2)
      );
      const id = `door_${Date.now().toString(36)}_${Math.floor(Math.random() * 99)}`;
      const newDoor: ArchitecturalDoor = {
        id,
        wall_id: wallId,
        offset_mm: params?.offset_mm ?? defaultOffset,
        width_mm: widthMm,
        height_mm: params?.height_mm ?? 2100,
        swing_dir: params?.swing_dir ?? "IN_LEFT",
        connected_room_id: params?.connected_room_id ?? null,
        quote_door: params?.quote_door ?? true,
        cladding_type: params?.cladding_type ?? "FORMICA",
        swatch_id: params?.swatch_id ?? "formica_nogal",
        include_frame: params?.include_frame ?? true,
      };
      return {
        selectedDoorId: id,
        selectedModuleId: null,
        selectedFixtureId: null,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_doors: [...existing, newDoor],
          },
        },
      };
    }),

  updateArchitecturalDoor: (doorId, patch) =>
    set((state) => {
      const existing = state.scene.space.architectural_doors ?? [];
      const updated = existing.map((d) =>
        d.id === doorId ? { ...d, ...patch } : d
      );
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_doors: updated,
          },
        },
      };
    }),

  removeArchitecturalDoor: (doorId) =>
    set((state) => {
      const existing = state.scene.space.architectural_doors ?? [];
      return {
        ...pushHistorySnapshot(state),
        selectedDoorId:
          state.selectedDoorId === doorId ? null : state.selectedDoorId,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            architectural_doors: existing.filter((d) => d.id !== doorId),
          },
        },
      };
    }),

  setView3DScope: (scope) => set({ view3DScope: scope }),

  rotateSelectedElement: () =>
    set((state) => {
      const nextRot = (deg?: number): RotationDeg =>
        (((Math.round((deg ?? 0) / 90) * 90 + 90) % 360) as RotationDeg);

      if (state.selectedDoorId) {
        const doors = state.scene.space.architectural_doors ?? [];
        const updated = doors.map((d) =>
          d.id === state.selectedDoorId
            ? { ...d, rotation_deg: nextRot(d.rotation_deg) }
            : d
        );
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            space: { ...state.scene.space, architectural_doors: updated },
          },
        };
      }

      if (state.selectedFixtureId) {
        const fixtures = state.scene.space.fixtures ?? [];
        const updated = fixtures.map((f) =>
          f.id === state.selectedFixtureId
            ? { ...f, rotation_deg: nextRot(f.rotation_deg) }
            : f
        );
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            space: { ...state.scene.space, fixtures: updated },
          },
        };
      }

      if (state.selectedModuleId && state.scene.layers.carpentry) {
        const carpentry = state.scene.layers.carpentry;
        const updated = carpentry.modules.map((m) =>
          m.id === state.selectedModuleId
            ? { ...m, rotation_deg: nextRot(m.rotation_deg) }
            : m
        );
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            layers: {
              ...state.scene.layers,
              carpentry: { ...carpentry, modules: updated },
            },
          },
        };
      }

      return state;
    }),

  flipSelectedDoorSwing: () =>
    set((state) => {
      if (!state.selectedDoorId) return state;
      const cycle: Record<
        ArchitecturalDoor["swing_dir"],
        ArchitecturalDoor["swing_dir"]
      > = {
        IN_LEFT: "IN_RIGHT",
        IN_RIGHT: "OUT_LEFT",
        OUT_LEFT: "OUT_RIGHT",
        OUT_RIGHT: "IN_LEFT",
      };
      const doors = state.scene.space.architectural_doors ?? [];
      const updated = doors.map((d) =>
        d.id === state.selectedDoorId
          ? { ...d, swing_dir: cycle[d.swing_dir] }
          : d
      );
      return {
        ...pushHistorySnapshot(state),
        scene: {
          ...state.scene,
          space: { ...state.scene.space, architectural_doors: updated },
        },
      };
    }),

  duplicateSelectedElement: () =>
    set((state) => {
      const offset = 150;
      const suffix = Date.now().toString(36).slice(-5);

      if (state.selectedDoorId) {
        const doors = state.scene.space.architectural_doors ?? [];
        const src = doors.find((d) => d.id === state.selectedDoorId);
        if (!src) return state;
        const newId = `door_${suffix}`;
        const copy: ArchitecturalDoor = {
          ...src,
          id: newId,
          offset_mm: src.offset_mm + offset,
          ...(src.free_pos
            ? { free_pos: { x_mm: src.free_pos.x_mm + offset, z_mm: src.free_pos.z_mm + offset } }
            : {}),
        };
        return {
          ...pushHistorySnapshot(state),
          selectedDoorId: newId,
          scene: {
            ...state.scene,
            space: {
              ...state.scene.space,
              architectural_doors: [...doors, copy],
            },
          },
        };
      }

      if (state.selectedFixtureId) {
        const fixtures = state.scene.space.fixtures ?? [];
        const src = fixtures.find((f) => f.id === state.selectedFixtureId);
        if (!src) return state;
        const newId = `fix_${suffix}`;
        const copy: SpaceFixture = {
          ...src,
          id: newId,
          position: {
            ...src.position,
            x: src.position.x + offset,
            z: normalizeWallId(src.wall_id) === "center" ? src.position.z + offset : src.position.z,
          },
        };
        return {
          ...pushHistorySnapshot(state),
          selectedFixtureId: newId,
          scene: {
            ...state.scene,
            space: {
              ...state.scene.space,
              fixtures: [...fixtures, copy],
            },
          },
        };
      }

      if (state.selectedModuleId && state.scene.layers.carpentry) {
        const carpentry = state.scene.layers.carpentry;
        const src = carpentry.modules.find((m) => m.id === state.selectedModuleId);
        if (!src) return state;
        const newId = `mod_${src.zone.toLowerCase()}_${suffix}`;
        const copy: CarpentryModule = {
          ...src,
          id: newId,
          position: {
            ...src.position,
            x: src.position.x + offset,
            z: normalizeWallId(src.wall_id) === "center" ? src.position.z + offset : src.position.z,
          },
          sections: src.sections.map((s, idx) => ({
            ...s,
            id: `sec_${suffix}_${idx}`,
          })),
          led_strips: (src.led_strips ?? []).map((l, idx) => ({
            ...l,
            id: `led_${suffix}_${idx}`,
          })),
        };
        const nextScene: SceneMaster = {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: { ...carpentry, modules: [...carpentry.modules, copy] },
          },
        };
        return {
          ...pushHistorySnapshot(state),
          selectedModuleId: newId,
          moduleLed: deriveModuleLed(nextScene),
          moduleShelfPositions: deriveModuleShelfPositions(nextScene),
          scene: nextScene,
        };
      }

      return state;
    }),

  nudgeSelectedElement: (dxMm, dyOrZMm, verticalMode = false) =>
    set((state) => {
      const roomW = state.scene.space.walls[0]?.length ?? 2600;
      const roomD = state.scene.space.room_depth_mm ?? 3600;
      const ceilingH = state.scene.space.ceiling_height ?? 2600;

      if (state.selectedWindowId) {
        const windows = state.scene.space.architectural_windows ?? [];
        const updated = windows.map((win) => {
          if (win.id !== state.selectedWindowId) return win;
          const isSideWall = win.wall_id === "w_left" || win.wall_id === "w_right";
          const wallLen = isSideWall ? roomD : roomW;
          const nextOffset = Math.max(
            0,
            Math.min(Math.max(0, wallLen - win.width_mm), Math.round(win.offset_mm + dxMm))
          );
          const yDelta = verticalMode ? dyOrZMm : -dyOrZMm;
          const nextSill = Math.max(
            0,
            Math.min(Math.max(0, ceilingH - win.height_mm), Math.round(win.sill_height_mm + yDelta))
          );
          return { ...win, offset_mm: nextOffset, sill_height_mm: nextSill };
        });
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            space: { ...state.scene.space, architectural_windows: updated },
          },
        };
      }

      if (state.selectedDoorId) {
        const doors = state.scene.space.architectural_doors ?? [];
        const updated = doors.map((d) => {
          if (d.id !== state.selectedDoorId) return d;
          if (d.free_pos) {
            return {
              ...d,
              free_pos: {
                x_mm: Math.max(0, Math.min(roomW, Math.round(d.free_pos.x_mm + dxMm))),
                z_mm: Math.max(0, Math.min(roomD, Math.round(d.free_pos.z_mm + dyOrZMm))),
              },
            };
          }
          const isSideWall = d.wall_id === "w_left" || d.wall_id === "w_right";
          // Si mueve perpendicular al muro, pasar a free_pos para mover libremente en 3D
          if ((!isSideWall && dyOrZMm !== 0) || (isSideWall && dxMm !== 0)) {
            const baseX =
              d.wall_id === "w_left"
                ? 40
                : d.wall_id === "w_right"
                ? roomW - 40
                : d.offset_mm + d.width_mm / 2;
            const baseZ =
              d.wall_id === "w_back"
                ? 40
                : d.wall_id === "w_front"
                ? roomD - 40
                : d.offset_mm + d.width_mm / 2;
            return {
              ...d,
              free_pos: {
                x_mm: Math.max(0, Math.min(roomW, Math.round(baseX + dxMm))),
                z_mm: Math.max(0, Math.min(roomD, Math.round(baseZ + dyOrZMm))),
              },
            };
          }
          const wallLen = isSideWall ? roomD : roomW;
          const delta = isSideWall ? dyOrZMm : dxMm;
          return {
            ...d,
            offset_mm: Math.max(
              0,
              Math.min(Math.max(0, wallLen - d.width_mm), Math.round(d.offset_mm + delta))
            ),
          };
        });
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            space: { ...state.scene.space, architectural_doors: updated },
          },
        };
      }

      if (state.selectedFixtureId) {
        const fixtures = state.scene.space.fixtures ?? [];
        const updated = fixtures.map((f) => {
          if (f.id !== state.selectedFixtureId) return f;
          const wId = normalizeWallId(f.wall_id);
          const wallLen = wId === "w_left" || wId === "w_right" ? roomD : roomW;
          const nextX = Math.max(
            0,
            Math.min(Math.max(0, wallLen - f.dimensions.width), Math.round(f.position.x + dxMm))
          );
          if (wId === "center" && !verticalMode) {
            return {
              ...f,
              position: {
                ...f.position,
                x: nextX,
                z: Math.max(0, Math.min(roomD, Math.round(f.position.z + dyOrZMm))),
              },
            };
          }
          const yDelta = verticalMode ? dyOrZMm : -dyOrZMm;
          return {
            ...f,
            position: {
              ...f.position,
              x: nextX,
              y: Math.max(
                0,
                Math.min(Math.max(0, ceilingH - f.dimensions.height), Math.round(f.position.y + yDelta))
              ),
            },
          };
        });
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            space: { ...state.scene.space, fixtures: updated },
          },
        };
      }

      if (state.selectedModuleId && state.scene.layers.carpentry) {
        const carpentry = state.scene.layers.carpentry;
        const updated = carpentry.modules.map((m) => {
          if (m.id !== state.selectedModuleId) return m;
          const wId = normalizeWallId(m.wall_id);
          const wallLen = wId === "w_left" || wId === "w_right" ? roomD : roomW;
          const nextX = Math.max(
            0,
            Math.min(Math.max(0, wallLen - m.dimensions.width), Math.round(m.position.x + dxMm))
          );
          if (wId === "center" && !verticalMode) {
            return {
              ...m,
              position: {
                ...m.position,
                x: nextX,
                z: Math.max(0, Math.min(roomD, Math.round(m.position.z + dyOrZMm))),
              },
            };
          }
          const yDelta = verticalMode ? dyOrZMm : -dyOrZMm;
          return {
            ...m,
            position: {
              ...m.position,
              x: nextX,
              y: Math.max(
                0,
                Math.min(Math.max(0, ceilingH - m.dimensions.height), Math.round(m.position.y + yDelta))
              ),
            },
          };
        });
        return {
          ...pushHistorySnapshot(state),
          scene: {
            ...state.scene,
            layers: {
              ...state.scene.layers,
              carpentry: { ...carpentry, modules: updated },
            },
          },
        };
      }

      return state;
    }),

  deleteSelectedElement: () => {
    const state = get();
    if (state.selectedWindowId) {
      state.removeArchitecturalWindow(state.selectedWindowId);
    } else if (state.selectedDoorId) {
      state.removeArchitecturalDoor(state.selectedDoorId);
    } else if (state.selectedFixtureId) {
      state.removeFixture(state.selectedFixtureId);
    } else if (state.selectedModuleId) {
      state.removeModule(state.selectedModuleId);
    }
  },

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1]!;
      const nextPast = state.past.slice(0, -1);
      const syncedCurrentRooms = state.rooms.map((r, i) =>
        i === state.activeRoomIndex ? state.scene : r
      );
      const targetScene = previous.rooms[previous.activeRoomIndex] ?? previous.rooms[0]!;
      return {
        rooms: previous.rooms,
        activeRoomIndex: previous.activeRoomIndex,
        scene: targetScene,
        past: nextPast,
        future: [
          { rooms: syncedCurrentRooms, activeRoomIndex: state.activeRoomIndex },
          ...state.future.slice(0, MAX_HISTORY - 1),
        ],
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        moduleLed: deriveModuleLed(targetScene),
        moduleShelfPositions: deriveModuleShelfPositions(targetScene),
        plinthConfig: derivePlinthConfig(targetScene),
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const nextSnap = state.future[0]!;
      const nextFuture = state.future.slice(1);
      const syncedCurrentRooms = state.rooms.map((r, i) =>
        i === state.activeRoomIndex ? state.scene : r
      );
      const targetScene = nextSnap.rooms[nextSnap.activeRoomIndex] ?? nextSnap.rooms[0]!;
      return {
        rooms: nextSnap.rooms,
        activeRoomIndex: nextSnap.activeRoomIndex,
        scene: targetScene,
        past: [
          ...state.past.slice(-(MAX_HISTORY - 1)),
          { rooms: syncedCurrentRooms, activeRoomIndex: state.activeRoomIndex },
        ],
        future: nextFuture,
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        moduleLed: deriveModuleLed(targetScene),
        moduleShelfPositions: deriveModuleShelfPositions(targetScene),
        plinthConfig: derivePlinthConfig(targetScene),
      };
    }),

  addFixture: (fixtureType) =>
    set((state) => {
      const def = getFixtureCatalogItem(fixtureType);
      if (!def) return state;

      const activeWall = state.activeWallId;
      const backWallLength = state.scene.space.walls[0]?.length ?? 2600;
      const roomDepth = state.scene.space.room_depth_mm ?? 3600;
      const wallLength =
        activeWall === "w_left" || activeWall === "w_right"
          ? roomDepth
          : backWallLength;

      const existing = state.scene.space.fixtures ?? [];
      const sameWallCount = existing.filter(
        (f) => normalizeWallId(f.wall_id) === activeWall
      ).length;

      const baseX = Math.max(0, Math.round((wallLength - def.defaultWidthMm) / 2));
      const offsetX =
        sameWallCount === 0
          ? baseX
          : Math.min(
              Math.max(0, wallLength - def.defaultWidthMm),
              Math.max(0, baseX + (sameWallCount % 2 === 1 ? 120 : -120) * Math.ceil(sameWallCount / 2))
            );

      const newId = `fix_${def.type.toLowerCase()}_${Date.now().toString().slice(-4)}`;
      const newFixture: SpaceFixture = {
        id: newId,
        type: def.type,
        label: def.label,
        wall_id: activeWall,
        position: {
          x: offsetX,
          y: def.defaultYmm,
          z: activeWall === "center" ? Math.round(roomDepth / 2) : 0,
        },
        dimensions: {
          width: def.defaultWidthMm,
          height: def.defaultHeightMm,
          depth: def.defaultDepthMm,
        },
        rotation_deg: 0,
      };

      return {
        selectedFixtureId: newId,
        selectedModuleId: null,
        validationAlert: null,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            fixtures: [...existing, newFixture],
          },
        },
      };
    }),

  updateFixture: (fixtureId, patch) =>
    set((state) => {
      const existing = state.scene.space.fixtures ?? [];
      const roomDepth = state.scene.space.room_depth_mm ?? 3600;
      const updated = existing.map((fix) => {
        if (fix.id !== fixtureId) return fix;
        const prevWall = normalizeWallId(fix.wall_id);
        const nextWall = patch.wall_id ? normalizeWallId(patch.wall_id) : prevWall;
        const wallChanged = nextWall !== prevWall;

        let nextZ = fix.position.z;
        if (patch.position?.z !== undefined && Number.isFinite(patch.position.z)) {
          nextZ = Math.max(0, Math.round(patch.position.z));
        } else if (wallChanged) {
          nextZ = nextWall === "center" ? Math.round(roomDepth / 2) : 0;
        }

        let nextRot: RotationDeg = (fix.rotation_deg ?? 0) as RotationDeg;
        if (patch.rotation_deg !== undefined) {
          nextRot = patch.rotation_deg;
        } else if (wallChanged && nextWall !== "center") {
          nextRot = 0;
        }

        const nextX =
          patch.position?.x !== undefined && Number.isFinite(patch.position.x)
            ? Math.max(0, Math.round(patch.position.x))
            : fix.position.x;
        const nextY =
          patch.position?.y !== undefined && Number.isFinite(patch.position.y)
            ? Math.max(0, Math.round(patch.position.y))
            : fix.position.y;

        return {
          ...fix,
          ...(patch.label !== undefined ? { label: patch.label } : {}),
          wall_id: nextWall,
          rotation_deg: nextRot,
          position: { x: nextX, y: nextY, z: nextZ },
          dimensions: {
            width:
              patch.dimensions?.width !== undefined &&
              Number.isFinite(patch.dimensions.width)
                ? Math.max(20, Math.round(patch.dimensions.width))
                : fix.dimensions.width,
            height:
              patch.dimensions?.height !== undefined &&
              Number.isFinite(patch.dimensions.height)
                ? Math.max(20, Math.round(patch.dimensions.height))
                : fix.dimensions.height,
            depth:
              patch.dimensions?.depth !== undefined &&
              Number.isFinite(patch.dimensions.depth)
                ? Math.max(20, Math.round(patch.dimensions.depth))
                : fix.dimensions.depth,
          },
        };
      });

      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            fixtures: updated,
          },
        },
      };
    }),

  removeFixture: (fixtureId) =>
    set((state) => {
      const existing = state.scene.space.fixtures ?? [];
      return {
        selectedFixtureId:
          state.selectedFixtureId === fixtureId ? null : state.selectedFixtureId,
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            fixtures: existing.filter((f) => f.id !== fixtureId),
          },
        },
      };
    }),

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
        if (
          sec.function !== "DOORS_WITH_SHELVES" &&
          sec.function !== "OPEN_SHELVES" &&
          sec.function !== "SLIDING_DOORS"
        ) {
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

  setModuleHangingRods: (moduleId, rods) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const clamped = rods
        .filter((r) => Number.isFinite(r))
        .map((r) => Math.max(10, Math.min(95, Math.round(r))));
      const updatedModules = carpentry.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, hanging_rods: clamped } : mod
      );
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

  setModuleDoorCount: (moduleId, count) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        const sec = mod.sections[0];
        const nextSections =
          sec && sec.function === "DOORS_WITH_SHELVES" && count !== undefined && count <= 2
            ? [
                {
                  ...sec,
                  config: {
                    ...sec.config,
                    door_count: count,
                    hinge_side: count === 2 ? ("BOTH" as const) : ("LEFT" as const),
                  },
                },
                ...mod.sections.slice(1),
              ]
            : mod.sections;
        return {
          ...mod,
          door_count: count,
          sections: nextSections,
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

  setModuleInternalDrawers: (moduleId, count) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const safe = Math.max(0, Math.min(4, Math.round(count)));
      const updatedModules = carpentry.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, internal_drawers: safe } : mod
      );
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

  updateModuleFaceOverrides: (moduleId, patch) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          face_overrides: {
            ...(mod.face_overrides ?? {}),
            ...patch,
          },
        };
      });

      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: updatedModules,
            },
          },
        },
      };
    }),

  resetModuleFaceOverrides: (moduleId) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const updatedModules = carpentry.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          face_overrides: undefined,
        };
      });

      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: updatedModules,
            },
          },
        },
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
                    swatch_id: cfg.frontsSwatchId ?? g.fronts.finish.swatch_id ?? "formica_nogal",
                    finish_item_id:
                      cfg.frontsSwatchId !== undefined
                        ? `cat_${cfg.frontsSwatchId}`
                        : g.fronts.finish.finish_item_id,
                    full_body_laminate:
                      cfg.fullBodyLaminate ?? g.fronts.finish.full_body_laminate ?? false,
                  },
                },
                handles: {
                  style: cfg.handleStyle ?? g.handles?.style ?? "BAR",
                  finish: cfg.handleFinish ?? g.handles?.finish ?? "INOX",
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
      const clamped = Math.min(12000, Math.max(1200, Math.round(lengthMm)));
      const firstWall = state.scene.space.walls[0];
      if (!firstWall) return state;
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            walls: [
              { ...firstWall, length: clamped },
              ...state.scene.space.walls.slice(1),
            ],
          },
        },
      };
    }),

  updateCeilingHeight: (heightMm) =>
    set((state) => {
      if (!Number.isFinite(heightMm)) return state;
      const clamped = Math.min(4500, Math.max(2000, Math.round(heightMm)));
      return {
        scene: {
          ...state.scene,
          space: {
            ...state.scene.space,
            ceiling_height: clamped,
            walls: state.scene.space.walls.map((w) => ({
              ...w,
              height: clamped,
            })),
          },
        },
      };
    }),

  switchRoom: (index) =>
    set((state) => {
      if (index < 0 || index >= state.rooms.length || index === state.activeRoomIndex) {
        return state;
      }
      const nextRooms = [...state.rooms];
      nextRooms[state.activeRoomIndex] = state.scene;
      const target = nextRooms[index]!;
      return {
        rooms: nextRooms,
        activeRoomIndex: index,
        scene: target,
        activeWallId: "w_back",
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        validationAlert: null,
        moduleLed: deriveModuleLed(target),
        moduleShelfPositions: deriveModuleShelfPositions(target),
        plinthConfig: derivePlinthConfig(target),
      };
    }),

  addRoom: (params) =>
    set((state) => {
      const nextRooms = [...state.rooms];
      nextRooms[state.activeRoomIndex] = state.scene;

      const widthMm = Math.min(12000, Math.max(1200, Math.round(params.widthMm || 3000)));
      const depthMm = Math.min(12000, Math.max(1200, Math.round(params.depthMm || 3500)));
      const ceilingMm = Math.min(4500, Math.max(2000, Math.round(params.ceilingMm || 2600)));
      const suffix =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().slice(0, 8)
          : Date.now().toString(36).slice(-8);
      const baseCarpentry = state.scene.layers.carpentry;
      const lastRoom = nextRooms[nextRooms.length - 1];
      const adjacentX = lastRoom
        ? (lastRoom.space.floor_plan_pos?.x_mm ?? 0) +
          (lastRoom.space.walls[0]?.length ?? 2600)
        : 0;
      const adjacentY = lastRoom?.space.floor_plan_pos?.y_mm ?? 0;

      const newRoom: SceneMaster = {
        schema_version: "2.0.0",
        units: "mm",
        space: {
          id: `spc_${suffix}`,
          name: params.name.trim() || "Nuevo Espacio",
          ceiling_height: ceilingMm,
          walls: [{ id: "w_back", length: widthMm, height: ceilingMm, angle_deg: 0 }],
          openings: [],
          space_type: params.spaceType,
          room_depth_mm: depthMm,
          room_preset: "WHITE_GRAY",
          floor_style: "AUTO",
          countertop_style: DEFAULT_COUNTERTOP_BY_SPACE[params.spaceType],
          floor_plan_pos: { x_mm: adjacentX, y_mm: adjacentY },
          architectural_doors: [],
          architectural_windows: [],
          fixtures: [],
        },
        layers: {
          carpentry: baseCarpentry
            ? {
                supplier_tenant_id: baseCarpentry.supplier_tenant_id,
                global_config: baseCarpentry.global_config,
                modules: [],
                extras: [],
              }
            : null,
          painting: null,
          electrical: null,
        },
      };

      const updatedRooms = [...nextRooms, newRoom];
      return {
        rooms: updatedRooms,
        activeRoomIndex: updatedRooms.length - 1,
        scene: newRoom,
        activeWallId: "w_back",
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        validationAlert: null,
        moduleLed: {},
        moduleShelfPositions: {},
        plinthConfig: derivePlinthConfig(newRoom),
      };
    }),

  renameRoom: (index, name) =>
    set((state) => {
      if (index < 0 || index >= state.rooms.length) return state;
      const trimmed = name.trim();
      if (!trimmed) return state;
      const nextRooms = state.rooms.map((r, i) =>
        i === index ? { ...r, space: { ...r.space, name: trimmed } } : r
      );
      return {
        rooms: nextRooms,
        ...(index === state.activeRoomIndex
          ? {
              scene: {
                ...state.scene,
                space: { ...state.scene.space, name: trimmed },
              },
            }
          : {}),
      };
    }),

  removeRoom: (index) =>
    set((state) => {
      if (state.rooms.length <= 1 || index < 0 || index >= state.rooms.length) {
        return state;
      }
      const syncedRooms = [...state.rooms];
      syncedRooms[state.activeRoomIndex] = state.scene;
      const removed = syncedRooms[index]!;
      const nextRooms = syncedRooms.filter((_, i) => i !== index);
      const nextIndex = Math.min(
        index === state.activeRoomIndex ? Math.max(0, index - 1) : state.activeRoomIndex > index ? state.activeRoomIndex - 1 : state.activeRoomIndex,
        nextRooms.length - 1
      );
      const nextActive = nextRooms[nextIndex]!;
      const nextTotals = { ...state.roomTotalsUsd };
      delete nextTotals[removed.space.id];

      return {
        rooms: nextRooms,
        activeRoomIndex: nextIndex,
        scene: nextActive,
        roomTotalsUsd: nextTotals,
        activeWallId: "w_back",
        selectedModuleId: null,
        selectedFixtureId: null,
        selectedDoorId: null,
        validationAlert: null,
        moduleLed: deriveModuleLed(nextActive),
        moduleShelfPositions: deriveModuleShelfPositions(nextActive),
        plinthConfig: derivePlinthConfig(nextActive),
      };
    }),

  setRoomTotalUsd: (spaceId, total) =>
    set((state) => {
      if (!Number.isFinite(total)) return state;
      if (state.roomTotalsUsd[spaceId] === total) return state;
      return {
        roomTotalsUsd: {
          ...state.roomTotalsUsd,
          [spaceId]: total,
        },
      };
    }),

  loadProjectRooms: (rooms, clientName, projectMeta) => {
    const sourceRooms = rooms.length > 0 ? rooms : [INITIAL_DEMO_SCENE];
    const migratedRooms = sourceRooms.map(migrateSingleScene);
    const first = migratedRooms[0]!;
    set({
      rooms: migratedRooms,
      activeRoomIndex: 0,
      scene: first,
      roomTotalsUsd: {},
      activeWallId: "w_back",
      activeClientName: clientName ?? get().activeClientName,
      activeProject: projectMeta ?? get().activeProject,
      selectedModuleId: first.layers.carpentry?.modules[0]?.id ?? null,
      selectedFixtureId: null,
      validationAlert: null,
      moduleConfidence: {},
      moduleLed: deriveModuleLed(first),
      moduleShelfPositions: deriveModuleShelfPositions(first),
      plinthConfig: derivePlinthConfig(first),
    });
  },

  addModule: (zone, options) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;

      const cornerStyle: CornerStyle = options?.corner_style ?? "NONE";
      const fn: SectionFunction = options?.fn ?? "DOORS_WITH_SHELVES";
      const isTall = zone === "TALL" || fn === "SLIDING_DOORS";
      const defaultWidth =
        options?.widthMm ??
        (cornerStyle === "CORNER_L" || cornerStyle === "CORNER_DIAGONAL"
          ? 900
          : cornerStyle === "ROUNDED_END"
          ? 750
          : fn === "SLIDING_DOORS"
          ? 1800
          : isTall
          ? 900
          : 600);
      const defaultHeight =
        options?.heightMm ??
        (isTall ? 2200 : zone === "LOWER" ? 720 : 700);
      const defaultDepth =
        options?.depthMm ??
        (isTall
          ? 600
          : zone === "LOWER"
          ? cornerStyle === "CORNER_DIAGONAL"
            ? 900
            : cornerStyle === "CORNER_L"
            ? 600
            : 580
          : 340);

      const activeWall = state.activeWallId;
      const roomDepth = state.scene.space.room_depth_mm ?? 3600;
      const backWallLength = state.scene.space.walls[0]?.length ?? 2600;
      const sameZone = carpentry.modules.filter(
        (m) => normalizeWallId(m.wall_id) === activeWall && m.zone === zone
      );
      const nextX =
        sameZone.length === 0 && activeWall === "center"
          ? Math.max(0, Math.round((backWallLength - defaultWidth) / 2))
          : sameZone.reduce(
              (max, m) => Math.max(max, m.position.x + m.dimensions.width),
              50
            );

      const newId = `mod_${zone.toLowerCase()}_${Date.now().toString().slice(-4)}`;
      const lowerY = state.plinthConfig.enabled ? state.plinthConfig.heightMm : 0;
      const resolvedDoorCount: 1 | 2 | 3 =
        options?.door_count ??
        (fn === "SLIDING_DOORS"
          ? defaultWidth >= 1800
            ? 3
            : 2
          : defaultWidth > 600 && cornerStyle === "NONE"
          ? 2
          : 1);
      const sectionConfig =
        fn === "DRAWERS"
          ? {
              count: options?.count ?? 3,
              heights_ratio: Array.from({ length: options?.count ?? 3 }, () =>
                Number((1 / (options?.count ?? 3)).toFixed(2))
              ),
              slide_type: "AUTO_FROM_QUALITY_TIER",
            }
          : fn === "OPEN_SHELVES"
          ? { shelf_count: options?.count ?? 2 }
          : fn === "SLIDING_DOORS"
          ? { shelf_count: options?.count ?? 1 }
          : fn === "DOORS_WITH_SHELVES"
          ? {
              door_count: resolvedDoorCount > 2 ? 2 : resolvedDoorCount,
              hinge_side: resolvedDoorCount >= 2 ? ("BOTH" as const) : ("LEFT" as const),
              shelf_count: options?.count ?? 1,
              hinge_type: "AUTO_FROM_QUALITY_TIER",
            }
          : {};

      const newMod: CarpentryModule = {
        id: newId,
        wall_id: activeWall,
        zone,
        position: {
          x: nextX,
          y: zone === "UPPER" ? 1450 : lowerY,
          z: activeWall === "center" ? Math.round(roomDepth / 2) : 0,
        },
        rotation_deg: 0,
        corner_style: cornerStyle,
        dimensions: {
          width: defaultWidth,
          height: defaultHeight,
          depth: defaultDepth,
        },
        overrides: null,
        led_strips: [],
        hanging_rods: options?.hanging_rods ?? [],
        ...(options?.door_count !== undefined ? { door_count: options.door_count } : {}),
        ...(options?.internal_drawers !== undefined
          ? { internal_drawers: options.internal_drawers }
          : {}),
        sections: [
          {
            id: `sec_${Date.now().toString().slice(-4)}`,
            bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
            function: fn,
            config: sectionConfig,
          },
        ],
      };

      return {
        selectedModuleId: newId,
        selectedFixtureId: null,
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

  updateModuleCornerStyle: (moduleId, cornerStyle) =>
    set((state) => {
      const carpentry = state.scene.layers.carpentry;
      if (!carpentry) return state;
      const updatedModules = carpentry.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, corner_style: cornerStyle } : mod
      );
      return {
        scene: {
          ...state.scene,
          layers: {
            ...state.scene.layers,
            carpentry: {
              ...carpentry,
              modules: updatedModules,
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
          : newFunction === "SLIDING_DOORS"
          ? { shelf_count: firstSection.config?.shelf_count ?? 1 }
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
        corner_style: m.corner_style ?? "NONE",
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
        selectedFixtureId: null,
        validationAlert: null,
        moduleConfidence: confidenceMap,
        moduleLed: deriveModuleLed(nextScene),
        moduleShelfPositions: deriveModuleShelfPositions(nextScene),
        scene: nextScene,
      };
    }),

  loadFullScene: (newScene, clientName, projectMeta) => {
    const migratedScene = migrateSingleScene(newScene);
    set({
      scene: migratedScene,
      rooms: [migratedScene],
      activeRoomIndex: 0,
      roomTotalsUsd: {},
      activeWallId: "w_back",
      activeClientName: clientName,
      activeProject: projectMeta ?? null,
      selectedModuleId: migratedScene.layers.carpentry?.modules[0]?.id ?? null,
      selectedFixtureId: null,
      validationAlert: null,
      moduleConfidence: {},
      moduleLed: deriveModuleLed(migratedScene),
      moduleShelfPositions: deriveModuleShelfPositions(migratedScene),
      plinthConfig: derivePlinthConfig(migratedScene),
    });
  },
});
});
