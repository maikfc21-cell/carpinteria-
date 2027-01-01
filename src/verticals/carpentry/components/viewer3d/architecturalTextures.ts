import * as THREE from "three";
import type {
  CountertopStyle,
  SpaceType,
} from "@/verticals/carpentry/schemas/scene.schema";

export type BacksplashTextureStyle =
  | "MARBLE_GREEN"
  | "MARBLE_WHITE"
  | "MARBLE_NERO"
  | "STONE_GREY";
export type BacksplashStyle = BacksplashTextureStyle | "NONE";

export interface CountertopStyleMeta {
  id: CountertopStyle;
  label: string;
  spaceTypes: SpaceType[];
  hex: string;
  roughness: number;
  clearcoat: number;
}

export const COUNTERTOP_STYLES: CountertopStyleMeta[] = [
  {
    id: "NONE",
    label: "Sin Tope / Encimera",
    spaceTypes: ["KITCHEN", "BATHROOM", "CLOSET", "ENTERTAINMENT", "OFFICE"],
    hex: "transparent",
    roughness: 0.5,
    clearcoat: 0,
  },
  {
    id: "QUARTZ_WHITE",
    label: "Cuarzo Blanco Puro",
    spaceTypes: ["KITCHEN", "BATHROOM", "OFFICE"],
    hex: "#F4F4F2",
    roughness: 0.16,
    clearcoat: 0.65,
  },
  {
    id: "MARBLE_CALACATTA",
    label: "Mármol Calacatta",
    spaceTypes: ["KITCHEN", "BATHROOM", "ENTERTAINMENT", "CLOSET"],
    hex: "#F5F5F2",
    roughness: 0.14,
    clearcoat: 0.78,
  },
  {
    id: "MARBLE_NERO",
    label: "Mármol Negro Marquina",
    spaceTypes: ["KITCHEN", "BATHROOM", "ENTERTAINMENT"],
    hex: "#1C1E22",
    roughness: 0.14,
    clearcoat: 0.82,
  },
  {
    id: "MARBLE_GREEN",
    label: "Mármol Verde Esmeralda",
    spaceTypes: ["KITCHEN", "BATHROOM"],
    hex: "#23423D",
    roughness: 0.15,
    clearcoat: 0.76,
  },
  {
    id: "MARBLE_CREAM",
    label: "Mármol Crema Marfil",
    spaceTypes: ["BATHROOM", "KITCHEN", "CLOSET"],
    hex: "#E6D8C2",
    roughness: 0.17,
    clearcoat: 0.68,
  },
  {
    id: "GRANITE_GREY",
    label: "Granito Gris Sal y Pimienta",
    spaceTypes: ["KITCHEN", "BATHROOM"],
    hex: "#7E8287",
    roughness: 0.28,
    clearcoat: 0.48,
  },
  {
    id: "STONE_MATTE",
    label: "Piedra Sinterizada Gris",
    spaceTypes: ["KITCHEN", "BATHROOM", "ENTERTAINMENT"],
    hex: "#595D62",
    roughness: 0.7,
    clearcoat: 0.08,
  },
  {
    id: "WOOD_OAK",
    label: "Madera Roble Natural",
    spaceTypes: ["KITCHEN", "OFFICE", "ENTERTAINMENT", "CLOSET"],
    hex: "#BA9060",
    roughness: 0.46,
    clearcoat: 0.22,
  },
  {
    id: "WOOD_WALNUT",
    label: "Madera Nogal Oscuro",
    spaceTypes: ["OFFICE", "ENTERTAINMENT", "CLOSET"],
    hex: "#66432B",
    roughness: 0.44,
    clearcoat: 0.24,
  },
  {
    id: "MATTE_BLACK",
    label: "Superficie Negro Mate",
    spaceTypes: ["OFFICE", "ENTERTAINMENT", "KITCHEN"],
    hex: "#1E2023",
    roughness: 0.68,
    clearcoat: 0.06,
  },
];

export function getCountertopStyleMeta(styleId: CountertopStyle): CountertopStyleMeta {
  return (
    COUNTERTOP_STYLES.find((s) => s.id === styleId) ?? COUNTERTOP_STYLES[0]!
  );
}

export type FloorStyleId =
  | "AUTO"
  | "CERAMIC_LIGHT"
  | "CERAMIC_CONCRETE"
  | "CERAMIC_TERRACOTTA"
  | "MARBLE_CALACATTA"
  | "MARBLE_NERO"
  | "MARBLE_CREAM"
  | "WOOD_OAK_PLANK"
  | "WOOD_WALNUT_PLANK"
  | "WOOD_HERRINGBONE";

export type FloorCategory = "CERAMICA" | "MARMOL" | "MADERA";

export interface FloorStyleMeta {
  id: Exclude<FloorStyleId, "AUTO">;
  label: string;
  category: FloorCategory;
  hex: string;
  roughness: number;
  clearcoat: number;
}

