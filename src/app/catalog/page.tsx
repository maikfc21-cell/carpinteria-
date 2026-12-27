"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface CatalogItem {
  id: string;
  category: string;
  name: string;
  sku: string | null;
  unit: string;
  quality_tier: string;
  internal_cost: number;
}

interface PricingProfile {
  id: string;
  waste_pct: number;
  labor_value: number;
  target_margin_pct: number;
}

export default function CatalogPage() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [profile, setProfile] = useState<PricingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/catalog");
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error ?? "Error cargando catálogo");
        } else {
          setItems(data.items ?? []);
          setProfile(data.profile ?? null);
        }
      } catch {
        setErrorMsg("Error de red al conectar con /api/catalog");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function updateItemCost(id: string, newCost: number) {
    const res = await fetch("/api/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "item", id, internal_cost: newCost }),
    });

    if (res.ok) {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, internal_cost: newCost } : item))
      );
      setSavedMsg("Precio actualizado en Supabase");
      setTimeout(() => setSavedMsg(null), 2000);
    }
  }

  async function updateProfileField(
    field: "waste_pct" | "labor_value" | "target_margin_pct",
    value: number
  ) {
    if (!profile) return;
    const res = await fetch("/api/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "profile", id: profile.id, field, value }),
    });

    if (res.ok) {
      setProfile({ ...profile, [field]: value });
      setSavedMsg("Regla financiera guardada");
      setTimeout(() => setSavedMsg(null), 2000);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-slate-400">
        Cargando catálogo privado de DPB...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-bold text-white">
              Catálogo Privado y Caja Negra (DPB)
            </h1>
            <p className="text-xs text-slate-400">
              Solo visible para OWNER / ESTIMATOR. Los clientes y arquitectos nunca ven estos costos.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {savedMsg && (
              <span className="rounded-md bg-emerald-500/20 px-3 py-1 text-xs text-emerald-300">
                ✓ {savedMsg}
              </span>
            )}
            <Link
              href="/"
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Ir al Workspace 2D/3D →
            </Link>
          </div>
        </header>

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
            Error: {errorMsg}
          </div>
        )}

        {profile && (
          <section className="grid grid-cols-3 gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div>
              <label className="text-xs text-slate-400">Desperdicio de tablero (%)</label>
              <input
                type="number"
                defaultValue={profile.waste_pct}
                onBlur={(e) => updateProfileField("waste_pct", Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400">Mano de obra (% sobre material)</label>
              <input
                type="number"
                defaultValue={profile.labor_value}
                onBlur={(e) => updateProfileField("labor_value", Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400">Margen objetivo (%)</label>
              <input
                type="number"
                defaultValue={profile.target_margin_pct}
                onBlur={(e) =>
                  updateProfileField("target_margin_pct", Number(e.target.value))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Material / Herraje</th>
                <th className="px-4 py-3">Calidad</th>
                <th className="px-4 py-3">Unidad</th>
                <th className="px-4 py-3 text-right">Costo Interno (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 text-xs text-slate-400">{item.category}</td>
                  <td className="px-4 py-3 font-medium text-slate-100">{item.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${
                        item.quality_tier === "PREMIUM"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {item.quality_tier}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{item.unit}</td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="number"
                      step="0.1"
                      defaultValue={item.internal_cost}
                      onBlur={(e) => updateItemCost(item.id, Number(e.target.value))}
                      className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-right text-sm focus:border-sky-500"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
