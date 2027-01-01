import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";
import {
  SceneMasterSchema,
  type SceneMaster,
} from "@/verticals/carpentry/schemas/scene.schema";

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

  let roomsToSave: SceneMaster[] = [parsed.data];
  if (Array.isArray(body.rooms) && body.rooms.length > 0) {
    const validatedRooms: SceneMaster[] = [];
    for (const candidate of body.rooms) {
      const check = SceneMasterSchema.safeParse(candidate);
      if (!check.success) {
        return NextResponse.json(
          { error: "Una o más habitaciones tienen datos inválidos" },
          { status: 400 }
        );
      }
      validatedRooms.push(check.data);
    }
    roomsToSave = validatedRooms;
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

  // Si se está guardando una nueva versión de un proyecto existente (ej. Orden de Cambio o Multi-Habitación)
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
          name,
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
      const shareToken = (existing.share_token as string | null) ?? crypto.randomUUID();

      await admin
        .from("projects")
        .update({
          client_name: clientName,
          share_token: shareToken,
        })
        .eq("id", existing.id);

      const existingSpaces = Array.isArray(existing.spaces) ? existing.spaces : [];
      const usedSpaceIds = new Set<string>();
      const savedSpaceIds: string[] = [];
      let primaryVersionId: string | undefined;
      let primaryVersionNumber = 1;
      let primaryIsLocked = false;

      for (let idx = 0; idx < roomsToSave.length; idx++) {
        const roomScene = roomsToSave[idx]!;
        const matched =
          existingSpaces.find(
            (s) => !usedSpaceIds.has(s.id) && s.name === roomScene.space.name
          ) ??
          (idx < existingSpaces.length && !usedSpaceIds.has(existingSpaces[idx]!.id)
            ? existingSpaces[idx]!
            : undefined);

        let spaceId = matched?.id as string | undefined;
        let nextVersionNumber = 1;

        if (!spaceId) {
          const { data: newSpace } = await admin
            .from("spaces")
            .insert({
              project_id: existing.id,
              name: roomScene.space.name,
            })
            .select("id")
            .single();
          spaceId = newSpace?.id;
        } else {
          usedSpaceIds.add(spaceId);
          const versions = Array.isArray(matched?.space_versions)
            ? matched.space_versions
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
            scene_json: roomScene,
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
          .update({ active_version_id: version.id, name: roomScene.space.name })
          .eq("id", spaceId);

        savedSpaceIds.push(spaceId);
        if (idx === 0) {
          primaryVersionId = version.id;
          primaryVersionNumber = version.version_number;
          primaryIsLocked = Boolean(version.is_locked);
        }
      }

      return NextResponse.json({
        projectId: existing.id,
        versionId: primaryVersionId,
        versionNumber: primaryVersionNumber,
        shareToken,
        isLocked: primaryIsLocked,
        spaceIds: savedSpaceIds,
      });
    }
  }

  // Creación de proyecto nuevo con share_token único (soporta 1 o N habitaciones)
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

  const savedSpaceIds: string[] = [];
  let primaryVersionId: string | undefined;
  let primaryVersionNumber = 1;
  let primaryIsLocked = false;

  for (let idx = 0; idx < roomsToSave.length; idx++) {
    const roomScene = roomsToSave[idx]!;
    const { data: space } = await admin
      .from("spaces")
      .insert({
        project_id: project.id,
        name: roomScene.space.name,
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
        scene_json: roomScene,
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

    savedSpaceIds.push(space.id);
    if (idx === 0) {
      primaryVersionId = version?.id;
      primaryVersionNumber = version?.version_number ?? 1;
      primaryIsLocked = Boolean(version?.is_locked ?? false);
    }
  }

  return NextResponse.json({
    projectId: project.id,
    versionId: primaryVersionId,
    versionNumber: primaryVersionNumber,
    shareToken: project.share_token ?? shareToken,
    isLocked: primaryIsLocked,
    spaceIds: savedSpaceIds,
  });
}
