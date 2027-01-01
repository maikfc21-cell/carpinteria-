"use client";

import { useEffect } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import { normalizeWallId } from "@/verticals/carpentry/schemas/scene.schema";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useKeyboardShortcuts(options: {
  disabled?: boolean;
  onSetViewMode: (mode: "2D" | "SPLIT" | "3D") => void;
  onToggleMasterPlan: () => void;
  onToggleShortcutsModal: () => void;
}) {
  const { disabled = false, onSetViewMode, onToggleMasterPlan, onToggleShortcutsModal } =
    options;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;

      // Ayuda siempre disponible salvo cuando se escribe en un input
      if (e.key === "?") {
        e.preventDefault();
        onToggleShortcutsModal();
        return;
      }

      if (disabled) return;

      const store = useSceneStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();

      // Deshacer / Rehacer
      if (mod && lower === "z" && !e.shiftKey) {
        e.preventDefault();
        store.undo();
        return;
      }
      if ((mod && lower === "y") || (mod && lower === "z" && e.shiftKey)) {
        e.preventDefault();
        store.redo();
        return;
      }

      // Duplicar elemento seleccionado
      if (mod && lower === "d") {
        e.preventDefault();
        store.duplicateSelectedElement();
        return;
      }

      if (mod) return;

      // Eliminar elemento seleccionado
      if (e.key === "Delete" || e.key === "Backspace") {
        if (
          store.selectedWindowId ||
          store.selectedDoorId ||
          store.selectedFixtureId ||
          store.selectedModuleId
        ) {
          e.preventDefault();
          store.deleteSelectedElement();
        }
        return;
      }

      // Rotar / Abatimiento
      if (lower === "r") {
        store.rotateSelectedElement();
        return;
      }
      if (lower === "f") {
        store.flipSelectedDoorSwing();
        return;
      }

      // Abrir / cerrar puertas en 3D
      if (lower === "o") {
        store.toggleDoorsOpen();
        return;
      }

      // Cambiar modo de vista
      if (e.key === "1") {
        onSetViewMode("2D");
        return;
      }
      if (e.key === "2") {
        onSetViewMode("SPLIT");
        return;
      }
      if (e.key === "3") {
        onSetViewMode("3D");
        return;
      }

      // Alternar Plano Casa
      if (lower === "m") {
        onToggleMasterPlan();
        return;
      }

      // Escape: limpiar selección
      if (e.key === "Escape") {
        store.selectModule(null);
        store.selectFixture(null);
        store.selectDoor(null);
        store.selectWindow(null);
        return;
      }

      // Flechas: mover elemento seleccionado (50 mm normal, 10 mm con Shift)
      const step = e.shiftKey ? 10 : 50;
      const isArrow =
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown";

      if (!isArrow) return;

      if (
        !store.selectedWindowId &&
        !store.selectedDoorId &&
        !store.selectedFixtureId &&
        !store.selectedModuleId
      ) {
        return;
      }

      e.preventDefault();

      const activeDoor = store.selectedDoorId
        ? (store.scene.space.architectural_doors ?? []).find(
            (d) => d.id === store.selectedDoorId
          )
        : null;
      const activeMod = store.selectedModuleId
        ? store.scene.layers.carpentry?.modules.find(
            (m) => m.id === store.selectedModuleId
          )
        : null;
      const activeFix = store.selectedFixtureId
        ? (store.scene.space.fixtures ?? []).find(
            (f) => f.id === store.selectedFixtureId
          )
        : null;

      // Modo vertical (Y) cuando es ventana o módulo/fixture en pared lateral/trasera/frontal
      const isElevation = Boolean(
        store.selectedWindowId ||
          (!activeDoor &&
            ((activeMod && normalizeWallId(activeMod.wall_id) !== "center") ||
              (activeFix && normalizeWallId(activeFix.wall_id) !== "center")))
      );

      if (e.key === "ArrowLeft") {
        store.nudgeSelectedElement(-step, 0, isElevation);
      } else if (e.key === "ArrowRight") {
        store.nudgeSelectedElement(step, 0, isElevation);
      } else if (e.key === "ArrowUp") {
        store.nudgeSelectedElement(0, isElevation ? step : -step, isElevation);
      } else if (e.key === "ArrowDown") {
        store.nudgeSelectedElement(0, isElevation ? -step : step, isElevation);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, onSetViewMode, onToggleMasterPlan, onToggleShortcutsModal]);
}
