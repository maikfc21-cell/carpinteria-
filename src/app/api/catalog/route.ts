import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";

async function getAuthorizedTenantId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "No autenticado", status: 401 as const };

  const admin = createAdminClient();
  const { data: membership, error: memErr } = await admin
    .from("tenant_members")
    .select("tenant_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (memErr) {
    return { error: `Error leyendo membresía: ${memErr.message}`, status: 500 as const };
  }

  if (!membership || !["OWNER", "ESTIMATOR"].includes(membership.role)) {
    return { error: "Sin permisos financieros en el taller", status: 403 as const };
  }

  return { tenantId: membership.tenant_id, admin };
}

export async function GET() {
  const auth = await getAuthorizedTenantId();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [itemsRes, profileRes] = await Promise.all([
    auth.admin
      .from("catalog_items")
      .select("*")
      .eq("tenant_id", auth.tenantId)
      .order("category")
      .order("name"),
    auth.admin
      .from("pricing_profiles")
      .select("*")
      .eq("tenant_id", auth.tenantId)
      .limit(1)
      .maybeSingle(),
  ]);

  if (itemsRes.error) {
    return NextResponse.json({ error: itemsRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    items: itemsRes.data ?? [],
    profile: profileRes.data ?? null,
  });
}

export async function PATCH(req: Request) {
  const auth = await getAuthorizedTenantId();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();

  if (body.type === "item") {
    const { error } = await auth.admin
      .from("catalog_items")
      .update({ internal_cost: Number(body.internal_cost), updated_at: new Date().toISOString() })
      .eq("id", body.id)
      .eq("tenant_id", auth.tenantId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body.type === "profile") {
    const allowed = ["waste_pct", "labor_value", "target_margin_pct"];
    if (!allowed.includes(body.field)) {
      return NextResponse.json({ error: "Campo no permitido" }, { status: 400 });
    }

    const { error } = await auth.admin
      .from("pricing_profiles")
      .update({ [body.field]: Number(body.value), updated_at: new Date().toISOString() })
      .eq("id", body.id)
      .eq("tenant_id", auth.tenantId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Tipo de actualización inválido" }, { status: 400 });
}
