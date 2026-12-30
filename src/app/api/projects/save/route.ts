import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";
import { SceneMasterSchema } from "@/verticals/carpentry/schemas/scene.schema";

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = SceneMasterSchema.safeParse(body.scene);
  const clientName = String(body.clientName || "Cliente Piloto");
  const existingProjectId =
    typeof body.projectId === "string" && body.projectId.trim().length > 0
      ? body.projectId.trim()
      : null;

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

  // Si se está guardando una nueva versión de un proyecto existente (ej. Orden de Cambio)
  if (existingProjectId) {
    const { data: existing } = await admin
      .from("projects")
      .select(
        `
        id,
        share_token,
        status,
        spaces (
          id,
          space_versions!space_id (
            id,
            version_number,
            is_locked
          )
        )
      `
      )
      .eq("id", existingProjectId)
      .eq("owner_tenant_id", membership.tenant_id)
      .maybeSingle();

    if (existing) {
      let shareToken = existing.share_token as string | null;
      if (!shareToken) {
        shareToken = crypto.randomUUID();
      }

      await admin
        .from("projects")
        .update({
          client_name: clientName,
          share_token: shareToken,
        })
        .eq("id", existing.id);

      const spaces = Array.isArray(existing.spaces) ? existing.spaces : [];
      let spaceId = spaces[0]?.id as string | undefined;
      let nextVersionNumber = 1;

      if (!spaceId) {
        const { data: newSpace } = await admin
          .from("spaces")
          .insert({
            project_id: existing.id,
            name: parsed.data.space.name,
          })
          .select("id")
          .single();
        spaceId = newSpace?.id;
      } else {
        const versions = Array.isArray(spaces[0]?.space_versions)
          ? spaces[0].space_versions
          : [];
        const maxVersion = versions.reduce(
          (max, v) => Math.max(max, Number(v.version_number ?? 0)),
          0
        );
        nextVersionNumber = maxVersion + 1;
      }

      if (!spaceId) {
        return NextResponse.json({ error: "Error resolviendo espacio" }, { status: 500 });
      }

      const { data: version, error: vErr } = await admin
        .from("space_versions")
        .insert({
          space_id: spaceId,
          version_number: nextVersionNumber,
          scene_json: parsed.data,
          created_by: user.id,
          is_locked: false,
        })
        .select("id, is_locked, version_number")
        .single();

      if (vErr || !version) {
        return NextResponse.json(
          { error: vErr?.message ?? "Error guardando nueva versión" },
          { status: 500 }
        );
      }

      await admin
        .from("spaces")
        .update({ active_version_id: version.id, name: parsed.data.space.name })
        .eq("id", spaceId);

      return NextResponse.json({
        projectId: existing.id,
        versionId: version.id,
        versionNumber: version.version_number,
        shareToken,
        isLocked: Boolean(version.is_locked),
      });
    }
  }

  // Creación de proyecto nuevo con share_token único
  const shareToken = crypto.randomUUID();
  const { data: project, error: pErr } = await admin
    .from("projects")
    .insert({
      owner_tenant_id: membership.tenant_id,
      client_name: clientName,
      status: "DRAFT",
      share_token: shareToken,
    })
    .select("id, share_token")
    .single();

  if (pErr || !project) {
    return NextResponse.json(
      { error: pErr?.message ?? "Error guardando proyecto" },
      { status: 500 }
    );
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
      is_locked: false,
    })
    .select("id, is_locked, version_number")
    .single();

  if (version) {
    await admin
      .from("spaces")
      .update({ active_version_id: version.id })
      .eq("id", space.id);
  }

  return NextResponse.json({
    projectId: project.id,
    versionId: version?.id,
    versionNumber: version?.version_number ?? 1,
    shareToken: project.share_token ?? shareToken,
    isLocked: Boolean(version?.is_locked ?? false),
  });
}
