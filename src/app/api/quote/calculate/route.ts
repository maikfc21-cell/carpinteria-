import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";
import { SceneMasterSchema } from "@/verticals/carpentry/schemas/scene.schema";
import {
  calculateServerQuote,
  findProjectByShareToken,
} from "@/verticals/carpentry/engine/serverQuote";

export async function POST(req: Request) {
  const body = await req.json();
  const admin = createAdminClient();

  // Flujo de vista previa pública segura por shareToken (sin exponer costos internos ni cotizar escenas arbitrarias)
  if (typeof body.shareToken === "string" && body.shareToken.trim().length > 0) {
    const found = await findProjectByShareToken(admin, body.shareToken.trim());
    if (!found) {
      return NextResponse.json({ error: "Enlace compartido no encontrado" }, { status: 404 });
    }

    const parsedShared = SceneMasterSchema.safeParse(found.version.scene_json);
    if (!parsedShared.success) {
      return NextResponse.json({ error: "Escena del proyecto inválida" }, { status: 400 });
    }

    const isLocked = Boolean(found.version.is_locked);
    const requestedTier: "STANDARD" | "PREMIUM" | null =
      body.qualityTier === "STANDARD" || body.qualityTier === "PREMIUM"
        ? body.qualityTier
        : null;

    const sceneForQuote =
      requestedTier && !isLocked && parsedShared.data.layers.carpentry
        ? {
            ...parsedShared.data,
            layers: {
              ...parsedShared.data.layers,
              carpentry: {
                ...parsedShared.data.layers.carpentry,
                global_config: {
                  ...parsedShared.data.layers.carpentry.global_config,
                  quality_tier: requestedTier,
                },
              },
            },
          }
        : parsedShared.data;

    const quote = await calculateServerQuote({
      admin,
      tenantId: found.project.owner_tenant_id,
      scene: sceneForQuote,
    });

    return NextResponse.json({
      publicTotalUsd: quote.publicTotalUsd,
      totalPriceUsd: quote.totalPriceUsd,
      basePriceUsd: quote.basePriceUsd,
      extrasBreakdown: quote.extrasBreakdown,
      qualityTier: quote.qualityTier,
    });
  }

  const parsed = SceneMasterSchema.safeParse(body.scene);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "JSON Maestro inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Inicia sesión para cotizar" }, { status: 401 });
  }

  const { data: membership } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: "Sin taller asignado" }, { status: 403 });
  }

  const quote = await calculateServerQuote({
    admin,
    tenantId: membership.tenant_id,
    scene: parsed.data,
  });

  // CAJA NEGRA: solo devuelve el precio público consolidado y desglose sin costos internos ni margen
  return NextResponse.json(quote);
}
