"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import Viewer3DModal from "@/verticals/carpentry/components/modals/Viewer3DModal";
import ScanPlanModal from "@/verticals/carpentry/components/modals/ScanPlanModal";
import MaterialsModal from "@/verticals/carpentry/components/modals/MaterialsModal";
import ModuleEditorModal from "@/verticals/carpentry/components/modals/ModuleEditorModal";
import NumericMeasureInput from "@/components/NumericMeasureInput";
import { downloadCutlistCsv } from "@/verticals/carpentry/engine/cutlist";
import { downloadQuotePdf } from "@/verticals/carpentry/engine/pdfQuote";
import {
  calculateExtrasPricing,
  type ExtrasPricingSummary,
} from "@/verticals/carpentry/engine/extrasPricing";
import { calculateLiveBom } from "@/verticals/carpentry/engine/bom";
import {
  normalizeWallId,
  type ArchitecturalDoorSwing,
  type ArchitecturalDoorWallId,
  type ArchitecturalWindowFrameColor,
  type ArchitecturalWindowStyle,
  type BacksplashStyleOption,
  type CornerStyle,
  type CountertopStyle,
  type RotationDeg,
  type SectionFunction,
  type SpaceType,
  type WallId,
} from "@/verticals/carpentry/schemas/scene.schema";
import { FORMICA_SWATCHES } from "@/verticals/carpentry/catalog/visualCatalog";
import { COUNTERTOP_STYLES } from "@/verticals/carpentry/components/viewer3d/architecturalTextures";
import {
  FIXTURES_CATALOG,
  SPACE_TYPE_LABELS,
} from "@/verticals/carpentry/catalog/fixturesCatalog";

const SPACE_TYPE_ICON_MAP: Record<SpaceType, string> = {
  KITCHEN: "🍳",
  BATHROOM: "🚿",
  CLOSET: "👗",
  ENTERTAINMENT: "📺",
  OFFICE: "💻",
};

const SPACE_TYPE_OPTIONS: { id: SpaceType; label: string; icon: string }[] = [
  { id: "KITCHEN", label: "Cocina", icon: "🍳" },
  { id: "BATHROOM", label: "Baño", icon: "🚿" },
  { id: "CLOSET", label: "Closet", icon: "👗" },
  { id: "ENTERTAINMENT", label: "Sala TV", icon: "📺" },
  { id: "OFFICE", label: "Oficina", icon: "💻" },
];

const WALL_ZONE_OPTIONS: {
  id: WallId;
  shortLabel: string;
  label: string;
  icon: string;
}[] = [
  { id: "w_back", shortLabel: "Trasera", label: "Pared Trasera", icon: "⬆️" },
  { id: "w_left", shortLabel: "Izquierda", label: "Pared Izquierda", icon: "⬅️" },
  { id: "w_right", shortLabel: "Derecha", label: "Pared Derecha", icon: "➡️" },
  { id: "w_front", shortLabel: "Frontal", label: "Pared Frontal", icon: "⬇️" },
  { id: "center", shortLabel: "Centro", label: "Centro / Isla", icon: "🏝️" },
];

const CarpentryEditor2D = dynamic(
  () => import("@/verticals/carpentry/components/editor2d/CarpentryEditor2D"),
  { ssr: false }
);

const MasterFloorPlan2D = dynamic(
  () => import("@/verticals/carpentry/components/editor2d/MasterFloorPlan2D"),
  { ssr: false }
);

const CarpentryViewer3D = dynamic(
  () => import("@/verticals/carpentry/components/viewer3d/CarpentryViewer3D"),
  { ssr: false }
);

interface ServerQuote {
  publicTotalUsd: number;
  totalPriceUsd: number;
  basePriceUsd?: number;
  extrasBreakdown?: ExtrasPricingSummary | null;
  qualityTier: string;
  metrics?: {
    totalBoardM2: number;
    hingesCount: number;
    slidesPairs: number;
  };
}

