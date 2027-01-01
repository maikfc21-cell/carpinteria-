import { z } from "zod";

export const QualityTierSchema = z.enum(["STANDARD", "PREMIUM"]);
export const ModuleZoneSchema = z.enum(["LOWER", "UPPER", "TALL"]);
export const SectionFunctionSchema = z.enum([
  "DOORS_WITH_SHELVES",
  "OPEN_SHELVES",
  "DRAWERS",
  "SLIDING_DOORS",
  "LIFT_UP_DOORS",
  "APPLIANCE_SPACE",
  "FILLER_STRIP",
]);

export const WallSchema = z.object({
  id: z.string(),
  length: z.number().positive().max(12000),
  height: z.number().positive().max(4500),
  angle_deg: z.number(),
});

export const OpeningSchema = z.object({
  id: z.string(),
  wall_id: z.string(),
  type: z.enum(["WINDOW", "DOOR"]),
  offset_x: z.number().nonnegative(),
  offset_y: z.number().nonnegative(),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const SectionConfigSchema = z.object({
  count: z.number().int().positive().optional(),
  heights_ratio: z.array(z.number().positive()).optional(),
  slide_type: z.string().optional(),
  door_count: z.number().int().min(1).max(2).optional(),
  hinge_side: z.enum(["LEFT", "RIGHT", "BOTH"]).optional(),
  shelf_count: z.number().int().nonnegative().optional(),
  hinge_type: z.string().optional(),
  appliance: z.string().optional(),
});

export const ModuleSectionSchema = z.object({
  id: z.string(),
  bounds: z
    .object({
      x_pct: z.number().min(0).max(100),
      y_pct: z.number().min(0).max(100),
      w_pct: z.number().positive().max(100),
      h_pct: z.number().positive().max(100),
    })
    .optional(),
  function: SectionFunctionSchema,
  config: SectionConfigSchema.optional(),
});

export const LedFaceSchema = z.enum(["BOTTOM", "TOP", "LEFT", "RIGHT", "INTERIOR"]);
export const LedOrientationSchema = z.enum(["HORIZONTAL", "VERTICAL"]);
export const PlinthWoodSchema = z.enum(["PINO", "CEDRO"]);
export const HandleStyleSchema = z.enum(["BAR", "EDGE_PULL", "KNOB", "GOLA_NONE"]);
export const HandleFinishSchema = z.enum(["INOX", "BLACK", "GOLD"]);
export const GrainOrientationSchema = z.enum(["VERTICAL", "HORIZONTAL"]);
export const SpaceTypeSchema = z.enum([
  "KITCHEN",
  "BATHROOM",
  "CLOSET",
  "ENTERTAINMENT",
  "OFFICE",
]);
export const RoomPresetSchema = z.enum([
  "DARK_CHARCOAL",
  "BROWN_WHITE",
  "WHITE_GRAY",
  "WARM_BEIGE",
]);
export const FloorStyleSchema = z.enum([
  "AUTO",
  "CERAMIC_LIGHT",
  "CERAMIC_CONCRETE",
  "CERAMIC_TERRACOTTA",
  "MARBLE_CALACATTA",
  "MARBLE_NERO",
  "MARBLE_CREAM",
  "WOOD_OAK_PLANK",
  "WOOD_WALNUT_PLANK",
  "WOOD_HERRINGBONE",
]);
export const CountertopStyleSchema = z.enum([
  "NONE",
  "QUARTZ_WHITE",
  "MARBLE_CALACATTA",
  "MARBLE_NERO",
  "MARBLE_GREEN",
  "MARBLE_CREAM",
  "GRANITE_GREY",
  "STONE_MATTE",
  "WOOD_OAK",
  "WOOD_WALNUT",
  "MATTE_BLACK",
]);
export const BacksplashStyleOptionSchema = z.enum([
  "MARBLE_GREEN",
  "MARBLE_WHITE",
  "MARBLE_NERO",
  "STONE_GREY",
]);
export const WallIdSchema = z.enum(["w_back", "w_left", "w_right", "w_front", "center"]);
export const ArchitecturalDoorWallIdSchema = z.enum([
  "w_back",
  "w_left",
  "w_right",
  "w_front",
]);
export const ArchitecturalWindowStyleSchema = z.enum([
  "SLIDING",
  "FIXED",
  "FLOOR_TO_CEILING",
]);
export const ArchitecturalWindowFrameColorSchema = z.enum([
  "BLACK",
  "WHITE",
  "ALUMINUM",
]);
export const ArchitecturalWindowSchema = z.object({
  id: z.string(),
  wall_id: ArchitecturalDoorWallIdSchema,
  offset_mm: z.number().nonnegative(),
  sill_height_mm: z.number().nonnegative(),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  style: ArchitecturalWindowStyleSchema.default("SLIDING"),
  frame_color: ArchitecturalWindowFrameColorSchema.default("BLACK"),
});
export const ArchitecturalDoorSwingSchema = z.enum([
  "IN_LEFT",
  "IN_RIGHT",
  "OUT_LEFT",
  "OUT_RIGHT",
]);
export const ArchitecturalDoorSchema = z.object({
  id: z.string(),
  wall_id: ArchitecturalDoorWallIdSchema,
  offset_mm: z.number().nonnegative(),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  swing_dir: ArchitecturalDoorSwingSchema,
  connected_room_id: z.string().nullable().optional(),
  quote_door: z.boolean().default(true),
  cladding_type: z.enum(["FORMICA", "VENEER"]).default("FORMICA"),
  swatch_id: z.string().default("formica_nogal"),
  include_frame: z.boolean().default(true),
  free_pos: z.object({ x_mm: z.number(), z_mm: z.number() }).nullable().optional(),
  rotation_deg: z.number().optional(),
});
export const CornerStyleSchema = z.enum([
  "NONE",
  "CORNER_L",
  "CORNER_DIAGONAL",
  "ROUNDED_END",
]);
export const RotationDegSchema = z.union([
  z.literal(0),
  z.literal(90),
  z.literal(180),
  z.literal(270),
]);

export function normalizeWallId(wallId?: string | null): z.infer<typeof WallIdSchema> {
  if (
    wallId === "w_left" ||
    wallId === "w_right" ||
    wallId === "w_front" ||
    wallId === "center"
  ) {
    return wallId;
  }
  return "w_back";
}

export const FaceOverridesSchema = z.object({
  fronts: z.string().nullable().optional(),
  left_side: z.string().nullable().optional(),
  right_side: z.string().nullable().optional(),
  top: z.string().nullable().optional(),
  interior: z.string().nullable().optional(),
  grain_orientation: GrainOrientationSchema.optional(),
});

export const LedStripSchema = z.object({
  id: z.string(),
  face: LedFaceSchema,
  orientation: LedOrientationSchema.default("HORIZONTAL"),
  depth_pct: z.number().min(0).max(100).default(80),
  pos_pct: z.number().min(0).max(100).default(94),
});

export const SpaceFixtureSchema = z.object({
  id: z.string(),
  type: z.string(),
  label: z.string(),
  wall_id: WallIdSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
    z: z.number(),
  }),
  dimensions: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
    depth: z.number().positive(),
  }),
  rotation_deg: RotationDegSchema.optional(),
});

