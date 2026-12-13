import {
  AdjustmentsConfig,
  CropRect,
  CropShapeConfig,
  CutoutConfig,
  DitherBackend,
  MaskConfig,
  PipelineConfig,
  ResizeCanvasConfig,
  WorkingResolutionCap,
} from '../types/media';
import { DitherEngine, isDiffusionAlgorithm } from './ditherEngine';
import { MaskBuffer, MaskStageTransform } from './masking';
import {
  applyAdjustmentsToCanvas,
  applyCropShapeMask,
  applyCutoutToCanvas,
  computeResizeDimensions,
  CutoutMaskBuffer,
  DEFAULT_ADJUSTMENTS_CONFIG,
  DEFAULT_CROP_SHAPE_CONFIG,
  DEFAULT_CUTOUT_CONFIG,
  DEFAULT_RESIZE_CONFIG,
  hasActiveAdjustments,
  hasActiveCropShape,
  hasActiveCutout,
  releaseAdjustmentScratchBuffers,
  releaseCropScratchBuffers,
  renderResizeTransform,
} from './modules';
import { extractPaletteFromImageData } from './palettes';
import { hasActivePostFx, PostFxProcessor } from './postFx';

export interface RenderResult {
  outputWidth: number;
  outputHeight: number;
  workingWidth: number;
  workingHeight: number;
  processingMs: number;
  backend: DitherBackend;
  cacheWarm: boolean;
  wasClamped?: boolean;
  workerBudgetGuarded?: boolean;
}

export interface PipelineModulesInput {
  cropShape?: CropShapeConfig;
  cutout?: CutoutConfig;
  cutoutBuffer?: CutoutMaskBuffer | null;
  cutoutUvRegion?: { u: number; v: number; w: number; h: number };
  resize?: ResizeCanvasConfig;
  adjustments?: AdjustmentsConfig;
}

export interface RenderFrameOptions {
  isExport?: boolean;
  modules?: PipelineModulesInput;
}

const EXPORT_MAX_DIM = 4096;

function getSafePreviewDiffusionPixels(): number {
  if (typeof navigator !== 'undefined') {
    const devMem = (navigator as { deviceMemory?: number }).deviceMemory;
    if (typeof devMem === 'number' && devMem <= 4) {
      return 2_097_152;
    }
  }
  if (typeof window !== 'undefined') {
    const isConstrainedViewport =
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      Math.min(window.innerWidth, window.innerHeight) < 768;
    if (isConstrainedViewport) {
      return 2_097_152;
    }
  }
  return 4_194_304;
}

export function getCapMaxDimension(cap: WorkingResolutionCap): number {
  switch (cap) {
    case '720p':
      return 1280;
    case '1080p':
      return 1920;
    case '4k':
      return 3840;
    case 'native':
      return 4096;
    case 'auto':
    default:
      return 1600;
  }
}

export function computeWorkingScale(
  width: number,
  height: number,
  cap: WorkingResolutionCap,
  isExport: boolean
): number {
  const longest = Math.max(1, width, height);
  const maxDim = isExport ? EXPORT_MAX_DIM : getCapMaxDimension(cap);
  if (longest <= maxDim) return 1;
  return maxDim / longest;
}

/**
 * Modular 2D photo editing & dithering pipeline:
 * Crop (rect + shape/feather) & Cutout (local keying + alpha brush) ->
 * Resize & Canvas (scale + rotate + flip + padding + border) ->
 * PhotoScape Quick & Classic Adjustments ->
 * Pre-Process & GPU/Worker Dither ->
 * Post-FX -> Selective Effect Mask.
 */
export class FramePipeline {
  private cropCutoutScratch: HTMLCanvasElement | null = null;
  private stageBaseScratch: HTMLCanvasElement | null = null;
  private gridScratch: HTMLCanvasElement | null = null;
  private weightScratch: HTMLCanvasElement | null = null;
  private weightStageScratch: HTMLCanvasElement | null = null;
  private paletteSampleScratch: HTMLCanvasElement | null = null;
  private fxBaseScratch: HTMLCanvasElement | null = null;
  private ditherEngine = new DitherEngine();
  private postFx = new PostFxProcessor();
  private lastGridKey = '';

