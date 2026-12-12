import { SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { isDiffusionAlgorithm } from '../engine/ditherEngine';
import { computeWorkingScale, FramePipeline, PipelineModulesInput } from '../engine/framePipeline';
import { MaskBuffer } from '../engine/masking';
import {
  computeCropRectForPreset,
  computeCroppedBaseDimensions,
  computeResizeDimensions,
  CutoutMaskBuffer,
  DEFAULT_ADJUSTMENTS_CONFIG,
  DEFAULT_CROP_RECT,
  DEFAULT_CROP_SHAPE_CONFIG,
  DEFAULT_CUTOUT_CONFIG,
  DEFAULT_RESIZE_CONFIG,
} from '../engine/modules';
import { clampResizeDimensionsToMax } from '../engine/modules/resizeModule';
import { DEFAULT_POST_FX } from '../engine/postFx';
import { generateSampleImageDataUrl } from '../engine/sampleGenerator';
import { useI18n } from '../i18n';
import { getMediaAdapter } from '../services/mediaAdapter';
import {
  MAX_WEIGHT_MAP_BYTES,
  sanitizeExportFilename,
  validateAndDecodeImageFile,
} from '../utils/security';
import {
  AdjustmentsConfig,
  CropPresetId,
  CropRect,
  CropShapeConfig,
  CutoutConfig,
  LoadedMedia,
  MaskConfig,
  PipelineConfig,
  ProcessingStats,
  ResizeCanvasConfig,
  SampleSceneId,
  ViewportState,
} from '../types/media';
import {
  DEFAULT_MASK_CONFIG,
  DEFAULT_PIPELINE_CONFIG,
  DEFAULT_VIEWPORT,
  LoadedWeightMap,
  mapImageErrorCode,
} from './workspace/workspaceDefaults';
import { usePresetsController } from './workspace/usePresetsController';
import { usePaletteController } from './workspace/usePaletteController';
import { useWorkspaceHistory, WorkspaceSnapshot } from './workspace/useWorkspaceHistory';
import { useWorkspaceShortcuts } from './workspace/useWorkspaceShortcuts';

function isTextInputElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (
    target.closest(
      'textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]'
    ) !== null
  ) {
    return true;
  }
  const input = target.closest('input');
  if (input instanceof HTMLInputElement) {
    const t = (input.type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file', 'color'].includes(t);
  }
  return false;
}

interface UseMediaWorkspaceOptions {
  isModalOpen?: boolean;
  onEscapeToolWindow?: () => boolean;
}

export function useMediaWorkspace(options?: UseMediaWorkspaceOptions) {
  const { t } = useI18n();
  const adapter = getMediaAdapter();

  const isModalOpenRef = useRef<boolean>(Boolean(options?.isModalOpen));
  isModalOpenRef.current = Boolean(options?.isModalOpen);

  const onEscapeToolWindowRef = useRef<(() => boolean) | undefined>(
    options?.onEscapeToolWindow
  );
  onEscapeToolWindowRef.current = options?.onEscapeToolWindow;

  const [media, setMedia] = useState<LoadedMedia | null>(null);
  const [selectedSampleScene, setSelectedSampleScene] =
    useState<SampleSceneId>('dither-sphere');

  const [crop, setCropRaw] = useState<CropRect>(DEFAULT_CROP_RECT);
  const [cropPreset, setCropPresetRaw] = useState<CropPresetId>('free');
  const [cropShape, setCropShapeRaw] = useState<CropShapeConfig>(DEFAULT_CROP_SHAPE_CONFIG);
  const [resize, setResizeRaw] = useState<ResizeCanvasConfig>(DEFAULT_RESIZE_CONFIG);
  const [cutout, setCutoutRaw] = useState<CutoutConfig>(DEFAULT_CUTOUT_CONFIG);
  const [adjustments, setAdjustmentsRaw] = useState<AdjustmentsConfig>(
    DEFAULT_ADJUSTMENTS_CONFIG
  );

  const [config, setConfigRaw] = useState<PipelineConfig>(DEFAULT_PIPELINE_CONFIG);
  const [viewport, setViewport] = useState<ViewportState>(DEFAULT_VIEWPORT);
  const [selectedPaletteIndex, setSelectedPaletteIndex] = useState<number>(0);

  const [maskConfig, setMaskConfigRaw] = useState<MaskConfig>(DEFAULT_MASK_CONFIG);
  const [customWeightMap, setCustomWeightMap] = useState<LoadedWeightMap | null>(null);

  const hasHigherModalOpenRef = useRef<boolean>(Boolean(options?.isModalOpen));
  hasHigherModalOpenRef.current = Boolean(options?.isModalOpen);

  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  isModalOpenRef.current = Boolean(options?.isModalOpen) || shortcutsOpen;
  const [fitSignal, setFitSignal] = useState<number>(0);

  const [exportFormat, setExportFormat] = useState<'png' | 'webp' | 'jpeg'>('png');
  const [exportScale, setExportScale] = useState<1 | 2>(1);
  const [exportFilename, setExportFilename] = useState<string>('bitegrind-output');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const [stats, setStats] = useState<ProcessingStats>({
    width: 0,
    height: 0,
    workingWidth: 0,
    workingHeight: 0,
    processingMs: 0,
    status: 'idle',
    backend: 'webgl2',
    cacheWarm: false,
    workerBusy: false,
    renderSeq: 0,
  });

  const processedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipelineRef = useRef<FramePipeline | null>(null);
  const maskBufferRef = useRef<MaskBuffer | null>(null);
  const cutoutBufferRef = useRef<CutoutMaskBuffer | null>(null);
  const loadRequestOrderRef = useRef<number>(0);
  const committedLoadOrderRef = useRef<number>(0);
  const weightMapRequestOrderRef = useRef<number>(0);
  const inFlightLoadCountRef = useRef<number>(0);

  const scheduledRenderRafRef = useRef<number>(0);
  const renderInFlightRef = useRef<boolean>(false);
  const dirtyAfterFlightRef = useRef<boolean>(false);
  const isExportingRef = useRef<boolean>(isExporting);

  const mediaRef = useRef<LoadedMedia | null>(null);
  const cropRef = useRef<CropRect>(crop);
  const cropPresetRef = useRef<CropPresetId>(cropPreset);
  const cropShapeRef = useRef<CropShapeConfig>(cropShape);
  const resizeRef = useRef<ResizeCanvasConfig>(resize);
  const cutoutRef = useRef<CutoutConfig>(cutout);
  const adjustmentsRef = useRef<AdjustmentsConfig>(adjustments);
  const configRef = useRef<PipelineConfig>(config);
  const viewportRef = useRef<ViewportState>(viewport);
  const selectedPaletteIndexRef = useRef<number>(selectedPaletteIndex);
  const maskConfigRef = useRef<MaskConfig>(maskConfig);
  const customWeightRef = useRef<LoadedWeightMap | null>(customWeightMap);
  const renderErrorTextRef = useRef<string>(t.viewport.renderError);
  const lastRenderErrorShownRef = useRef<string | null>(null);
  const workerMemoryGuardTextRef = useRef<string>(t.viewport.workerMemoryGuardNotice);
  const lastWorkerGuardShownRef = useRef<string | null>(null);

  cropRef.current = crop;
  cropPresetRef.current = cropPreset;
  cropShapeRef.current = cropShape;
  resizeRef.current = resize;
  cutoutRef.current = cutout;
  adjustmentsRef.current = adjustments;
  configRef.current = config;
  viewportRef.current = viewport;
  selectedPaletteIndexRef.current = selectedPaletteIndex;
  maskConfigRef.current = maskConfig;
  customWeightRef.current = customWeightMap;
  renderErrorTextRef.current = t.viewport.renderError;
  workerMemoryGuardTextRef.current = t.viewport.workerMemoryGuardNotice;
  mediaRef.current = media;

  if (!pipelineRef.current) {
    pipelineRef.current = new FramePipeline();
  }
  if (!maskBufferRef.current) {
    maskBufferRef.current = new MaskBuffer();
  }
  if (!cutoutBufferRef.current) {
    cutoutBufferRef.current = new CutoutMaskBuffer();
  }

  const getCurrentSnapshot = useCallback((): WorkspaceSnapshot => {
    return {
      crop: cropRef.current,
      cropPreset: cropPresetRef.current,
      cropShape: cropShapeRef.current,
      resize: resizeRef.current,
      cutout: cutoutRef.current,
      cutoutMask: null,
      adjustments: adjustmentsRef.current,
      config: configRef.current,
      maskConfig: maskConfigRef.current,
      effectMask: null,
    };
  }, []);

  const applySnapshot = useCallback((snap: WorkspaceSnapshot) => {
    cropRef.current = snap.crop;
    cropPresetRef.current = snap.cropPreset;
    cropShapeRef.current = snap.cropShape;
    resizeRef.current = snap.resize;
    cutoutRef.current = snap.cutout;
    adjustmentsRef.current = snap.adjustments;
    configRef.current = snap.config;
    maskConfigRef.current = snap.maskConfig;

    setCropRaw(snap.crop);
    setCropPresetRaw(snap.cropPreset);
    setCropShapeRaw(snap.cropShape);
    setResizeRaw(snap.resize);
    setCutoutRaw(snap.cutout);
    setAdjustmentsRaw(snap.adjustments);
    setConfigRaw(snap.config);
    setMaskConfigRaw(snap.maskConfig);
  }, []);

  const history = useWorkspaceHistory({
    getCurrentSnapshot,
    applySnapshot,
    cutoutBufferRef,
    maskBufferRef,
  });

  // Tracked setters that checkpoint history automatically when media is loaded
  const setConfig = useCallback(
    (updater: SetStateAction<PipelineConfig>, coalesceKey = 'pipeline-config') => {
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setConfigRaw(updater);
    },
    [history]
  );

  const setMaskConfig = useCallback(
    (updater: SetStateAction<MaskConfig>, coalesceKey = 'mask-config') => {
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setMaskConfigRaw(updater);
    },
    [history]
  );

  const syncResizeForCrop = useCallback((nextCrop: CropRect) => {
    const m = mediaRef.current;
    if (!m) return;
    const { cw, ch } = computeCroppedBaseDimensions(m.width, m.height, nextCrop);
    setResizeRaw((prev) => {
      if (!prev.enabled) {
        if (prev.width === 0 && prev.height === 0) return prev;
        return { ...prev, width: 0, height: 0 };
      }
      if (!prev.lockAspect) {
        return prev;
      }
      const dims = clampResizeDimensionsToMax(
        (cw * prev.scalePercent) / 100,
        (ch * prev.scalePercent) / 100,
        true
      );
      return {
        ...prev,
        width: dims.width,
        height: dims.height,
      };
    });
  }, []);

  const setCrop = useCallback(
    (nextCrop: CropRect, coalesceKey = 'crop-rect') => {
      if (isExportingRef.current) return;
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setCropRaw(nextCrop);
      syncResizeForCrop(nextCrop);
    },
    [history, syncResizeForCrop]
  );

  const setCropShape = useCallback(
    (updater: SetStateAction<CropShapeConfig>, coalesceKey = 'crop-shape') => {
      if (isExportingRef.current) return;
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setCropShapeRaw(updater);
    },
    [history]
  );

  const setResize = useCallback(
    (updater: SetStateAction<ResizeCanvasConfig>, coalesceKey = 'resize-canvas') => {
      if (isExportingRef.current) return;
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setResizeRaw(updater);
    },
    [history]
  );

  const setCutout = useCallback(
    (updater: SetStateAction<CutoutConfig>, coalesceKey = 'cutout-config') => {
      if (isExportingRef.current) return;
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setCutoutRaw(updater);
    },
    [history]
  );

  const setAdjustments = useCallback(
    (updater: SetStateAction<AdjustmentsConfig>, coalesceKey = 'adjustments-config') => {
      if (isExportingRef.current) return;
      if (mediaRef.current) {
        history.recordCheckpoint(coalesceKey);
      }
      setAdjustmentsRaw(updater);
    },
    [history]
  );



  const cleanupResources = useCallback(
    (targetMedia: LoadedMedia | null, disposeEngine = false, cancelInFlightLoads = false) => {
      cancelAnimationFrame(scheduledRenderRafRef.current);
      scheduledRenderRafRef.current = 0;
      renderInFlightRef.current = false;
      dirtyAfterFlightRef.current = false;
      isExportingRef.current = false;
      setIsExporting(false);

      if (cancelInFlightLoads) {
        committedLoadOrderRef.current = ++loadRequestOrderRef.current;
      }
      pipelineRef.current?.cancelPending();

      for (const ref of [processedCanvasRef, originalCanvasRef, maskOverlayCanvasRef]) {
        if (ref.current) {
          ref.current.width = 0;
          ref.current.height = 0;
        }
      }

      if (targetMedia) {
        if (targetMedia.isObjectUrl) {
          URL.revokeObjectURL(targetMedia.sourceUrl);
        }
        targetMedia.imageElement.src = '';
      }

      if (disposeEngine) {
        pipelineRef.current?.dispose();
      } else {
        pipelineRef.current?.releaseWorkingBuffers();
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      cleanupResources(mediaRef.current, true, true);
      maskBufferRef.current?.dispose();
      cutoutBufferRef.current?.dispose();
      if (customWeightRef.current) {
        URL.revokeObjectURL(customWeightRef.current.url);
        customWeightRef.current.image.src = '';
      }
    };
  }, [cleanupResources]);

  const syncMaskOverlay = useCallback((workingW?: number, workingH?: number) => {
    const m = mediaRef.current;
    const overlayCanvas = maskOverlayCanvasRef.current;
    const maskBuf = maskBufferRef.current;
    const mc = maskConfigRef.current;
    if (!m || !overlayCanvas || !maskBuf) return;

    const safeW = Math.max(1, Math.round(m.width));
    const safeH = Math.max(1, Math.round(m.height));
    const cx = Math.round(cropRef.current.x * safeW);
    const cy = Math.round(cropRef.current.y * safeH);
    const cw = Math.max(1, Math.round(cropRef.current.width * safeW));
    const ch = Math.max(1, Math.round(cropRef.current.height * safeH));
    const previewCropped = configRef.current.previewCropped || resizeRef.current.enabled;
    const srcW = previewCropped ? cw : safeW;
    const srcH = previewCropped ? ch : safeH;
    const outW = workingW && workingW > 0 ? workingW : srcW;
    const outH = workingH && workingH > 0 ? workingH : srcH;

    if (!mc.enabled || !mc.showOverlay) {
      if (overlayCanvas.width > 0 || overlayCanvas.height > 0) {
        const ctx = overlayCanvas.getContext('2d');
        ctx?.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
      }
      return;
    }

    maskBuf.renderOverlay(
      overlayCanvas,
      previewCropped ? cx : 0,
      previewCropped ? cy : 0,
      srcW,
      srcH,
      outW,
      outH,
      mc.inverted,
      resizeRef.current.enabled
        ? {
            cfg: resizeRef.current,
            dims: computeResizeDimensions(cw, ch, resizeRef.current),
            workScale:
              outW / Math.max(1, computeResizeDimensions(cw, ch, resizeRef.current).outW),
          }
        : undefined
    );
  }, []);

  const getActiveFrameSource = useCallback((): CanvasImageSource | null => {
    return mediaRef.current?.imageElement ?? null;
  }, []);

  const getActiveWeightSource = useCallback((): {
    source: CanvasImageSource;
    width: number;
    height: number;
  } | null => {
    if (!configRef.current.weightMap.enabled || !customWeightRef.current) return null;
    const cw = customWeightRef.current;
    return {
      source: cw.image,
      width: cw.width,
      height: cw.height,
    };
  }, []);

  const buildModulesInput = useCallback(
    (includeCutoutBuffer = true): PipelineModulesInput => ({
      cropShape: cropShapeRef.current,
      cutout: cutoutRef.current,
      cutoutBuffer: includeCutoutBuffer ? cutoutBufferRef.current : null,
      resize: resizeRef.current,
      adjustments: adjustmentsRef.current,
    }),
    []
  );

  const renderCurrentFrame = useCallback(async () => {
    if (isExportingRef.current) return;
    const m = mediaRef.current;
    const procCanvas = processedCanvasRef.current;
    const origCanvas = originalCanvasRef.current;
    const pipeline = pipelineRef.current;
    if (!m || !procCanvas || !pipeline) return;

    if (renderInFlightRef.current) {
      dirtyAfterFlightRef.current = true;
      return;
    }

    const source = getActiveFrameSource();
    if (!source) return;

    renderInFlightRef.current = true;
    dirtyAfterFlightRef.current = false;

    try {
      const effectiveConfig = configRef.current;
      const weightSrc = getActiveWeightSource();
      const maskCtx = maskBufferRef.current
        ? { buffer: maskBufferRef.current, config: maskConfigRef.current }
        : null;

      const res = await pipeline.renderFrame(
        source,
        m.width,
        m.height,
        cropRef.current,
        effectiveConfig,
        procCanvas,
        origCanvas,
        weightSrc,
        maskCtx,
        { isExport: false, modules: buildModulesInput(true) }
      );

      if (!res || mediaRef.current?.id !== m.id) return;

      const shownErr = lastRenderErrorShownRef.current;
      if (shownErr) {
        lastRenderErrorShownRef.current = null;
        setErrorMessage((prev) => (prev === shownErr ? null : prev));
      }
      if (res.workerBudgetGuarded) {
        const guardMsg = workerMemoryGuardTextRef.current;
        lastWorkerGuardShownRef.current = guardMsg;
        setWarningMessage((prev) => prev ?? guardMsg);
      } else if (lastWorkerGuardShownRef.current) {
        const prevGuard = lastWorkerGuardShownRef.current;
        lastWorkerGuardShownRef.current = null;
        setWarningMessage((prev) => (prev === prevGuard ? null : prev));
      }
      syncMaskOverlay(res.workingWidth, res.workingHeight);

      setStats((prev) => ({
        ...prev,
        width: res.outputWidth,
        height: res.outputHeight,
        workingWidth: res.workingWidth,
        workingHeight: res.workingHeight,
        processingMs: res.processingMs,
        status: 'ready',
        backend: res.backend,
        cacheWarm: res.cacheWarm,
        workerBusy: pipeline.isWorkerBusy(effectiveConfig),
        renderSeq: prev.renderSeq + 1,
      }));
    } catch {
      if (mediaRef.current?.id === m.id) {
        const msg = renderErrorTextRef.current;
        lastRenderErrorShownRef.current = msg;
        setErrorMessage(msg);
        setStats((prev) => ({
          ...prev,
          status: 'error',
          workerBusy: false,
        }));
      }
    } finally {
      renderInFlightRef.current = false;
      if (dirtyAfterFlightRef.current && mediaRef.current?.id === m.id && !isExportingRef.current) {
        dirtyAfterFlightRef.current = false;
        cancelAnimationFrame(scheduledRenderRafRef.current);
        scheduledRenderRafRef.current = requestAnimationFrame(() => {
          scheduledRenderRafRef.current = 0;
          void renderCurrentFrame();
        });
      }
    }
  }, [
    buildModulesInput,
    getActiveFrameSource,
    getActiveWeightSource,
    syncMaskOverlay,
  ]);

  const scheduleRender = useCallback(() => {
    if (isExportingRef.current) return;
    if (renderInFlightRef.current) {
      dirtyAfterFlightRef.current = true;
      return;
    }
    if (scheduledRenderRafRef.current) return;
    scheduledRenderRafRef.current = requestAnimationFrame(() => {
      scheduledRenderRafRef.current = 0;
      if (isExportingRef.current) return;
      void renderCurrentFrame();
    });
  }, [renderCurrentFrame]);

  useEffect(() => {
    if (media && !isExporting) {
      scheduleRender();
    }
  }, [
    media,
    crop,
    cropShape,
    resize,
    cutout,
    adjustments,
    config,
    maskConfig,
    customWeightMap,
    isExporting,
    scheduleRender,
  ]);

  const resetMaskAndModulesForMedia = useCallback(
    (w: number, h: number) => {
      const scale = computeWorkingScale(
        w,
        h,
        configRef.current.workingResolutionCap ?? 'auto',
        false
      );
      const workW = Math.max(1, Math.round(w * scale));
      const workH = Math.max(1, Math.round(h * scale));
      maskBufferRef.current?.resizeWorking(w, h, workW, workH);
      maskBufferRef.current?.clear();
      cutoutBufferRef.current?.resizeWorking(w, h, workW, workH);
      cutoutBufferRef.current?.clear();

      setMaskConfigRaw((prev) => ({ ...prev, hasStrokes: false }));
      setCutoutRaw(DEFAULT_CUTOUT_CONFIG);
      weightMapRequestOrderRef.current += 1;
      setResizeRaw(DEFAULT_RESIZE_CONFIG);
      setCropRaw(DEFAULT_CROP_RECT);
      setCropPresetRaw('free');
      setCropShapeRaw(DEFAULT_CROP_SHAPE_CONFIG);
      setAdjustmentsRaw(DEFAULT_ADJUSTMENTS_CONFIG);
      history.clearHistory();
    },
    [history]
  );

  const loadPhotoFromUrl = useCallback(
    async (url: string, name: string, id: string, isObjectUrl: boolean) => {
      if (isExportingRef.current) return;
      const reqOrder = ++loadRequestOrderRef.current;
      inFlightLoadCountRef.current += 1;
      setStats((prev) => ({ ...prev, status: 'loading' }));

      const img = new Image();
      img.decoding = 'async';

      try {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Image load failed'));
          img.src = url;
        });

        inFlightLoadCountRef.current = Math.max(0, inFlightLoadCountRef.current - 1);

        if (reqOrder !== loadRequestOrderRef.current || reqOrder <= committedLoadOrderRef.current) {
          if (isObjectUrl) URL.revokeObjectURL(url);
          img.src = '';
          return;
        }

        if (isExportingRef.current) {
          if (isObjectUrl) URL.revokeObjectURL(url);
          img.src = '';
          setStats((prev) => ({
            ...prev,
            status:
              inFlightLoadCountRef.current > 0
                ? 'loading'
                : mediaRef.current
                  ? 'ready'
                  : 'error',
          }));
          return;
        }

        committedLoadOrderRef.current = reqOrder;
        cleanupResources(mediaRef.current);

        const loaded: LoadedMedia = {
          id,
          name,
          sourceUrl: url,
          isObjectUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
          imageElement: img,
        };

        mediaRef.current = loaded;
        resetMaskAndModulesForMedia(loaded.width, loaded.height);
        setErrorMessage(null);
        setWarningMessage(null);
        setMedia(loaded);
        setExportFilename(
          sanitizeExportFilename(name.replace(/\.[^.]+$/, '') + '-retro', 'bitegrind-output')
        );

        requestAnimationFrame(() => void renderCurrentFrame());
      } catch {
        inFlightLoadCountRef.current = Math.max(0, inFlightLoadCountRef.current - 1);
        if (isObjectUrl) URL.revokeObjectURL(url);
        img.src = '';
        if (reqOrder === loadRequestOrderRef.current && reqOrder > committedLoadOrderRef.current) {
          setErrorMessage(t.viewport.loadError);
          setStats((prev) => ({
            ...prev,
            status:
              inFlightLoadCountRef.current > 0
                ? 'loading'
                : mediaRef.current
                  ? 'ready'
                  : 'error',
          }));
        }
      }
    },
    [cleanupResources, renderCurrentFrame, resetMaskAndModulesForMedia, t.viewport.loadError]
  );

  const loadPhotoFile = useCallback(
    async (file: File) => {
      if (isExportingRef.current) return;
      const reqOrder = ++loadRequestOrderRef.current;
      inFlightLoadCountRef.current += 1;
      setStats((prev) => ({ ...prev, status: 'loading' }));

      const decoded = await validateAndDecodeImageFile(file);
      inFlightLoadCountRef.current = Math.max(0, inFlightLoadCountRef.current - 1);

      if (decoded.ok === false) {
        if (reqOrder === loadRequestOrderRef.current && reqOrder > committedLoadOrderRef.current) {
          setErrorMessage(mapImageErrorCode(decoded.errorCode, t.viewport));
        }
        setStats((prev) => ({
          ...prev,
          status:
            inFlightLoadCountRef.current > 0
              ? 'loading'
              : mediaRef.current
                ? 'ready'
                : 'error',
        }));
        return;
      }

      if (reqOrder !== loadRequestOrderRef.current || reqOrder <= committedLoadOrderRef.current) {
        if (decoded.isObjectUrl) URL.revokeObjectURL(decoded.url);
        decoded.image.src = '';
        return;
      }

      if (isExportingRef.current) {
        if (decoded.isObjectUrl) URL.revokeObjectURL(decoded.url);
        decoded.image.src = '';
        setStats((prev) => ({
          ...prev,
          status:
            inFlightLoadCountRef.current > 0
              ? 'loading'
              : mediaRef.current
                ? 'ready'
                : 'error',
        }));
        return;
      }

      committedLoadOrderRef.current = reqOrder;
      cleanupResources(mediaRef.current);

      const safeStem = (file.name || 'clipboard-image').replace(/\.[^.]+$/, '') || 'clipboard-image';
      const loaded: LoadedMedia = {
        id: `photo-${Date.now()}`,
        name: file.name || 'clipboard-image.png',
        sourceUrl: decoded.url,
        isObjectUrl: decoded.isObjectUrl,
        width: decoded.width,
        height: decoded.height,
        imageElement: decoded.image,
      };

      mediaRef.current = loaded;
      resetMaskAndModulesForMedia(loaded.width, loaded.height);
      setErrorMessage(null);
      setWarningMessage(decoded.wasDownscaled ? t.viewport.imageDownscaledNotice : null);
      setMedia(loaded);
      setExportFilename(sanitizeExportFilename(`${safeStem}-retro`, 'bitegrind-output'));

      requestAnimationFrame(() => void renderCurrentFrame());
    },
    [cleanupResources, renderCurrentFrame, resetMaskAndModulesForMedia, t.viewport]
  );

  const loadSamplePhoto = useCallback(
    (sceneId: SampleSceneId) => {
      if (isExportingRef.current) return;
      setSelectedSampleScene(sceneId);
      const dataUrl = generateSampleImageDataUrl(sceneId, 960, 640);
      void loadPhotoFromUrl(dataUrl, `${sceneId}.png`, `sample-${sceneId}`, false);
    },
    [loadPhotoFromUrl]
  );

  const handleSelectFiles = useCallback(
    (files: FileList | null) => {
      if (isExportingRef.current) return;
      if (!files || files.length === 0) return;
      void loadPhotoFile(files[0]);
    },
    [loadPhotoFile]
  );

  // Global clipboard image paste support (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isExportingRef.current || isModalOpenRef.current || isTextInputElement(e.target)) {
        return;
      }
      const dt = e.clipboardData;
      if (!dt) return;

      let pastedImage: File | null = null;
      if (dt.files && dt.files.length > 0) {
        for (const f of Array.from(dt.files)) {
          if (f.type.startsWith('image/')) {
            pastedImage = f;
            break;
          }
        }
      }
      if (!pastedImage && dt.items) {
        for (const item of Array.from(dt.items)) {
          if (item.kind === 'file' && item.type.startsWith('image/')) {
            const candidate = item.getAsFile();
            if (candidate) {
              pastedImage = candidate;
              break;
            }
          }
        }
      }

      if (pastedImage) {
        e.preventDefault();
        void loadPhotoFile(pastedImage);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadPhotoFile]);

  const unloadMedia = useCallback(() => {
    if (isExportingRef.current) return;
    weightMapRequestOrderRef.current += 1;
    cleanupResources(mediaRef.current, false, true);
    mediaRef.current = null;
    maskBufferRef.current?.clear();
    cutoutBufferRef.current?.clear();
    history.clearHistory();
    setMaskConfigRaw((prev) => ({ ...prev, hasStrokes: false }));
    setMedia(null);
    setWarningMessage(null);
    setCropRaw(DEFAULT_CROP_RECT);
    setCropPresetRaw('free');
    setCropShapeRaw(DEFAULT_CROP_SHAPE_CONFIG);
    setResizeRaw(DEFAULT_RESIZE_CONFIG);
    setCutoutRaw(DEFAULT_CUTOUT_CONFIG);
    setAdjustmentsRaw(DEFAULT_ADJUSTMENTS_CONFIG);
    setViewport((prev) => ({
      ...prev,
      showCropOverlay: false,
      isMaskBrushActive: false,
      isEyedropperActive: false,
      isCutoutBrushActive: false,
      isCutoutPickerActive: false,
    }));
    setStats((prev) => ({
      ...prev,
      width: 0,
      height: 0,
      workingWidth: 0,
      workingHeight: 0,
      processingMs: 0,
      status: 'idle',
      cacheWarm: false,
      workerBusy: false,
      renderSeq: 0,
    }));
  }, [cleanupResources, history]);

  const releaseWorkingCache = useCallback(() => {
    pipelineRef.current?.releaseWorkingBuffers();
    setStats((prev) => ({
      ...prev,
      cacheWarm: false,
    }));
  }, []);

  const loadWeightMapFile = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      const reqOrder = ++weightMapRequestOrderRef.current;
      const committedBefore = committedLoadOrderRef.current;
      const decoded = await validateAndDecodeImageFile(file, MAX_WEIGHT_MAP_BYTES);
      if (
        reqOrder !== weightMapRequestOrderRef.current ||
        committedLoadOrderRef.current !== committedBefore
      ) {
        if (decoded.ok) {
          if (decoded.isObjectUrl) URL.revokeObjectURL(decoded.url);
          decoded.image.src = '';
        }
        return;
      }
      if (decoded.ok === false) {
        setErrorMessage(mapImageErrorCode(decoded.errorCode, t.viewport));
        return;
      }

      if (customWeightRef.current) {
        URL.revokeObjectURL(customWeightRef.current.url);
        customWeightRef.current.image.src = '';
      }
      const loaded: LoadedWeightMap = {
        name: file.name,
        url: decoded.url,
        image: decoded.image,
        width: decoded.width,
        height: decoded.height,
      };
      setCustomWeightMap(loaded);
      setConfig(
        (prev) => ({
          ...prev,
          weightMap: { ...prev.weightMap, enabled: true, sourceName: file.name },
        }),
        'weight-load'
      );
      if (decoded.wasDownscaled) {
        setWarningMessage(t.viewport.imageDownscaledNotice);
      }
    },
    [setConfig, t.viewport]
  );

  const clearWeightMap = useCallback(() => {
    weightMapRequestOrderRef.current += 1;
    if (customWeightRef.current) {
      URL.revokeObjectURL(customWeightRef.current.url);
      customWeightRef.current.image.src = '';
      setCustomWeightMap(null);
    }
    setConfig(
      (prev) => ({
        ...prev,
        weightMap: { ...prev.weightMap, enabled: false, sourceName: '' },
      }),
      'weight-clear'
    );
  }, [setConfig]);

  // Selective Effect Mask Brush
  const paintMaskStroke = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      if (isExportingRef.current) return;
      const buf = maskBufferRef.current;
      const mc = maskConfigRef.current;
      if (!buf) return;
      history.recordCheckpoint('effect-mask-stroke');
      buf.paintStroke(x0, y0, x1, y1, mc.brushSize / 2, mc.hardness, mc.brushMode);
      const has = buf.hasStrokes();
      if (has !== mc.hasStrokes || !mc.enabled) {
        setMaskConfigRaw((prev) => ({ ...prev, enabled: true, hasStrokes: has }));
      }
      scheduleRender();
    },
    [history, scheduleRender]
  );

  const clearMask = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('effect-mask-clear');
    maskBufferRef.current?.clear();
    setMaskConfigRaw((prev) => ({ ...prev, hasStrokes: false }));
    scheduleRender();
  }, [history, scheduleRender]);

  const invertMaskBuffer = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('effect-mask-invert');
    const has = maskBufferRef.current?.invertBuffer() ?? false;
    setMaskConfigRaw((prev) => ({ ...prev, enabled: true, hasStrokes: has }));
    scheduleRender();
  }, [history, scheduleRender]);

  // Cutout Alpha Brush & Color Picker
  const paintCutoutStroke = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      if (isExportingRef.current) return;
      const buf = cutoutBufferRef.current;
      const cc = cutoutRef.current;
      if (!buf) return;
      history.recordCheckpoint('cutout-stroke');
      buf.paintStroke(x0, y0, x1, y1, cc.brushSize / 2, cc.hardness, cc.brushMode);
      const has = buf.hasStrokes();
      if (has !== cc.hasBrushStrokes || !cc.enabled) {
        setCutoutRaw((prev) => ({ ...prev, enabled: true, hasBrushStrokes: has }));
      }
      scheduleRender();
    },
    [history, scheduleRender]
  );

  const clearCutoutMask = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('cutout-clear');
    cutoutBufferRef.current?.clear();
    setCutoutRaw((prev) => ({ ...prev, hasBrushStrokes: false }));
    scheduleRender();
  }, [history, scheduleRender]);

  const invertCutoutMask = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('cutout-invert');
    const has = cutoutBufferRef.current?.invertStrokes() ?? false;
    setCutoutRaw((prev) => ({ ...prev, enabled: true, hasBrushStrokes: has }));
    scheduleRender();
  }, [history, scheduleRender]);

  const toggleCutoutBrush = useCallback(() => {
    const next = !viewportRef.current.isCutoutBrushActive;
    if (next) {
      setCutoutRaw((prev) => ({ ...prev, enabled: true }));
    }
    setViewport((prev) => ({
      ...prev,
      isCutoutBrushActive: next,
      isCutoutPickerActive: next ? false : prev.isCutoutPickerActive,
      isMaskBrushActive: next ? false : prev.isMaskBrushActive,
      isEyedropperActive: next ? false : prev.isEyedropperActive,
      isPanToolActive: next ? false : prev.isPanToolActive,
      showCropOverlay: next ? false : prev.showCropOverlay,
    }));
  }, []);

  const toggleCutoutPicker = useCallback(() => {
    const next = !viewportRef.current.isCutoutPickerActive;
    setViewport((prev) => ({
      ...prev,
      isCutoutPickerActive: next,
      isCutoutBrushActive: next ? false : prev.isCutoutBrushActive,
      isMaskBrushActive: next ? false : prev.isMaskBrushActive,
      isEyedropperActive: next ? false : prev.isEyedropperActive,
      isPanToolActive: next ? false : prev.isPanToolActive,
      showCropOverlay: next ? false : prev.showCropOverlay,
    }));
  }, []);

  const pickCutoutColorFromCanvas = useCallback(
    (hex: string, normSeed?: { x: number; y: number } | null) => {
      if (mediaRef.current) {
        history.recordCheckpoint('cutout-pick');
      }
      setCutoutRaw((prev) => ({
        ...prev,
        enabled: true,
        keyingEnabled: true,
        keyColor: hex,
        keySeed: normSeed ?? null,
      }));
      setViewport((prev) => ({ ...prev, isCutoutPickerActive: false }));
    },
    [history]
  );

  // Crop preset & Reset
  const applyCropPreset = useCallback(
    (preset: CropPresetId) => {
      if (isExportingRef.current) return;
      if (mediaRef.current) history.recordCheckpoint('crop-preset');
      setCropPresetRaw(preset);
      const refW = media?.width ?? 0;
      const refH = media?.height ?? 0;
      if (refW <= 0 || refH <= 0) return;

      const nextCrop = computeCropRectForPreset(preset, refW, refH);
      setCropRaw(nextCrop);
      syncResizeForCrop(nextCrop);
      setViewport((prev) => ({
        ...prev,
        showCropOverlay: preset !== 'free' && preset !== 'original',
      }));
      setConfigRaw((prev) => ({ ...prev, previewCropped: false }));
    },
    [history, media?.height, media?.width, syncResizeForCrop]
  );

  const presetsController = usePresetsController({
    t,
    adapter,
    configRef,
    cropPreset,
    compareMode: viewport.compareMode,
    setConfig: (upd) => setConfig(upd, 'apply-preset'),
    setViewport,
    setSelectedPaletteIndex,
    setCropPreset: applyCropPreset,
  });

  const resetCropModule = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('crop-reset');
    setCropRaw(DEFAULT_CROP_RECT);
    setCropPresetRaw('free');
    setCropShapeRaw(DEFAULT_CROP_SHAPE_CONFIG);
    syncResizeForCrop(DEFAULT_CROP_RECT);
  }, [history, syncResizeForCrop]);

  const resetResizeModule = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('resize-reset');
    setResizeRaw(DEFAULT_RESIZE_CONFIG);
  }, [history]);

  const resetCutoutModule = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('cutout-reset');
    cutoutBufferRef.current?.clear();
    setCutoutRaw(DEFAULT_CUTOUT_CONFIG);
    setViewport((prev) => ({
      ...prev,
      isCutoutBrushActive: false,
      isCutoutPickerActive: false,
    }));
  }, [history]);

  const resetAdjustmentsModule = useCallback(() => {
    if (isExportingRef.current) return;
    if (mediaRef.current) history.recordCheckpoint('adjustments-reset');
    setAdjustmentsRaw(DEFAULT_ADJUSTMENTS_CONFIG);
  }, [history]);

  const paletteController = usePaletteController({
    mediaRef,
    pipelineRef,
    configRef,
    cropRef,
    viewportRef,
    selectedPaletteIndexRef,
    getActiveFrameSource,
    setConfig: (upd) => setConfig(upd, 'palette-edit'),
    setViewport,
    setSelectedPaletteIndex,
  });

  const exportImageOrFrame = useCallback(async () => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    const m = mediaRef.current;
    const pipeline = pipelineRef.current;
    if (!m || !pipeline) {
      isExportingRef.current = false;
      return;
    }
    cancelAnimationFrame(scheduledRenderRafRef.current);
    scheduledRenderRafRef.current = 0;
    dirtyAfterFlightRef.current = false;
    pipeline.cancelPending();

    const source = getActiveFrameSource();
    if (!source) {
      isExportingRef.current = false;
      return;
    }

    setIsExporting(true);
    setErrorMessage(null);
    try {
      const weightSrc = getActiveWeightSource();
      const maskCtx = maskBufferRef.current
        ? { buffer: maskBufferRef.current, config: maskConfigRef.current }
        : null;

      let wasExportClamped = false;
      let exportCanvas = await pipeline.renderExportCanvas(
        source,
        m.width,
        m.height,
        cropRef.current,
        configRef.current,
        exportScale,
        weightSrc,
        maskCtx,
        buildModulesInput(true),
        () => {
          wasExportClamped = true;
        }
      );

      // JPEG does not support alpha channel; flatten transparent regions onto solid white cleanly
      if (exportFormat === 'jpeg') {
        const flat = document.createElement('canvas');
        flat.width = exportCanvas.width;
        flat.height = exportCanvas.height;
        const fCtx = flat.getContext('2d');
        if (fCtx) {
          fCtx.fillStyle = '#FFFFFF';
          fCtx.fillRect(0, 0, flat.width, flat.height);
          fCtx.drawImage(exportCanvas, 0, 0);
          exportCanvas.width = 0;
          exportCanvas.height = 0;
          exportCanvas = flat;
        }
      }

      const mime =
        exportFormat === 'png'
          ? 'image/png'
          : exportFormat === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
      const ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
      const safeFilename = sanitizeExportFilename(exportFilename, 'bitegrind-output', ext);

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, mime, 0.94)
      );
      exportCanvas.width = 0;
      exportCanvas.height = 0;
      if (!blob) {
        throw new Error('Encode failed');
      }
      const saved = await adapter.saveBlob(blob, safeFilename);
      if (!saved) return;
      if (wasExportClamped) {
        setWarningMessage(t.viewport.exportClampedNotice);
      }
    } catch {
      setErrorMessage(t.viewport.exportFailed);
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
    }
  }, [
    adapter,
    buildModulesInput,
    exportFilename,
    exportFormat,
    exportScale,
    getActiveFrameSource,
    getActiveWeightSource,
    t.viewport.exportClampedNotice,
    t.viewport.exportFailed,
  ]);

  const shortcutSetMaskConfig = useCallback(
    (upd: SetStateAction<MaskConfig>) => setMaskConfig(upd, 'shortcut-mask'),
    [setMaskConfig]
  );

  useWorkspaceShortcuts({
    mediaRef,
    isExportingRef,
    isModalOpenRef,
    hasHigherModalOpenRef,
    onEscapeToolWindowRef,
    viewportRef,
    setShortcutsOpen,
    setFitSignal,
    setViewport,
    setMaskConfig: shortcutSetMaskConfig,
    onUndo: history.undo,
    onRedo: history.redo,
  });

  const croppedDims = media ? computeCroppedBaseDimensions(media.width, media.height, crop) : null;
  const baseCropW = media
    ? config.previewCropped || resize.enabled
      ? croppedDims!.cw
      : media.width
    : 0;
  const baseCropH = media
    ? config.previewCropped || resize.enabled
      ? croppedDims!.ch
      : media.height
    : 0;
  const displayDims = media
    ? computeResizeDimensions(baseCropW, baseCropH, resize)
    : { outW: 0, outH: 0 };
  const displayWidth = displayDims.outW;
  const displayHeight = displayDims.outH;

  return {
    media,
    selectedSampleScene,
    crop,
    setCrop,
    cropPreset,
    applyCropPreset,
    cropShape,
    setCropShape,
    resetCrop: resetCropModule,
    resize,
    setResize,
    resetResize: resetResizeModule,
    cutout,
    cutoutBuffer: cutoutBufferRef.current,
    setCutout,
    resetCutout: resetCutoutModule,
    paintCutoutStroke,
    clearCutoutMask,
    invertCutoutMask,
    toggleCutoutBrush,
    toggleCutoutPicker,
    pickCutoutColorFromCanvas,
    adjustments,
    setAdjustments,
    resetAdjustments: resetAdjustmentsModule,
    config,
    setConfig,
    resetPreProcess: () =>
      setConfig(
        (prev) => ({
          ...prev,
          pixelScale: 1,
          brightness: 0,
          contrast: 0,
          grayscale: false,
          nearestNeighbor: true,
        }),
        'reset-preprocess'
      ),
    resetDither: () =>
      setConfig(
        (prev) => ({
          ...prev,
          ditherAlgorithm: 'bayer-4x4',
          ditherStrength: 1.0,
          threshold: 0,
          serpentine: true,
        }),
        'reset-dither'
      ),
    resetPostFx: () =>
      setConfig(
        (prev) => ({
          ...prev,
          postFx: DEFAULT_POST_FX,
        }),
        'reset-postfx'
      ),
    isDiffusionActive: isDiffusionAlgorithm(config.ditherAlgorithm),
    selectedPaletteIndex,
    setSelectedPaletteIndex,
    ...paletteController,
    ...presetsController,
    maskConfig,
    setMaskConfig,
    paintMaskStroke,
    clearMask,
    invertMaskBuffer,
    customWeightMap,
    loadWeightMapFile,
    clearWeightMap,
    viewport,
    setViewport,
    fitSignal,
    triggerFit: () => setFitSignal((n) => n + 1),
    shortcutsOpen,
    setShortcutsOpen,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    undo: history.undo,
    redo: history.redo,
    beginGestureTransaction: history.beginTransaction,
    endGestureCoalescing: history.endGestureCoalescing,
    displayWidth,
    displayHeight,
    processedCanvasRef,
    originalCanvasRef,
    maskOverlayCanvasRef,
    handleSelectFiles,
    loadSamplePhoto,
    unloadMedia,
    exportFormat,
    setExportFormat,
    exportScale,
    setExportScale,
    exportFilename,
    setExportFilename,
    isExporting,
    exportImageOrFrame,
    errorMessage,
    dismissError: () => setErrorMessage(null),
    warningMessage,
    dismissWarning: () => setWarningMessage(null),
    stats,
    releaseWorkingCache,
  };
}