export const CarpentryModuleSchema = z.object({
  id: z.string(),
  wall_id: z.string(),
  zone: ModuleZoneSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
    z: z.number(),
  }),
  dimensions: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
    depth: z.number().positive(),
  }),
  overrides: z
    .object({
      fronts_finish_item_id: z.string().optional(),
    })
    .nullable()
    .optional(),
  sections: z.array(ModuleSectionSchema).min(1),
  led_strips: z.array(LedStripSchema).optional().default([]),
  shelf_positions: z.array(z.number().min(8).max(92)).optional(),
  face_overrides: FaceOverridesSchema.optional(),
  rotation_deg: RotationDegSchema.optional(),
  corner_style: CornerStyleSchema.optional(),
  has_backsplash: z.boolean().optional(),
  backsplash_style: BacksplashStyleOptionSchema.nullable().optional(),
  hanging_rods: z.array(z.number().min(10).max(95)).optional(),
  door_count: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  internal_drawers: z.number().int().min(0).max(4).optional(),
});

export const CarpentryLayerSchema = z.object({
  supplier_tenant_id: z.string(),
  global_config: z.object({
    quality_tier: QualityTierSchema,
    carcass: z.object({
      material_id: z.string(),
      thickness_mm: z.union([z.literal(15), z.literal(18)]),
    }),
    fronts: z.object({
      material_id: z.string(),
      thickness_mm: z.union([z.literal(15), z.literal(18)]),
      finish: z.object({
        type: z.enum(["MELAMINE", "FORMICA", "VENEER"]),
        finish_item_id: z.string(),
        faces: z.union([z.literal(1), z.literal(2)]),
        swatch_id: z.string().optional().default("formica_nogal"),
        full_body_laminate: z.boolean().optional().default(false),
      }),
    }),
    handles: z
      .object({
        style: HandleStyleSchema.default("BAR"),
        finish: HandleFinishSchema.default("INOX"),
      })
      .optional()
      .default({ style: "BAR", finish: "INOX" }),
    back_panel: z.object({
      material_id: z.string(),
      thickness_mm: z.union([z.literal(5), z.literal(6)]),
    }),
    plinth: z.object({
      type: z.enum(["LEGS_WITH_PVC_TOE_KICK", "MASONRY", "FLOATING"]),
      height_mm: z.number().nonnegative(),
      enabled: z.boolean().optional().default(true),
      wood: PlinthWoodSchema.optional().default("PINO"),
      laminated_with_formica: z.boolean().optional().default(true),
    }),
  }),
  modules: z.array(CarpentryModuleSchema),
  extras: z.array(
    z.object({
      type: z.string(),
      length_mm: z.number().positive(),
      includes_profile: z.boolean().optional(),
      includes_sensor: z.boolean().optional(),
    })
  ),
});

