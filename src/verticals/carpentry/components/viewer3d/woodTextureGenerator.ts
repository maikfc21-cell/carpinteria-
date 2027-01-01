import * as THREE from "three";
import { findFormicaSwatchById } from "@/verticals/carpentry/catalog/visualCatalog";

const textureCache = new Map<string, THREE.CanvasTexture | null>();

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function getWoodCanvasTexture(
  swatchId: string,
  orientation: "VERTICAL" | "HORIZONTAL" = "VERTICAL"
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const cacheKey = `${swatchId}::${orientation}::v3`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey) ?? null;
  }

  const swatch = findFormicaSwatchById(swatchId);
  if (!swatch || !swatch.grainHex) {
    textureCache.set(cacheKey, null);
    return null;
  }

  const size = 1024;
  const scale = size / 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    textureCache.set(cacheKey, null);
    return null;
  }

  // Base wood fill
  ctx.fillStyle = swatch.hex;
  ctx.fillRect(0, 0, size, size);

  const isPine = swatch.category === "WOOD_PINE";
  const intensity = swatch.grainIntensity ?? 0.55;
  const grainHex = swatch.grainHex;

  // Draw grain vertically on an offscreen coordinate system; rotate canvas if horizontal
  ctx.save();
  if (orientation === "HORIZONTAL") {
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-size / 2, -size / 2);
  }

  // Broad tonal bands
  const bandCount = isPine ? 12 : 16;
  for (let b = 0; b < bandCount; b++) {
    const xBase = (b / bandCount) * size;
    const bandW = size / bandCount;
    const alpha = (0.06 + seededNoise(b * 3.1) * 0.12) * intensity;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = alpha;
    ctx.fillRect(xBase, 0, bandW * (0.45 + seededNoise(b * 7.3) * 0.35), size);
  }

  // Primary wavy grain lines
  const lineCount = isPine ? 54 : 96;
  for (let i = 0; i < lineCount; i++) {
    const baseX = (i / lineCount) * size + (seededNoise(i * 1.7) - 0.5) * 12 * scale;
    const amp =
      (isPine ? 7.0 + seededNoise(i * 2.9) * 13.0 : 2.0 + seededNoise(i * 2.9) * 4.4) *
      scale;
    const freq = isPine
      ? ((Math.PI * 2) / size) * (1 + Math.floor(seededNoise(i * 5.1) * 2))
      : ((Math.PI * 2) / size) * 2;
    const phase = seededNoise(i * 11.3) * Math.PI * 2;

    ctx.beginPath();
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha =
      (isPine
        ? 0.25 + seededNoise(i * 4.3) * 0.42
        : 0.14 + seededNoise(i * 4.3) * 0.28) * intensity;
    ctx.lineWidth =
      (isPine ? 1.8 + seededNoise(i * 6.1) * 3.2 : 1.0 + seededNoise(i * 6.1) * 1.5) *
      scale;

    for (let y = 0; y <= size; y += 6) {
      const wave =
        Math.sin(y * freq + phase) * amp +
        (isPine ? Math.sin(y * freq * 2.3 + phase * 1.4) * (amp * 0.32) : 0);
      const px = baseX + wave;
      if (y === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  // Subtle cathedral rings & small knots for Pine; fine open pores for Oak
  if (isPine) {
    for (let k = 0; k < 2; k++) {
      const kx = (96 + seededNoise(k * 19.7 + 1) * (512 - 192)) * scale;
      const ky = (104 + seededNoise(k * 23.3 + 2) * (512 - 208)) * scale;
      for (let r = 1; r <= 4; r++) {
        ctx.beginPath();
        ctx.strokeStyle = grainHex;
        ctx.globalAlpha = (0.38 - r * 0.06) * intensity;
        ctx.lineWidth = (r === 1 ? 2.6 : 1.5) * scale;
        ctx.ellipse(kx, ky, r * 7.6 * scale, r * 22 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = grainHex;
    for (let p = 0; p < 460; p++) {
      const px = seededNoise(p * 3.7) * size;
      const py = seededNoise(p * 9.1) * size;
      const ph = (8 + seededNoise(p * 13.7) * 20) * scale;
      ctx.globalAlpha = (0.1 + seededNoise(p * 2.1) * 0.14) * intensity;
      ctx.fillRect(px, py, 2.2, ph);
    }
  }

  ctx.restore();
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  textureCache.set(cacheKey, texture);
  return texture;
}