export const FLOOR_STYLES: FloorStyleMeta[] = [
  {
    id: "CERAMIC_LIGHT",
    label: "Cerámica Clara",
    category: "CERAMICA",
    hex: "#E2DFD9",
    roughness: 0.36,
    clearcoat: 0.16,
  },
  {
    id: "CERAMIC_CONCRETE",
    label: "Concreto",
    category: "CERAMICA",
    hex: "#94989A",
    roughness: 0.64,
    clearcoat: 0.04,
  },
  {
    id: "CERAMIC_TERRACOTTA",
    label: "Terracota",
    category: "CERAMICA",
    hex: "#B56A4A",
    roughness: 0.72,
    clearcoat: 0.03,
  },
  {
    id: "MARBLE_CALACATTA",
    label: "Calacatta",
    category: "MARMOL",
    hex: "#F3F2EE",
    roughness: 0.14,
    clearcoat: 0.76,
  },
  {
    id: "MARBLE_NERO",
    label: "Nero Marquina",
    category: "MARMOL",
    hex: "#1E2024",
    roughness: 0.13,
    clearcoat: 0.82,
  },
  {
    id: "MARBLE_CREAM",
    label: "Crema Marfil",
    category: "MARMOL",
    hex: "#E3D4BC",
    roughness: 0.16,
    clearcoat: 0.68,
  },
  {
    id: "WOOD_OAK_PLANK",
    label: "Roble",
    category: "MADERA",
    hex: "#B88E5E",
    roughness: 0.48,
    clearcoat: 0.18,
  },
  {
    id: "WOOD_WALNUT_PLANK",
    label: "Nogal",
    category: "MADERA",
    hex: "#6B472E",
    roughness: 0.46,
    clearcoat: 0.22,
  },
  {
    id: "WOOD_HERRINGBONE",
    label: "Espiga",
    category: "MADERA",
    hex: "#9E7247",
    roughness: 0.44,
    clearcoat: 0.24,
  },
];

export function getFloorStyleMeta(
  floorStyle: FloorStyleId = "AUTO"
): { roughness: number; clearcoat: number; hex: string | null } {
  const match = FLOOR_STYLES.find((s) => s.id === floorStyle);
  if (match) {
    return {
      roughness: match.roughness,
      clearcoat: match.clearcoat,
      hex: match.hex,
    };
  }
  return { roughness: 0.25, clearcoat: 0.32, hex: null };
}

const textureCache = new Map<string, THREE.CanvasTexture | null>();

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 216, g: 216, b: 213 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function drawVeinPath(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  color: string,
  width: number,
  alpha: number,
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
  segments = 40
) {
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const scale = size / 1024;
  let x = startX;
  let y = startY;
  ctx.moveTo(x, y);

  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const step = (size / segments) * 1.15;
    const wobble =
      Math.sin(t * Math.PI * (2.5 + seededNoise(seed + 1.3) * 2.5) + seed) * 28 * scale +
      (seededNoise(seed * 3.7 + i * 1.9) - 0.5) * 22 * scale;
    x += dirX * step + -dirY * wobble * 0.28;
    y += dirY * step + dirX * wobble * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function getPorcelainFloorTexture(
  baseHex = "#D8D8D5",
  groutHex = "#B5B7B4"
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const cacheKey = `${baseHex}_${groutHex}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey) ?? null;
  }

  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    textureCache.set(cacheKey, null);
    return null;
  }

  // Grout background
  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, size, size);

  const baseRgb = hexToRgb(baseHex);
  const luminance = (0.299 * baseRgb.r + 0.587 * baseRgb.g + 0.114 * baseRgb.b) / 255;
  const tilesPerAxis = 2;
  const tileSize = size / tilesPerAxis;
  const grout = 8;

  for (let ty = 0; ty < tilesPerAxis; ty++) {
    for (let tx = 0; tx < tilesPerAxis; tx++) {
      const seed = ty * 17 + tx * 31 + 5;
      const x0 = tx * tileSize + grout / 2;
      const y0 = ty * tileSize + grout / 2;
      const w = tileSize - grout;
      const h = tileSize - grout;

      // Subtle per-tile tonal variation around baseHex
      const lumShift = Math.round((seededNoise(seed) - 0.5) * 9);
      const r = clampByte(baseRgb.r + lumShift);
      const g = clampByte(baseRgb.g + lumShift);
      const b = clampByte(baseRgb.b + lumShift);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x0, y0, w, h);

      // Soft cloudy porcelain sheen & micro-contrast
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, w, h);
      ctx.clip();

      const lightShift = luminance < 0.4 ? 26 : 24;
      const darkShift = luminance < 0.4 ? 14 : 24;
      const lightRgb = `${clampByte(baseRgb.r + lightShift)}, ${clampByte(
        baseRgb.g + lightShift
      )}, ${clampByte(baseRgb.b + lightShift)}`;
      const darkRgb = `${clampByte(baseRgb.r - darkShift)}, ${clampByte(
        baseRgb.g - darkShift
      )}, ${clampByte(baseRgb.b - darkShift)}`;

      for (let c = 0; c < 10; c++) {
        const cx = x0 + seededNoise(seed + c * 4.1) * w;
        const cy = y0 + seededNoise(seed + c * 7.3) * h;
        const rad = w * (0.22 + seededNoise(seed + c * 2.9) * 0.36);
        const grad = ctx.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
        const isLight = c % 2 === 0;
        const tone = isLight ? lightRgb : darkRgb;
        const peakAlpha = luminance < 0.4 ? 0.14 : 0.17;
        grad.addColorStop(0, `rgba(${tone}, ${peakAlpha})`);
        grad.addColorStop(1, `rgba(${tone}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, w, h);
      }

      // Fine mineral micro-speckles for authentic matte/satin porcelain look
      for (let p = 0; p < 900; p++) {
        const px = x0 + seededNoise(seed * 2.3 + p * 1.17) * w;
        const py = y0 + seededNoise(seed * 3.1 + p * 2.41) * h;
        const dot = seededNoise(seed + p * 5.7) > 0.8 ? 3 : 2;
        const useLight = seededNoise(seed + p * 7.1) > 0.5;
        ctx.fillStyle = useLight
          ? `rgba(${lightRgb}, 0.10)`
          : `rgba(${darkRgb}, 0.12)`;
        ctx.fillRect(px, py, dot, dot);
      }

      // Subtle inner bevel highlight
      ctx.strokeStyle =
        luminance < 0.4
          ? "rgba(255, 255, 255, 0.10)"
          : "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 5);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  textureCache.set(cacheKey, texture);
  return texture;
}