export const SceneMasterSchema = z.object({
  schema_version: z.string(),
  units: z.literal("mm"),
  space: z.object({
    id: z.string(),
    name: z.string(),
    ceiling_height: z.number().positive().max(4500),
    walls: z.array(WallSchema),
    openings: z.array(OpeningSchema),
    space_type: SpaceTypeSchema.optional(),
    room_depth_mm: z.number().positive().max(12000).optional(),
    room_preset: RoomPresetSchema.optional(),
    floor_style: FloorStyleSchema.optional(),
    countertop_style: CountertopStyleSchema.optional(),
    floor_plan_pos: z.object({ x_mm: z.number(), y_mm: z.number() }).optional(),
    architectural_doors: z.array(ArchitecturalDoorSchema).optional(),
    architectural_windows: z.array(ArchitecturalWindowSchema).optional(),
    fixtures: z.array(SpaceFixtureSchema).optional().default([]),
  }),
  layers: z.object({
    carpentry: CarpentryLayerSchema.nullable(),
    painting: z.null(),
    electrical: z.null(),
  }),
});

export type QualityTier = z.infer<typeof QualityTierSchema>;
export type SectionFunction = z.infer<typeof SectionFunctionSchema>;
export type LedFace = z.infer<typeof LedFaceSchema>;
export type LedOrientation = z.infer<typeof LedOrientationSchema>;
export type PlinthWood = z.infer<typeof PlinthWoodSchema>;
export type HandleStyle = z.infer<typeof HandleStyleSchema>;
export type HandleFinish = z.infer<typeof HandleFinishSchema>;
export type GrainOrientation = z.infer<typeof GrainOrientationSchema>;
export type SpaceType = z.infer<typeof SpaceTypeSchema>;
export type RoomPreset = z.infer<typeof RoomPresetSchema>;
export type FloorStyle = z.infer<typeof FloorStyleSchema>;
export type CountertopStyle = z.infer<typeof CountertopStyleSchema>;
export type BacksplashStyleOption = z.infer<typeof BacksplashStyleOptionSchema>;
export type WallId = z.infer<typeof WallIdSchema>;
export type ArchitecturalDoorWallId = z.infer<typeof ArchitecturalDoorWallIdSchema>;
export type ArchitecturalDoorSwing = z.infer<typeof ArchitecturalDoorSwingSchema>;
export type ArchitecturalDoor = z.infer<typeof ArchitecturalDoorSchema>;
export type ArchitecturalWindowStyle = z.infer<typeof ArchitecturalWindowStyleSchema>;
export type ArchitecturalWindowFrameColor = z.infer<typeof ArchitecturalWindowFrameColorSchema>;
export type ArchitecturalWindow = z.infer<typeof ArchitecturalWindowSchema>;
export type CornerStyle = z.infer<typeof CornerStyleSchema>;
export type RotationDeg = z.infer<typeof RotationDegSchema>;
export type FaceOverrides = z.infer<typeof FaceOverridesSchema>;
export type LedStripSchemaType = z.infer<typeof LedStripSchema>;
export type SpaceFixture = z.infer<typeof SpaceFixtureSchema>;
export type CarpentryModule = z.infer<typeof CarpentryModuleSchema>;
export type ModuleSection = z.infer<typeof ModuleSectionSchema>;
export type SceneMaster = z.infer<typeof SceneMasterSchema>;