  private ensureScratch(
    target: 'cropCutout' | 'stageBase' | 'grid' | 'weight' | 'weightStage' | 'palette' | 'fxBase',
    width: number,
    height: number
  ): HTMLCanvasElement {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    let el =
      target === 'cropCutout'
        ? this.cropCutoutScratch
        : target === 'stageBase'
          ? this.stageBaseScratch
          : target === 'grid'
            ? this.gridScratch
            : target === 'weight'
              ? this.weightScratch
              : target === 'weightStage'
                ? this.weightStageScratch
                : target === 'palette'
                  ? this.paletteSampleScratch
                  : this.fxBaseScratch;
    if (!el) {
      el = document.createElement('canvas');
      if (target === 'cropCutout') this.cropCutoutScratch = el;
      else if (target === 'stageBase') this.stageBaseScratch = el;
      else if (target === 'grid') this.gridScratch = el;
      else if (target === 'weight') this.weightScratch = el;
      else if (target === 'weightStage') this.weightStageScratch = el;
      else if (target === 'palette') this.paletteSampleScratch = el;
      else this.fxBaseScratch = el;
    }
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    return el;
  }

  public isWorkerBusy(config: PipelineConfig): boolean {
    return isDiffusionAlgorithm(config.ditherAlgorithm) && this.ditherEngine.isWorkerBusy();
  }

  public cancelPending(): void {
    this.ditherEngine.cancelPending();
  }

  private computeGridDimensions(
    regionFullW: number,
    regionFullH: number,
    regionWorkW: number,
    config: PipelineConfig,
    isExport: boolean
  ): { gridW: number; gridH: number; workerBudgetGuarded: boolean } {
    const scale = Math.max(1, Math.min(16, Math.round(config.pixelScale)));
    let gridW = Math.max(1, Math.round(regionFullW / scale));
    let gridH = Math.max(1, Math.round(regionFullH / scale));
    let workerBudgetGuarded = false;

    if (!isExport && gridW > regionWorkW) {
      const ratio = regionWorkW / gridW;
      gridW = Math.max(1, regionWorkW);
      gridH = Math.max(1, Math.round(gridH * ratio));
    }

    if (!isExport && isDiffusionAlgorithm(config.ditherAlgorithm)) {
      const safePixels = getSafePreviewDiffusionPixels();
      const total = gridW * gridH;
      if (total > safePixels) {
        const k = Math.sqrt(safePixels / total);
        gridW = Math.max(1, Math.floor(gridW * k));
        gridH = Math.max(1, Math.floor(gridH * k));
        workerBudgetGuarded = true;
      }
    }

    return { gridW, gridH, workerBudgetGuarded };
  }

