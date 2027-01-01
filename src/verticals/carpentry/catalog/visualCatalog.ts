export type FormicaFinishKind = "MATTE" | "GLOSS";
export type SwatchTier = "STANDARD" | "PREMIUM";
export type SwatchCategory = "SOLID" | "WOOD_PINE" | "WOOD_OAK" | "STONE";

export interface FormicaSwatch {
  id: string;
  sku: string;
  name: string;
  finish: FormicaFinishKind;
  hex: string;
  roughness: number;
  clearcoat: number;
  tier: SwatchTier;
  category?: SwatchCategory;
  grainHex?: string;
  grainIntensity?: number;
}

export const FORMICA_SWATCHES: FormicaSwatch[] = [
  {
    id: "formica_blanco_mate",
    sku: "cat_formica_blanca_mate",
    name: "Blanco Mate",
    finish: "MATTE",
    hex: "#f8fafc",
    roughness: 0.68,
    clearcoat: 0,
    tier: "STANDARD",
    category: "SOLID",
  },
  {
    id: "formica_blanco_brillante",
    sku: "cat_formica_blanca_brillante",
    name: "Blanco Brillante",
    finish: "GLOSS",
    hex: "#ffffff",
    roughness: 0.12,
    clearcoat: 0.95,
    tier: "PREMIUM",
    category: "SOLID",
  },
  {
    id: "formica_arena_mate",
    sku: "cat_formica_color_mate",
    name: "Arena / Beige Mate",
    finish: "MATTE",
    hex: "#e7dec8",
    roughness: 0.65,
    clearcoat: 0,
    tier: "STANDARD",
    category: "SOLID",
  },
  {
    id: "formica_gris_grafito",
    sku: "cat_formica_color_mate",
    name: "Gris Grafito Mate",
    finish: "MATTE",
    hex: "#3f3f46",
    roughness: 0.62,
    clearcoat: 0,
    tier: "STANDARD",
    category: "SOLID",
  },
  {
    id: "formica_negro_mate",
    sku: "cat_formica_color_mate",
    name: "Negro Mate",
    finish: "MATTE",
    hex: "#18181b",
    roughness: 0.6,
    clearcoat: 0,
    tier: "STANDARD",
    category: "SOLID",
  },
  {
    id: "formica_nogal",
    sku: "cat_formica_madera_premium",
    name: "Nogal Americano",
    finish: "MATTE",
    hex: "#6f4e37",
    roughness: 0.48,
    clearcoat: 0.15,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#4a3220",
    grainIntensity: 0.55,
  },
  {
    id: "formica_roble",
    sku: "cat_formica_madera_premium",
    name: "Roble Natural",
    finish: "MATTE",
    hex: "#b5895a",
    roughness: 0.52,
    clearcoat: 0.1,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#876139",
    grainIntensity: 0.45,
  },
  {
    id: "formica_marmol_brillante",
    sku: "cat_formica_madera_premium",
    name: "Mármol Blanco Brillante",
    finish: "GLOSS",
    hex: "#f1f5f9",
    roughness: 0.1,
    clearcoat: 1.0,
    tier: "PREMIUM",
    category: "STONE",
  },
  // Línea Maderas Pino
  {
    id: "wood_pino_claro",
    sku: "cat_formica_madera_premium",
    name: "Pino Claro",
    finish: "MATTE",
    hex: "#ebd5b3",
    roughness: 0.56,
    clearcoat: 0.08,
    tier: "PREMIUM",
    category: "WOOD_PINE",
    grainHex: "#d4b483",
    grainIntensity: 0.62,
  },
  {
    id: "wood_pino_natural",
    sku: "cat_formica_madera_premium",
    name: "Pino Natural",
    finish: "MATTE",
    hex: "#d9a05b",
    roughness: 0.54,
    clearcoat: 0.1,
    tier: "PREMIUM",
    category: "WOOD_PINE",
    grainHex: "#b57632",
    grainIntensity: 0.68,
  },
  {
    id: "wood_pino_castano",
    sku: "cat_formica_madera_premium",
    name: "Pino Castaño",
    finish: "MATTE",
    hex: "#a66332",
    roughness: 0.52,
    clearcoat: 0.12,
    tier: "PREMIUM",
    category: "WOOD_PINE",
    grainHex: "#783f18",
    grainIntensity: 0.7,
  },
  {
    id: "wood_pino_teca",
    sku: "cat_formica_madera_premium",
    name: "Pino Teca",
    finish: "MATTE",
    hex: "#8c4620",
    roughness: 0.5,
    clearcoat: 0.14,
    tier: "PREMIUM",
    category: "WOOD_PINE",
    grainHex: "#5c280e",
    grainIntensity: 0.72,
  },
  {
    id: "wood_pino_palisandro",
    sku: "cat_formica_madera_premium",
    name: "Pino Palisandro",
    finish: "MATTE",
    hex: "#4a3222",
    roughness: 0.48,
    clearcoat: 0.15,
    tier: "PREMIUM",
    category: "WOOD_PINE",
    grainHex: "#26170e",
    grainIntensity: 0.74,
  },
  // Línea Maderas Roble
  {
    id: "wood_roble_claro",
    sku: "cat_formica_madera_premium",
    name: "Roble Claro",
    finish: "MATTE",
    hex: "#cbb89d",
    roughness: 0.56,
    clearcoat: 0.08,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#a89376",
    grainIntensity: 0.52,
  },
  {
    id: "wood_roble_natural",
    sku: "cat_formica_madera_premium",
    name: "Roble Natural",
    finish: "MATTE",
    hex: "#9c7e5e",
    roughness: 0.54,
    clearcoat: 0.1,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#75593c",
    grainIntensity: 0.55,
  },
  {
    id: "wood_roble_castano",
    sku: "cat_formica_madera_premium",
    name: "Roble Castaño",
    finish: "MATTE",
    hex: "#7a5b3e",
    roughness: 0.52,
    clearcoat: 0.12,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#523a24",
    grainIntensity: 0.58,
  },
  {
    id: "wood_roble_teca",
    sku: "cat_formica_madera_premium",
    name: "Roble Teca",
    finish: "MATTE",
    hex: "#804d2c",
    roughness: 0.5,
    clearcoat: 0.14,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#542f18",
    grainIntensity: 0.6,
  },
  {
    id: "wood_roble_palisandro",
    sku: "cat_formica_madera_premium",
    name: "Roble Palisandro",
    finish: "MATTE",
    hex: "#422f24",
    roughness: 0.48,
    clearcoat: 0.15,
    tier: "PREMIUM",
    category: "WOOD_OAK",
    grainHex: "#241710",
    grainIntensity: 0.62,
  },
];

