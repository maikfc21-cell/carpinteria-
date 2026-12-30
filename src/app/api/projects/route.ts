import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";

export { POST } from "./save/route";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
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

  const { data: projects, error } = await admin
    .from("projects")
    .select(
      `
      id,
      client_name,
      status,
      share_token,
      created_at,
      spaces (
        id,
        name,
        active_version_id,
        space_versions!space_id (
          id,
          version_number,
          scene_json,
          is_locked,
          approved_at,
          approved_by_name,
          created_at
        )
      )
    `
    )
    .eq("owner_tenant_id", membership.tenant_id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ projects: projects ?? [] });
}