  public async renderFrame(
    source: CanvasImageSource,
    sourceWidth: number,
    sourceHeight: number,
    crop: CropRect,
    config: PipelineConfig,
    processedCanvas: HTMLCanvasElement,
    originalCanvas?: HTMLCanvasElement | null,
    weightSource?: { source: CanvasImageSource; width: number; height: number } | null,
    maskContext?: { buffer: MaskBuffer; config: MaskConfig } | null,
    options?: RenderFrameOptions
  ): Promise<RenderResult | null> {
    const start = performance.now();
    const isExport = Boolean(options?.isExport);
    const modules = options?.modules;

    const cropShapeCfg = modules?.cropShape ?? DEFAULT_CROP_SHAPE_CONFIG;
    const cutoutCfg = modules?.cutout ?? DEFAULT_CUTOUT_CONFIG;
    const cutoutBuffer = modules?.cutoutBuffer ?? null;
    const resizeCfg = modules?.resize ?? DEFAULT_RESIZE_CONFIG;
    const adjustmentsCfg = modules?.adjustments ?? DEFAULT_ADJUSTMENTS_CONFIG;

    const safeSrcW = Math.max(1, Math.round(sourceWidth));
    const safeSrcH = Math.max(1, Math.round(sourceHeight));

    const cx = Math.max(0, Math.min(safeSrcW - 1, Math.round(crop.x * safeSrcW)));
    const cy = Math.max(0, Math.min(safeSrcH - 1, Math.round(crop.y * safeSrcH)));
    const cw = Math.max(1, Math.min(safeSrcW - cx, Math.round(crop.width * safeSrcW)));
    const ch = Math.max(1, Math.min(safeSrcH - cy, Math.round(crop.height * safeSrcH)));

    const useCroppedBase = Boolean(config.previewCropped || isExport);
    const baseSrcX = useCroppedBase ? cx : 0;
    const baseSrcY = useCroppedBase ? cy : 0;
    const baseW = useCroppedBase ? cw : safeSrcW;
    const baseH = useCroppedBase ? ch : safeSrcH;

    // Sync working buffers to source coordinates when not exporting
    const cap = config.workingResolutionCap ?? 'auto';
    if (!isExport) {
      const srcWorkScale = computeWorkingScale(safeSrcW, safeSrcH, cap, false);
      const maskWorkW = Math.max(1, Math.round(safeSrcW * srcWorkScale));
      const maskWorkH = Math.max(1, Math.round(safeSrcH * srcWorkScale));
      if (cutoutBuffer) {
        cutoutBuffer.resizeWorking(safeSrcW, safeSrcH, maskWorkW, maskWorkH);
      }
      if (maskContext) {
        maskContext.buffer.resizeWorking(safeSrcW, safeSrcH, maskWorkW, maskWorkH);
      }
    }

    // Compute Resize & Canvas final output dimensions
    const resizeDims = computeResizeDimensions(baseW, baseH, resizeCfg);
    const fullOutW = resizeDims.outW;
    const fullOutH = resizeDims.outH;
    const workScale = computeWorkingScale(fullOutW, fullOutH, cap, isExport);
    const outW = Math.max(1, Math.round(fullOutW * workScale));
    const outH = Math.max(1, Math.round(fullOutH * workScale));

    // 0. Original comparison canvas (matches crop & geometry for pixel-aligned split/compare)
    if (originalCanvas) {
      renderResizeTransform(
        source,
        baseSrcX,
        baseSrcY,
        baseW,
        baseH,
        resizeCfg,
        resizeDims,
        originalCanvas,
        workScale,
        false
      );
    }

    // 1. Stage 1: Crop + Local Background Cutout + Shape Mask (preserving RGBA alpha)
    const ccScale = computeWorkingScale(baseW, baseH, cap, isExport);
    const ccW = Math.max(1, Math.round(baseW * ccScale));
    const ccH = Math.max(1, Math.round(baseH * ccScale));
    const cropCutoutCanvas = this.ensureScratch('cropCutout', ccW, ccH);
    const ccCtx = cropCutoutCanvas.getContext('2d', { willReadFrequently: true });
    if (!ccCtx) {
      throw new Error('2D context unavailable for crop/cutout stage');
    }
    ccCtx.clearRect(0, 0, ccW, ccH);
    ccCtx.imageSmoothingEnabled = true;
    ccCtx.drawImage(source, baseSrcX, baseSrcY, baseW, baseH, 0, 0, ccW, ccH);

    if (hasActiveCutout(cutoutCfg, cutoutBuffer)) {
      const uvRegion = modules?.cutoutUvRegion;
      const cutoutRect = uvRegion
        ? {
            x: (uvRegion.u + (baseSrcX / safeSrcW) * uvRegion.w) * safeSrcW,
            y: (uvRegion.v + (baseSrcY / safeSrcH) * uvRegion.h) * safeSrcH,
            w: (baseW / safeSrcW) * uvRegion.w * safeSrcW,
            h: (baseH / safeSrcH) * uvRegion.h * safeSrcH,
          }
        : { x: baseSrcX, y: baseSrcY, w: baseW, h: baseH };
      applyCutoutToCanvas(
        cropCutoutCanvas,
        cutoutCfg,
        cutoutBuffer,
        cutoutRect,
        safeSrcW,
        safeSrcH
      );
    }

    if (hasActiveCropShape(cropShapeCfg)) {
      const shapeRx = useCroppedBase ? 0 : Math.round(crop.x * ccW);
      const shapeRy = useCroppedBase ? 0 : Math.round(crop.y * ccH);
      const shapeRw = useCroppedBase ? ccW : Math.max(1, Math.round(crop.width * ccW));
      const shapeRh = useCroppedBase ? ccH : Math.max(1, Math.round(crop.height * ccH));
      applyCropShapeMask(cropCutoutCanvas, shapeRx, shapeRy, shapeRw, shapeRh, cropShapeCfg, ccScale);
    }

    // 2. Stage 2: Resize, Rotate, Flip, Padding & Border Frame -> stageBaseScratch (outW x outH)
    const stageBaseCanvas = this.ensureScratch('stageBase', outW, outH);
    renderResizeTransform(
      cropCutoutCanvas,
      0,
      0,
      ccW,
      ccH,
      resizeCfg,
      resizeDims,
      stageBaseCanvas,
      workScale,
      true
    );

    // 3. Stage 3: PhotoScape Quick Actions & Core Tone Adjustments
    if (hasActiveAdjustments(adjustmentsCfg)) {
      applyAdjustmentsToCanvas(stageBaseCanvas, adjustmentsCfg, workScale);
    }

    // 4. Determine active region for Dither & Post-FX
    const processFullStage = Boolean(useCroppedBase || resizeCfg.enabled);
    const fxX = processFullStage ? 0 : Math.round(cx * workScale);
    const fxY = processFullStage ? 0 : Math.round(cy * workScale);
    const fxW = processFullStage ? outW : Math.max(1, Math.round(cw * workScale));
    const fxH = processFullStage ? outH : Math.max(1, Math.round(ch * workScale));
    const fullRegionW = processFullStage ? fullOutW : cw;
    const fullRegionH = processFullStage ? fullOutH : ch;

    const { gridW, gridH, workerBudgetGuarded } = this.computeGridDimensions(
      fullRegionW,
      fullRegionH,
      fxW,
      config,
      isExport
    );
    const gridKey = `${gridW}x${gridH}`;
    const cacheWarm = this.lastGridKey === gridKey;
    this.lastGridKey = gridKey;

    const gridCanvas = this.ensureScratch('grid', gridW, gridH);
    const gridCtx = gridCanvas.getContext('2d', { willReadFrequently: true });
    if (!gridCtx) {
      throw new Error('2D context unavailable for frame grid');
    }

    gridCtx.clearRect(0, 0, gridW, gridH);
    gridCtx.imageSmoothingEnabled = !config.nearestNeighbor;
    gridCtx.drawImage(stageBaseCanvas, fxX, fxY, fxW, fxH, 0, 0, gridW, gridH);

    // 4b. Downsample optional weight map aligned to crop & Resize/Rotate/Flip/Padding transform
    let weightGridCanvas: HTMLCanvasElement | null = null;
    if (config.weightMap?.enabled && weightSource) {
      weightGridCanvas = this.ensureScratch('weight', gridW, gridH);
      const wCtx = weightGridCanvas.getContext('2d', { willReadFrequently: true });
      if (wCtx) {
        const safeWW = Math.max(1, Math.round(weightSource.width));
        const safeWH = Math.max(1, Math.round(weightSource.height));
        const wx = Math.max(0, Math.min(safeWW - 1, Math.round(crop.x * safeWW)));
        const wy = Math.max(0, Math.min(safeWH - 1, Math.round(crop.y * safeWH)));
        const ww = Math.max(1, Math.min(safeWW - wx, Math.round(crop.width * safeWW)));
        const wh = Math.max(1, Math.min(safeWH - wy, Math.round(crop.height * safeWH)));
        wCtx.clearRect(0, 0, gridW, gridH);
        if (resizeCfg.enabled) {
          const wBaseX = useCroppedBase ? wx : 0;
          const wBaseY = useCroppedBase ? wy : 0;
          const wBaseW = useCroppedBase ? ww : safeWW;
          const wBaseH = useCroppedBase ? wh : safeWH;
          const weightStageCanvas = this.ensureScratch('weightStage', outW, outH);
          renderResizeTransform(
            weightSource.source,
            wBaseX,
            wBaseY,
            wBaseW,
            wBaseH,
            resizeCfg,
            resizeDims,
            weightStageCanvas,
            workScale,
            false
          );
          const wsCtx = weightStageCanvas.getContext('2d');
          if (wsCtx) {
            wsCtx.save();
            wsCtx.globalCompositeOperation = 'destination-over';
            wsCtx.fillStyle = '#808080';
            wsCtx.fillRect(0, 0, outW, outH);
            wsCtx.restore();
          }
          wCtx.imageSmoothingEnabled = !config.nearestNeighbor;
          wCtx.drawImage(weightStageCanvas, fxX, fxY, fxW, fxH, 0, 0, gridW, gridH);
        } else {
          wCtx.imageSmoothingEnabled = true;
          wCtx.drawImage(weightSource.source, wx, wy, ww, wh, 0, 0, gridW, gridH);
        }
      }
    }

    // 5. Run GPU Ordered or Web Worker Error Diffusion on the grid
    const ditherResult = await this.ditherEngine.processGrid(
      gridCanvas,
      gridW,
      gridH,
      config,
      weightGridCanvas
    );
    if (!ditherResult) {
      return null;
    }

    // 6. Composite dithered grid onto processedCanvas without stacking semi-transparent alpha
    if (processedCanvas.width !== outW || processedCanvas.height !== outH) {
      processedCanvas.width = outW;
      processedCanvas.height = outH;
    }
    const outCtx = processedCanvas.getContext('2d');
    if (!outCtx) {
      throw new Error('2D context unavailable for frame output');
    }

    outCtx.clearRect(0, 0, outW, outH);
    if (!processFullStage) {
      outCtx.imageSmoothingEnabled = true;
      outCtx.drawImage(stageBaseCanvas, 0, 0, outW, outH);
      outCtx.clearRect(fxX, fxY, fxW, fxH);
    }
    outCtx.imageSmoothingEnabled = !config.nearestNeighbor;
    outCtx.drawImage(ditherResult.canvas, 0, 0, gridW, gridH, fxX, fxY, fxW, fxH);

    // 7. Modular Post-FX & Selective Effect Masking (compositing cleanly against stageBaseCanvas)
    const fxActive = hasActivePostFx(config.postFx);
    const maskActive = Boolean(
      maskContext && maskContext.config.enabled && maskContext.buffer.hasStrokes()
    );
    const maskTarget = maskContext?.config.target ?? 'dither-and-fx';
    const maskSrcX = useCroppedBase ? cx : 0;
    const maskSrcY = useCroppedBase ? cy : 0;
    const maskSrcW = useCroppedBase ? cw : safeSrcW;
    const maskSrcH = useCroppedBase ? ch : safeSrcH;
    const maskStageTransform: MaskStageTransform | undefined = resizeCfg.enabled
      ? { cfg: resizeCfg, dims: resizeDims, workScale }
      : undefined;

    if (maskActive && maskContext && maskTarget === 'dither-only') {
      maskContext.buffer.applyComposite(
        stageBaseCanvas,
        processedCanvas,
        0,
        0,
        outW,
        outH,
        outW,
        outH,
        maskContext.config.strength,
        maskContext.config.inverted,
        { x: maskSrcX, y: maskSrcY, w: maskSrcW, h: maskSrcH },
        maskStageTransform
      );
      if (fxActive) {
        this.postFx.apply(processedCanvas, fxX, fxY, fxW, fxH, config.postFx, workScale);
      }
    } else if (maskActive && maskContext && maskTarget === 'fx-only') {
      if (fxActive) {
        const fxBase = this.ensureScratch('fxBase', outW, outH);
        const fxBaseCtx = fxBase.getContext('2d');
        if (fxBaseCtx) {
          fxBaseCtx.clearRect(0, 0, outW, outH);
          fxBaseCtx.drawImage(processedCanvas, 0, 0, outW, outH);
          this.postFx.apply(processedCanvas, fxX, fxY, fxW, fxH, config.postFx, workScale);
          maskContext.buffer.applyComposite(
            fxBase,
            processedCanvas,
            0,
            0,
            outW,
            outH,
            outW,
            outH,
            maskContext.config.strength,
            maskContext.config.inverted,
            { x: maskSrcX, y: maskSrcY, w: maskSrcW, h: maskSrcH },
            maskStageTransform
          );
        }
      }
    } else {
      if (fxActive) {
        this.postFx.apply(processedCanvas, fxX, fxY, fxW, fxH, config.postFx, workScale);
      }
      if (maskActive && maskContext) {
        maskContext.buffer.applyComposite(
          stageBaseCanvas,
          processedCanvas,
          0,
          0,
          outW,
          outH,
          outW,
          outH,
          maskContext.config.strength,
          maskContext.config.inverted,
          { x: maskSrcX, y: maskSrcY, w: maskSrcW, h: maskSrcH },
          maskStageTransform
        );
      }
    }

    return {
      outputWidth: fullOutW,
      outputHeight: fullOutH,
      workingWidth: outW,
      workingHeight: outH,
      processingMs: performance.now() - start,
      backend: ditherResult.backend,
      cacheWarm,
      wasClamped: Boolean(resizeDims.wasClamped || (isExport && workScale < 1 - 1e-6)),
      workerBudgetGuarded,
    };
  }

