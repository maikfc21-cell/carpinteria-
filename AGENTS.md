# AGENTS.md — Suite de Carpintería Paramétrica (DPB Studio)

## Stack y Entorno
- Next.js 16 (App Router + Turbopack), TypeScript, Tailwind CSS v4 (`@tailwindcss/turbopack` en `next.config.ts`; NO crear `postcss.config.*`).
- Estado: Zustand | Validación: Zod v2 | 2D: `react-konva` | 3D: `@react-three/fiber` + `@react-three/drei`.
- Backend/BD: Supabase PostgreSQL (multi-tenant, columna `catalog_items.internal_cost`) | IA: Gemini API con fallback automático.

## Mapa de Archivos Clave (no hagas búsquedas globales si el archivo está aquí)
- `src/verticals/carpentry/schemas/scene.schema.ts`: Contrato único `SceneMaster` v2 (`led_strips`, `shelf_positions`, `plinth`).
- `src/store/useSceneStore.ts`: Store Zustand sincronizado directo sobre `scene.layers.carpentry` (mm internos, `cm/mm` en UI).
- `src/app/page.tsx`: Workspace principal (Editor 2D, Visor 3D, Inspector, Presupuesto, PDF/CSV, Guardar en Supabase).
- `src/verticals/carpentry/components/editor2d/CarpentryEditor2D.tsx`: Lienzo 2D Konva (snapping magnético + atajos de teclado).
- `src/verticals/carpentry/components/viewer3d/CarpentryViewer3D.tsx`: Visor 3D (cajas huecas, puertas, entrepaños, LED multicara, rodapié).
- `src/verticals/carpentry/components/modals/Viewer3DModal.tsx`: Modal 3D en `createPortal` (pestañas Entrepaños, LED y Rodapié).
- `src/app/api/quote/calculate/route.ts` y `src/verticals/carpentry/engine/extrasPricing.ts`: Motor financiero Caja Negra (precios desde Supabase `catalog_items`).
- `src/app/api/ai/scan-plan/route.ts`: Escáner de planos IA con fallback (`gemini-2.5-flash` / `flash-lite`).
- `src/verticals/carpentry/engine/pdfQuote.ts` y `cutlist.ts`: Exportación PDF comercial y CSV de despiece.

## Reglas Estrictas de Ingeniería
1. **Caja Negra:** Nunca expongas `internal_cost` ni márgenes al cliente, ni sumes extras dos veces en el frontend (`publicTotalUsd` ya viene consolidado del servidor).
2. **Fuente Única de Verdad:** Todo cambio paramétrico escribe en `scene.layers.carpentry` validado por `scene.schema.ts`.
3. **Cero Regresiones:** No borres funciones existentes ni cambies contratos de Supabase/PDF/CSV sin indicación explícita.
4. **Estilos:** Usa exclusivamente clases de Tailwind CSS (evita `style={{...}}` salvo requisitos estrictos de Three.js/Konva).

## Protocolo de Eficiencia (Ahorro de Tokens)
- Lee únicamente los archivos mencionados en el prompt del usuario.
- No ejecutes `pnpm build` (falla sin red por Google Fonts) ni comandos con logs largos; valida solo con `pnpm exec tsc --noEmit`.
- Responde con un resumen máximo de 8 líneas al terminar.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
