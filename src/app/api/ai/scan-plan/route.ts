import { NextResponse } from "next/server";
import type {
  CarpentryModule,
  SectionFunction,
  SpaceType,
} from "@/verticals/carpentry/schemas/scene.schema";

interface AiDetectedModule {
  label: string;
  zone: "LOWER" | "UPPER" | "TALL";
  width_mm: number;
  height_mm: number | null;
  depth_mm: number | null;
  function: SectionFunction;
  drawer_count?: number | null;
  shelf_count?: number | null;
  hanging_rods?: number[] | null;
  internal_drawers?: number | null;
  confidence: number;
}

interface AiScanResponse {
  input_type: string;
  space_type?: SpaceType;
  detected_unit: string;
  total_width_detected_mm: number | null;
  notes: string;
  modules: AiDetectedModule[];
}


async function fetchGeminiWithFallback(url: string, init: RequestInit): Promise<Response> {
  const match = url.match(/\/models\/([^:]+):generateContent/);
  const primaryModel = match?.[1] ?? "gemini-2.5-flash";
  const models = Array.from(
    new Set([primaryModel, "gemini-2.5-flash", "gemini-2.5-flash-lite"])
  );

  let lastRes: Response | null = null;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const candidateUrl = match
      ? url.replace(/\/models\/[^:]+:generateContent/, `/models/${model}:generateContent`)
      : url;

    const res = await fetch(candidateUrl, init);
    if (res.ok) return res;

    lastRes = res;
    const retryable = res.status === 503 || res.status === 429 || res.status === 404;
    if (!retryable) return res;

    if (i < models.length - 1) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }

  return lastRes!;
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Falta GEMINI_API_KEY en tu archivo .env.local" },
      { status: 500 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("image");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No se recibió ninguna imagen" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const base64Data = Buffer.from(bytes).toString("base64");
  const mimeType = file.type || "image/jpeg";

  const systemPrompt = `Eres un ingeniero de carpintería a medida. Analiza esta imagen (puede ser un boceto a mano, un alzado lineal, una planta 2D CAD o una foto de pantalla 3D/SketchUp).
Reglas estrictas:
1. Ignora barras de WhatsApp, bordes de pantalla o menús de programas.
2. Convierte TODAS las medidas a milímetros (mm). Ejemplo: "80 cm" -> 800, "1.48 m" -> 1480, "3,16 m" -> 3160.
3. No inventes medidas: si la altura o profundidad no está escrita, devuelve null en height_mm o depth_mm.
4. Detecta el tipo de espacio (space_type): KITCHEN, BATHROOM, CLOSET, ENTERTAINMENT o OFFICE.
   - Si detectas columnas altas (>= 1800 mm), percheros/barras para colgar ropa o anotaciones de closet/vestidor, establece space_type: "CLOSET" y usa módulos de altura completa (zone: "TALL").
5. Extrae los módulos ordenados de izquierda a derecha, indicando si son LOWER (bajos), UPPER (aéreos) o TALL (columnas altas de piso a techo).
6. Clasifica cada módulo en: DOORS_WITH_SHELVES, SLIDING_DOORS, DRAWERS, OPEN_SHELVES, APPLIANCE_SPACE o FILLER_STRIP.
7. Regla de percheros para closets: traduce las barras horizontales cortas bajo entrepaños a hanging_rods (porcentajes 10..95 desde la base del módulo; ej. [82] para 1 tubo alto, [84, 44] para 2 tubos).
8. REGLA CRÍTICA: NUNCA asignes function: "DRAWERS" a un módulo de más de 1200 mm de alto (evita gavetas gigantes). Si una columna de closet tiene entrepaños + 2 o 3 gavetas pequeñas abajo, usa function: "OPEN_SHELVES" (o "DOORS_WITH_SHELVES" / "SLIDING_DOORS") con shelf_count y internal_drawers: 2 (o 3).
9. Asigna un nivel de confianza (confidence) entre 0.0 y 1.0 a cada módulo según qué tan legible sea la imagen.`;

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

  const geminiRes = await fetchGeminiWithFallback(geminiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: systemPrompt },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            input_type: { type: "STRING" },
            space_type: {
              type: "STRING",
              enum: ["KITCHEN", "BATHROOM", "CLOSET", "ENTERTAINMENT", "OFFICE"],
            },
            detected_unit: { type: "STRING" },
            total_width_detected_mm: { type: "NUMBER", nullable: true },
            notes: { type: "STRING" },
            modules: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  label: { type: "STRING" },
                  zone: { type: "STRING", enum: ["LOWER", "UPPER", "TALL"] },
                  width_mm: { type: "NUMBER" },
                  height_mm: { type: "NUMBER", nullable: true },
                  depth_mm: { type: "NUMBER", nullable: true },
                  function: {
                    type: "STRING",
                    enum: [
                      "DOORS_WITH_SHELVES",
                      "SLIDING_DOORS",
                      "DRAWERS",
                      "OPEN_SHELVES",
                      "APPLIANCE_SPACE",
                      "FILLER_STRIP",
                    ],
                  },
                  drawer_count: { type: "INTEGER", nullable: true },
                  shelf_count: { type: "INTEGER", nullable: true },
                  internal_drawers: { type: "INTEGER", nullable: true },
                  hanging_rods: {
                    type: "ARRAY",
                    nullable: true,
                    items: { type: "NUMBER" },
                  },
                  confidence: { type: "NUMBER" },
                },
                required: ["label", "zone", "width_mm", "function", "confidence"],
              },
            },
          },
          required: ["input_type", "detected_unit", "modules", "notes"],
        },
      },
    }),
  });

  if (!geminiRes.ok) {
    const errText = await geminiRes.text();
    return NextResponse.json(
      { error: `Error de Gemini API (${geminiRes.status}): ${errText.slice(0, 200)}` },
      { status: 500 }
    );
  }

  const raw = await geminiRes.json();
  const jsonText: string | undefined =
    raw?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!jsonText) {
    return NextResponse.json(
      { error: "La IA no devolvió una respuesta estructurada válida" },
      { status: 500 }
    );
  }

  const parsed = JSON.parse(jsonText) as AiScanResponse;

  // Posicionar módulos detectados de izquierda a derecha y rellenar medidas estándar faltantes
  let cursorLowerX = 0;
  let cursorUpperX = 0;
  const confidenceMap: Record<string, number> = {};

  const sceneModules: CarpentryModule[] = (parsed.modules ?? []).map((m, idx) => {
    const isUpper = m.zone === "UPPER";
    const isTall =
      m.zone === "TALL" ||
      (m.height_mm !== null && m.height_mm >= 1800) ||
      parsed.space_type === "CLOSET" && m.zone !== "UPPER";
    const zone: "LOWER" | "UPPER" | "TALL" = isUpper ? "UPPER" : isTall ? "TALL" : "LOWER";
    const width = Math.max(50, Math.round(m.width_mm || (isTall ? 900 : 600)));
    const height = Math.round(
      m.height_mm ?? (isTall ? 2200 : isUpper ? 700 : 720)
    );
    const depth = Math.round(
      m.depth_mm ?? (isTall ? 600 : isUpper ? 340 : 580)
    );

    const posX = isUpper ? cursorUpperX : cursorLowerX;
    if (isUpper) cursorUpperX += width;
    else cursorLowerX += width;

    // Si faltó alto o profundidad, bajar confianza para que el semáforo avise en amarillo
    const adjustedConfidence =
      m.height_mm === null || m.depth_mm === null
        ? Math.min(m.confidence, 0.75)
        : m.confidence;

    const id = `ia_${zone.toLowerCase()}_${idx + 1}`;
    confidenceMap[id] = Number(adjustedConfidence.toFixed(2));

    let fn: SectionFunction = m.function;
    let internalDrawers = Math.max(0, Math.min(4, Math.round(m.internal_drawers ?? 0)));
    if (fn === "DRAWERS" && depth < 350) {
      fn = "DOORS_WITH_SHELVES";
    }
    // Regla crítica: nunca asignar DRAWERS a módulos > 1200 mm (evita gavetas gigantes)
    if (fn === "DRAWERS" && height > 1200) {
      fn = "OPEN_SHELVES";
      internalDrawers = Math.max(
        1,
        Math.min(4, Math.round(m.drawer_count ?? m.internal_drawers ?? 2))
      );
    }

    const doorCount: 1 | 2 | 3 =
      fn === "SLIDING_DOORS"
        ? width >= 1800
          ? 3
          : 2
        : width <= 600
        ? 1
        : 2;
    const shelfCount = Math.max(
      0,
      Math.min(8, Math.round(m.shelf_count ?? (fn === "OPEN_SHELVES" ? 2 : 1)))
    );
    const hangingRods = Array.isArray(m.hanging_rods)
      ? m.hanging_rods
          .filter((r) => Number.isFinite(r))
          .map((r) => Math.max(10, Math.min(95, Math.round(r))))
      : [];
    const shelfPositions =
      shelfCount > 0 && (fn === "OPEN_SHELVES" || fn === "DOORS_WITH_SHELVES" || fn === "SLIDING_DOORS")
        ? Array.from({ length: shelfCount }, (_, i) =>
            Math.round(((i + 1) * 100) / (shelfCount + 1))
          )
        : undefined;

    return {
      id,
      wall_id: "w_back",
      zone,
      position: { x: posX, y: isUpper ? 1450 : 100, z: 0 },
      dimensions: { width, height, depth },
      overrides: null,
      led_strips: [],
      hanging_rods: hangingRods,
      ...(fn === "DOORS_WITH_SHELVES" || fn === "SLIDING_DOORS"
        ? { door_count: doorCount }
        : {}),
      ...(internalDrawers > 0 ? { internal_drawers: internalDrawers } : {}),
      ...(shelfPositions ? { shelf_positions: shelfPositions } : {}),
      sections: [
        {
          id: `sec_ia_${idx + 1}`,
          bounds: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 100 },
          function: fn,
          config:
            fn === "DRAWERS"
              ? {
                  count: m.drawer_count ?? 3,
                  slide_type: "AUTO_FROM_QUALITY_TIER",
                }
              : fn === "DOORS_WITH_SHELVES"
              ? {
                  door_count: doorCount > 2 ? 2 : doorCount,
                  hinge_side: doorCount >= 2 ? "BOTH" : "LEFT",
                  shelf_count: shelfCount,
                  hinge_type: "AUTO_FROM_QUALITY_TIER",
                }
              : fn === "SLIDING_DOORS"
              ? { shelf_count: shelfCount }
              : fn === "OPEN_SHELVES"
              ? { shelf_count: shelfCount }
              : { appliance: m.label },
        },
      ],
    };
  });

  // Validador matemático: suma de módulos bajos vs cota total detectada
  const maxSpan = Math.max(cursorLowerX, cursorUpperX, 1200);
  const totalDetected = parsed.total_width_detected_mm
    ? Math.round(parsed.total_width_detected_mm)
    : null;
  const mathCheckPassed =
    totalDetected === null || Math.abs(cursorLowerX - totalDetected) <= 50;

  return NextResponse.json({
    inputType: parsed.input_type,
    spaceType: parsed.space_type ?? "KITCHEN",
    detectedUnit: parsed.detected_unit,
    totalWidthDetectedMm: totalDetected,
    sumLowerMm: cursorLowerX,
    wallLengthMm: totalDetected ? Math.max(totalDetected, maxSpan) : maxSpan,
    mathCheckPassed,
    notes: parsed.notes,
    modules: sceneModules,
    confidenceMap,
    rawLabels: (parsed.modules ?? []).map((m, idx) => ({
      id: `ia_${m.zone.toLowerCase()}_${idx + 1}`,
      label: m.label,
      confidence: confidenceMap[`ia_${m.zone.toLowerCase()}_${idx + 1}`] ?? 0.7,
    })),
  });
}
