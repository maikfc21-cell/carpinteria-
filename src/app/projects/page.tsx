"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import type { SceneMaster } from "@/verticals/carpentry/schemas/scene.schema";

interface ProjectRow {
  id: string;
  client_name: string;
  status: string;
  share_token?: string | null;
  created_at: string;
  spaces: {
    id: string;
    name: string;
    active_version_id?: string | null;
    space_versions: {
      id: string;
      version_number: number;
      scene_json: SceneMaster;
      is_locked?: boolean | null;
      approved_at?: string | null;
      approved_by_name?: string | null;
      created_at: string;
    }[];
  }[];
}

function getActiveVersion(proj: ProjectRow) {
  const space = proj.spaces?.[0];
  const versions = space?.space_versions ?? [];
  if (versions.length === 0) return null;
  return (
    (space?.active_version_id
      ? versions.find((v) => v.id === space.active_version_id)
      : null) ??
    [...versions].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0))[0] ??
    null
  );
}

export default function ProjectsPage() {
  const router = useRouter();
  const loadFullScene = useSceneStore((s) => s.loadFullScene);

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/projects");
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "No se pudieron cargar los proyectos");
        } else {
          setProjects((data.projects ?? []) as ProjectRow[]);
        }
      } catch {
        setError("Error de red al cargar proyectos");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleOpenProject(proj: ProjectRow) {
    const activeVersion = getActiveVersion(proj);
    if (!activeVersion?.scene_json) return;

    loadFullScene(activeVersion.scene_json, proj.client_name, {
      projectId: proj.id,
      shareToken: proj.share_token ?? null,
      status: proj.status,
      versionNumber: activeVersion.version_number,
      isLocked: Boolean(activeVersion.is_locked),
      approvedAt: activeVersion.approved_at ?? null,
      approvedByName: activeVersion.approved_by_name ?? null,
    });
    router.push("/");
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-slate-400">
        Cargando proyectos guardados...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-bold text-white">Proyectos Guardados (DPB)</h1>
            <p className="text-xs text-slate-400">
              Abre cualquier diseño guardado para seguir editando, cotizar o exportar despiece.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/catalog"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:border-sky-500 hover:text-white"
            >
              Catálogo Privado
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              + Ir al Workspace 2D/3D
            </Link>
          </div>
        </header>

        {error && (
          <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
            Error: {error}
          </div>
        )}

        {projects.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
            Aún no has guardado ningún proyecto. Ve al Workspace y presiona{" "}
            <b className="text-emerald-400">Guardar Proyecto en Supabase</b>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((proj) => {
              const space = proj.spaces?.[0];
              const version = getActiveVersion(proj);
              const isLocked = Boolean(version?.is_locked);
              const modCount = version?.scene_json?.layers?.carpentry?.modules?.length ?? 0;
              const dateStr = new Date(proj.created_at).toLocaleDateString("es-VE", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });

              return (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-sky-500/50"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-white">
                        {proj.client_name}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          isLocked || proj.status === "APPROVED"
                            ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-800 text-sky-300"
                        }`}
                      >
                        {isLocked || proj.status === "APPROVED" ? "✓ Aprobado" : proj.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {space?.name ?? "Sin espacio"} • {modCount} módulos • {dateStr}
                    </p>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      onClick={() => handleOpenProject(proj)}
                      disabled={!version}
                      className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                    >
                      Abrir en Workspace →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
