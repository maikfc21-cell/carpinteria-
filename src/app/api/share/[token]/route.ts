import { NextResponse } from "next/server";
import { createAdminClient } from "@/core/supabase/admin";
import { SceneMasterSchema } from "@/verticals/carpentry/schemas/scene.schema";
import {
  calculateServerQuote,
  findProjectByShareToken,
} from "@/verticals/carpentry/engine/serverQuote";

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const trimmedToken = token?.trim();
  if (!trimmedToken) {
    return NextResponse.json({ error: "Token inválido" }, { status: 400 });
  }

  const admin = createAdminClient();
  const found = await findProjectByShareToken(admin, trimmedToken);

  if (!found) {
    return NextResponse.json({ error: "Propuesta no encontrada" }, { status: 404 });
  }

  const parsed = SceneMasterSchema.safeParse(found.version.scene_json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Escena inválida" }, { status: 500 });
  }

  const isLocked = Boolean(found.version.is_locked);
  const url = new URL(req.url);
  const tierParam = url.searchParams.get("tier");
  const requestedTier: "STANDARD" | "PREMIUM" | null =
    tierParam === "STANDARD" || tierParam === "PREMIUM" ? tierParam : null;

  const sceneForQuote =
    requestedTier && !isLocked && parsed.data.layers.carpentry
      ? {
          ...parsed.data,
          layers: {
            ...parsed.data.layers,
            carpentry: {
              ...parsed.data.layers.carpentry,
              global_config: {
                ...parsed.data.layers.carpentry.global_config,
                quality_tier: requestedTier,
              },
            },
          },
        }
      : parsed.data;

  const quote = await calculateServerQuote({
    admin,
    tenantId: found.project.owner_tenant_id,
    scene: sceneForQuote,
  });

  // CAJA NEGRA: nunca exponer internal_cost, márgenes ni catalog_items
  return NextResponse.json({
    projectId: found.project.id,
    clientName: found.project.client_name,
    spaceName: found.space.name,
    status: found.project.status,
    shareToken: found.project.share_token,
    versionNumber: found.version.version_number,
    isLocked,
    approvedAt: found.version.approved_at ?? null,
    approvedByName: found.version.approved_by_name ?? null,
    scene: sceneForQuote,
    publicTotalUsd: quote.publicTotalUsd,
    extrasBreakdown: quote.extrasBreakdown,
  });
}