export function getBacksplashTexture(
  style: BacksplashTextureStyle
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const cacheKey = `backsplash_v3_${style}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey) ?? null;
  }

  const size = 2048;
  const scale = size / 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    textureCache.set(cacheKey, null);
    return null;
  }

  if (style === "MARBLE_GREEN") {
    // Deep emerald green marble base (#23423d) for richer contrast
    ctx.fillStyle = "#23423d";
    ctx.fillRect(0, 0, size, size);

    // Rich mineral clouding
    for (let i = 0; i < 28; i++) {
      const cx = seededNoise(i * 5.3 + 1) * size;
      const cy = seededNoise(i * 8.1 + 2) * size;
      const rad = (120 + seededNoise(i * 3.7) * 300) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      const isDark = i % 2 === 0;
      grad.addColorStop(
        0,
        isDark ? "rgba(14, 30, 27, 0.42)" : "rgba(56, 98, 90, 0.30)"
      );
      grad.addColorStop(1, "rgba(35, 66, 61, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    // Broad soft diagonal white/sage veins
    for (let v = 0; v < 9; v++) {
      const sx = seededNoise(v * 11.7) * size * 0.9 - size * 0.1;
      const sy = seededNoise(v * 6.3 + 3) * size * 0.38;
      drawVeinPath(
        ctx,
        size,
        v * 4.7 + 2,
        "#d8e4e0",
        (4.2 + seededNoise(v * 2.1) * 6.2) * scale,
        0.18 + seededNoise(v * 3.3) * 0.16,
        sx,
        sy,
        0.78,
        0.62,
        44
      );
    }

    // Crisp fine white veins
    for (let v = 0; v < 18; v++) {
      const sx = seededNoise(v * 14.3 + 7) * size;
      const sy = seededNoise(v * 9.7 + 1) * size * 0.65 - 120 * scale;
      drawVeinPath(
        ctx,
        size,
        v * 7.9 + 11,
        "#f1f6f4",
        (1.0 + seededNoise(v * 4.9) * 1.9) * scale,
        0.36 + seededNoise(v * 5.5) * 0.3,
        sx,
        sy,
        0.82,
        0.56,
        48
      );
    }

    // Subtle luxury gold accent veins
    for (let v = 0; v < 9; v++) {
      const sx = seededNoise(v * 17.1 + 4) * size * 0.88;
      const sy = seededNoise(v * 12.9 + 9) * size * 0.54;
      drawVeinPath(
        ctx,
        size,
        v * 9.3 + 23,
        "#d0b278",
        (0.95 + seededNoise(v * 2.7) * 1.55) * scale,
        0.28 + seededNoise(v * 6.1) * 0.22,
        sx,
        sy,
        0.74,
        0.67,
        46
      );
    }
  } else if (style === "MARBLE_WHITE") {
    // Calacatta white base (#f5f6f7)
    ctx.fillStyle = "#f5f6f7";
    ctx.fillRect(0, 0, size, size);

    // Subtle warm-cool mineral clouds
    for (let i = 0; i < 22; i++) {
      const cx = seededNoise(i * 6.1 + 3) * size;
      const cy = seededNoise(i * 4.7 + 8) * size;
      const rad = (140 + seededNoise(i * 2.3) * 270) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      grad.addColorStop(
        0,
        i % 3 === 0 ? "rgba(202, 206, 212, 0.28)" : "rgba(218, 220, 224, 0.22)"
      );
      grad.addColorStop(1, "rgba(245, 246, 247, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    // Soft broad Calacatta gray veins
    for (let v = 0; v < 8; v++) {
      const sx = seededNoise(v * 13.1) * size * 0.72 - 80 * scale;
      const sy = seededNoise(v * 8.9 + 5) * size * 0.55;
      drawVeinPath(
        ctx,
        size,
        v * 5.1 + 4,
        "#adb3bc",
        (4.8 + seededNoise(v * 3.1) * 8.0) * scale,
        0.22 + seededNoise(v * 2.9) * 0.17,
        sx,
        sy,
        0.84,
        0.54,
        44
      );
    }

    // Fine crisp gray secondary veins for micro-contrast
    for (let v = 0; v < 18; v++) {
      const sx = seededNoise(v * 10.7 + 2) * size;
      const sy = seededNoise(v * 7.3 + 6) * size * 0.65 - 80 * scale;
      drawVeinPath(
        ctx,
        size,
        v * 8.3 + 17,
        "#848b95",
        (0.95 + seededNoise(v * 4.1) * 1.9) * scale,
        0.27 + seededNoise(v * 5.3) * 0.24,
        sx,
        sy,
        0.8,
        0.6,
        48
      );
    }

    // Hairline delicate fracture veins
    for (let v = 0; v < 10; v++) {
      const sx = seededNoise(v * 21.3 + 5) * size;
      const sy = seededNoise(v * 15.7 + 3) * size * 0.7;
      drawVeinPath(
        ctx,
        size,
        v * 11.1 + 31,
        "#c5b8a4",
        (0.8 + seededNoise(v * 3.9) * 1.0) * scale,
        0.2 + seededNoise(v * 4.7) * 0.16,
        sx,
        sy,
        0.76,
        0.64,
        46
      );
    }
  } else if (style === "MARBLE_NERO") {
    // Deep Nero Marquina black marble (#181a1e)
    ctx.fillStyle = "#181a1e";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 24; i++) {
      const cx = seededNoise(i * 6.7 + 2) * size;
      const cy = seededNoise(i * 4.3 + 5) * size;
      const rad = (130 + seededNoise(i * 2.9) * 280) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      grad.addColorStop(
        0,
        i % 2 === 0 ? "rgba(42, 46, 52, 0.34)" : "rgba(10, 12, 15, 0.42)"
      );
      grad.addColorStop(1, "rgba(24, 26, 30, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    for (let v = 0; v < 9; v++) {
      const sx = seededNoise(v * 12.1 + 3) * size * 0.9 - size * 0.1;
      const sy = seededNoise(v * 7.5 + 1) * size * 0.5;
      drawVeinPath(
        ctx,
        size,
        v * 5.7 + 8,
        "#d8dce2",
        (2.4 + seededNoise(v * 3.3) * 4.2) * scale,
        0.26 + seededNoise(v * 2.7) * 0.16,
        sx,
        sy,
        0.8,
        0.6,
        46
      );
    }

    for (let v = 0; v < 16; v++) {
      const sx = seededNoise(v * 15.3 + 4) * size;
      const sy = seededNoise(v * 10.9 + 6) * size * 0.65 - 90 * scale;
      drawVeinPath(
        ctx,
        size,
        v * 8.1 + 19,
        "#f4f5f7",
        (0.95 + seededNoise(v * 4.1) * 1.7) * scale,
        0.48 + seededNoise(v * 3.9) * 0.28,
        sx,
        sy,
        0.82,
        0.57,
        48
      );
    }

    for (let v = 0; v < 7; v++) {
      const sx = seededNoise(v * 19.7 + 2) * size * 0.9;
      const sy = seededNoise(v * 13.3 + 7) * size * 0.6;
      drawVeinPath(
        ctx,
        size,
        v * 10.3 + 27,
        "#c9ad72",
        (0.9 + seededNoise(v * 2.3) * 1.2) * scale,
        0.25,
        sx,
        sy,
        0.74,
        0.67,
        46
      );
    }
  } else {
    // Matte gray stone (#5d6166) with richer mineral grain and micro-contrast
    ctx.fillStyle = "#5d6166";
    ctx.fillRect(0, 0, size, size);

    // Subtle organic mineral patches
    for (let i = 0; i < 36; i++) {
      const cx = seededNoise(i * 4.3 + 2) * size;
      const cy = seededNoise(i * 7.1 + 5) * size;
      const rad = (72 + seededNoise(i * 5.9) * 195) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      const isLight = i % 2 === 0;
      grad.addColorStop(
        0,
        isLight ? "rgba(130, 134, 140, 0.26)" : "rgba(62, 66, 72, 0.30)"
      );
      grad.addColorStop(1, "rgba(93, 97, 102, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    // Faint natural limestone veins
    for (let v = 0; v < 8; v++) {
      const sx = seededNoise(v * 9.1 + 1) * size * 0.9 - 60 * scale;
      const sy = seededNoise(v * 12.7 + 4) * size * 0.65;
      drawVeinPath(
        ctx,
        size,
        v * 6.3 + 13,
        "#9ba1a9",
        (1.0 + seededNoise(v * 2.5) * 1.8) * scale,
        0.16 + seededNoise(v * 3.7) * 0.14,
        sx,
        sy,
        0.86,
        0.5,
        44
      );
    }

    // High-density fine speckled stone grain
    for (let p = 0; p < 12000; p++) {
      const px = seededNoise(p * 1.37 + 0.5) * size;
      const py = seededNoise(p * 2.91 + 1.1) * size;
      const r = seededNoise(p * 4.13) > 0.85 ? 3.2 : 1.8;
      const light = seededNoise(p * 7.77) > 0.5;
      ctx.fillStyle = light
        ? "rgba(214, 218, 224, 0.15)"
        : "rgba(38, 41, 46, 0.20)";
      ctx.fillRect(px, py, r, r);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  textureCache.set(cacheKey, texture);
  return texture;
}

function drawWoodGrainInRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  baseRgb: { r: number; g: number; b: number },
  seed: number,
  horizontal: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const shift = Math.round((seededNoise(seed * 1.9) - 0.5) * 26);
  const r = clampByte(baseRgb.r + shift);
  const g = clampByte(baseRgb.g + shift * 0.9);
  const b = clampByte(baseRgb.b + shift * 0.78);
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(x, y, w, h);

  // Subtle plank gradient variation along length
  const grad = horizontal
    ? ctx.createLinearGradient(x, y, x + w, y)
    : ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "rgba(0,0,0,0.06)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.05)");
  grad.addColorStop(1, "rgba(0,0,0,0.07)");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Directional wood grain fibers
  const lines = horizontal ? 26 : 18;
  const span = horizontal ? h : w;
  for (let i = 0; i < lines; i++) {
    const offset = (i / lines) * span + (seededNoise(seed + i * 3.1) - 0.5) * 6;
    const isDark = i % 3 !== 0;
    const alpha = isDark
      ? 0.08 + seededNoise(seed + i * 5.7) * 0.1
      : 0.05 + seededNoise(seed + i * 2.3) * 0.07;
    ctx.strokeStyle = isDark
      ? `rgba(${clampByte(r - 48)}, ${clampByte(g - 38)}, ${clampByte(b - 28)}, ${alpha})`
      : `rgba(${clampByte(r + 36)}, ${clampByte(g + 28)}, ${clampByte(b + 20)}, ${alpha})`;
    ctx.lineWidth = 1.2 + seededNoise(seed + i * 7.3) * 2.2;
    ctx.beginPath();

    const segs = 16;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const wave =
        Math.sin(t * Math.PI * (2 + seededNoise(seed + i) * 2) + seed + i * 0.8) * 3.5;
      const px = horizontal ? x + t * w : x + offset + wave;
      const py = horizontal ? y + offset + wave : y + t * h;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Occasional subtle wood knot
  if (seededNoise(seed * 4.3) > 0.58) {
    const kx = x + (0.2 + seededNoise(seed * 2.7) * 0.6) * w;
    const ky = y + (0.25 + seededNoise(seed * 6.1) * 0.5) * h;
    const krx = horizontal ? 14 + seededNoise(seed) * 10 : 6 + seededNoise(seed) * 5;
    const kry = horizontal ? 6 + seededNoise(seed) * 4 : 14 + seededNoise(seed) * 8;
    const kGrad = ctx.createRadialGradient(kx, ky, 1, kx, ky, Math.max(krx, kry));
    kGrad.addColorStop(0, "rgba(38, 22, 10, 0.34)");
    kGrad.addColorStop(0.55, "rgba(58, 36, 18, 0.14)");
    kGrad.addColorStop(1, "rgba(58, 36, 18, 0)");
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.ellipse(kx, ky, krx, kry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function getFloorStyleTexture(
  floorStyle: FloorStyleId = "AUTO",
  fallbackBaseHex = "#D8D8D5",
  fallbackGroutHex = "#B5B7B4"
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  if (floorStyle === "AUTO") {
    return getPorcelainFloorTexture(fallbackBaseHex, fallbackGroutHex);
  }

  const cacheKey = `floor_style_v1_${floorStyle}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey) ?? null;
  }

  const size = 2048;
  const scale = size / 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    textureCache.set(cacheKey, null);
    return null;
  }

  let repeatX = 4;
  let repeatY = 4;

  if (
    floorStyle === "CERAMIC_LIGHT" ||
    floorStyle === "CERAMIC_CONCRETE" ||
    floorStyle === "CERAMIC_TERRACOTTA"
  ) {
    const cfg =
      floorStyle === "CERAMIC_LIGHT"
        ? { base: "#E2DFD9", grout: "#C2BDB4", tiles: 3, groutW: 8, variation: 12, speck: 1100 }
        : floorStyle === "CERAMIC_CONCRETE"
        ? { base: "#94989A", grout: "#686C6F", tiles: 2, groutW: 7, variation: 16, speck: 2400 }
        : { base: "#B56A4A", grout: "#8A7668", tiles: 4, groutW: 11, variation: 24, speck: 1600 };

    repeatX = floorStyle === "CERAMIC_CONCRETE" ? 4 : 3;
    repeatY = floorStyle === "CERAMIC_CONCRETE" ? 4 : 3;

    ctx.fillStyle = cfg.grout;
    ctx.fillRect(0, 0, size, size);

    const baseRgb = hexToRgb(cfg.base);
    const tileSize = size / cfg.tiles;

    for (let ty = 0; ty < cfg.tiles; ty++) {
      for (let tx = 0; tx < cfg.tiles; tx++) {
        const seed = ty * 29 + tx * 43 + 7;
        const x0 = tx * tileSize + cfg.groutW / 2;
        const y0 = ty * tileSize + cfg.groutW / 2;
        const w = tileSize - cfg.groutW;
        const h = tileSize - cfg.groutW;
        const shift = Math.round((seededNoise(seed) - 0.5) * cfg.variation);
        const r = clampByte(baseRgb.r + shift);
        const g = clampByte(baseRgb.g + shift * 0.92);
        const b = clampByte(baseRgb.b + shift * 0.85);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, w, h);
        ctx.clip();

        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x0, y0, w, h);

        // Cloudy mineral tonal variation
        const lightRgb = `${clampByte(r + 22)}, ${clampByte(g + 20)}, ${clampByte(b + 18)}`;
        const darkRgb = `${clampByte(r - 24)}, ${clampByte(g - 22)}, ${clampByte(b - 20)}`;
        for (let c = 0; c < 12; c++) {
          const cx = x0 + seededNoise(seed + c * 3.7) * w;
          const cy = y0 + seededNoise(seed + c * 6.9) * h;
          const rad = w * (0.2 + seededNoise(seed + c * 2.1) * 0.35);
          const grad = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
          grad.addColorStop(0, `rgba(${c % 2 === 0 ? lightRgb : darkRgb}, ${floorStyle === "CERAMIC_TERRACOTTA" ? 0.2 : 0.14})`);
          grad.addColorStop(1, `rgba(${c % 2 === 0 ? lightRgb : darkRgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.fillRect(x0, y0, w, h);
        }

        // Micro speckles
        for (let p = 0; p < cfg.speck; p++) {
          const px = x0 + seededNoise(seed * 1.9 + p * 1.31) * w;
          const py = y0 + seededNoise(seed * 2.7 + p * 2.17) * h;
          const dot = seededNoise(seed + p * 4.3) > 0.82 ? 3 : 2;
          ctx.fillStyle =
            seededNoise(seed + p * 6.7) > 0.5
              ? `rgba(${lightRgb}, 0.13)`
              : `rgba(${darkRgb}, 0.15)`;
          ctx.fillRect(px, py, dot, dot);
        }

        // Subtle inner edge chamfer
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 3;
        ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
        ctx.restore();
      }
    }
  } else if (
    floorStyle === "MARBLE_CALACATTA" ||
    floorStyle === "MARBLE_NERO" ||
    floorStyle === "MARBLE_CREAM"
  ) {
    repeatX = 3;
    repeatY = 3;

    const mCfg =
      floorStyle === "MARBLE_CALACATTA"
        ? {
            base: "#F3F2EE",
            grout: "#D4D2CC",
            cloudA: "rgba(202, 200, 194, 0.28)",
            cloudB: "rgba(220, 218, 214, 0.22)",
            veinPrimary: "#9BA0A8",
            veinSecondary: "#747A82",
            veinAccent: "#C2A97A",
          }
        : floorStyle === "MARBLE_NERO"
        ? {
            base: "#1B1D21",
            grout: "#101114",
            cloudA: "rgba(44, 47, 54, 0.36)",
            cloudB: "rgba(12, 13, 16, 0.42)",
            veinPrimary: "#DCDFE4",
            veinSecondary: "#F4F5F7",
            veinAccent: "#C6A86E",
          }
        : {
            base: "#E4D5BD",
            grout: "#C5B49A",
            cloudA: "rgba(202, 180, 148, 0.32)",
            cloudB: "rgba(238, 226, 204, 0.28)",
            veinPrimary: "#B69C7B",
            veinSecondary: "#8F7352",
            veinAccent: "#F2E9DA",
          };

    ctx.fillStyle = mCfg.base;
    ctx.fillRect(0, 0, size, size);

    // Organic stone clouding across entire canvas
    for (let i = 0; i < 30; i++) {
      const cx = seededNoise(i * 5.1 + 2) * size;
      const cy = seededNoise(i * 7.7 + 4) * size;
      const rad = (130 + seededNoise(i * 3.3) * 280) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 10 * scale, cx, cy, rad);
      grad.addColorStop(0, i % 2 === 0 ? mCfg.cloudA : mCfg.cloudB);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    // Broad diagonal flowing veins
    for (let v = 0; v < 9; v++) {
      const sx = seededNoise(v * 11.3 + 1) * size * 0.9 - size * 0.1;
      const sy = seededNoise(v * 6.7 + 3) * size * 0.45;
      drawVeinPath(
        ctx,
        size,
        v * 4.9 + 5,
        mCfg.veinPrimary,
        (4.5 + seededNoise(v * 2.5) * 7.5) * scale,
        floorStyle === "MARBLE_NERO" ? 0.22 : 0.24,
        sx,
        sy,
        0.78,
        0.62,
        46
      );
    }

    // Crisp secondary organic veins
    for (let v = 0; v < 18; v++) {
      const sx = seededNoise(v * 13.7 + 6) * size;
      const sy = seededNoise(v * 8.9 + 2) * size * 0.7 - 80 * scale;
      drawVeinPath(
        ctx,
        size,
        v * 7.3 + 13,
        mCfg.veinSecondary,
        (1.0 + seededNoise(v * 3.7) * 2.0) * scale,
        floorStyle === "MARBLE_NERO" ? 0.46 : 0.3,
        sx,
        sy,
        0.82,
        0.57,
        50
      );
    }

    // Subtle accent fracture veins
    for (let v = 0; v < 8; v++) {
      const sx = seededNoise(v * 17.9 + 4) * size * 0.9;
      const sy = seededNoise(v * 11.1 + 8) * size * 0.6;
      drawVeinPath(
        ctx,
        size,
        v * 9.7 + 21,
        mCfg.veinAccent,
        (0.9 + seededNoise(v * 2.9) * 1.4) * scale,
        0.26,
        sx,
        sy,
        0.72,
        0.69,
        46
      );
    }

    // Crisp thin 2×2 slab joints
    ctx.strokeStyle = mCfg.grout;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  } else if (floorStyle === "WOOD_OAK_PLANK" || floorStyle === "WOOD_WALNUT_PLANK") {
    repeatX = 3;
    repeatY = 3;

    const baseRgb = hexToRgb(floorStyle === "WOOD_OAK_PLANK" ? "#B88E5E" : "#6B472E");
    const seamColor = floorStyle === "WOOD_OAK_PLANK" ? "#5C4026" : "#2D1C11";
    ctx.fillStyle = seamColor;
    ctx.fillRect(0, 0, size, size);

    const rows = 10;
    const rowH = size / rows;
    const seam = 4;

    for (let r = 0; r < rows; r++) {
      const offset = Math.round(seededNoise(r * 13.7 + 3) * (size * 0.65));
      const plankW = size / 2;
      const y = r * rowH + seam / 2;
      const h = rowH - seam;

      for (let col = -1; col <= 2; col++) {
        const x = col * plankW + offset + seam / 2;
        const w = plankW - seam;
        drawWoodGrainInRect(ctx, x, y, w, h, baseRgb, r * 31 + col * 17 + 9, true);
      }

      // Draw crisp horizontal groove
      ctx.fillStyle = seamColor;
      ctx.fillRect(0, r * rowH, size, seam);
    }
  } else {
    // WOOD_HERRINGBONE
    repeatX = 3;
    repeatY = 3;

    const baseRgb = hexToRgb("#9E7247");
    const seamColor = "#4B331E";
    ctx.fillStyle = seamColor;
    ctx.fillRect(0, 0, size, size);

    const tileW = size / 8; // 256px
    const tileL = tileW * 2; // 512px
    const seam = 4;

    // Seamless staggered 90-degree parquet grid rotated in feeling or classic straight herringbone
    const gridStep = tileW;
    for (let gy = -2; gy < 12; gy++) {
      for (let gx = -2; gx < 12; gx++) {
        const diag = (gx + gy) % 2;
        const seed = (gx + 10) * 41 + (gy + 10) * 23;
        if (diag === 0) {
          // Horizontal block
          const x = gx * gridStep + seam / 2;
          const y = gy * gridStep + seam / 2;
          drawWoodGrainInRect(
            ctx,
            x,
            y,
            tileL - seam,
            tileW - seam,
            baseRgb,
            seed,
            true
          );
        } else {
          // Vertical block
          const x = gx * gridStep + seam / 2;
          const y = gy * gridStep + seam / 2;
          drawWoodGrainInRect(
            ctx,
            x,
            y,
            tileW - seam,
            tileL - seam,
            baseRgb,
            seed + 101,
            false
          );
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  textureCache.set(cacheKey, texture);
  return texture;
}

export function getCountertopTexture(
  styleId: CountertopStyle
): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || styleId === "NONE") return null;

  const cacheKey = `countertop_v1_${styleId}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey) ?? null;
  }

  // Reuse slab marble/stone textures for matching styles
  if (styleId === "MARBLE_CALACATTA") {
    const t = getBacksplashTexture("MARBLE_WHITE");
    textureCache.set(cacheKey, t);
    return t;
  }
  if (styleId === "MARBLE_NERO") {
    const t = getBacksplashTexture("MARBLE_NERO");
    textureCache.set(cacheKey, t);
    return t;
  }
  if (styleId === "MARBLE_GREEN") {
    const t = getBacksplashTexture("MARBLE_GREEN");
    textureCache.set(cacheKey, t);
    return t;
  }
  if (styleId === "STONE_MATTE") {
    const t = getBacksplashTexture("STONE_GREY");
    textureCache.set(cacheKey, t);
    return t;
  }

  const size = 2048;
  const scale = size / 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    textureCache.set(cacheKey, null);
    return null;
  }

  if (styleId === "QUARTZ_WHITE") {
    ctx.fillStyle = "#f4f4f2";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      const cx = seededNoise(i * 5.9 + 1) * size;
      const cy = seededNoise(i * 7.3 + 4) * size;
      const rad = (130 + seededNoise(i * 3.1) * 260) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      grad.addColorStop(0, "rgba(222, 224, 228, 0.2)");
      grad.addColorStop(1, "rgba(244, 244, 242, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    for (let p = 0; p < 7000; p++) {
      const px = seededNoise(p * 1.91 + 0.3) * size;
      const py = seededNoise(p * 3.13 + 0.9) * size;
      const dot = seededNoise(p * 5.27) > 0.88 ? 2.6 : 1.5;
      const light = seededNoise(p * 6.41) > 0.45;
      ctx.fillStyle = light
        ? "rgba(255, 255, 255, 0.35)"
        : "rgba(182, 185, 190, 0.16)";
      ctx.fillRect(px, py, dot, dot);
    }
  } else if (styleId === "MARBLE_CREAM") {
    ctx.fillStyle = "#e6d8c2";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 26; i++) {
      const cx = seededNoise(i * 4.7 + 2) * size;
      const cy = seededNoise(i * 8.3 + 6) * size;
      const rad = (140 + seededNoise(i * 2.7) * 280) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 10 * scale, cx, cy, rad);
      grad.addColorStop(
        0,
        i % 2 === 0
          ? "rgba(202, 180, 148, 0.30)"
          : "rgba(242, 234, 220, 0.28)"
      );
      grad.addColorStop(1, "rgba(230, 216, 194, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    for (let v = 0; v < 9; v++) {
      const sx = seededNoise(v * 11.7 + 2) * size * 0.85 - size * 0.08;
      const sy = seededNoise(v * 6.9 + 4) * size * 0.48;
      drawVeinPath(
        ctx,
        size,
        v * 5.3 + 6,
        "#b69c7b",
        (4.0 + seededNoise(v * 2.9) * 6.5) * scale,
        0.22,
        sx,
        sy,
        0.8,
        0.6,
        46
      );
    }

    for (let v = 0; v < 16; v++) {
      const sx = seededNoise(v * 14.9 + 3) * size;
      const sy = seededNoise(v * 9.3 + 5) * size * 0.65 - 60 * scale;
      drawVeinPath(
        ctx,
        size,
        v * 7.7 + 15,
        "#f7f1e6",
        (1.0 + seededNoise(v * 3.5) * 1.9) * scale,
        0.34,
        sx,
        sy,
        0.82,
        0.57,
        48
      );
    }
  } else if (styleId === "GRANITE_GREY") {
    ctx.fillStyle = "#7e8287";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 30; i++) {
      const cx = seededNoise(i * 5.1 + 1) * size;
      const cy = seededNoise(i * 6.7 + 3) * size;
      const rad = (80 + seededNoise(i * 4.1) * 180) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 8 * scale, cx, cy, rad);
      grad.addColorStop(
        0,
        i % 2 === 0 ? "rgba(160, 164, 170, 0.24)" : "rgba(68, 72, 78, 0.26)"
      );
      grad.addColorStop(1, "rgba(126, 130, 135, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    for (let p = 0; p < 24000; p++) {
      const px = seededNoise(p * 1.63 + 0.7) * size;
      const py = seededNoise(p * 2.87 + 1.3) * size;
      const r = seededNoise(p * 4.51) > 0.78 ? 4.2 : 2.2;
      const pick = seededNoise(p * 7.19);
      if (pick < 0.34) {
        ctx.fillStyle = "rgba(32, 35, 40, 0.55)";
      } else if (pick < 0.66) {
        ctx.fillStyle = "rgba(232, 234, 236, 0.48)";
      } else {
        ctx.fillStyle = "rgba(104, 108, 114, 0.44)";
      }
      ctx.fillRect(px, py, r, r);
    }
  } else if (styleId === "WOOD_OAK" || styleId === "WOOD_WALNUT") {
    const baseRgb = hexToRgb(styleId === "WOOD_OAK" ? "#BA9060" : "#66432B");
    const seamColor = styleId === "WOOD_OAK" ? "#7C5B38" : "#382214";
    ctx.fillStyle = seamColor;
    ctx.fillRect(0, 0, size, size);

    const strips = 6;
    const stripH = size / strips;
    for (let r = 0; r < strips; r++) {
      drawWoodGrainInRect(
        ctx,
        0,
        r * stripH + 1,
        size,
        stripH - 2,
        baseRgb,
        r * 37 + (styleId === "WOOD_OAK" ? 11 : 53),
        true
      );
    }
  } else {
    // MATTE_BLACK subtle velvety matte finish
    ctx.fillStyle = "#1e2023";
    ctx.fillRect(0, 0, size, size);

    for (let p = 0; p < 8000; p++) {
      const px = seededNoise(p * 1.49 + 0.4) * size;
      const py = seededNoise(p * 2.71 + 0.8) * size;
      const light = seededNoise(p * 5.83) > 0.5;
      ctx.fillStyle = light
        ? "rgba(56, 60, 66, 0.14)"
        : "rgba(14, 15, 18, 0.18)";
      ctx.fillRect(px, py, 2.2, 2.2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  textureCache.set(cacheKey, texture);
  return texture;
}
