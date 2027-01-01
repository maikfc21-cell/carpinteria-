"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import type { ExtrasPricingSummary } from "@/verticals/carpentry/engine/extrasPricing";
import type {
  QualityTier,
  SceneMaster,
  SpaceType,
} from "@/verticals/carpentry/schemas/scene.schema";

const SPACE_ICONS: Record<SpaceType, string> = {
  KITCHEN: "🍳",
  BATHROOM: "🚿",
  CLOSET: "👗",
  ENTERTAINMENT: "📺",
  OFFICE: "💻",
};

interface ShareRoomPayload {
  spaceId: string;
  spaceName: string;
  scene: SceneMaster;
  publicTotalUsd: number;
  extrasBreakdown: ExtrasPricingSummary | null;
}

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

interface SharePayload {
  projectId: string;
  clientName: string;
  spaceName: string;
  status: string;
  shareToken: string;
  versionNumber: number;
  isLocked: boolean;
  approvedAt: string | null;
  approvedByName: string | null;
  scene: SceneMaster;
  rooms?: ShareRoomPayload[];
  publicTotalUsd: number;
  extrasBreakdown: ExtrasPricingSummary | null;
}

export default function ShareProposalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const loadFullScene = useSceneStore((s) => s.loadFullScene);
  const selectModule = useSceneStore((s) => s.selectModule);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);
  const toggleDoorsOpen = useSceneStore((s) => s.toggleDoorsOpen);

  const [proposal, setProposal] = useState<SharePayload | null>(null);
  const [shareRooms, setShareRooms] = useState<ShareRoomPayload[]>([]);
  const [activeRoomIdx, setActiveRoomIdx] = useState(0);
  const [qualityTier, setLocalQualityTier] = useState<QualityTier>("PREMIUM");
  const [publicTotalUsd, setPublicTotalUsd] = useState(0);
  const [extrasBreakdown, setExtrasBreakdown] = useState<ExtrasPricingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [tierLoading, setTierLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [approverName, setApproverName] = useState("");
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/share/${encodeURIComponent(token)}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? "No se pudo cargar la propuesta");
          return;
        }
        const payload = data as SharePayload;
        const normalizedRooms: ShareRoomPayload[] =
          Array.isArray(payload.rooms) && payload.rooms.length > 0
            ? payload.rooms
            : [
                {
                  spaceId: payload.scene.space.id,
                  spaceName: payload.spaceName || payload.scene.space.name,
                  scene: payload.scene,
                  publicTotalUsd: payload.publicTotalUsd,
                  extrasBreakdown: payload.extrasBreakdown,
                },
              ];
        const firstRoom = normalizedRooms[0]!;
        const tier = firstRoom.scene.layers.carpentry?.global_config.quality_tier ?? "PREMIUM";
        setProposal(payload);
        setShareRooms(normalizedRooms);
        setActiveRoomIdx(0);
        setLocalQualityTier(tier);
        setPublicTotalUsd(firstRoom.publicTotalUsd);
        setExtrasBreakdown(firstRoom.extrasBreakdown);
        setApproverName(payload.approvedByName ?? "");
        loadFullScene(firstRoom.scene, payload.clientName);
        selectModule(null);
      } catch {
        if (!cancelled) {
          setError("Error de conexión al cargar la propuesta");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token, loadFullScene, selectModule]);

  function handleSwitchShareRoom(idx: number) {
    if (!proposal || idx < 0 || idx >= shareRooms.length || idx === activeRoomIdx) return;
    const room = shareRooms[idx]!;
    setActiveRoomIdx(idx);
    setPublicTotalUsd(room.publicTotalUsd);
    setExtrasBreakdown(room.extrasBreakdown);
    setLocalQualityTier(
      room.scene.layers.carpentry?.global_config.quality_tier ?? qualityTier
    );
    loadFullScene(room.scene, proposal.clientName);
    selectModule(null);
  }

  const totalHouseUsd = shareRooms.reduce(
    (sum, r, idx) => sum + (idx === activeRoomIdx ? publicTotalUsd : r.publicTotalUsd),
    0
  );

  async function handleTierChange(nextTier: QualityTier) {
    if (!proposal || proposal.isLocked || nextTier === qualityTier || tierLoading) return;
    setTierLoading(true);
    setApproveError(null);
    try {
      const res = await fetch("/api/quote/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareToken: token, qualityTier: nextTier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApproveError(data.error ?? "No se pudo actualizar la cotización");
        return;
      }
      setLocalQualityTier(nextTier);
      setQualityTier(nextTier);
      setPublicTotalUsd(Number(data.publicTotalUsd ?? 0));
      setExtrasBreakdown((data.extrasBreakdown as ExtrasPricingSummary | null) ?? null);
    } catch {
      setApproveError("Error de conexión al recalcular precio");
    } finally {
      setTierLoading(false);
    }
  }

  async function handleApprove() {
    if (!proposal || proposal.isLocked || approving) return;
    const trimmed = approverName.trim();
    if (!trimmed) {
      setApproveError("Escribe tu nombre completo para confirmar la aprobación.");
      return;
    }

    setApproving(true);
    setApproveError(null);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(token)}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedByName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApproveError(data.error ?? "No se pudo aprobar el diseño");
        return;
      }
      setProposal((prev) =>
        prev
          ? {
              ...prev,
              status: "APPROVED",
              isLocked: true,
              approvedAt: data.approvedAt ?? new Date().toISOString(),
              approvedByName: data.approvedByName ?? trimmed,
            }
          : prev
      );
    } catch {
      setApproveError("Error de conexión al aprobar");
    } finally {
      setApproving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-zinc-950 text-zinc-300">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-zinc-950">
          DP
        </div>
        <p className="mt-3 text-sm text-zinc-400">Cargando propuesta interactiva 3D...</p>
      </div>
    );
  }

  if (error || !proposal) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-center text-zinc-100">
        <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-zinc-950">
            DP
          </div>
          <h1 className="mt-4 text-lg font-bold text-white">Enlace no disponible</h1>
          <p className="mt-2 text-xs text-zinc-400">
            {error ?? "No encontramos la propuesta solicitada."}
          </p>
        </div>
      </div>
    );
  }

  const formattedApprovedDate = proposal.approvedAt
    ? new Date(proposal.approvedAt).toLocaleDateString("es-VE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "fecha registrada";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Header compacto */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/95 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-zinc-950">
            DP
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">
              DPB Studio • Propuesta Interactiva
            </div>
            <div className="truncate text-[11px] text-zinc-400">
              {proposal.clientName} •{" "}
              {shareRooms[activeRoomIdx]?.spaceName ?? proposal.spaceName}
            </div>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
            proposal.isLocked
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/15 text-amber-300"
          }`}
        >
          {proposal.isLocked ? "✓ Aprobado" : "Borrador para Revisión"}
        </span>
      </header>

      {/* Pestañas de habitaciones si la propuesta es multi-espacio */}
      {shareRooms.length > 1 && (
        <div className="flex h-10 shrink-0 items-center gap-2 overflow-x-auto border-b border-zinc-800 bg-zinc-900/70 px-4">
          <span className="shrink-0 text-[11px] font-semibold text-zinc-400">
            🏠 Espacios ({shareRooms.length}):
          </span>
          {shareRooms.map((room, idx) => {
            const rType = room.scene.space.space_type ?? "KITCHEN";
            const active = idx === activeRoomIdx;
            return (
              <button
                key={`${room.spaceId}_${idx}`}
                type="button"
                onClick={() => handleSwitchShareRoom(idx)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "border-amber-500/70 bg-amber-500/15 text-amber-200"
                    : "border-zinc-800 bg-zinc-950/80 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                }`}
              >
                <span>{SPACE_ICONS[rType]}</span>
                <span className="max-w-40 truncate">{room.spaceName}</span>
                <span className="text-[10px] opacity-80">
                  ${(idx === activeRoomIdx ? publicTotalUsd : room.publicTotalUsd).toLocaleString("en-US")}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Lienzo 3D principal */}
      <main className="relative flex-1 min-h-0 bg-zinc-950">
        <CarpentryViewer3D />

        {/* Dock flotante para abrir/cerrar puertas */}
        <div className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
          <button
            onClick={toggleDoorsOpen}
            className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur transition ${
              doorsOpen
                ? "border-emerald-400/60 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                : "border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:border-amber-500/60 hover:text-amber-300"
            }`}
          >
            {doorsOpen ? "🚪 Cerrar Puertas" : "🚪 Abrir Puertas"}
          </button>
        </div>
      </main>

      {/* Barra/Tarjeta inferior de cierre */}
      <footer className="shrink-0 border-t border-zinc-800 bg-zinc-900/95 px-4 py-3">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Precio oficial + extras + vigencia */}
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <span>
                  {shareRooms.length > 1 ? "Total Casa" : "Presupuesto Oficial"}
                </span>
                {tierLoading && <span className="text-amber-400">Recalculando...</span>}
              </div>
              <div className="text-3xl font-extrabold leading-none tracking-tight text-white">
                ${(shareRooms.length > 1 ? totalHouseUsd : publicTotalUsd).toLocaleString("en-US")}
                <span className="ml-1.5 text-xs font-semibold text-zinc-400">USD</span>
              </div>
              {shareRooms.length > 1 && (
                <div className="mt-1 text-[10px] font-semibold text-amber-300">
                  Subtotal {shareRooms[activeRoomIdx]?.spaceName ?? "Espacio"}: $
                  {publicTotalUsd.toLocaleString("en-US")} USD
                </div>
              )}
            </div>

            <div className="space-y-1 border-l border-zinc-800 pl-4 text-[11px] text-zinc-400">
              <div className="font-medium text-zinc-300">Vigencia: 10 días</div>
              <div className="flex flex-wrap items-center gap-2">
                {extrasBreakdown && extrasBreakdown.led.totalUsd > 0 && (
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                    LED {extrasBreakdown.led.linearMeters} ml (+${extrasBreakdown.led.totalUsd})
                  </span>
                )}
                {extrasBreakdown && extrasBreakdown.plinth.totalUsd > 0 && (
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                    Rodapié {extrasBreakdown.plinth.linearMeters} ml (+${extrasBreakdown.plinth.totalUsd})
                  </span>
                )}
                {(!extrasBreakdown || extrasBreakdown.totalExtrasUsd === 0) && (
                  <span className="text-zinc-500">Sin extras adicionales</span>
                )}
              </div>
            </div>
          </div>

          {/* Selector de calidad */}
          <div className="flex shrink-0 flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Acabados y Herrajes
            </span>
            <div className="grid w-48 grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-xs">
              <button
                onClick={() => handleTierChange("STANDARD")}
                disabled={proposal.isLocked || tierLoading}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "STANDARD"
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Estándar
              </button>
              <button
                onClick={() => handleTierChange("PREMIUM")}
                disabled={proposal.isLocked || tierLoading}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "PREMIUM"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                ★ Premium
              </button>
            </div>
          </div>

          {/* Acción de aprobación o banner bloqueado */}
          <div className="flex flex-1 flex-col gap-1 lg:max-w-lg">
            {proposal.isLocked ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-300">
                ✓ Diseño Aprobado por {proposal.approvedByName ?? "Cliente"} el{" "}
                {formattedApprovedDate}
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={approverName}
                    onChange={(e) => setApproverName(e.target.value)}
                    placeholder="Tu nombre completo"
                    aria-label="Nombre completo del cliente"
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-emerald-500"
                  />
                  <button
                    onClick={handleApprove}
                    disabled={approving}
                    className="whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 shadow-sm transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {approving
                      ? "Aprobando..."
                      : "🔒 Aprobar Diseño y Congelar Presupuesto"}
                  </button>
                </div>
                {approveError && (
                  <p className="text-[11px] text-rose-400">{approveError}</p>
                )}
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