  public async renderExportCanvas(
    source: CanvasImageSource,
    sourceWidth: number,
    sourceHeight: number,
    crop: CropRect,
    config: PipelineConfig,
    exportScale = 1,
    weightSource?: { source: CanvasImageSource; width: number; height: number } | null,
    maskContext?: { buffer: MaskBuffer; config: MaskConfig } | null,
    modules?: PipelineModulesInput,
    onClamped?: () => void
  ): Promise<HTMLCanvasElement> {
    const tempProcessed = document.createElement('canvas');
    try {
      const res = await this.renderFrame(
        source,
        sourceWidth,
        sourceHeight,
        crop,
        { ...config, previewCropped: true, workingResolutionCap: 'native' },
        tempProcessed,
        null,
        weightSource,
        maskContext,
        { isExport: true, modules }
      );
      if (!res) {
        throw new Error('Render cancelled');
      }

      const maxDim = Math.max(1, tempProcessed.width, tempProcessed.height);
      const k = Math.min(exportScale, EXPORT_MAX_DIM / maxDim);
      const wasClamped = Boolean(res.wasClamped) || (exportScale > 1 && k < exportScale - 1e-6);

      if (wasClamped) {
        onClamped?.();
      }

      if (Math.abs(k - 1) < 1e-6) {
        return tempProcessed;
      }

      const scaled = document.createElement('canvas');
      scaled.width = Math.max(1, Math.round(tempProcessed.width * k));
      scaled.height = Math.max(1, Math.round(tempProcessed.height * k));
      const ctx = scaled.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, scaled.width, scaled.height);
        ctx.imageSmoothingEnabled = !config.nearestNeighbor;
        ctx.drawImage(tempProcessed, 0, 0, scaled.width, scaled.height);
      }
      tempProcessed.width = 0;
      tempProcessed.height = 0;
      return scaled;
    } catch (err) {
      tempProcessed.width = 0;
      tempProcessed.height = 0;
      throw err;
    }
  }

  public extractPalette(
    source: CanvasImageSource,
    sourceWidth: number,
    sourceHeight: number,
    crop: CropRect,
    count: number
  ): string[] {
    const safeSrcW = Math.max(1, Math.round(sourceWidth));
    const safeSrcH = Math.max(1, Math.round(sourceHeight));
    const cx = Math.max(0, Math.min(safeSrcW - 1, Math.round(crop.x * safeSrcW)));
    const cy = Math.max(0, Math.min(safeSrcH - 1, Math.round(crop.y * safeSrcH)));
    const cw = Math.max(1, Math.min(safeSrcW - cx, Math.round(crop.width * safeSrcW)));
    const ch = Math.max(1, Math.min(safeSrcH - cy, Math.round(crop.height * safeSrcH)));

    const sampleSize = 140;
    const aspect = cw / ch;
    const sw = aspect >= 1 ? sampleSize : Math.max(16, Math.round(sampleSize * aspect));
    const sh = aspect >= 1 ? Math.max(16, Math.round(sampleSize / aspect)) : sampleSize;

    const canvas = this.ensureScratch('palette', sw, sh);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return ['#11100F', '#F3EFE8'];

    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(source, cx, cy, cw, ch, 0, 0, sw, sh);
    const imgData = ctx.getImageData(0, 0, sw, sh);

    return extractPaletteFromImageData(imgData, count);
  }

  public releaseWorkingBuffers(): void {
    this.ditherEngine.releaseBuffers();
    this.postFx.releaseBuffers();
    releaseAdjustmentScratchBuffers();
    releaseCropScratchBuffers();
    this.lastGridKey = '';
    for (const c of [
      this.cropCutoutScratch,
      this.stageBaseScratch,
      this.gridScratch,
      this.weightScratch,
      this.weightStageScratch,
      this.paletteSampleScratch,
      this.fxBaseScratch,
    ]) {
      if (c) {
        c.width = 0;
        c.height = 0;
      }
    }
  }

  public dispose(): void {
    this.ditherEngine.dispose();
    this.postFx.dispose();
    releaseAdjustmentScratchBuffers();
    releaseCropScratchBuffers();
    this.lastGridKey = '';
    for (const c of [
      this.cropCutoutScratch,
      this.stageBaseScratch,
      this.gridScratch,
      this.weightScratch,
      this.weightStageScratch,
      this.paletteSampleScratch,
      this.fxBaseScratch,
    ]) {
      if (c) {
        c.width = 0;
        c.height = 0;
      }
    }
    this.cropCutoutScratch = null;
    this.stageBaseScratch = null;
    this.gridScratch = null;
    this.weightScratch = null;
    this.weightStageScratch = null;
    this.paletteSampleScratch = null;
    this.fxBaseScratch = null;
  }
}
