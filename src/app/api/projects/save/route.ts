import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";
import { SceneMasterSchema } from "@/verticals/carpentry/schemas/scene.schema";

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = SceneMasterSchema.safeParse(body.scene);
  const clientName = String(body.clientName || "Cliente Piloto");

  if (!parsed.success) {
    return NextResponse.json({ error: "Escena inválida" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: membership } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: "Sin taller asignado" }, { status: 403 });
  }

  const { data: project, error: pErr } = await admin
    .from("projects")
    .insert({
      owner_tenant_id: membership.tenant_id,
      client_name: clientName,
      status: "DRAFT",
    })
    .select("id")
    .single();

  if (pErr || !project) {
    return NextResponse.json({ error: pErr?.message ?? "Error guardando proyecto" }, { status: 500 });
  }

  const { data: space } = await admin
    .from("spaces")
    .insert({
      project_id: project.id,
      name: parsed.data.space.name,
    })
    .select("id")
    .single();

  if (!space) {
    return NextResponse.json({ error: "Error creando espacio" }, { status: 500 });
  }

  const { data: version } = await admin
    .from("space_versions")
    .insert({
      space_id: space.id,
      version_number: 1,
      scene_json: parsed.data,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (version) {
    await admin
      .from("spaces")
      .update({ active_version_id: version.id })
      .eq("id", space.id);
  }

  return NextResponse.json({ projectId: project.id, versionId: version?.id });
}