export default function WorkspacePage() {
  const [viewer3dOpen, setViewer3dOpen] = useState(false);
  const [viewer3dTab, setViewer3dTab] = useState<"LED" | "SHELVES" | "PLINTH">("SHELVES");
  const [scanOpen, setScanOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [moduleEditorOpen, setModuleEditorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"2D" | "3D" | "SPLIT">("SPLIT");
  const [editor2dViewMode, setEditor2dViewMode] = useState<"ELEVATION" | "TOP_DOWN">("ELEVATION");
  const activeClientName = useSceneStore((s) => s.activeClientName);
  const [clientName, setClientName] = useState(activeClientName);
  useEffect(() => {
    setClientName(activeClientName);
  }, [activeClientName]);
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [authWarning, setAuthWarning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [approvedBasePrice, setApprovedBasePrice] = useState<number | null>(null);
  const [changeOrderActive, setChangeOrderActive] = useState(false);
  const [openRoomSection, setOpenRoomSection] = useState(true);
  const [openModulesSection, setOpenModulesSection] = useState(true);
  const [openFixturesSection, setOpenFixturesSection] = useState(true);
  const [fixtureSubcategory, setFixtureSubcategory] = useState<string>("ALL");
  const [fixtureSearch, setFixtureSearch] = useState("");
  const [newRoomOpen, setNewRoomOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomType, setNewRoomType] = useState<SpaceType>("BATHROOM");
  const [newRoomWidthCm, setNewRoomWidthCm] = useState(260);
  const [newRoomDepthCm, setNewRoomDepthCm] = useState(300);
  const [newRoomCeilingCm, setNewRoomCeilingCm] = useState(260);
  const [masterPlanOpen, setMasterPlanOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const scene = useSceneStore((s) => s.scene);
  const rooms = useSceneStore((s) => s.rooms);
  const activeRoomIndex = useSceneStore((s) => s.activeRoomIndex);
  const roomTotalsUsd = useSceneStore((s) => s.roomTotalsUsd);
  const view3DScope = useSceneStore((s) => s.view3DScope);
  const setView3DScope = useSceneStore((s) => s.setView3DScope);
  const activeProject = useSceneStore((s) => s.activeProject);
  const setActiveProject = useSceneStore((s) => s.setActiveProject);
  const displayUnit = useSceneStore((s) => s.displayUnit);
  const activeWallId = useSceneStore((s) => s.activeWallId);
  const selectedModuleId = useSceneStore((s) => s.selectedModuleId);
  const selectedFixtureId = useSceneStore((s) => s.selectedFixtureId);
  const selectedDoorId = useSceneStore((s) => s.selectedDoorId);
  const selectedWindowId = useSceneStore((s) => s.selectedWindowId);
  const validationAlert = useSceneStore((s) => s.validationAlert);
  const doorsOpen = useSceneStore((s) => s.doorsOpen);

  const setDisplayUnit = useSceneStore((s) => s.setDisplayUnit);
  const setActiveWallId = useSceneStore((s) => s.setActiveWallId);

  useEffect(() => {
    setEditor2dViewMode(
      normalizeWallId(activeWallId) === "center" ? "TOP_DOWN" : "ELEVATION"
    );
  }, [activeWallId]);

  function handleSelectWallTab(wallId: WallId) {
    setActiveWallId(wallId);
    setEditor2dViewMode(
      normalizeWallId(wallId) === "center" ? "TOP_DOWN" : "ELEVATION"
    );
  }
  const setSpaceType = useSceneStore((s) => s.setSpaceType);
  const setRoomDepth = useSceneStore((s) => s.setRoomDepth);
  const setCountertopStyle = useSceneStore((s) => s.setCountertopStyle);
  const updateModuleBacksplash = useSceneStore((s) => s.updateModuleBacksplash);
  const updateModulePlacement = useSceneStore((s) => s.updateModulePlacement);
  const selectModule = useSceneStore((s) => s.selectModule);
  const selectFixture = useSceneStore((s) => s.selectFixture);
  const addArchitecturalDoor = useSceneStore((s) => s.addArchitecturalDoor);
  const updateArchitecturalDoor = useSceneStore((s) => s.updateArchitecturalDoor);
  const removeArchitecturalDoor = useSceneStore((s) => s.removeArchitecturalDoor);
  const addArchitecturalWindow = useSceneStore((s) => s.addArchitecturalWindow);
  const updateArchitecturalWindow = useSceneStore((s) => s.updateArchitecturalWindow);
  const removeArchitecturalWindow = useSceneStore((s) => s.removeArchitecturalWindow);
  const addFixture = useSceneStore((s) => s.addFixture);
  const updateFixture = useSceneStore((s) => s.updateFixture);
  const removeFixture = useSceneStore((s) => s.removeFixture);
  const setQualityTier = useSceneStore((s) => s.setQualityTier);
  const updateWallLength = useSceneStore((s) => s.updateWallLength);
  const updateCeilingHeight = useSceneStore((s) => s.updateCeilingHeight);
  const switchRoom = useSceneStore((s) => s.switchRoom);
  const addRoom = useSceneStore((s) => s.addRoom);
  const removeRoom = useSceneStore((s) => s.removeRoom);
  const setRoomTotalUsd = useSceneStore((s) => s.setRoomTotalUsd);
  const addModule = useSceneStore((s) => s.addModule);
  const updateModuleCornerStyle = useSceneStore((s) => s.updateModuleCornerStyle);
  const removeModule = useSceneStore((s) => s.removeModule);
  const updateModuleDimensions = useSceneStore((s) => s.updateModuleDimensions);
  const updateModulePosition = useSceneStore((s) => s.updateModulePosition);
  const updateModuleFunction = useSceneStore((s) => s.updateModuleFunction);
  const toggleDoorsOpen = useSceneStore((s) => s.toggleDoorsOpen);
  const moduleShelfPositions = useSceneStore((s) => s.moduleShelfPositions);
  const moduleLed = useSceneStore((s) => s.moduleLed);
  const plinthConfig = useSceneStore((s) => s.plinthConfig);
  const updatePlinthConfig = useSceneStore((s) => s.updatePlinthConfig);
  const setModuleShelfCount = useSceneStore((s) => s.setModuleShelfCount);
  const updateShelfPosition = useSceneStore((s) => s.updateShelfPosition);
  const setModuleHangingRods = useSceneStore((s) => s.setModuleHangingRods);
  const setModuleDoorCount = useSceneStore((s) => s.setModuleDoorCount);
  const setModuleInternalDrawers = useSceneStore((s) => s.setModuleInternalDrawers);

  const carpentry = scene.layers.carpentry;
  const qualityTier = carpentry?.global_config.quality_tier ?? "PREMIUM";
  const selectedModule = carpentry?.modules.find((m) => m.id === selectedModuleId);
  const selectedFixture = (scene.space.fixtures ?? []).find(
    (f) => f.id === selectedFixtureId
  );
  const selectedDoor = (scene.space.architectural_doors ?? []).find(
    (d) => d.id === selectedDoorId
  );
  const selectedWindow = (scene.space.architectural_windows ?? []).find(
    (w) => w.id === selectedWindowId
  );
  const currentFunction = selectedModule?.sections[0]?.function;
  const selectedLedCount = selectedModule ? (moduleLed[selectedModule.id]?.length ?? 0) : 0;
  const wallLengthMm = scene.space.walls[0]?.length ?? 2600;
  const roomDepthMm = scene.space.room_depth_mm ?? 3600;
  const ceilingHeightMm = scene.space.ceiling_height ?? 2600;
  const spaceType = scene.space.space_type ?? "KITCHEN";
  const countertopStyle: CountertopStyle =
    scene.space.countertop_style ??
    (spaceType === "KITCHEN" || spaceType === "BATHROOM" ? "QUARTZ_WHITE" : "NONE");
  const validCountertopStyles = useMemo(
    () => COUNTERTOP_STYLES.filter((ct) => ct.spaceTypes.includes(spaceType)),
    [spaceType]
  );
  const areaFixtures = useMemo(() => FIXTURES_CATALOG[spaceType] ?? [], [spaceType]);
  const fixtureSubcategories = useMemo(
    () => Array.from(new Set(areaFixtures.map((i) => i.subcategory))),
    [areaFixtures]
  );
  const filteredAreaFixtures = useMemo(() => {
    const q = fixtureSearch.trim().toLowerCase();
    return areaFixtures.filter((item) => {
      const matchSub =
        fixtureSubcategory === "ALL" || item.subcategory === fixtureSubcategory;
      const matchQuery =
        q === "" ||
        item.label.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q);
      return matchSub && matchQuery;
    });
  }, [areaFixtures, fixtureSubcategory, fixtureSearch]);
  useEffect(() => {
    setFixtureSubcategory("ALL");
    setFixtureSearch("");
  }, [spaceType]);
  const finishType = carpentry?.global_config.fronts.finish.type ?? "FORMICA";

  const wallCounts = useMemo(() => {
    const counts: Record<WallId, number> = {
      w_back: 0,
      w_left: 0,
      w_right: 0,
      w_front: 0,
      center: 0,
    };
    for (const mod of carpentry?.modules ?? []) {
      counts[normalizeWallId(mod.wall_id)] += 1;
    }
    return counts;
  }, [carpentry?.modules]);

  // Conversión limpia mm <-> cm para los inputs
  const toDisplay = (mm: number) =>
    displayUnit === "cm" ? Number((mm / 10).toFixed(1)) : Math.round(mm);
  const toMm = (val: number) => (displayUnit === "cm" ? val * 10 : val);
  const stepValue = displayUnit === "cm" ? 0.5 : 5;

  const isProjectLocked = Boolean(activeProject?.isLocked);
  const isReadOnlyLocked = isProjectLocked && !changeOrderActive;
  const activeProjectKey = `${activeProject?.projectId ?? ""}:${activeProject?.versionNumber ?? ""}:${activeProject?.isLocked ? "1" : "0"}`;

  useEffect(() => {
    setApprovedBasePrice(null);
    setChangeOrderActive(false);
  }, [activeProjectKey]);

  useKeyboardShortcuts({
    disabled: viewer3dOpen || scanOpen || materialsOpen || moduleEditorOpen || newRoomOpen || isReadOnlyLocked,
    onSetViewMode: (mode) => {
      setMasterPlanOpen(false);
      setViewMode(mode);
    },
    onToggleMasterPlan: () => setMasterPlanOpen((v) => !v),
    onToggleShortcutsModal: () => setShortcutsOpen((v) => !v),
  });

  const localBom = useMemo(() => calculateLiveBom(scene), [scene]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const res = await fetch("/api/quote/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene }),
          signal: controller.signal,
        });

        if (res.status === 401) {
          setAuthWarning(true);
          setServerQuote(null);
        } else if (res.ok) {
          const data = (await res.json()) as ServerQuote;
          setAuthWarning(false);
          setServerQuote(data);
          setRoomTotalUsd(scene.space.id, data.publicTotalUsd);
        }
      } catch {
        // Ignorar abortos
      } finally {
        setQuoteLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [scene]);

  async function handleSaveProject() {
    setSaving(true);
    setSaveMessage(null);
    try {
      const syncedRooms = rooms.map((r, i) => (i === activeRoomIndex ? scene : r));
      const res = await fetch("/api/projects/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scene,
          rooms: syncedRooms,
          clientName,
          projectId: activeProject?.projectId ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveMessage(`Error: ${data.error ?? "No se pudo guardar"}`);
      } else {
        setActiveProject({
          projectId: String(data.projectId),
          shareToken: data.shareToken ? String(data.shareToken) : null,
          status: activeProject?.status ?? "DRAFT",
          versionNumber: Number(data.versionNumber ?? 1),
          isLocked: Boolean(data.isLocked ?? false),
          approvedAt: null,
          approvedByName: null,
        });
        setSaveMessage(`✓ Guardado (${String(data.projectId).slice(0, 8)})`);
      }
    } catch {
      setSaveMessage("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyShareLink() {
    if (!activeProject?.shareToken) return;
    const shareUrl = `${window.location.origin}/share/${activeProject.shareToken}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setSaveMessage("Error: no se pudo copiar el enlace");
    }
  }

  function handleStartChangeOrder() {
    setApprovedBasePrice(displayPrice);
    setChangeOrderActive(true);
  }

  function handleQuickAdd(
    zone: "LOWER" | "UPPER" | "TALL",
    fn: SectionFunction,
    options?: {
      count?: number;
      widthMm?: number;
      heightMm?: number;
      depthMm?: number;
      corner_style?: CornerStyle;
      hanging_rods?: number[];
      door_count?: 1 | 2 | 3;
      internal_drawers?: number;
    }
  ) {
    addModule(zone, {
      corner_style: options?.corner_style,
      widthMm: options?.widthMm,
      heightMm: options?.heightMm,
      depthMm: options?.depthMm,
      fn,
      count: options?.count,
      hanging_rods: options?.hanging_rods,
      door_count: options?.door_count,
      internal_drawers: options?.internal_drawers,
    });
  }

  function openViewer3D(tab: "LED" | "SHELVES" | "PLINTH" = "SHELVES") {
    setViewer3dTab(tab);
    setViewer3dOpen(true);
  }

  const localExtrasSummary = useMemo(
    () => calculateExtrasPricing(scene, moduleLed, plinthConfig),
    [scene, moduleLed, plinthConfig]
  );
  const extrasSummary = serverQuote?.extrasBreakdown ?? localExtrasSummary;
  const displayPrice = serverQuote
    ? serverQuote.publicTotalUsd
    : localBom.totalPriceUsd + localExtrasSummary.totalExtrasUsd;
  const totalHouseUsd = rooms.reduce(
    (sum, r) =>
      sum + (r.space.id === scene.space.id ? displayPrice : (roomTotalsUsd[r.space.id] ?? 0)),
    0
  );
  const changeOrderDelta =
    approvedBasePrice !== null ? displayPrice - approvedBasePrice : null;

  function handleCreateRoomSubmit() {
    addRoom({
      name: newRoomName.trim() || `Nuevo ${SPACE_TYPE_LABELS[newRoomType]}`,
      spaceType: newRoomType,
      widthMm: Math.min(12000, Math.max(1200, Math.round(newRoomWidthCm * 10))),
      depthMm: Math.min(12000, Math.max(1200, Math.round(newRoomDepthCm * 10))),
      ceilingMm: Math.min(4500, Math.max(2000, Math.round(newRoomCeilingCm * 10))),
    });
    setNewRoomName("");
    setNewRoomOpen(false);
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Topbar compacta */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/90 px-4">
        {/* Izquierda: Identidad + Nombre editable */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-zinc-950 shadow-sm">
              DP
            </span>
            <span className="text-sm font-bold tracking-tight text-zinc-100">
              DPB Studio
            </span>
          </div>
          <span className="h-5 w-px shrink-0 bg-zinc-800" />
          <div className="flex min-w-0 flex-col">
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre del cliente..."
              aria-label="Nombre del cliente"
              className="w-44 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs font-medium text-zinc-200 outline-none transition hover:border-zinc-700 hover:bg-zinc-950/60 focus:border-amber-500/70 focus:bg-zinc-950"
            />
            <span className="truncate px-1.5 text-[10px] text-zinc-500">
              {scene.space.name}
            </span>
          </div>
        </div>

        {/* Centro: Segmented control Vista + Toggle Unidades */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            {(
              [
                { id: "2D", label: "2D" },
                { id: "3D", label: "3D" },
                { id: "SPLIT", label: "Dividido" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setViewMode(item.id)}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  viewMode === item.id
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            {(["cm", "mm"] as const).map((u) => (
              <button
                key={u}
                onClick={() => setDisplayUnit(u)}
                className={`rounded-md px-2.5 py-1 font-semibold uppercase transition ${
                  displayUnit === u
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Derecha: Acciones principales */}
        <div className="flex shrink-0 items-center gap-2">
          {saveMessage && (
            <span
              className={`max-w-36 truncate rounded-md border px-2 py-1 text-[11px] font-medium ${
                saveMessage.startsWith("Error")
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              }`}
              title={saveMessage}
            >
              {saveMessage}
            </span>
          )}
          <button
            onClick={() => setScanOpen(true)}
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300"
          >
            ✨ Escanear IA
          </button>
          <Link
            href="/projects"
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
          >
            📁 Proyectos
          </Link>
          <Link
            href="/catalog"
            className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
          >
            ⚙️ Catálogo
          </Link>
          <button
            onClick={handleCopyShareLink}
            disabled={!activeProject?.shareToken}
            title={
              activeProject?.shareToken
                ? "Copiar enlace compartido para el cliente"
                : "Guarda el proyecto para generar un enlace compartido"
            }
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
              shareCopied
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700/80 bg-zinc-950 text-zinc-200 hover:border-amber-500/60 hover:text-amber-300"
            }`}
          >
            {shareCopied ? "✓ Enlace copiado" : "🔗 Compartir"}
          </button>
          <button
            onClick={handleSaveProject}
            disabled={saving || isReadOnlyLocked}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Guardando..." : "💾 Guardar"}
          </button>
        </div>
      </header>

      {/* Barra de Habitaciones de la Casa */}
      <div className="flex h-10 shrink-0 items-center gap-2 overflow-x-auto border-b border-zinc-800 bg-zinc-900/70 px-4">
        <span className="shrink-0 text-[11px] font-semibold text-zinc-400">
          🏠 Espacios de la Casa:
        </span>

        <div className="flex items-center gap-1.5">
          {rooms.map((room, idx) => {
            const isActive = idx === activeRoomIndex;
            const rType = room.space.space_type ?? "KITCHEN";
            const modCount =
              (isActive ? scene : room).layers.carpentry?.modules.length ?? 0;
            const rName = isActive ? scene.space.name : room.space.name;

            return (
              <div
                key={`${room.space.id}_${idx}`}
                className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                  isActive
                    ? "border-amber-500/70 bg-amber-500/15 text-amber-200"
                    : "border-zinc-800 bg-zinc-950/80 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => switchRoom(idx)}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>{SPACE_TYPE_ICON_MAP[rType]}</span>
                  <span className="max-w-36 truncate">{rName}</span>
                  <span
                    className={`rounded px-1 text-[10px] ${
                      isActive
                        ? "bg-amber-500/25 text-amber-200"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {modCount}
                  </span>
                </button>
                {rooms.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Eliminar ${rName}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRoom(idx);
                    }}
                    className="ml-0.5 rounded px-1 text-zinc-500 transition hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setNewRoomOpen(true)}
          className="ml-1 shrink-0 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20"
        >
          + Nueva Habitación
        </button>

        <span className="h-5 w-px shrink-0 bg-zinc-800" />

        <button
          type="button"
          onClick={() => setMasterPlanOpen((v) => !v)}
          className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
            masterPlanOpen
              ? "border-sky-400 bg-sky-500 text-zinc-950"
              : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-sky-500/60 hover:text-sky-300"
          }`}
        >
          🗺️ Plano Casa
        </button>

        <button
          type="button"
          onClick={() => addArchitecturalDoor({})}
          className="shrink-0 whitespace-nowrap rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/20"
        >
          + Puerta Entamborada / Paso
        </button>

        <button
          type="button"
          onClick={() => addArchitecturalWindow({})}
          className="shrink-0 whitespace-nowrap rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition hover:border-sky-400 hover:bg-sky-500/20"
        >
          + Ventana
        </button>
      </div>

      {/* Cuerpo de 3 columnas */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar Izquierda */}
        <aside
          className={`flex w-60 shrink-0 flex-col gap-2.5 overflow-y-auto border-r border-zinc-800 bg-zinc-900/60 p-3 ${
            isReadOnlyLocked ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {/* Acordeón 1: Habitación y Rodapié */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-950/70">
            <button
              type="button"
              onClick={() => setOpenRoomSection((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-200 transition hover:text-amber-300"
            >
              <span>📐 Habitación y Rodapié</span>
              <span className="text-xs text-zinc-400">
                {openRoomSection ? "▾" : "▸"}
              </span>
            </button>

            {openRoomSection && (
              <div className="space-y-3 border-t border-zinc-800/80 p-3">
                {/* Tipo de Espacio */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Tipo de espacio
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {SPACE_TYPE_OPTIONS.map((opt, idx) => (
                      <button
                        key={opt.id}
                        onClick={() => setSpaceType(opt.id)}
                        className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          idx === 4 ? "col-span-2 justify-center" : ""
                        } ${
                          spaceType === opt.id
                            ? "border-amber-500 bg-amber-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wall-length-input"
                      className="text-xs text-zinc-300"
                    >
                      Ancho ({displayUnit})
                    </label>
                    <NumericMeasureInput
                      id="wall-length-input"
                      step={stepValue}
                      min={toDisplay(1200)}
                      max={toDisplay(12000)}
                      unitLabel={displayUnit}
                      ariaLabel="Ancho de habitación"
                      value={toDisplay(wallLengthMm)}
                      onChange={(val) => updateWallLength(toMm(val))}
                      className="w-24 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-zinc-100 outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="room-depth-input"
                      className="text-xs text-zinc-300"
                    >
                      Profund. ({displayUnit})
                    </label>
                    <NumericMeasureInput
                      id="room-depth-input"
                      step={stepValue}
                      min={toDisplay(1200)}
                      max={toDisplay(12000)}
                      unitLabel={displayUnit}
                      ariaLabel="Profundidad de habitación"
                      value={toDisplay(roomDepthMm)}
                      onChange={(val) => setRoomDepth(toMm(val))}
                      className="w-24 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-zinc-100 outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="ceiling-height-input"
                      className="text-xs text-zinc-300"
                    >
                      Techo ({displayUnit})
                    </label>
                    <NumericMeasureInput
                      id="ceiling-height-input"
                      step={stepValue}
                      min={toDisplay(2000)}
                      max={toDisplay(4500)}
                      unitLabel={displayUnit}
                      ariaLabel="Altura de techo"
                      value={toDisplay(ceilingHeightMm)}
                      onChange={(val) => updateCeilingHeight(toMm(val))}
                      className="w-24 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-zinc-100 outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Selector Tope / Encimera filtrado por space_type */}
                <div className="space-y-1.5 border-t border-zinc-800/80 pt-2.5">
                  <label
                    htmlFor="countertop-style-select"
                    className="block text-[11px] font-medium text-zinc-300"
                  >
                    🪨 Tope / Encimera
                  </label>
                  <select
                    id="countertop-style-select"
                    value={countertopStyle}
                    onChange={(e) => setCountertopStyle(e.target.value as CountertopStyle)}
                    className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] font-semibold text-zinc-100 outline-none focus:border-amber-500"
                  >
                    {validCountertopStyles.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
                  <button
                    onClick={() => updatePlinthConfig({ enabled: !plinthConfig.enabled })}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      plinthConfig.enabled
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <span>🪵 Rodapié</span>
                    <span className="text-[10px] font-bold uppercase">
                      {plinthConfig.enabled ? "Activo" : "Off"}
                    </span>
                  </button>

                  {plinthConfig.enabled && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {(["PINO", "CEDRO"] as const).map((wood) => (
                          <button
                            key={wood}
                            onClick={() => updatePlinthConfig({ wood })}
                            className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                              plinthConfig.wood === wood
                                ? "border-amber-500/70 bg-amber-500 text-zinc-950"
                                : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            {wood === "PINO" ? "Pino" : "Cedro"}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() =>
                          updatePlinthConfig({
                            laminatedWithFormica: !plinthConfig.laminatedWithFormica,
                          })
                        }
                        className={`w-full rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                          plinthConfig.laminatedWithFormica
                            ? "border-zinc-600 bg-zinc-800 text-zinc-100"
                            : "border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        {plinthConfig.laminatedWithFormica
                          ? "✓ Forrado en Fórmica"
                          : "Madera vista (sin Fórmica)"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Acordeón 2: Módulos y Esquinas */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-950/70">
            <button
              type="button"
              onClick={() => setOpenModulesSection((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-200 transition hover:text-amber-300"
            >
              <span>🪵 Módulos y Esquinas</span>
              <span className="text-xs text-zinc-400">
                {openModulesSection ? "▾" : "▸"}
              </span>
            </button>

            {openModulesSection && (
              <div className="space-y-3 border-t border-zinc-800/80 p-3">
                {/* Subgrupo: Rectos */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Rectos
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => handleQuickAdd("LOWER", "DOORS_WITH_SHELVES")}
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">🚪</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Base Puertas
                      </span>
                    </button>

                    <button
                      onClick={() => handleQuickAdd("LOWER", "DRAWERS", { count: 3 })}
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">🗄️</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Base Gavetas
                      </span>
                    </button>

                    <button
                      onClick={() => handleQuickAdd("UPPER", "DOORS_WITH_SHELVES")}
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">⬆️</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Aéreo
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("UPPER", "LIFT_UP_DOORS", {
                          widthMm: 800,
                          heightMm: 400,
                          depthMm: 350,
                          count: 0,
                        })
                      }
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">⤴️</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Aéreo Elevadizo
                      </span>
                    </button>

                    <button
                      onClick={() => handleQuickAdd("UPPER", "OPEN_SHELVES", { count: 2 })}
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">📚</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Entrepaños
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("LOWER", "FILLER_STRIP", { widthMm: 50 })
                      }
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">📏</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Regleta
                      </span>
                    </button>

                    <button
                      onClick={() => handleQuickAdd("LOWER", "APPLIANCE_SPACE")}
                      className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-left transition hover:border-amber-500/60 hover:bg-zinc-900"
                    >
                      <span className="text-sm leading-none">🔥</span>
                      <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                        + Electrodom.
                      </span>
                    </button>
                  </div>
                </div>

                {/* Subgrupo: Closets / Columnas Altas */}
                <div className="space-y-1.5 border-t border-zinc-800/80 pt-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400/90">
                    Closets (Altos)
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() =>
                        handleQuickAdd("TALL", "DOORS_WITH_SHELVES", {
                          widthMm: 900,
                          heightMm: 2200,
                          depthMm: 600,
                          hanging_rods: [82],
                          door_count: 2,
                          count: 1,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-cyan-400/70 hover:bg-cyan-500/10"
                    >
                      <span className="text-sm leading-none">🚪</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        + Closet Puertas
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("TALL", "SLIDING_DOORS", {
                          widthMm: 1800,
                          heightMm: 2200,
                          depthMm: 600,
                          hanging_rods: [82],
                          door_count: 2,
                          count: 1,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-cyan-400/70 hover:bg-cyan-500/10"
                    >
                      <span className="text-sm leading-none">↔️</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        + Closet Corredizo
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("TALL", "OPEN_SHELVES", {
                          widthMm: 800,
                          heightMm: 2200,
                          depthMm: 600,
                          hanging_rods: [84, 44],
                          count: 1,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-cyan-400/70 hover:bg-cyan-500/10"
                    >
                      <span className="text-sm leading-none">👔</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        + Columna Perchero
                      </span>
                    </button>
                  </div>
                </div>

                {/* Subgrupo: Esquineros y Curvos */}
                <div className="space-y-1.5 border-t border-zinc-800/80 pt-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400/90">
                    Esquineros y Curvos
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() =>
                        handleQuickAdd("LOWER", "DOORS_WITH_SHELVES", {
                          corner_style: "CORNER_L",
                          widthMm: 900,
                          depthMm: 600,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-amber-500/70 hover:bg-amber-500/10"
                    >
                      <span className="text-sm leading-none">📐</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        Esquinero 90°
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("LOWER", "DOORS_WITH_SHELVES", {
                          corner_style: "CORNER_DIAGONAL",
                          widthMm: 900,
                          depthMm: 900,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-amber-500/70 hover:bg-amber-500/10"
                    >
                      <span className="text-sm leading-none">⟋</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        Esquinero Chaflán 45°
                      </span>
                    </button>

                    <button
                      onClick={() =>
                        handleQuickAdd("LOWER", "DOORS_WITH_SHELVES", {
                          corner_style: "ROUNDED_END",
                          widthMm: 750,
                          depthMm: 580,
                        })
                      }
                      className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-zinc-900/70 px-2.5 py-2 text-left transition hover:border-amber-500/70 hover:bg-amber-500/10"
                    >
                      <span className="text-sm leading-none">◠</span>
                      <span className="text-[11px] font-semibold leading-tight text-zinc-200">
                        Remate / Barra Redondeada
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Acordeón 3: Elementos del Área */}
          <section className="rounded-xl border border-cyan-500/25 bg-zinc-950/70">
            <button
              type="button"
              onClick={() => setOpenFixturesSection((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-cyan-300 transition hover:text-cyan-200"
            >
              <span className="truncate">
                🛋️ Elementos de {SPACE_TYPE_LABELS[spaceType]}
              </span>
              <span className="shrink-0 text-xs text-cyan-400">
                {openFixturesSection ? "▾" : "▸"}
              </span>
            </button>

            {openFixturesSection && (
              <div className="space-y-2 border-t border-cyan-500/20 p-3">
                <select
                  aria-label="Filtrar por subcategoría"
                  value={fixtureSubcategory}
                  onChange={(e) => setFixtureSubcategory(e.target.value)}
                  className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 outline-none focus:border-cyan-500"
                >
                  <option value="ALL">Todas ({areaFixtures.length})</option>
                  {fixtureSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={fixtureSearch}
                  onChange={(e) => setFixtureSearch(e.target.value)}
                  placeholder="Buscar elemento..."
                  aria-label="Buscar elemento"
                  className="w-full rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200 placeholder-zinc-500 outline-none focus:border-cyan-500"
                />

                {filteredAreaFixtures.length === 0 ? (
                  <div className="py-2 text-center text-[10px] text-zinc-500">
                    Sin coincidencias
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {filteredAreaFixtures.map((item) => (
                      <button
                        key={item.type}
                        onClick={() => addFixture(item.type)}
                        className="flex flex-col items-start gap-1 rounded-lg border border-cyan-500/20 bg-zinc-900/70 p-2 text-left transition hover:border-cyan-400/70 hover:bg-cyan-500/10"
                      >
                        <span className="text-sm leading-none">{item.icon}</span>
                        <span className="text-[10px] font-semibold leading-tight text-zinc-200">
                          + {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="mt-auto rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-2.5 text-[10px] leading-relaxed text-zinc-500">
            <div className="font-semibold text-zinc-400">Consejo CAD</div>
            Arrastra módulos en 2D con imán automático o haz clic en 3D para editar entrepaños y LED.
          </div>
        </aside>

        {/* Lienzo Central */}
        <main className="relative flex flex-1 min-w-0 flex-col bg-zinc-950">
          {isProjectLocked && !changeOrderActive && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs">
              <span className="font-semibold text-emerald-300">
                🔒 Diseño Aprobado — Presupuesto base congelado: $
                {displayPrice.toLocaleString("en-US")} USD
              </span>
              <button
                onClick={handleStartChangeOrder}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-bold text-zinc-950 transition hover:bg-amber-400"
              >
                + Crear Orden de Cambio
              </button>
            </div>
          )}
          <div className="flex flex-1 min-h-0 w-full overflow-hidden">
            {masterPlanOpen ? (
              <MasterFloorPlan2D onOpenRoom={() => setMasterPlanOpen(false)} />
            ) : (
              <>
            {(viewMode === "2D" || viewMode === "SPLIT") && (
              <div
                className={
                  viewMode === "SPLIT"
                    ? "flex h-full w-1/2 min-w-0 flex-col border-r border-zinc-800"
                    : "flex h-full w-full min-w-0 flex-col"
                }
              >
                {/* Barra compacta de Plano Activo */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/90 px-3 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Plano Activo
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                      {WALL_ZONE_OPTIONS.map((w) => {
                        const active = normalizeWallId(activeWallId) === w.id;
                        const count = wallCounts[w.id];
                        return (
                          <button
                            key={w.id}
                            onClick={() => handleSelectWallTab(w.id)}
                            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                              active
                                ? w.id === "center"
                                  ? "bg-emerald-500 text-zinc-950"
                                  : "bg-amber-500 text-zinc-950"
                                : "text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            <span>{w.icon}</span>
                            <span>{w.label}</span>
                            <span
                              className={`rounded px-1 text-[10px] font-bold ${
                                active
                                  ? "bg-zinc-950/20 text-zinc-950"
                                  : "bg-zinc-800 text-zinc-300"
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                      <button
                        type="button"
                        onClick={() => setEditor2dViewMode("ELEVATION")}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          editor2dViewMode === "ELEVATION"
                            ? "bg-amber-500 text-zinc-950"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <span>📐</span>
                        <span>Alzado</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditor2dViewMode("TOP_DOWN")}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          editor2dViewMode === "TOP_DOWN"
                            ? "bg-emerald-500 text-zinc-950"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <span>🗺️</span>
                        <span>Planta</span>
                      </button>
                    </div>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <CarpentryEditor2D viewMode={editor2dViewMode} />
                </div>
              </div>
            )}
            {(viewMode === "3D" || viewMode === "SPLIT") && (
              <div
                className={
                  viewMode === "SPLIT"
                    ? "h-full w-1/2 min-w-0"
                    : "h-full w-full min-w-0"
                }
              >
                <CarpentryViewer3D />
              </div>
            )}
              </>
            )}
          </div>

          {/* Dock flotante inferior centrado */}
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/90 px-3 py-1.5 shadow-2xl backdrop-blur">
            <button
              onClick={() => openViewer3D("SHELVES")}
              className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-800 hover:text-amber-300"
            >
              🔍 3D Pantalla Completa
            </button>
            <span className="h-4 w-px bg-zinc-700/80" />
            <button
              onClick={() => setMaterialsOpen(true)}
              className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/15"
            >
              🎨 Materiales
              <span className="ml-1.5 hidden text-[10px] font-medium text-zinc-400 sm:inline">
                ({finishType})
              </span>
            </button>
            <span className="h-4 w-px bg-zinc-700/80" />
            <button
              onClick={toggleDoorsOpen}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                doorsOpen
                  ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  : "text-zinc-200 hover:bg-zinc-800"
              }`}
            >
              {doorsOpen ? "🚪 Cerrar Puertas" : "🚪 Abrir Puertas"}
            </button>

            {rooms.length > 1 && (
              <>
                <span className="h-4 w-px bg-zinc-700/80" />
                <div className="flex items-center gap-0.5 rounded-full bg-zinc-950/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setView3DScope("HOUSE")}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      view3DScope === "HOUSE"
                        ? "bg-sky-500 text-zinc-950"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    🏠 Toda la Casa
                  </button>
                  <button
                    type="button"
                    onClick={() => setView3DScope("ACTIVE_ROOM")}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      view3DScope === "ACTIVE_ROOM"
                        ? "bg-amber-500 text-zinc-950"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    🚪 Habitación Actual
                  </button>
                </div>
              </>
            )}

            <span className="h-4 w-px bg-zinc-700/80" />
            <button
              type="button"
              onClick={() => setShortcutsOpen((v) => !v)}
              title="Atajos de teclado (?)"
              className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold text-zinc-300 transition hover:bg-zinc-800 hover:text-amber-300"
            >
              ⌨️
            </button>
          </div>
        </main>

        {/* Inspector Derecho */}
        <aside className="flex w-80 shrink-0 flex-col min-h-0 border-l border-zinc-800 bg-zinc-900/80">
          {/* Zona superior scrollable: Propiedades */}
          <div
            className={`flex-1 space-y-4 overflow-y-auto p-4 ${
              isReadOnlyLocked ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {validationAlert && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 text-xs text-rose-200">
                ⚠️ {validationAlert}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {selectedWindow
                  ? "Ventana Arquitectónica"
                  : selectedDoor
                  ? "Puerta Entamborada / Paso"
                  : selectedFixture
                  ? "Elemento de Ambiente"
                  : "Inspector"}
              </h2>
              {selectedModule && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openViewer3D("LED")}
                    className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    💡 LED{selectedLedCount > 0 ? ` (${selectedLedCount})` : ""}
                  </button>
                  <button
                    onClick={() => removeModule(selectedModule.id)}
                    className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </div>

            {selectedWindow ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-sky-500/30 bg-zinc-950/80 px-3 py-2">
                  <div>
                    <div className="text-xs font-bold text-sky-300">
                      Ventana
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      Solo arquitectónica • No altera precio
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeArchitecturalWindow(selectedWindow.id)}
                    className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    🗑️ Eliminar
                  </button>
                </div>

                <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <div className="text-[11px] font-medium text-zinc-400">Pared</div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: "w_back", label: "Trasera" },
                        { id: "w_left", label: "Izquierda" },
                        { id: "w_right", label: "Derecha" },
                        { id: "w_front", label: "Frontal" },
                      ] as { id: ArchitecturalDoorWallId; label: string }[]
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          updateArchitecturalWindow(selectedWindow.id, { wall_id: w.id })
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          selectedWindow.wall_id === w.id
                            ? "border-sky-500 bg-sky-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-zinc-400">Estilo</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "SLIDING", label: "Corrediza" },
                        { id: "FIXED", label: "Fija" },
                        { id: "FLOOR_TO_CEILING", label: "Piso-Techo" },
                      ] as { id: ArchitecturalWindowStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateArchitecturalWindow(selectedWindow.id, {
                            style: opt.id,
                            ...(opt.id === "FLOOR_TO_CEILING"
                              ? { sill_height_mm: 0, height_mm: Math.max(2000, ceilingHeightMm - 150) }
                              : {}),
                          })
                        }
                        className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                          selectedWindow.style === opt.id
                            ? "border-sky-500 bg-sky-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-zinc-400">Marco</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "BLACK", label: "Negro" },
                        { id: "WHITE", label: "Blanco" },
                        { id: "ALUMINUM", label: "Aluminio" },
                      ] as { id: ArchitecturalWindowFrameColor; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateArchitecturalWindow(selectedWindow.id, { frame_color: opt.id })
                        }
                        className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                          selectedWindow.frame_color === opt.id
                            ? "border-amber-500 bg-amber-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-zinc-500">Ancho ({displayUnit})</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={toDisplay(400)}
                      max={toDisplay(6000)}
                      unitLabel={displayUnit}
                      ariaLabel="Ancho de la ventana"
                      value={toDisplay(selectedWindow.width_mm)}
                      onChange={(val) =>
                        updateArchitecturalWindow(selectedWindow.id, {
                          width_mm: Math.max(400, Math.round(toMm(val))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Alto ({displayUnit})</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={toDisplay(400)}
                      max={toDisplay(ceilingHeightMm)}
                      unitLabel={displayUnit}
                      ariaLabel="Alto de la ventana"
                      value={toDisplay(selectedWindow.height_mm)}
                      onChange={(val) =>
                        updateArchitecturalWindow(selectedWindow.id, {
                          height_mm: Math.max(400, Math.min(ceilingHeightMm, Math.round(toMm(val)))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Antepecho ({displayUnit})</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={0}
                      max={toDisplay(ceilingHeightMm - selectedWindow.height_mm)}
                      unitLabel={displayUnit}
                      ariaLabel="Altura desde piso de la ventana"
                      value={toDisplay(selectedWindow.sill_height_mm)}
                      onChange={(val) =>
                        updateArchitecturalWindow(selectedWindow.id, {
                          sill_height_mm: Math.max(0, Math.round(toMm(val))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Posición X ({displayUnit})</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={0}
                      unitLabel={displayUnit}
                      ariaLabel="Posición X de la ventana"
                      value={toDisplay(selectedWindow.offset_mm)}
                      onChange={(val) =>
                        updateArchitecturalWindow(selectedWindow.id, {
                          offset_mm: Math.max(0, Math.round(toMm(val))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeArchitecturalWindow(selectedWindow.id)}
                  className="w-full rounded-lg border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
                >
                  🗑️ Eliminar Ventana
                </button>
              </div>
            ) : selectedDoor ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-zinc-950/80 px-3 py-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-300">
                      Puerta Arquitectónica
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {toDisplay(selectedDoor.width_mm)} × {toDisplay(selectedDoor.height_mm)} {displayUnit}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeArchitecturalDoor(selectedDoor.id)}
                    className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    Eliminar
                  </button>
                </div>

                <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <div className="text-[11px] font-medium text-zinc-400">Muro</div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: "w_back", label: "Trasera" },
                        { id: "w_left", label: "Izquierda" },
                        { id: "w_right", label: "Derecha" },
                        { id: "w_front", label: "Frontal" },
                      ] as { id: ArchitecturalDoorWallId; label: string }[]
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          updateArchitecturalDoor(selectedDoor.id, { wall_id: w.id })
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          selectedDoor.wall_id === w.id
                            ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-zinc-500">Pos. ({displayUnit})</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={0}
                      unitLabel={displayUnit}
                      ariaLabel="Posición de la puerta"
                      value={toDisplay(selectedDoor.offset_mm)}
                      onChange={(val) =>
                        updateArchitecturalDoor(selectedDoor.id, {
                          offset_mm: Math.max(0, Math.round(toMm(val))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Ancho</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={toDisplay(700)}
                      max={toDisplay(1000)}
                      unitLabel={displayUnit}
                      ariaLabel="Ancho de la puerta"
                      value={toDisplay(selectedDoor.width_mm)}
                      onChange={(val) =>
                        updateArchitecturalDoor(selectedDoor.id, {
                          width_mm: Math.max(700, Math.min(1000, Math.round(toMm(val)))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Alto</label>
                    <NumericMeasureInput
                      step={stepValue}
                      min={toDisplay(2000)}
                      max={toDisplay(2400)}
                      unitLabel={displayUnit}
                      ariaLabel="Alto de la puerta"
                      value={toDisplay(selectedDoor.height_mm)}
                      onChange={(val) =>
                        updateArchitecturalDoor(selectedDoor.id, {
                          height_mm: Math.max(2000, Math.min(2400, Math.round(toMm(val)))),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Sentido de apertura
                  </label>
                  <select
                    value={selectedDoor.swing_dir}
                    onChange={(e) =>
                      updateArchitecturalDoor(selectedDoor.id, {
                        swing_dir: e.target.value as ArchitecturalDoorSwing,
                      })
                    }
                    className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-[11px] text-zinc-100 outline-none focus:border-emerald-500"
                  >
                    <option value="IN_LEFT">Adentro Izquierda</option>
                    <option value="IN_RIGHT">Adentro Derecha</option>
                    <option value="OUT_LEFT">Afuera Izquierda</option>
                    <option value="OUT_RIGHT">Afuera Derecha</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Habitación que conecta
                  </label>
                  <select
                    value={selectedDoor.connected_room_id ?? ""}
                    onChange={(e) =>
                      updateArchitecturalDoor(selectedDoor.id, {
                        connected_room_id: e.target.value || null,
                      })
                    }
                    className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-[11px] text-zinc-100 outline-none focus:border-emerald-500"
                  >
                    <option value="">Ninguna / Paso exterior</option>
                    {rooms
                      .filter((r) => r.space.id !== scene.space.id)
                      .map((r) => (
                        <option key={r.space.id} value={r.space.id}>
                          {r.space.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateArchitecturalDoor(selectedDoor.id, {
                        quote_door: !selectedDoor.quote_door,
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      selectedDoor.quote_door
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400"
                    }`}
                  >
                    <span className="text-left leading-tight">
                      Cotizar Puerta Entamborada (Esqueleto Pino + MDF)
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] font-bold">
                      {selectedDoor.quote_door ? "ON" : "OFF"}
                    </span>
                  </button>

                  {selectedDoor.quote_door && (
                    <>
                      <div className="grid grid-cols-2 gap-1">
                        {(["FORMICA", "VENEER"] as const).map((clad) => (
                          <button
                            key={clad}
                            type="button"
                            onClick={() =>
                              updateArchitecturalDoor(selectedDoor.id, {
                                cladding_type: clad,
                              })
                            }
                            className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                              selectedDoor.cladding_type === clad
                                ? "border-amber-500 bg-amber-500 text-zinc-950"
                                : "border-zinc-800 bg-zinc-900 text-zinc-300"
                            }`}
                          >
                            {clad === "FORMICA" ? "Fórmica" : "Chapilla"}
                          </button>
                        ))}
                      </div>

                      <select
                        value={selectedDoor.swatch_id}
                        onChange={(e) =>
                          updateArchitecturalDoor(selectedDoor.id, {
                            swatch_id: e.target.value,
                          })
                        }
                        className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-100 outline-none focus:border-amber-500"
                      >
                        {FORMICA_SWATCHES.map((sw) => (
                          <option key={sw.id} value={sw.id}>
                            {sw.name} ({sw.finish === "GLOSS" ? "Brill." : "Mate"})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          updateArchitecturalDoor(selectedDoor.id, {
                            include_frame: !selectedDoor.include_frame,
                          })
                        }
                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          selectedDoor.include_frame
                            ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-900 text-zinc-400"
                        }`}
                      >
                        <span>Incluir Marco + Chambranas</span>
                        <span className="text-[10px] font-bold">
                          {selectedDoor.include_frame ? "SI" : "NO"}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : selectedFixture ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-cyan-500/30 bg-zinc-950/80 px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-cyan-200">
                      {selectedFixture.label}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Solo visual • No altera precio
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                    {toDisplay(selectedFixture.dimensions.width)} ×{" "}
                    {toDisplay(selectedFixture.dimensions.height)} {displayUnit}
                  </span>
                </div>

                {/* Ubicación */}
                <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Ubicación
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {WALL_ZONE_OPTIONS.map((w) => {
                      const isCurrent = normalizeWallId(selectedFixture.wall_id) === w.id;
                      return (
                        <button
                          key={w.id}
                          onClick={() => {
                            updateFixture(selectedFixture.id, { wall_id: w.id });
                            setActiveWallId(w.id);
                          }}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                            isCurrent
                              ? "border-cyan-500 bg-cyan-500 text-zinc-950"
                              : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                          }`}
                        >
                          {w.icon} {w.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dimensiones */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Dimensiones ({displayUnit})
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-500">Ancho</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Ancho del elemento"
                        value={toDisplay(selectedFixture.dimensions.width)}
                        onChange={(val) =>
                          updateFixture(selectedFixture.id, {
                            dimensions: { width: toMm(val) },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Alto</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Alto del elemento"
                        value={toDisplay(selectedFixture.dimensions.height)}
                        onChange={(val) =>
                          updateFixture(selectedFixture.id, {
                            dimensions: { height: toMm(val) },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Prof.</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Profundidad del elemento"
                        value={toDisplay(selectedFixture.dimensions.depth)}
                        onChange={(val) =>
                          updateFixture(selectedFixture.id, {
                            dimensions: { depth: toMm(val) },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Posición X / Y / (Z si es centro) */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Posición ({displayUnit})
                  </div>
                  <div
                    className={`grid gap-2 text-xs ${
                      normalizeWallId(selectedFixture.wall_id) === "center"
                        ? "grid-cols-3"
                        : "grid-cols-2"
                    }`}
                  >
                    <div>
                      <label className="text-[10px] text-zinc-500">Eje X</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={0}
                        unitLabel={displayUnit}
                        ariaLabel="Posición X del elemento"
                        value={toDisplay(selectedFixture.position.x)}
                        onChange={(val) =>
                          updateFixture(selectedFixture.id, {
                            position: { x: toMm(val) },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Altura Y</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={0}
                        unitLabel={displayUnit}
                        ariaLabel="Altura Y del elemento"
                        value={toDisplay(selectedFixture.position.y)}
                        onChange={(val) =>
                          updateFixture(selectedFixture.id, {
                            position: { y: toMm(val) },
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                      />
                    </div>
                    {normalizeWallId(selectedFixture.wall_id) === "center" && (
                      <div>
                        <label className="text-[10px] text-zinc-500">Eje Z</label>
                        <NumericMeasureInput
                          step={stepValue}
                          min={0}
                          unitLabel={displayUnit}
                          ariaLabel="Posición Z del elemento"
                          value={toDisplay(selectedFixture.position.z)}
                          onChange={(val) =>
                            updateFixture(selectedFixture.id, {
                              position: { z: toMm(val) },
                            })
                          }
                          className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-cyan-500"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Rotación */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Rotación
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([0, 90, 180, 270] as RotationDeg[]).map((deg) => (
                      <button
                        key={deg}
                        onClick={() =>
                          updateFixture(selectedFixture.id, { rotation_deg: deg })
                        }
                        className={`rounded-md border py-1 text-[11px] font-semibold transition ${
                          (selectedFixture.rotation_deg ?? 0) === deg
                            ? "border-cyan-500 bg-cyan-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => removeFixture(selectedFixture.id)}
                  className="w-full rounded-lg border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
                >
                  Eliminar Elemento
                </button>
              </div>
            ) : selectedModule ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2">
                  <div>
                    <div className="text-xs font-bold text-zinc-100">
                      {selectedModule.id}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Zona {selectedModule.zone}
                    </div>
                  </div>
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    {toDisplay(selectedModule.dimensions.width)} ×{" "}
                    {toDisplay(selectedModule.dimensions.height)} {displayUnit}
                  </span>
                </div>

                <button
                  onClick={() => setModuleEditorOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                >
                  🎛️ Editar Caras y Texturas
                </button>

                {/* Ubicación en Habitación */}
                <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Ubicación
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {WALL_ZONE_OPTIONS.map((w) => {
                      const isCurrent = normalizeWallId(selectedModule.wall_id) === w.id;
                      return (
                        <button
                          key={w.id}
                          onClick={() => {
                            updateModulePlacement(selectedModule.id, { wall_id: w.id });
                            setActiveWallId(w.id);
                          }}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                            isCurrent
                              ? w.id === "center"
                                ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                                : "border-amber-500 bg-amber-500 text-zinc-950"
                              : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                          }`}
                        >
                          {w.icon} {w.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {normalizeWallId(selectedModule.wall_id) === "center" && (
                    <div className="space-y-2 border-t border-zinc-800/80 pt-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor="mod-z-input"
                          className="text-[11px] text-zinc-400"
                        >
                          Dist. pared trasera Z ({displayUnit})
                        </label>
                        <NumericMeasureInput
                          id="mod-z-input"
                          step={stepValue}
                          min={0}
                          unitLabel={displayUnit}
                          ariaLabel="Distancia pared trasera Z del módulo"
                          value={toDisplay(selectedModule.position.z)}
                          onChange={(val) =>
                            updateModulePlacement(selectedModule.id, {
                              z: toMm(val),
                            })
                          }
                          className="w-20 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-zinc-100 outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-medium text-zinc-500">
                          Rotación
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {([0, 90, 180, 270] as RotationDeg[]).map((deg) => (
                            <button
                              key={deg}
                              onClick={() =>
                                updateModulePlacement(selectedModule.id, {
                                  rotation_deg: deg,
                                })
                              }
                              className={`rounded-md border py-1 text-[11px] font-semibold transition ${
                                (selectedModule.rotation_deg ?? 0) === deg
                                  ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Dimensiones */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Dimensiones ({displayUnit})
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-500">Ancho</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Ancho del módulo"
                        value={toDisplay(selectedModule.dimensions.width)}
                        onChange={(val) =>
                          updateModuleDimensions(selectedModule.id, {
                            width: toMm(val),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Alto</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Alto del módulo"
                        value={toDisplay(selectedModule.dimensions.height)}
                        onChange={(val) =>
                          updateModuleDimensions(selectedModule.id, {
                            height: toMm(val),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Prof.</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={toDisplay(10)}
                        unitLabel={displayUnit}
                        ariaLabel="Profundidad del módulo"
                        value={toDisplay(selectedModule.dimensions.depth)}
                        onChange={(val) =>
                          updateModuleDimensions(selectedModule.id, {
                            depth: toMm(val),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Posición X / Y */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    Posición ({displayUnit})
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-500">Eje X</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={0}
                        unitLabel={displayUnit}
                        ariaLabel="Posición X del módulo"
                        value={toDisplay(selectedModule.position.x)}
                        onChange={(val) =>
                          updateModulePosition(selectedModule.id, {
                            x: toMm(val),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-500">Altura piso Y</label>
                      <NumericMeasureInput
                        step={stepValue}
                        min={0}
                        unitLabel={displayUnit}
                        ariaLabel="Altura piso Y del módulo"
                        value={toDisplay(selectedModule.position.y)}
                        onChange={(val) =>
                          updateModulePosition(selectedModule.id, {
                            y: toMm(val),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-100 outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Salpicadero manual por módulo (LOWER y no en centro/isla) */}
                {selectedModule.zone === "LOWER" &&
                  normalizeWallId(selectedModule.wall_id) !== "center" && (
                    <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateModuleBacksplash(selectedModule.id, {
                            has_backsplash: !selectedModule.has_backsplash,
                          })
                        }
                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                          selectedModule.has_backsplash
                            ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        <span>🧱 Salpicadero en este módulo</span>
                        <span className="text-[10px] font-bold uppercase">
                          {selectedModule.has_backsplash ? "ON" : "OFF"}
                        </span>
                      </button>

                      {selectedModule.has_backsplash && (
                        <div className="grid grid-cols-2 gap-1 pt-0.5">
                          {(
                            [
                              { id: "MARBLE_GREEN", label: "Mármol Verde" },
                              { id: "MARBLE_WHITE", label: "Mármol Blanco" },
                              { id: "MARBLE_NERO", label: "Negro Marquina" },
                              { id: "STONE_GREY", label: "Piedra Gris" },
                            ] as { id: BacksplashStyleOption; label: string }[]
                          ).map((opt) => {
                            const active =
                              (selectedModule.backsplash_style ?? "MARBLE_GREEN") ===
                              opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  updateModuleBacksplash(selectedModule.id, {
                                    backsplash_style: opt.id,
                                  })
                                }
                                className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                                  active
                                    ? "border-emerald-500 bg-emerald-600 text-white"
                                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                {/* Tipo de Esquina / Remate */}
                {currentFunction !== "FILLER_STRIP" && (
                  <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="text-[11px] font-medium text-zinc-400">
                      Unión / Remate
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "NONE", label: "Recto" },
                          { id: "CORNER_L", label: "Esquinero 90°" },
                          { id: "CORNER_DIAGONAL", label: "Chaflán 45°" },
                          { id: "ROUNDED_END", label: "Redondeado" },
                        ] as { id: CornerStyle; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() =>
                            updateModuleCornerStyle(selectedModule.id, opt.id)
                          }
                          className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                            (selectedModule.corner_style ?? "NONE") === opt.id
                              ? "border-amber-500 bg-amber-500 text-zinc-950"
                              : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Función del espacio */}
                {currentFunction !== "FILLER_STRIP" && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-zinc-400">
                      Función del espacio
                    </div>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DOORS_WITH_SHELVES")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DOORS_WITH_SHELVES"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Puertas con Bisagras + Entrepaño
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "SLIDING_DOORS")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "SLIDING_DOORS"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Puertas Corredizas (Riel)
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "LIFT_UP_DOORS")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "LIFT_UP_DOORS"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Puerta Elevadiza (Pistón)
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "DRAWERS", 3)
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "DRAWERS"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Gavetas (3 cajones)
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "OPEN_SHELVES", 2)
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "OPEN_SHELVES"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Solo Entrepaños Abiertos
                    </button>
                    <button
                      onClick={() =>
                        updateModuleFunction(selectedModule.id, "APPLIANCE_SPACE")
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        currentFunction === "APPLIANCE_SPACE"
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Espacio para Electrodoméstico
                    </button>
                  </div>
                )}

                {/* Controles de Closet: Percheros, Hojas de Puerta y Gavetas Internas */}
                {(selectedModule.zone === "TALL" ||
                  selectedModule.dimensions.height >= 1400 ||
                  spaceType === "CLOSET" ||
                  currentFunction === "SLIDING_DOORS") &&
                  currentFunction !== "FILLER_STRIP" &&
                  currentFunction !== "APPLIANCE_SPACE" && (
                    <div className="space-y-3 rounded-lg border border-cyan-500/25 bg-zinc-950/70 p-3 text-xs">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-cyan-300">
                          👔 Percheros
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { label: "Ninguno", rods: [] as number[] },
                              { label: "1 Tubo", rods: [82] },
                              { label: "2 Tubos", rods: [84, 44] },
                            ] as const
                          ).map((opt) => {
                            const curLen = (selectedModule.hanging_rods ?? []).length;
                            const active = curLen === opt.rods.length;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  setModuleHangingRods(selectedModule.id, [...opt.rods])
                                }
                                className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                                  active
                                    ? "border-cyan-500 bg-cyan-500 text-zinc-950"
                                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {(currentFunction === "DOORS_WITH_SHELVES" ||
                        currentFunction === "SLIDING_DOORS") && (
                        <div className="space-y-1.5 border-t border-zinc-800/80 pt-2">
                          <div className="text-[11px] font-semibold text-zinc-300">
                            🚪 Hojas de Puerta
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {(
                              [
                                { label: "Auto", val: undefined },
                                { label: "1", val: 1 },
                                { label: "2", val: 2 },
                                { label: "3", val: 3 },
                              ] as { label: string; val: 1 | 2 | 3 | undefined }[]
                            ).map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  setModuleDoorCount(selectedModule.id, opt.val)
                                }
                                className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                                  selectedModule.door_count === opt.val
                                    ? "border-amber-500 bg-amber-500 text-zinc-950"
                                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {currentFunction !== "DRAWERS" && (
                        <div className="space-y-1.5 border-t border-zinc-800/80 pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-zinc-300">
                              🗄️ Gavetas Internas
                            </span>
                            <span className="text-[10px] font-bold text-amber-300">
                              {selectedModule.internal_drawers ?? 0}
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {[0, 1, 2, 3, 4].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() =>
                                  setModuleInternalDrawers(selectedModule.id, cnt)
                                }
                                className={`rounded-md border py-1 text-[10px] font-semibold transition ${
                                  (selectedModule.internal_drawers ?? 0) === cnt
                                    ? "border-amber-500 bg-amber-500 text-zinc-950"
                                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {/* Entrepaños */}
                {(currentFunction === "DOORS_WITH_SHELVES" ||
                  currentFunction === "OPEN_SHELVES" ||
                  currentFunction === "SLIDING_DOORS") &&
                  (() => {
                    const sec = selectedModule.sections[0];
                    const shelfCount =
                      sec?.config?.shelf_count ??
                      (currentFunction === "OPEN_SHELVES" ? 2 : 1);
                    const positions =
                      moduleShelfPositions[selectedModule.id] ??
                      Array.from({ length: shelfCount }, (_, i) =>
                        Math.round(((i + 1) * 100) / (shelfCount + 1))
                      );

                    return (
                      <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-300">
                            Entrepaños ({shelfCount})
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setModuleShelfCount(selectedModule.id, 0)}
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                              title="Quitar todos para objetos grandes"
                            >
                              Vaciar (0)
                            </button>
                            <button
                              onClick={() =>
                                setModuleShelfCount(selectedModule.id, shelfCount - 1)
                              }
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:border-amber-500"
                            >
                              −
                            </button>
                            <button
                              onClick={() =>
                                setModuleShelfCount(selectedModule.id, shelfCount + 1)
                              }
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:border-amber-500"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {positions.length === 0 ? (
                          <div className="text-[11px] text-zinc-500">
                            Espacio libre completo (sin entrepaños).
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1">
                            {positions.map((pct, idx) => {
                              const heightMm = Math.round(
                                (pct / 100) * selectedModule.dimensions.height
                              );
                              return (
                                <div key={idx} className="space-y-0.5">
                                  <div className="flex justify-between text-[11px] text-zinc-400">
                                    <span>Entrepaño #{idx + 1}</span>
                                    <span className="font-semibold text-amber-300">
                                      a {toDisplay(heightMm)} {displayUnit} del piso
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={8}
                                    max={92}
                                    value={pct}
                                    onChange={(e) =>
                                      updateShelfPosition(
                                        selectedModule.id,
                                        idx,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-full accent-amber-500"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-8 text-center">
                <span className="text-2xl opacity-70">🎯</span>
                <p className="mt-2 text-xs font-medium text-zinc-300">
                  Ningún módulo seleccionado
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Haz clic en un módulo del lienzo 2D o 3D para editar sus medidas, función y extras.
                </p>

                <div className="mt-5 w-full space-y-1.5 border-t border-zinc-800/80 pt-3 text-left text-[11px] text-zinc-400">
                  <div className="flex items-center justify-between">
                    <span>Mover 1 cm</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      ↑ ↓ ← →
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Mover 5 cm</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      Shift + ↑↓←→
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Deseleccionar</span>
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      Esc
                    </kbd>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Zona inferior fija: Tarjeta Financiera Oficial */}
          <div className="shrink-0 space-y-3 border-t border-zinc-800 bg-zinc-950/90 p-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  {serverQuote ? "Precio Oficial (BD)" : "Presupuesto Estimado"}
                </span>
                {quoteLoading && (
                  <span className="text-[10px] text-zinc-500">Calculando...</span>
                )}
              </div>

              <div className="text-3xl font-extrabold tracking-tight text-white">
                ${displayPrice.toLocaleString("en-US")}
                <span className="ml-1.5 text-xs font-semibold text-zinc-400">USD</span>
              </div>

              {rooms.length > 1 && (
                <div className="space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 text-zinc-300">
                    <span className="truncate">
                      Habitación actual ({scene.space.name}):
                    </span>
                    <span className="shrink-0 font-bold text-white">
                      ${displayPrice.toLocaleString("en-US")} USD
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-amber-500/20 pt-1 text-amber-300">
                    <span className="font-semibold">
                      Total Casa ({rooms.length} espacios):
                    </span>
                    <span className="shrink-0 font-extrabold">
                      ${totalHouseUsd.toLocaleString("en-US")} USD
                    </span>
                  </div>
                </div>
              )}

              {changeOrderDelta !== null && (
                <div
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    changeOrderDelta > 0
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      : changeOrderDelta < 0
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  <span>Orden de Cambio:</span>
                  <span>
                    {changeOrderDelta > 0 ? "+" : changeOrderDelta < 0 ? "-" : ""}$
                    {Math.abs(changeOrderDelta).toLocaleString("en-US")} USD
                  </span>
                </div>
              )}

              {authWarning && (
                <div className="text-[11px] text-amber-400">
                  <Link href="/login" className="underline hover:text-amber-300">
                    Inicia sesión
                  </Link>{" "}
                  para cotizar con tu catálogo real.
                </div>
              )}

              {extrasSummary.totalExtrasUsd > 0 && (
                <div className="space-y-0.5 rounded-lg border border-zinc-800/80 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] text-zinc-400">
                  {extrasSummary.led.totalUsd > 0 && (
                    <div className="flex justify-between">
                      <span>LED ({extrasSummary.led.linearMeters} ml)</span>
                      <span className="font-medium text-amber-300">
                        +${extrasSummary.led.totalUsd} USD
                      </span>
                    </div>
                  )}
                  {extrasSummary.plinth.totalUsd > 0 && (
                    <div className="flex justify-between">
                      <span>Rodapié ({extrasSummary.plinth.linearMeters} ml)</span>
                      <span className="font-medium text-amber-300">
                        +${extrasSummary.plinth.totalUsd} USD
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between pt-0.5 text-[10px] text-zinc-500">
                <span>
                  {serverQuote?.metrics?.totalBoardM2 ??
                    localBom.carcassM2 + localBom.frontsM2}{" "}
                  m² tableros
                </span>
                <span>
                  {serverQuote?.metrics?.hingesCount ?? localBom.hingesCount} bis. ·{" "}
                  {serverQuote?.metrics?.slidesPairs ?? localBom.drawerSlidesPairs} corr.
                </span>
              </div>
            </div>

            {/* Conmutador Calidad */}
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1 text-xs">
              <button
                onClick={() => setQualityTier("STANDARD")}
                disabled={isReadOnlyLocked}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "STANDARD"
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Estándar
              </button>
              <button
                onClick={() => setQualityTier("PREMIUM")}
                disabled={isReadOnlyLocked}
                className={`rounded-md py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  qualityTier === "PREMIUM"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                ★ Premium
              </button>
            </div>

            {/* Exportación PDF y CSV */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  downloadQuotePdf({
                    scene,
                    clientName,
                    totalPriceUsd: displayPrice,
                    displayUnit,
                    moduleLed,
                    plinthConfig,
                  })
                }
                className="rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-xs font-semibold text-zinc-100 transition hover:border-amber-500/60 hover:text-amber-300"
              >
                📄 PDF
              </button>
              <button
                onClick={() =>
                  downloadCutlistCsv(scene, clientName, moduleLed, plinthConfig)
                }
                className="rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-xs font-semibold text-zinc-100 transition hover:border-emerald-500/60 hover:text-emerald-300"
              >
                📐 CSV
              </button>
            </div>
          </div>
        </aside>
      </div>

      <MaterialsModal open={materialsOpen} onClose={() => setMaterialsOpen(false)} />
      <ModuleEditorModal
        open={moduleEditorOpen}
        onClose={() => setModuleEditorOpen(false)}
        moduleId={selectedModuleId}
      />
      <ScanPlanModal open={scanOpen} onClose={() => setScanOpen(false)} />
      <Viewer3DModal
        open={viewer3dOpen}
        onClose={() => setViewer3dOpen(false)}
        displayPrice={displayPrice}
        extrasBreakdown={extrasSummary}
        onOpenMaterials={() => setMaterialsOpen(true)}
        initialTab={viewer3dTab}
      />

      {newRoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm"
          onClick={() => setNewRoomOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                🏠 Nueva Habitación
              </h3>
              <button
                type="button"
                onClick={() => setNewRoomOpen(false)}
                className="rounded-md px-2 py-0.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Nombre de la habitación
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Ej. Closet Cuarto Principal"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Tipo de espacio
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {SPACE_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewRoomType(opt.id)}
                      className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
                        newRoomType === opt.id
                          ? "border-amber-500 bg-amber-500 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-zinc-400">
                    Ancho (cm)
                  </label>
                  <input
                    type="number"
                    min={120}
                    max={1200}
                    value={newRoomWidthCm}
                    onChange={(e) => setNewRoomWidthCm(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-zinc-400">
                    Prof. (cm)
                  </label>
                  <input
                    type="number"
                    min={120}
                    max={1200}
                    value={newRoomDepthCm}
                    onChange={(e) => setNewRoomDepthCm(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-zinc-400">
                    Techo (cm)
                  </label>
                  <input
                    type="number"
                    min={200}
                    max={450}
                    value={newRoomCeilingCm}
                    onChange={(e) => setNewRoomCeilingCm(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewRoomOpen(false)}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-zinc-500"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreateRoomSubmit}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-400"
              >
                Crear Habitación
              </button>
            </div>
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-sm"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">⌨️ Atajos de Teclado</h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded px-2 py-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-zinc-300">
              {[
                ["Delete / Backspace", "Eliminar seleccionado"],
                ["R", "Rotar +90°"],
                ["F", "Cambiar abatimiento puerta"],
                ["Ctrl / ⌘ + D", "Duplicar (+15 cm)"],
                ["Ctrl / ⌘ + Z", "Deshacer"],
                ["Ctrl / ⌘ + Y / Shift+Z", "Rehacer"],
                ["↑ ↓ ← →", "Mover 5 cm (Shift: 1 cm)"],
                ["O", "Abrir / cerrar puertas 3D"],
                ["1 / 2 / 3", "Vista 2D / Dividido / 3D"],
                ["M", "Alternar Plano Casa"],
                ["Esc", "Deseleccionar"],
                ["?", "Mostrar / ocultar atajos"],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">{desc}</span>
                  <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