export const FORMICA_SKU_FALLBACK_COST: Record<string, number> = {
  cat_formica_blanca_mate: 18,
  cat_formica_blanca_brillante: 28,
  cat_formica_color_mate: 22,
  cat_formica_madera_premium: 26,
};

export type HandleStyleId = "BAR" | "EDGE_PULL" | "KNOB" | "GOLA_NONE";
export type HandleFinishId = "INOX" | "BLACK" | "GOLD";

export interface HandleStyleOption {
  id: HandleStyleId;
  sku: string;
  name: string;
  shortName: string;
  fallbackUnitCost: number;
}

export const HANDLE_STYLES: HandleStyleOption[] = [
  {
    id: "BAR",
    sku: "cat_handle_bar",
    name: "Barra Moderna",
    shortName: "Barra",
    fallbackUnitCost: 3.5,
  },
  {
    id: "EDGE_PULL",
    sku: "cat_handle_edge",
    name: "Perfil de Canto",
    shortName: "Perfil de Canto",
    fallbackUnitCost: 5.5,
  },
  {
    id: "KNOB",
    sku: "cat_handle_knob",
    name: "Pomo Clásico",
    shortName: "Pomo",
    fallbackUnitCost: 2.2,
  },
  {
    id: "GOLA_NONE",
    sku: "cat_handle_gola",
    name: "Sin Tirador / Perfil Gola",
    shortName: "Sin Tirador (Gola)",
    fallbackUnitCost: 6.5,
  },
];

export interface HandleFinishOption {
  id: HandleFinishId;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
}

export const HANDLE_FINISHES: HandleFinishOption[] = [
  {
    id: "INOX",
    name: "Acero Inox",
    hex: "#cbd5e1",
    metalness: 0.9,
    roughness: 0.2,
  },
  {
    id: "BLACK",
    name: "Negro Mate",
    hex: "#18181b",
    metalness: 0.4,
    roughness: 0.55,
  },
  {
    id: "GOLD",
    name: "Dorado",
    hex: "#d4af37",
    metalness: 0.92,
    roughness: 0.22,
  },
];

export function findFormicaSwatchById(id?: string | null): FormicaSwatch | null {
  if (!id) return null;
  return FORMICA_SWATCHES.find((s) => s.id === id) ?? null;
}

export function getFormicaSwatchById(id?: string | null): FormicaSwatch {
  return (
    findFormicaSwatchById(id) ??
    FORMICA_SWATCHES.find((s) => s.id === "formica_nogal")!
  );
}

export function isWoodSwatch(id?: string | null): boolean {
  const swatch = findFormicaSwatchById(id);
  return Boolean(
    swatch && (swatch.category === "WOOD_PINE" || swatch.category === "WOOD_OAK")
  );
}

export function getHandleStyleById(id?: string | null): HandleStyleOption {
  return HANDLE_STYLES.find((s) => s.id === id) ?? HANDLE_STYLES[0]!;
}

export function getHandleFinishById(id?: string | null): HandleFinishOption {
  return HANDLE_FINISHES.find((f) => f.id === id) ?? HANDLE_FINISHES[0]!;
}
