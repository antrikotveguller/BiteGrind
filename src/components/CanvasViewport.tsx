import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  ChevronLeft,
  ChevronRight,
  Crop,
  Eraser,
  Grid2x2,
  Hand,
  Image as ImageIcon,
  Maximize2,
  Pipette,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  buildShapeSvgPath,
  computeCroppedBaseDimensions,
  computeResizeDimensions,
  getAspectRatioForPreset,
} from '../engine/modules';
import { rgbToHex } from '../engine/palettes';
import { useI18n } from '../i18n';
import {
  CompareMode,
  CropPresetId,
  CropRect,
  CropShapeConfig,
  CutoutConfig,
  LoadedMedia,
  MaskConfig,
  ProcessingStats,
  ResizeCanvasConfig,
  ViewportState,
} from '../types/media';
import { isInteractiveShortcutTarget } from '../utils/keyboard';

interface CanvasViewportProps {
  media: LoadedMedia | null;
  displayWidth: number;
  displayHeight: number;
  viewport: ViewportState;
  onViewportChange: (updater: (prev: ViewportState) => ViewportState) => void;
  fitSignal: number;
  crop: CropRect;
  cropPreset: CropPresetId;
  cropShape: CropShapeConfig;
  resize: ResizeCanvasConfig;
  cutout: CutoutConfig;
  previewCropped: boolean;
  onCropChange: (next: CropRect) => void;
  onDisablePreviewCropped: () => void;
  maskConfig: MaskConfig;
  onMaskConfigChange: (updater: (prev: MaskConfig) => MaskConfig) => void;
  onPaintMaskStroke: (x0: number, y0: number, x1: number, y1: number) => void;
  onPaintCutoutStroke: (x0: number, y0: number, x1: number, y1: number) => void;
  onToggleCutoutBrush: () => void;
  onCutoutColorPick: (hex: string, normSeed?: { x: number; y: number } | null) => void;
  onToggleEyedropper: () => void;
  onEyedropperPick: (hex: string) => void;
  onBeginGestureTransaction?: (key: string) => void;
  onEndGestureCoalescing?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  processedCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  originalCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  maskOverlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  stats: ProcessingStats;
  onSelectFiles: (files: FileList | null) => void;
  onGenerateSample: () => void;
  onUnloadMedia: () => void;
  errorMessage: string | null;
  onDismissError: () => void;
  warningMessage: string | null;
  onDismissWarning: () => void;
  isExporting?: boolean;
}

type CropHandle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export function isCropOverlayVisibleForState(
  showCropOverlay: boolean,
  previewCropped: boolean,
  resizeEnabled: boolean
): boolean {
  return Boolean(showCropOverlay && !previewCropped && !resizeEnabled);
}

export function computeBrushCursorShape(
  brushSize: number,
  zoom: number,
  media: { width: number; height: number } | null,
  crop: CropRect,
  resize: ResizeCanvasConfig
): { width: number; height: number; rotationDeg: number } {
  let scaleX = 1;
  let scaleY = 1;
  let rotationDeg = 0;
  if (media && resize.enabled) {
    const { cw, ch } = computeCroppedBaseDimensions(media.width, media.height, crop);
    const dims = computeResizeDimensions(cw, ch, resize);
    scaleX = dims.contentW / Math.max(1, cw);
    scaleY = dims.contentH / Math.max(1, ch);
    rotationDeg = resize.rotationDeg;
  }
  return {
    width: Math.max(6, brushSize * scaleX * zoom),
    height: Math.max(6, brushSize * scaleY * zoom),
    rotationDeg,
  };
}

const COMPARE_MODES: CompareMode[] = [
  'processed',
  'split',
  'split-h',
  'side-by-side',
  'tile-2x2',
  'original',
];

