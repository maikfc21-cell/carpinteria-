import { z } from "zod";

export const QualityTierSchema = z.enum(["STANDARD", "PREMIUM"]);
export const ModuleZoneSchema = z.enum(["LOWER", "UPPER", "TALL"]);
export const SectionFunctionSchema = z.enum([
  "DOORS_WITH_SHELVES",
  "OPEN_SHELVES",
  "DRAWERS",
  "APPLIANCE_SPACE",
  "FILLER_STRIP",
]);

export const WallSchema = z.object({
  id: z.string(),
  length: z.number().positive(),
  height: z.number().positive(),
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

export const LedStripSchema = z.object({
  id: z.string(),
  face: LedFaceSchema,
  orientation: LedOrientationSchema.default("HORIZONTAL"),
  depth_pct: z.number().min(0).max(100).default(80),
  pos_pct: z.number().min(0).max(100).default(94),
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
      }),
    }),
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
    ceiling_height: z.number().positive(),
    walls: z.array(WallSchema),
    openings: z.array(OpeningSchema),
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
export type LedStripSchemaType = z.infer<typeof LedStripSchema>;
export type CarpentryModule = z.infer<typeof CarpentryModuleSchema>;
export type ModuleSection = z.infer<typeof ModuleSectionSchema>;
export type SceneMaster = z.infer<typeof SceneMasterSchema>;
