import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import { LoadedMedia, MaskConfig, ViewportState } from '../../types/media';
import { isInteractiveShortcutTarget } from '../../utils/keyboard';

interface UseWorkspaceShortcutsParams {
  mediaRef: MutableRefObject<LoadedMedia | null>;
  isExportingRef: MutableRefObject<boolean>;
  isModalOpenRef: MutableRefObject<boolean>;
  hasHigherModalOpenRef: MutableRefObject<boolean>;
  onEscapeToolWindowRef: MutableRefObject<(() => boolean) | undefined>;
  viewportRef: MutableRefObject<ViewportState>;
  setShortcutsOpen: Dispatch<SetStateAction<boolean>>;
  setFitSignal: Dispatch<SetStateAction<number>>;
  setViewport: Dispatch<SetStateAction<ViewportState>>;
  setMaskConfig: Dispatch<SetStateAction<MaskConfig>>;
  onUndo: () => void;
  onRedo: () => void;
}

export function useWorkspaceShortcuts({
  mediaRef,
  isExportingRef,
  isModalOpenRef,
  hasHigherModalOpenRef,
  onEscapeToolWindowRef,
  viewportRef,
  setShortcutsOpen,
  setFitSignal,
  setViewport,
  setMaskConfig,
  onUndo,
  onRedo,
}: UseWorkspaceShortcutsParams) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow `?` to toggle the Shortcuts modal open or closed unless another modal is blocking
      if (
        (e.key === '?' || (e.shiftKey && e.code === 'Slash')) &&
        !hasHigherModalOpenRef.current &&
        !document.querySelector('[aria-modal="true"]:not([data-shortcuts-modal="true"])') &&
        !isInteractiveShortcutTarget(e.target, e) &&
        !isExportingRef.current
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (isModalOpenRef.current || document.querySelector('[aria-modal="true"]')) {
        return;
      }

      if (e.key === 'Escape') {
        const activeEl = document.activeElement;
        if (
          activeEl instanceof HTMLInputElement &&
          !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color'].includes(
            (activeEl.type || 'text').toLowerCase()
          )
        ) {
          activeEl.blur();
          e.preventDefault();
          return;
        }
        if (activeEl instanceof HTMLTextAreaElement || activeEl instanceof HTMLSelectElement) {
          activeEl.blur();
          e.preventDefault();
          return;
        }

        // 1. Close open floating tool window, mobile bottom sheet, or landscape drawer first
        if (onEscapeToolWindowRef.current?.()) {
          e.preventDefault();
          return;
        }

        // 2. Otherwise deactivate a single active canvas tool by priority
        const vp = viewportRef.current;
        if (vp.isCutoutPickerActive) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, isCutoutPickerActive: false }));
          return;
        }
        if (vp.isEyedropperActive) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, isEyedropperActive: false }));
          return;
        }
        if (vp.isCutoutBrushActive) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, isCutoutBrushActive: false }));
          return;
        }
        if (vp.isMaskBrushActive) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, isMaskBrushActive: false }));
          return;
        }
        if (vp.showCropOverlay) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, showCropOverlay: false }));
          return;
        }
        if (vp.isPanToolActive) {
          e.preventDefault();
          setViewport((prev) => ({ ...prev, isPanToolActive: false }));
        }
        return;
      }

      if (isInteractiveShortcutTarget(e.target, e)) {
        return;
      }

      if (isExportingRef.current) return;

      const keyLower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (keyLower === 'z' && !e.shiftKey) {
          if (mediaRef.current) {
            e.preventDefault();
            onUndo();
          }
          return;
        }
        if ((keyLower === 'z' && e.shiftKey) || keyLower === 'y') {
          if (mediaRef.current) {
            e.preventDefault();
            onRedo();
          }
          return;
        }
      }

      if (!mediaRef.current) return;

      const noModifiers = !(e.ctrlKey || e.metaKey || e.altKey);

      if (keyLower === 'r' && noModifiers) {
        e.preventDefault();
        setFitSignal((n) => n + 1);
        return;
      }

      if (keyLower === 'm' && noModifiers) {
        e.preventDefault();
        const nextActive = !viewportRef.current.isMaskBrushActive;
        if (nextActive) {
          setMaskConfig((mc) => ({ ...mc, enabled: true, showOverlay: true }));
        }
        setViewport((prev) => ({
          ...prev,
          isMaskBrushActive: nextActive,
          isCutoutBrushActive: nextActive ? false : prev.isCutoutBrushActive,
          isCutoutPickerActive: nextActive ? false : prev.isCutoutPickerActive,
          isEyedropperActive: nextActive ? false : prev.isEyedropperActive,
          isPanToolActive: nextActive ? false : prev.isPanToolActive,
          showCropOverlay: nextActive ? false : prev.showCropOverlay,
        }));
        return;
      }

      if (keyLower === 'b' && noModifiers) {
        e.preventDefault();
        setViewport((prev) => ({
          ...prev,
          compareMode: prev.compareMode === 'split' ? 'processed' : 'split',
        }));
        return;
      }

      if (keyLower === 't' && noModifiers) {
        e.preventDefault();
        setViewport((prev) => ({
          ...prev,
          compareMode: prev.compareMode === 'tile-2x2' ? 'processed' : 'tile-2x2',
        }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasHigherModalOpenRef,
    isExportingRef,
    isModalOpenRef,
    mediaRef,
    onEscapeToolWindowRef,
    onRedo,
    onUndo,
    setFitSignal,
    setMaskConfig,
    setShortcutsOpen,
    setViewport,
    viewportRef,
  ]);
}