export function CanvasViewport({
  media,
  displayWidth,
  displayHeight,
  viewport,
  onViewportChange,
  fitSignal,
  crop,
  cropPreset,
  cropShape,
  resize,
  cutout,
  previewCropped,
  onCropChange,
  onDisablePreviewCropped,
  maskConfig,
  onMaskConfigChange,
  onPaintMaskStroke,
  onPaintCutoutStroke,
  onToggleCutoutBrush,
  onCutoutColorPick,
  onToggleEyedropper,
  onEyedropperPick,
  onBeginGestureTransaction,
  onEndGestureCoalescing,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  processedCanvasRef,
  originalCanvasRef,
  maskOverlayCanvasRef,
  stats,
  onSelectFiles,
  onGenerateSample,
  onUnloadMedia,
  errorMessage,
  onDismissError,
  warningMessage,
  onDismissWarning,
  isExporting = false,
}: CanvasViewportProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sideBySideOrigRef = useRef<HTMLDivElement>(null);
  const tileCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarScrollRef = useRef<HTMLDivElement>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [toolbarScrollState, setToolbarScrollState] = useState({ left: false, right: false });
  const [brushCursor, setBrushCursor] = useState<{
    visible: boolean;
    x: number;
    y: number;
  }>({ visible: false, x: 0, y: 0 });
  const [eyedropperPreview, setEyedropperPreview] = useState<{
    visible: boolean;
    x: number;
    y: number;
    hex: string;
  }>({ visible: false, x: 0, y: 0, hex: '#C87D55' });

  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const brushDragRef = useRef<{
    active: boolean;
    mode: 'mask' | 'cutout';
    lastX: number;
    lastY: number;
  }>({
    active: false,
    mode: 'mask',
    lastX: 0,
    lastY: 0,
  });

  const splitDragRef = useRef<'v' | 'h' | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const cropDragRef = useRef<{
    active: boolean;
    handle: CropHandle;
    startX: number;
    startY: number;
    origCrop: CropRect;
  }>({
    active: false,
    handle: 'move',
    startX: 0,
    startY: 0,
    origCrop: crop,
  });

  const isSideBySide = viewport.compareMode === 'side-by-side';
  const isTileMode = viewport.compareMode === 'tile-2x2';

  const fitToScreen = useCallback(() => {
    const el = stageRef.current;
    if (!el || displayWidth <= 0 || displayHeight <= 0) return;
    const rect = el.getBoundingClientRect();
    const pad = rect.width < 640 ? 44 : 84;
    const availW = Math.max(120, rect.width - pad);
    const availH = Math.max(120, rect.height - pad);
    const effectiveW = isSideBySide ? displayWidth * 2 + 12 : displayWidth;
    const nextZoom = Math.min(availW / effectiveW, availH / displayHeight, 2);
    onViewportChange((prev) => ({
      ...prev,
      zoom: Math.max(0.15, Number(nextZoom.toFixed(3))),
      panX: 0,
      panY: 0,
    }));
  }, [displayWidth, displayHeight, isSideBySide, onViewportChange]);

  useEffect(() => {
    if (media && displayWidth > 0 && displayHeight > 0) {
      fitToScreen();
    }
  }, [media?.id, displayWidth, displayHeight, isSideBySide, fitSignal, fitToScreen]);

  // Sync 2x2 tile canvas whenever processedCanvas updates
  useEffect(() => {
    if (!isTileMode || !media) return;
    const src = processedCanvasRef.current;
    const dst = tileCanvasRef.current;
    if (src && dst && src.width > 0 && src.height > 0) {
      if (dst.width !== src.width || dst.height !== src.height) {
        dst.width = src.width;
        dst.height = src.height;
      }
      const ctx = dst.getContext('2d');
      if (ctx) {
        const hw = Math.max(1, Math.floor(dst.width / 2));
        const hh = Math.max(1, Math.floor(dst.height / 2));
        const rw = dst.width - hw;
        const rh = dst.height - hh;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, dst.width, dst.height);
        ctx.drawImage(src, 0, 0, hw, hh);
        ctx.drawImage(src, hw, 0, rw, hh);
        ctx.drawImage(src, 0, hh, hw, rh);
        ctx.drawImage(src, hw, hh, rw, rh);
      }
    }
  }, [isTileMode, media, processedCanvasRef, stats.processingMs, stats.renderSeq]);

  // Spacebar temporary pan (disabled while modal dialogs are open)
  useEffect(() => {
    if (isExporting) {
      setSpacePressed(false);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (isExporting) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.code === 'Space' && !isInteractiveShortcutTarget(e.target, e)) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isExporting]);

  const syncToolbarScroll = useCallback(() => {
    const el = toolbarScrollRef.current;
    if (!el) {
      setToolbarScrollState({ left: false, right: false });
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setToolbarScrollState({
      left: el.scrollLeft > 4,
      right: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    syncToolbarScroll();
    const el = toolbarScrollRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncToolbarScroll);
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }
    window.addEventListener('resize', syncToolbarScroll);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncToolbarScroll);
    };
  }, [media, syncToolbarScroll, t, viewport.compareMode]);

  const scrollToolbarBy = (delta: number) => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const clientToSourceMaskCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      if (!frameRef.current || !media) return null;
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const u = (clientX - rect.left) / rect.width;
      const v = (clientY - rect.top) / rect.height;

      const effectiveCropped = previewCropped || resize.enabled;
      const croppedBase = effectiveCropped
        ? computeCroppedBaseDimensions(media.width, media.height, crop)
        : null;
      const baseW = croppedBase ? croppedBase.cw : media.width;
      const baseH = croppedBase ? croppedBase.ch : media.height;

      let cu = u;
      let cv = v;
      if (resize.enabled) {
        const dims = computeResizeDimensions(baseW, baseH, resize);
        const dx = (u - 0.5) * dims.outW;
        const dy = (v - 0.5) * dims.outH;
        const rad = (-resize.rotationDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        const fx = resize.flipH ? -rx : rx;
        const fy = resize.flipV ? -ry : ry;
        cu = fx / Math.max(1, dims.contentW) + 0.5;
        cv = fy / Math.max(1, dims.contentH) + 0.5;
      }

      if (croppedBase) {
        return { x: croppedBase.cx + cu * croppedBase.cw, y: croppedBase.cy + cv * croppedBase.ch };
      }
      return { x: cu * media.width, y: cv * media.height };
    },
    [crop.height, crop.width, crop.x, crop.y, media, previewCropped, resize]
  );

  const sampleCanvasHexAtClient = useCallback(
    (clientX: number, clientY: number): string | null => {
      if (!media) return null;
      let u: number | null = null;
      let v: number | null = null;

      if (isSideBySide && sideBySideOrigRef.current) {
        const leftRect = sideBySideOrigRef.current.getBoundingClientRect();
        if (
          leftRect.width > 0 &&
          leftRect.height > 0 &&
          clientX >= leftRect.left &&
          clientX <= leftRect.right &&
          clientY >= leftRect.top &&
          clientY <= leftRect.bottom
        ) {
          u = (clientX - leftRect.left) / leftRect.width;
          v = (clientY - leftRect.top) / leftRect.height;
        }
      }

      if (u === null && frameRef.current) {
        const rect = frameRef.current.getBoundingClientRect();
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          u = (clientX - rect.left) / rect.width;
          v = (clientY - rect.top) / rect.height;
          if (isTileMode) {
            u = (u * 2) % 1;
            v = (v * 2) % 1;
          }
        }
      }

      if (u === null || v === null) return null;
      const src =
        originalCanvasRef.current && originalCanvasRef.current.width > 0
          ? originalCanvasRef.current
          : processedCanvasRef.current;
      if (!src || src.width <= 0 || src.height <= 0) return null;
      const ctx = src.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      const px = Math.max(0, Math.min(src.width - 1, Math.floor(u * src.width)));
      const py = Math.max(0, Math.min(src.height - 1, Math.floor(v * src.height)));
      const data = ctx.getImageData(px, py, 1, 1).data;
      return rgbToHex(data[0], data[1], data[2]);
    },
    [isSideBySide, isTileMode, media, originalCanvasRef, processedCanvasRef]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      if (panDragRef.current.active) {
        const dx = e.clientX - panDragRef.current.startX;
        const dy = e.clientY - panDragRef.current.startY;
        onViewportChange((prev) => ({
          ...prev,
          panX: panDragRef.current.origPanX + dx,
          panY: panDragRef.current.origPanY + dy,
        }));
        return;
      }

      if (brushDragRef.current.active) {
        const pt = clientToSourceMaskCoords(e.clientX, e.clientY);
        if (pt) {
          if (brushDragRef.current.mode === 'cutout') {
            onPaintCutoutStroke(
              brushDragRef.current.lastX,
              brushDragRef.current.lastY,
              pt.x,
              pt.y
            );
          } else {
            onPaintMaskStroke(
              brushDragRef.current.lastX,
              brushDragRef.current.lastY,
              pt.x,
              pt.y
            );
          }
          brushDragRef.current.lastX = pt.x;
          brushDragRef.current.lastY = pt.y;
        }
        return;
      }

      if (splitDragRef.current && frameRef.current) {
        const rect = frameRef.current.getBoundingClientRect();
        if (splitDragRef.current === 'v' && rect.width > 0) {
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          onViewportChange((prev) => ({
            ...prev,
            splitPosition: Math.max(4, Math.min(96, pct)),
          }));
        } else if (splitDragRef.current === 'h' && rect.height > 0) {
          const pct = ((e.clientY - rect.top) / rect.height) * 100;
          onViewportChange((prev) => ({
            ...prev,
            splitPosition: Math.max(4, Math.min(96, pct)),
          }));
        }
        return;
      }

      if (cropDragRef.current.active && frameRef.current) {
        const rect = frameRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const dx = (e.clientX - cropDragRef.current.startX) / rect.width;
        const dy = (e.clientY - cropDragRef.current.startY) / rect.height;
        const orig = cropDragRef.current.origCrop;
        const h = cropDragRef.current.handle;
        const minSize = 0.05;

        let nx = orig.x;
        let ny = orig.y;
        let nw = orig.width;
        let nh = orig.height;

        if (h === 'move') {
          nx = Math.max(0, Math.min(1 - orig.width, orig.x + dx));
          ny = Math.max(0, Math.min(1 - orig.height, orig.y + dy));
          onCropChange({ x: nx, y: ny, width: nw, height: nh });
          return;
        }

        if (h.includes('e')) nw = Math.max(minSize, Math.min(1 - orig.x, orig.width + dx));
        if (h.includes('s')) nh = Math.max(minSize, Math.min(1 - orig.y, orig.height + dy));
        if (h.includes('w')) {
          const maxShift = orig.width - minSize;
          const shift = Math.max(-orig.x, Math.min(maxShift, dx));
          nx = orig.x + shift;
          nw = orig.width - shift;
        }
        if (h.includes('n')) {
          const maxShift = orig.height - minSize;
          const shift = Math.max(-orig.y, Math.min(maxShift, dy));
          ny = orig.y + shift;
          nh = orig.height - shift;
        }

        const targetRatio = getAspectRatioForPreset(
          cropPreset,
          media?.width ?? displayWidth,
          media?.height ?? displayHeight
        );
        if (targetRatio && displayWidth > 0 && displayHeight > 0) {
          const frameAspect =
            media?.width && media?.height
              ? media.width / media.height
              : displayWidth / displayHeight;
          const normalizedRatio = targetRatio / frameAspect;
          if (h === 'n' || h === 's') {
            nw = Math.min(1 - nx, nh * normalizedRatio);
            nh = nw / normalizedRatio;
          } else {
            nh = Math.min(1 - ny, nw / normalizedRatio);
            nw = nh * normalizedRatio;
          }
        }

        onCropChange({
          x: Math.max(0, Math.min(1 - minSize, nx)),
          y: Math.max(0, Math.min(1 - minSize, ny)),
          width: Math.max(minSize, Math.min(1 - nx, nw)),
          height: Math.max(minSize, Math.min(1 - ny, nh)),
        });
      }
    };

    const handlePointerUp = (e?: PointerEvent) => {
      if (e && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      const hadGesture = brushDragRef.current.active || cropDragRef.current.active;
      activePointerIdRef.current = null;
      panDragRef.current.active = false;
      brushDragRef.current.active = false;
      splitDragRef.current = null;
      cropDragRef.current.active = false;
      if (hadGesture) {
        onEndGestureCoalescing?.();
      }
    };
    const handleWindowBlur = () => handlePointerUp();

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('lostpointercapture', handlePointerUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('lostpointercapture', handlePointerUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    clientToSourceMaskCoords,
    cropPreset,
    displayHeight,
    displayWidth,
    media?.height,
    media?.width,
    onCropChange,
    onEndGestureCoalescing,
    onPaintCutoutStroke,
    onPaintMaskStroke,
    onViewportChange,
  ]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheelNative = (e: WheelEvent) => {
      if (!media) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      onViewportChange((prev) => ({
        ...prev,
        zoom: Math.max(0.15, Math.min(8, Number((prev.zoom * factor).toFixed(3)))),
      }));
    };
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNative);
  }, [media, onViewportChange]);

  const canBrushNow =
    Boolean(media) &&
    !isExporting &&
    viewport.isMaskBrushActive &&
    maskConfig.enabled &&
    !isTileMode &&
    viewport.compareMode !== 'original';

  const canCutoutBrushNow =
    Boolean(media) &&
    !isExporting &&
    viewport.isCutoutBrushActive &&
    !isTileMode &&
    viewport.compareMode !== 'original';

  const canCutoutPickNow =
    Boolean(media) && !isExporting && viewport.isCutoutPickerActive;

  const canEyedropNow = Boolean(media) && !isExporting && viewport.isEyedropperActive;

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (!media || isExporting) return;
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    const isMiddle = e.button === 1;
    const forcePan = viewport.isPanToolActive || spacePressed || isMiddle;

    if (forcePan) {
      e.preventDefault();
      activePointerIdRef.current = e.pointerId;
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
      };
      return;
    }

    if (canCutoutPickNow && e.button === 0) {
      e.preventDefault();
      const hex = sampleCanvasHexAtClient(e.clientX, e.clientY);
      if (hex) {
        const pt = clientToSourceMaskCoords(e.clientX, e.clientY);
        const normSeed = pt
          ? {
              x: Math.max(0, Math.min(1, pt.x / Math.max(1, media.width))),
              y: Math.max(0, Math.min(1, pt.y / Math.max(1, media.height))),
            }
          : null;
        onCutoutColorPick(hex, normSeed);
      }
      return;
    }

    if (canEyedropNow && e.button === 0) {
      e.preventDefault();
      const hex = sampleCanvasHexAtClient(e.clientX, e.clientY);
      if (hex) {
        onEyedropperPick(hex);
      }
      return;
    }

    if (canCutoutBrushNow && e.button === 0) {
      e.preventDefault();
      const pt = clientToSourceMaskCoords(e.clientX, e.clientY);
      if (pt) {
        activePointerIdRef.current = e.pointerId;
        brushDragRef.current = { active: true, mode: 'cutout', lastX: pt.x, lastY: pt.y };
        onBeginGestureTransaction?.('cutout-stroke');
        onPaintCutoutStroke(pt.x, pt.y, pt.x, pt.y);
      }
      return;
    }

    if (canBrushNow && e.button === 0) {
      e.preventDefault();
      const pt = clientToSourceMaskCoords(e.clientX, e.clientY);
      if (pt) {
        activePointerIdRef.current = e.pointerId;
        brushDragRef.current = { active: true, mode: 'mask', lastX: pt.x, lastY: pt.y };
        onBeginGestureTransaction?.('effect-mask-stroke');
        onPaintMaskStroke(pt.x, pt.y, pt.x, pt.y);
      }
      return;
    }

    if (!isCropOverlayVisible) {
      e.preventDefault();
      activePointerIdRef.current = e.pointerId;
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if ((canBrushNow || canCutoutBrushNow) && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      setBrushCursor({
        visible: true,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else if (brushCursor.visible) {
      setBrushCursor((prev) => ({ ...prev, visible: false }));
    }

    if ((canEyedropNow || canCutoutPickNow) && stageRef.current) {
      const hex = sampleCanvasHexAtClient(e.clientX, e.clientY);
      if (hex) {
        const rect = stageRef.current.getBoundingClientRect();
        setEyedropperPreview({
          visible: true,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          hex,
        });
      } else if (eyedropperPreview.visible) {
        setEyedropperPreview((prev) => ({ ...prev, visible: false }));
      }
    } else if (eyedropperPreview.visible) {
      setEyedropperPreview((prev) => ({ ...prev, visible: false }));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (isExporting) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onSelectFiles(e.dataTransfer.files);
    }
  };

  const startCropDrag = (handle: CropHandle, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    cropDragRef.current = {
      active: true,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      origCrop: { ...crop },
    };
    onBeginGestureTransaction?.('crop-rect');
  };

  const toggleCropOverlay = () => {
    if (!viewport.showCropOverlay && previewCropped) {
      onDisablePreviewCropped();
    }
    onViewportChange((prev) => ({
      ...prev,
      showCropOverlay: !prev.showCropOverlay,
      isMaskBrushActive: !prev.showCropOverlay ? false : prev.isMaskBrushActive,
      isEyedropperActive: !prev.showCropOverlay ? false : prev.isEyedropperActive,
      isCutoutBrushActive: !prev.showCropOverlay ? false : prev.isCutoutBrushActive,
      isCutoutPickerActive: !prev.showCropOverlay ? false : prev.isCutoutPickerActive,
    }));
  };

  const toggleMaskBrush = () => {
    const nextActive = !viewport.isMaskBrushActive;
    if (nextActive) {
      onMaskConfigChange((prev) => ({ ...prev, enabled: true, showOverlay: true }));
    }
    onViewportChange((prev) => ({
      ...prev,
      isMaskBrushActive: nextActive,
      isCutoutBrushActive: nextActive ? false : prev.isCutoutBrushActive,
      isCutoutPickerActive: nextActive ? false : prev.isCutoutPickerActive,
      isEyedropperActive: nextActive ? false : prev.isEyedropperActive,
      isPanToolActive: nextActive ? false : prev.isPanToolActive,
      showCropOverlay: nextActive ? false : prev.showCropOverlay,
    }));
  };

  const isCropOverlayVisible = isCropOverlayVisibleForState(
    viewport.showCropOverlay,
    previewCropped,
    resize.enabled
  );
  const zoomPercent = Math.round(viewport.zoom * 100);
  const cursorStyle = !media
    ? 'default'
    : viewport.isPanToolActive || spacePressed
      ? 'grab'
      : canEyedropNow || canCutoutPickNow || canBrushNow || canCutoutBrushNow
        ? 'crosshair'
        : !isCropOverlayVisible
          ? 'grab'
          : 'default';

  const activeBrushSize = canCutoutBrushNow ? cutout.brushSize : maskConfig.brushSize;
  const brushCursorShape = computeBrushCursorShape(
    activeBrushSize,
    viewport.zoom,
    media,
    crop,
    resize
  );

  return (
    <div
      className="flex-1 flex flex-col min-w-0 min-h-0 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragOver(false);
        }
      }}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          onSelectFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Slim Viewport Sub-Toolbar */}
      {media && (
        <div
          className="relative shrink-0 border-b select-none"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {toolbarScrollState.left && (
            <div
              className="absolute left-0 top-0 bottom-0 z-10 flex items-center pl-1 pr-3 pointer-events-none"
              style={{
                background: 'linear-gradient(to right, var(--bg-panel) 55%, transparent)',
              }}
            >
              <button
                type="button"
                onClick={() => scrollToolbarBy(-180)}
                aria-label={t.inspector.dock.scrollLeft}
                className="pointer-events-auto min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1 coarse:p-2 rounded border shadow-sm transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {toolbarScrollState.right && (
            <div
              className="absolute right-0 top-0 bottom-0 z-10 flex items-center pr-1 pl-3 pointer-events-none"
              style={{
                background: 'linear-gradient(to left, var(--bg-panel) 55%, transparent)',
              }}
            >
              <button
                type="button"
                onClick={() => scrollToolbarBy(180)}
                aria-label={t.inspector.dock.scrollRight}
                className="pointer-events-auto min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1 coarse:p-2 rounded border shadow-sm transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div
            ref={toolbarScrollRef}
            onScroll={syncToolbarScroll}
            className="landscape-compact-subtoolbar h-10 coarse:h-auto coarse:min-h-[48px] coarse:py-0.5 px-2.5 sm:px-3 flex items-center justify-between gap-2 overflow-x-auto studio-dock-scroll"
          >
            {/* Left: Compare Mode Segmented Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center p-0.5 rounded border shrink-0"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {COMPARE_MODES.map((cm) => {
                const active = viewport.compareMode === cm;
                return (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => onViewportChange((prev) => ({ ...prev, compareMode: cm }))}
                    className="min-h-[28px] coarse:min-h-[44px] px-2.5 py-0.5 coarse:py-1 text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {t.viewport.compareModes[cm]}
                  </button>
                );
              })}
            </div>

            {isTileMode && (
              <button
                type="button"
                onClick={() =>
                  onViewportChange((prev) => ({
                    ...prev,
                    showTileGuides: !prev.showTileGuides,
                  }))
                }
                title={t.viewport.tileGuides}
                aria-pressed={viewport.showTileGuides}
                className="min-h-[30px] min-w-[30px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1 px-2 coarse:px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: viewport.showTileGuides
                    ? 'var(--accent-soft)'
                    : 'var(--bg-elevated)',
                  borderColor: viewport.showTileGuides
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                  color: viewport.showTileGuides ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Grid2x2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">{t.viewport.tileGuides}</span>
              </button>
            )}
          </div>

          {/* Right: Undo/Redo, Eyedropper, Brushes, Crop, Pan, Zoom, Fit, Unload */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center rounded border overflow-hidden shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                disabled={!canUndo || isExporting}
                onClick={onUndo}
                title={t.viewport.undo}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 hover:opacity-80 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo || isExporting}
                onClick={onRedo}
                title={t.viewport.redo}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 border-l hover:opacity-80 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleEyedropper}
              title={t.inspector.palette.eyedropperTool}
              aria-pressed={viewport.isEyedropperActive}
              className="min-h-[30px] min-w-[30px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1 px-2 coarse:px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: viewport.isEyedropperActive
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: viewport.isEyedropperActive
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
                color: viewport.isEyedropperActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Pipette className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.inspector.palette.eyedropperTool}</span>
            </button>

            <button
              type="button"
              onClick={toggleMaskBrush}
              title={t.viewport.maskBrushTool}
              aria-pressed={viewport.isMaskBrushActive}
              className="min-h-[30px] min-w-[30px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1 px-2 coarse:px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: viewport.isMaskBrushActive
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: viewport.isMaskBrushActive
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
                color: viewport.isMaskBrushActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Brush className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.viewport.maskBrushTool}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCutoutBrush}
              title={t.viewport.cutoutBrushTool}
              aria-pressed={viewport.isCutoutBrushActive}
              className="min-h-[30px] min-w-[30px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1 px-2 coarse:px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: viewport.isCutoutBrushActive
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: viewport.isCutoutBrushActive
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
                color: viewport.isCutoutBrushActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Eraser className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.viewport.cutoutBrushTool}</span>
            </button>

            <button
              type="button"
              onClick={toggleCropOverlay}
              title={t.viewport.cropOverlay}
              aria-pressed={viewport.showCropOverlay}
              className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: viewport.showCropOverlay
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: viewport.showCropOverlay
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
                color: viewport.showCropOverlay ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Crop className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onViewportChange((prev) => ({
                  ...prev,
                  isPanToolActive: !prev.isPanToolActive,
                  isMaskBrushActive: !prev.isPanToolActive ? false : prev.isMaskBrushActive,
                  isCutoutBrushActive: !prev.isPanToolActive ? false : prev.isCutoutBrushActive,
                  isCutoutPickerActive: !prev.isPanToolActive ? false : prev.isCutoutPickerActive,
                  isEyedropperActive: !prev.isPanToolActive ? false : prev.isEyedropperActive,
                }))
              }
              title={t.viewport.panTool}
              aria-pressed={viewport.isPanToolActive}
              className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: viewport.isPanToolActive
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: viewport.isPanToolActive
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
                color: viewport.isPanToolActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Hand className="w-3.5 h-3.5" />
            </button>

            <div
              className="flex items-center rounded border overflow-hidden shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() =>
                  onViewportChange((prev) => ({
                    ...prev,
                    zoom: Math.max(0.15, Number((prev.zoom / 1.25).toFixed(3))),
                  }))
                }
                title={t.viewport.zoomOut}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span
                className="px-1.5 text-[11px] font-mono-tabular min-w-[40px] coarse:min-w-[44px] text-center"
                style={{ color: 'var(--text-primary)' }}
              >
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() =>
                  onViewportChange((prev) => ({
                    ...prev,
                    zoom: Math.min(8, Number((prev.zoom * 1.25).toFixed(3))),
                  }))
                }
                title={t.viewport.zoomIn}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={fitToScreen}
              title={t.viewport.fitScreen}
              className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onViewportChange((prev) => ({ ...prev, zoom: 1, panX: 0, panY: 0 }))
              }
              title={t.viewport.actualSize}
              className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center px-2 coarse:px-2.5 py-1 text-[11px] font-mono-tabular rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              1:1
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onUnloadMedia}
              title={t.viewport.unloadMedia}
              className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          </div>
        </div>
      )}

      {/* Error Toast inside Viewport */}
      {errorMessage && (
        <div
          role="alert"
          className="mx-4 mt-3 pl-3.5 pr-1.5 py-1 rounded border flex items-center justify-between gap-2 text-xs z-30"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--danger)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center text-sm rounded cursor-pointer shrink-0"
            style={{ color: 'var(--text-secondary)' }}
          >
            ×
          </button>
        </div>
      )}

      {/* Non-blocking Warning / Guard Notice inside Viewport */}
      {warningMessage && (
        <div
          role="status"
          className="mx-4 mt-2 pl-3.5 pr-1.5 py-1 rounded border flex items-center justify-between gap-2 text-xs z-30"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{warningMessage}</span>
          <button
            type="button"
            onClick={onDismissWarning}
            className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center text-sm rounded cursor-pointer shrink-0"
            style={{ color: 'var(--text-secondary)' }}
          >
            ×
          </button>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={() => {
          setBrushCursor((prev) => ({ ...prev, visible: false }));
          setEyedropperPreview((prev) => ({ ...prev, visible: false }));
        }}
        onPointerCancel={() => {
          setBrushCursor((prev) => ({ ...prev, visible: false }));
          setEyedropperPreview((prev) => ({ ...prev, visible: false }));
        }}
        className="flex-1 relative overflow-hidden viewport-grid-bg flex items-center justify-center select-none"
        style={{
          cursor: cursorStyle,
          touchAction: media ? 'none' : undefined,
        }}
      >
        {!media ? (
          /* Empty State Dropzone */
          <div
            className="max-w-md w-full mx-4 sm:mx-6 p-5 sm:p-8 rounded-lg border text-center floating-palette-shadow"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="w-11 h-11 mx-auto mb-4 rounded border flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
            >
              <ImageIcon className="w-5 h-5" />
            </div>

            <h2
              className="text-base font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.viewport.dropTitlePhoto}
            </h2>
            <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t.viewport.dropHintPhoto}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[34px] coarse:min-h-[44px] flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>{t.viewport.selectFile}</span>
              </button>

              <button
                type="button"
                onClick={onGenerateSample}
                className="min-h-[34px] coarse:min-h-[44px] flex items-center gap-2 px-4 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{t.viewport.generateSample}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Rendered Frame(s) */
          <div
            className="flex items-center gap-3"
            style={{
              transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Side-by-Side Left Frame: Original */}
            {isSideBySide && (
              <div
                ref={sideBySideOrigRef}
                className="relative shadow-2xl border shrink-0 checkerboard-alpha-bg"
                style={{
                  width: `${displayWidth}px`,
                  height: `${displayHeight}px`,
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div
                  className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                  style={{
                    backgroundColor: 'var(--scrim)',
                    color: 'var(--overlay-text)',
                    transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {t.viewport.splitLabelOriginal}
                </div>
              </div>
            )}

            {/* Primary Frame Container */}
            <div
              ref={frameRef}
              className="relative shadow-2xl border shrink-0 checkerboard-alpha-bg"
              style={{
                width: `${displayWidth}px`,
                height: `${displayHeight}px`,
                borderColor: 'var(--border-strong)',
              }}
            >
              {/* Original Frame Canvas */}
              <canvas
                ref={originalCanvasRef}
                className="block pointer-events-none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: isSideBySide ? `${-(displayWidth + 13)}px` : 0,
                  width: `${displayWidth}px`,
                  height: `${displayHeight}px`,
                  display:
                    viewport.compareMode === 'processed' || isTileMode ? 'none' : 'block',
                  clipPath:
                    viewport.compareMode === 'split'
                      ? `inset(0 ${100 - viewport.splitPosition}% 0 0)`
                      : viewport.compareMode === 'split-h'
                        ? `inset(0 0 ${100 - viewport.splitPosition}% 0)`
                        : 'none',
                }}
              />

              {/* Processed Frame Canvas */}
              <canvas
                ref={processedCanvasRef}
                className="absolute inset-0 w-full h-full block pointer-events-none pixelated-canvas"
                style={{
                  display:
                    viewport.compareMode === 'original' || isTileMode ? 'none' : 'block',
                  clipPath:
                    viewport.compareMode === 'split'
                      ? `inset(0 0 0 ${viewport.splitPosition}%)`
                      : viewport.compareMode === 'split-h'
                        ? `inset(${viewport.splitPosition}% 0 0 0)`
                        : 'none',
                }}
              />

              {/* 2x2 Tile / Seam Check Canvas */}
              {isTileMode && (
                <>
                  <canvas
                    ref={tileCanvasRef}
                    className="absolute inset-0 w-full h-full block pointer-events-none pixelated-canvas"
                  />
                  {viewport.showTileGuides && (
                    <div className="absolute inset-0 pointer-events-none z-10">
                      <div
                        className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l border-dashed"
                        style={{ borderColor: 'var(--accent)', opacity: 0.75 }}
                      />
                      <div
                        className="absolute left-0 right-0 top-1/2 -translate-y-1/2 border-t border-dashed"
                        style={{ borderColor: 'var(--accent)', opacity: 0.75 }}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Selective Mask Overlay Canvas (Viewport Visualization Only) */}
              <canvas
                ref={maskOverlayCanvasRef}
                className="absolute inset-0 w-full h-full block pointer-events-none z-10"
                style={{
                  display:
                    maskConfig.enabled && maskConfig.showOverlay && !isTileMode
                      ? 'block'
                      : 'none',
                }}
              />

              {/* Side-by-Side Processed Badge */}
              {isSideBySide && (
                <div
                  className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                  style={{
                    backgroundColor: 'var(--scrim)',
                    color: 'var(--overlay-text)',
                    transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {t.viewport.splitLabelProcessed}
                </div>
              )}

              {/* Vertical Split Divider */}
              {viewport.compareMode === 'split' && (
                <>
                  <div
                    className="absolute top-0 bottom-0 z-20 cursor-ew-resize touch-none flex justify-center w-4 coarse:w-[44px] -translate-x-2 coarse:-translate-x-[22px]"
                    style={{
                      left: `${viewport.splitPosition}%`,
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      activePointerIdRef.current = e.pointerId;
                      splitDragRef.current = 'v';
                    }}
                  >
                    <div
                      className="h-full w-[2px]"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <div
                      className="absolute top-1/2 left-1/2 w-5 h-7 rounded-sm border flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--accent)',
                        transform: `translate(-50%, -50%) scale(${1 / Math.max(0.4, viewport.zoom)})`,
                      }}
                    >
                      <span
                        className="w-0.5 h-3 mx-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--text-primary)' }}
                      />
                      <span
                        className="w-0.5 h-3 mx-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>
                  <div
                    className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                    style={{
                      backgroundColor: 'var(--scrim)',
                      color: 'var(--overlay-text)',
                      transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    {t.viewport.splitLabelOriginal}
                  </div>
                  <div
                    className="absolute top-2 right-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                    style={{
                      backgroundColor: 'var(--scrim)',
                      color: 'var(--overlay-text)',
                      transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                      transformOrigin: 'top right',
                    }}
                  >
                    {t.viewport.splitLabelProcessed}
                  </div>
                </>
              )}

              {/* Horizontal Split Divider */}
              {viewport.compareMode === 'split-h' && (
                <>
                  <div
                    className="absolute left-0 right-0 z-20 cursor-ns-resize touch-none flex items-center h-4 coarse:h-[44px] -translate-y-2 coarse:-translate-y-[22px]"
                    style={{
                      top: `${viewport.splitPosition}%`,
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      activePointerIdRef.current = e.pointerId;
                      splitDragRef.current = 'h';
                    }}
                  >
                    <div
                      className="w-full h-[2px]"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <div
                      className="absolute top-1/2 left-1/2 w-7 h-5 rounded-sm border flex flex-col items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--accent)',
                        transform: `translate(-50%, -50%) scale(${1 / Math.max(0.4, viewport.zoom)})`,
                      }}
                    >
                      <span
                        className="h-0.5 w-3 my-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--text-primary)' }}
                      />
                      <span
                        className="h-0.5 w-3 my-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>
                  <div
                    className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                    style={{
                      backgroundColor: 'var(--scrim)',
                      color: 'var(--overlay-text)',
                      transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    {t.viewport.splitLabelOriginal}
                  </div>
                  <div
                    className="absolute bottom-2 left-2 px-2 py-0.5 text-[11px] font-medium rounded-sm pointer-events-none z-10"
                    style={{
                      backgroundColor: 'var(--scrim)',
                      color: 'var(--overlay-text)',
                      transform: `scale(${1 / Math.max(0.5, viewport.zoom)})`,
                      transformOrigin: 'bottom left',
                    }}
                  >
                    {t.viewport.splitLabelProcessed}
                  </div>
                </>
              )}

              {/* Interactive Crop Region Overlay */}
              {isCropOverlayVisible && (
                <div className="absolute inset-0 z-10 pointer-events-none">
                  <div
                    className="absolute top-0 left-0 right-0"
                    style={{
                      height: `${crop.y * 100}%`,
                      backgroundColor: 'var(--overlay-bg)',
                    }}
                  />
                  <div
                    className="absolute left-0 right-0 bottom-0"
                    style={{
                      top: `${(crop.y + crop.height) * 100}%`,
                      backgroundColor: 'var(--overlay-bg)',
                    }}
                  />
                  <div
                    className="absolute left-0"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.height * 100}%`,
                      width: `${crop.x * 100}%`,
                      backgroundColor: 'var(--overlay-bg)',
                    }}
                  />
                  <div
                    className="absolute right-0"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.height * 100}%`,
                      left: `${(crop.x + crop.width) * 100}%`,
                      backgroundColor: 'var(--overlay-bg)',
                    }}
                  />

                  <div
                    className="absolute pointer-events-auto cursor-move touch-none"
                    style={{
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.width * 100}%`,
                      height: `${crop.height * 100}%`,
                      border: '1px solid var(--accent)',
                    }}
                    onPointerDown={(e) => startCropDrag('move', e)}
                  >
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, transparent 33.3%, rgba(255,255,255,0.18) 33.3%, rgba(255,255,255,0.18) 33.6%, transparent 33.6%, transparent 66.6%, rgba(255,255,255,0.18) 66.6%, rgba(255,255,255,0.18) 66.9%, transparent 66.9%), linear-gradient(to bottom, transparent 33.3%, rgba(255,255,255,0.18) 33.3%, rgba(255,255,255,0.18) 33.6%, transparent 33.6%, transparent 66.6%, rgba(255,255,255,0.18) 66.6%, rgba(255,255,255,0.18) 66.9%, transparent 66.9%)',
                      }}
                    />

                    {cropShape.shape !== 'rectangle' && (
                      <svg
                        viewBox={`0 0 ${Math.max(1, Math.round(crop.width * displayWidth))} ${Math.max(
                          1,
                          Math.round(crop.height * displayHeight)
                        )}`}
                        preserveAspectRatio="none"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        <path
                          d={buildShapeSvgPath(
                            cropShape,
                            Math.max(1, Math.round(crop.width * displayWidth)),
                            Math.max(1, Math.round(crop.height * displayHeight))
                          )}
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth={1.5}
                          strokeDasharray="4 3"
                        />
                      </svg>
                    )}

                    {(
                      [
                        ['nw', '0%', '0%', 'cursor-nwse-resize'],
                        ['n', '50%', '0%', 'cursor-ns-resize'],
                        ['ne', '100%', '0%', 'cursor-nesw-resize'],
                        ['e', '100%', '50%', 'cursor-ew-resize'],
                        ['se', '100%', '100%', 'cursor-nwse-resize'],
                        ['s', '50%', '100%', 'cursor-ns-resize'],
                        ['sw', '0%', '100%', 'cursor-nesw-resize'],
                        ['w', '0%', '50%', 'cursor-ew-resize'],
                      ] as [CropHandle, string, string, string][]
                    ).map(([handle, leftPct, topPct, cursorClass]) => {
                      const isCorner = handle.length === 2;
                      const cropScreenW = crop.width * displayWidth * viewport.zoom;
                      const cropScreenH = crop.height * displayHeight * viewport.zoom;
                      const coarseHandlePx = Math.round(
                        Math.max(20, Math.min(44, Math.min(cropScreenW, cropScreenH) / 3))
                      );
                      return (
                      <div
                        key={handle}
                        onPointerDown={(e) => startCropDrag(handle, e)}
                        className={`absolute w-[18px] h-[18px] coarse:w-[var(--crop-handle-coarse)] coarse:h-[var(--crop-handle-coarse)] flex items-center justify-center touch-none ${isCorner ? 'z-20' : 'z-10'} ${cursorClass}`}
                        style={{
                          left: leftPct,
                          top: topPct,
                          transform: `translate(-50%, -50%) scale(${1 / Math.max(0.15, viewport.zoom)})`,
                          ['--crop-handle-coarse' as string]: `${coarseHandlePx}px`,
                        }}
                      >
                        <span
                          className="w-3 h-3 rounded-xs border pointer-events-none block"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--accent)',
                          }}
                        />
                      </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live Brush Cursor Ring (Effect Mask or Cutout Alpha) */}
        {(canBrushNow || canCutoutBrushNow) && brushCursor.visible && (
          <div
            className="absolute pointer-events-none rounded-full border z-30"
            style={{
              left: `${brushCursor.x}px`,
              top: `${brushCursor.y}px`,
              width: `${brushCursorShape.width}px`,
              height: `${brushCursorShape.height}px`,
              transform: `translate(-50%, -50%) rotate(${brushCursorShape.rotationDeg}deg)`,
              borderColor:
                (canCutoutBrushNow ? cutout.brushMode === 'erase' : maskConfig.brushMode === 'erase')
                  ? 'var(--text-primary)'
                  : 'var(--accent)',
              borderStyle:
                (canCutoutBrushNow ? cutout.brushMode === 'erase' : maskConfig.brushMode === 'erase')
                  ? 'dashed'
                  : 'solid',
            }}
          />
        )}

        {/* Live Eyedropper Color Swatch (Palette or Cutout Key) */}
        {(canEyedropNow || canCutoutPickNow) && eyedropperPreview.visible && (
          <div
            className="absolute pointer-events-none z-30 flex items-center gap-1.5 px-1.5 py-1 rounded border shadow-lg"
            style={{
              left: `${eyedropperPreview.x + 14}px`,
              top: `${eyedropperPreview.y + 14}px`,
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span
              className="w-4 h-4 rounded-xs border shrink-0"
              style={{
                backgroundColor: eyedropperPreview.hex,
                borderColor: 'var(--border-strong)',
              }}
            />
          </div>
        )}

        {/* Drag-and-drop active overlay */}
        {isDragOver && (
          <div
            className="absolute inset-3 rounded border-2 border-dashed flex items-center justify-center z-40 pointer-events-none"
            style={{
              backgroundColor: 'var(--scrim)',
              borderColor: 'var(--accent)',
              color: 'var(--overlay-text)',
            }}
          >
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-7 h-7" style={{ color: 'var(--accent)' }} />
              <span className="text-sm font-semibold">{t.viewport.dropActive}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
