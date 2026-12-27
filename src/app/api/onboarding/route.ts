import { NextResponse } from "next/server";
import { createClient } from "@/core/supabase/server";
import { createAdminClient } from "@/core/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const admin = createAdminClient();

  // 1. Asegurar que exista el perfil del usuario
  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      full_name: (user.user_metadata?.full_name as string) ?? "Dueño DPB",
    },
    { onConflict: "id" }
  );

  if (profileErr) {
    return NextResponse.json({ error: `Profile: ${profileErr.message}` }, { status: 500 });
  }

  // 2. Buscar o crear Taller Piloto (DPB) y membresía OWNER
  const { data: existing } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  let tenantId = existing?.tenant_id;

  if (!tenantId) {
    const { data: tenant, error: tenantErr } = await admin
      .from("tenants")
      .insert({
        name: "Decoraciones Peña Berrios (DPB)",
        type: "WORKSHOP",
        base_currency: "USD",
        verticals_enabled: ["carpentry"],
      })
      .select("id")
      .single();

    if (tenantErr || !tenant) {
      return NextResponse.json(
        { error: `Tenant: ${tenantErr?.message ?? "Error creando taller"}` },
        { status: 500 }
      );
    }

    tenantId = tenant.id;

    const { error: memberErr } = await admin.from("tenant_members").insert({
      tenant_id: tenantId,
      user_id: user.id,
      role: "OWNER",
    });

    if (memberErr) {
      return NextResponse.json({ error: `Member: ${memberErr.message}` }, { status: 500 });
    }
  }

  // 3. Asegurar Perfil Financiero base si no existe
  const { data: existingProfile } = await admin
    .from("pricing_profiles")
    .select("id")
    .eq("tenant_id", tenantId)
    .limit(1)
    .maybeSingle();

  if (!existingProfile) {
    const { error: ppErr } = await admin.from("pricing_profiles").insert({
      tenant_id: tenantId,
      vertical: "carpentry",
      waste_pct: 15,
      labor_mode: "PCT_OVER_MATERIAL",
      labor_value: 35,
      laminating_cost_m2: 8,
      glue_yield_l_m2: 0.35,
      glue_cost_per_liter: 12,
      consumables_pct: 4,
      target_margin_pct: 35,
    });

    if (ppErr) {
      return NextResponse.json({ error: `PricingProfile: ${ppErr.message}` }, { status: 500 });
    }
  }

  // 4. Asegurar Catálogo Inicial si está vacío (todas las llaves idénticas)
  const { count: itemCount } = await admin
    .from("catalog_items")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  if (!itemCount || itemCount === 0) {
    const { error: catErr } = await admin.from("catalog_items").insert([
      {
        tenant_id: tenantId,
        category: "BOARD",
        name: "Melamina Blanca 15 mm (Estructura)",
        sku: "MEL-BLA-15",
        thickness_mm: 15,
        unit: "M2",
        quality_tier: "STANDARD",
        internal_cost: 24,
      },
      {
        tenant_id: tenantId,
        category: "BOARD",
        name: "MDF Crudo 18 mm (Frentes)",
        sku: "MDF-18",
        thickness_mm: 18,
        unit: "M2",
        quality_tier: "STANDARD",
        internal_cost: 28,
      },
      {
        tenant_id: tenantId,
        category: "BOARD",
        name: "MDF Respaldo 6 mm (Fondo)",
        sku: "MDF-6",
        thickness_mm: 6,
        unit: "M2",
        quality_tier: "STANDARD",
        internal_cost: 10,
      },
      {
        tenant_id: tenantId,
        category: "LAMINATE",
        name: "Fórmica Estándar (por m²)",
        sku: "FOR-STD",
        thickness_mm: 1,
        unit: "M2",
        quality_tier: "STANDARD",
        internal_cost: 18,
      },
      {
        tenant_id: tenantId,
        category: "LAMINATE",
        name: "Fórmica Premium / Texturizada (por m²)",
        sku: "FOR-PRM",
        thickness_mm: 1,
        unit: "M2",
        quality_tier: "PREMIUM",
        internal_cost: 26,
      },
      {
        tenant_id: tenantId,
        category: "HARDWARE",
        name: "Bisagra Estándar (unidad)",
        sku: "BIS-STD",
        thickness_mm: null,
        unit: "UNIT",
        quality_tier: "STANDARD",
        internal_cost: 1.8,
      },
      {
        tenant_id: tenantId,
        category: "HARDWARE",
        name: "Bisagra Cierre Lento Soft-Close (unidad)",
        sku: "BIS-PRM",
        thickness_mm: null,
        unit: "UNIT",
        quality_tier: "PREMIUM",
        internal_cost: 4.5,
      },
      {
        tenant_id: tenantId,
        category: "HARDWARE",
        name: "Corredera Telescópica Estándar (par)",
        sku: "COR-STD",
        thickness_mm: null,
        unit: "PAIR",
        quality_tier: "STANDARD",
        internal_cost: 11,
      },
      {
        tenant_id: tenantId,
        category: "HARDWARE",
        name: "Corredera Cierre Lento / Oculta (par)",
        sku: "COR-PRM",
        thickness_mm: null,
        unit: "PAIR",
        quality_tier: "PREMIUM",
        internal_cost: 28,
      },
    ]);

    if (catErr) {
      return NextResponse.json({ error: `Catalog: ${catErr.message}` }, { status: 500 });
    }
  }

  return NextResponse.json({ tenantId, ready: true });
}
