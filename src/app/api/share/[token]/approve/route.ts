import { NextResponse } from "next/server";
import { createAdminClient } from "@/core/supabase/admin";
import { findProjectByShareToken } from "@/verticals/carpentry/engine/serverQuote";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const trimmedToken = token?.trim();
  if (!trimmedToken) {
    return NextResponse.json({ error: "Token inválido" }, { status: 400 });
  }

  let body: { approvedByName?: unknown } = {};
  try {
    body = (await req.json()) as { approvedByName?: unknown };
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const admin = createAdminClient();
  const found = await findProjectByShareToken(admin, trimmedToken);

  if (!found) {
    return NextResponse.json({ error: "Propuesta no encontrada" }, { status: 404 });
  }

  if (found.version.is_locked) {
    return NextResponse.json({
      ok: true,
      isLocked: true,
      approvedAt: found.version.approved_at ?? null,
      approvedByName: found.version.approved_by_name ?? null,
    });
  }

  const approvedByName =
    typeof body.approvedByName === "string" ? body.approvedByName.trim() : "";

  if (!approvedByName) {
    return NextResponse.json(
      { error: "Ingresa tu nombre completo para aprobar el diseño" },
      { status: 400 }
    );
  }

  const approvedAt = new Date().toISOString();

  const { error: vErr } = await admin
    .from("space_versions")
    .update({
      is_locked: true,
      approved_at: approvedAt,
      approved_by_name: approvedByName,
    })
    .eq("id", found.version.id);

  if (vErr) {
    return NextResponse.json(
      { error: "No se pudo bloquear la versión del diseño" },
      { status: 500 }
    );
  }

  const { error: pErr } = await admin
    .from("projects")
    .update({ status: "APPROVED" })
    .eq("id", found.project.id);

  if (pErr) {
    return NextResponse.json(
      { error: "No se pudo actualizar el estado del proyecto" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    isLocked: true,
    approvedAt,
    approvedByName,
  });
}
