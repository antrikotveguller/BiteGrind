import { normalizeHex } from '../palettes';
import { ResizeCanvasConfig } from '../../types/media';

export const DEFAULT_RESIZE_CONFIG: ResizeCanvasConfig = {
  enabled: false,
  width: 0,
  height: 0,
  scalePercent: 100,
  lockAspect: true,
  resample: 'smooth',
  rotationDeg: 0,
  flipH: false,
  flipV: false,
  paddingPx: 0,
  paddingMode: 'transparent',
  paddingColor: '#11100F',
  borderWidth: 0,
  borderColor: '#EFE6DD',
};

export interface ResizeDimensions {
  contentW: number;
  contentH: number;
  rotW: number;
  rotH: number;
  padPx: number;
  outW: number;
  outH: number;
  borderPx: number;
  wasClamped?: boolean;
}

const MAX_CANVAS_DIM = 4096;


export function hasActiveResize(
  cfg: ResizeCanvasConfig,
  baseCropW: number,
  baseCropH: number
): boolean {
  if (!cfg.enabled) return false;
  const targetW = cfg.width > 0 ? cfg.width : Math.round((baseCropW * cfg.scalePercent) / 100);
  const targetH = cfg.height > 0 ? cfg.height : Math.round((baseCropH * cfg.scalePercent) / 100);
  return (
    targetW !== Math.round(baseCropW) ||
    targetH !== Math.round(baseCropH) ||
    cfg.scalePercent !== 100 ||
    cfg.rotationDeg !== 0 ||
    cfg.flipH ||
    cfg.flipV ||
    cfg.paddingPx > 0 ||
    cfg.borderWidth > 0
  );
}

export function computeResizeDimensions(
  baseCropW: number,
  baseCropH: number,
  cfg: ResizeCanvasConfig
): ResizeDimensions {
  const safeBaseW = Math.max(1, Math.round(baseCropW));
  const safeBaseH = Math.max(1, Math.round(baseCropH));

  if (!cfg.enabled) {
    return {
      contentW: safeBaseW,
      contentH: safeBaseH,
      rotW: safeBaseW,
      rotH: safeBaseH,
      padPx: 0,
      outW: safeBaseW,
      outH: safeBaseH,
      borderPx: 0,
      wasClamped: false,
    };
  }

  let wasClamped = false;
  let contentW = Math.max(
    1,
    cfg.width > 0 ? Math.round(cfg.width) : Math.round((safeBaseW * cfg.scalePercent) / 100)
  );
  let contentH = Math.max(
    1,
    cfg.height > 0 ? Math.round(cfg.height) : Math.round((safeBaseH * cfg.scalePercent) / 100)
  );
  if (contentW > MAX_CANVAS_DIM || contentH > MAX_CANVAS_DIM) {
    wasClamped = true;
    const contentScale = Math.min(MAX_CANVAS_DIM / contentW, MAX_CANVAS_DIM / contentH);
    contentW = Math.max(1, Math.round(contentW * contentScale));
    contentH = Math.max(1, Math.round(contentH * contentScale));
  }

  const normDeg = ((cfg.rotationDeg % 360) + 360) % 360;
  let rotW = contentW;
  let rotH = contentH;

  if (Math.abs(normDeg - 90) < 0.01 || Math.abs(normDeg - 270) < 0.01) {
    rotW = contentH;
    rotH = contentW;
  } else if (Math.abs(normDeg - 180) < 0.01 || Math.abs(normDeg) < 0.01) {
    rotW = contentW;
    rotH = contentH;
  } else {
    const rad = (cfg.rotationDeg * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    rotW = Math.max(1, Math.ceil(contentW * cos + contentH * sin));
    rotH = Math.max(1, Math.ceil(contentW * sin + contentH * cos));
  }

  let padPx = Math.max(0, Math.min(256, Math.round(cfg.paddingPx)));
  let borderPx = Math.max(0, Math.min(48, Math.round(cfg.borderWidth)));

  let outW = rotW + padPx * 2;
  let outH = rotH + padPx * 2;

  if (outW > MAX_CANVAS_DIM || outH > MAX_CANVAS_DIM) {
    wasClamped = true;
    const clampScale = Math.min(MAX_CANVAS_DIM / outW, MAX_CANVAS_DIM / outH);
    contentW = Math.max(1, Math.floor(contentW * clampScale));
    contentH = Math.max(1, Math.floor(contentH * clampScale));
    rotW = Math.max(1, Math.floor(rotW * clampScale));
    rotH = Math.max(1, Math.floor(rotH * clampScale));
    padPx = padPx > 0 ? Math.max(1, Math.floor(padPx * clampScale)) : 0;
    borderPx = borderPx > 0 ? Math.max(1, Math.floor(borderPx * clampScale)) : 0;
    // Rebuild output dimensions from the clamped content and padding so the
    // reported dimensions always match the actual canvas geometry.
    outW = Math.min(MAX_CANVAS_DIM, rotW + padPx * 2);
    outH = Math.min(MAX_CANVAS_DIM, rotH + padPx * 2);
  }

  return {
    contentW,
    contentH,
    rotW,
    rotH,
    padPx,
    outW,
    outH,
    borderPx,
    wasClamped,
  };
}

/**
 * Resamples, rotates, flips, pads, and adds an optional border frame into `targetCanvas`,
 * preserving full RGBA transparency whenever paddingMode === 'transparent'.
 */
export function renderResizeTransform(
  sourceCanvas: CanvasImageSource,
  srcX: number,
  srcY: number,
  srcW: number,
  srcH: number,
  cfg: ResizeCanvasConfig,
  dims: ResizeDimensions,
  targetCanvas: HTMLCanvasElement,
  workScale = 1,
  includeDecoration = true
): void {
  const outW = Math.max(1, Math.round(dims.outW * workScale));
  const outH = Math.max(1, Math.round(dims.outH * workScale));
  if (targetCanvas.width !== outW || targetCanvas.height !== outH) {
    targetCanvas.width = outW;
    targetCanvas.height = outH;
  }

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, outW, outH);

  if (cfg.enabled && includeDecoration && cfg.paddingMode === 'color') {
    ctx.fillStyle = normalizeHex(cfg.paddingColor);
    ctx.fillRect(0, 0, outW, outH);
  }

  const drawW = Math.max(1, dims.contentW * workScale);
  const drawH = Math.max(1, dims.contentH * workScale);

  ctx.save();
  ctx.imageSmoothingEnabled = cfg.enabled ? cfg.resample === 'smooth' : true;
  if (ctx.imageSmoothingEnabled && 'imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }

  ctx.translate(outW / 2, outH / 2);
  if (cfg.enabled && cfg.rotationDeg !== 0) {
    ctx.rotate((cfg.rotationDeg * Math.PI) / 180);
  }
  if (cfg.enabled && (cfg.flipH || cfg.flipV)) {
    ctx.scale(cfg.flipH ? -1 : 1, cfg.flipV ? -1 : 1);
  }

  ctx.drawImage(sourceCanvas, srcX, srcY, srcW, srcH, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (cfg.enabled && includeDecoration && dims.borderPx > 0) {
    const bw = Math.max(1, dims.borderPx * workScale);
    ctx.save();
    ctx.strokeStyle = normalizeHex(cfg.borderColor);
    ctx.lineWidth = bw;
    ctx.strokeRect(bw / 2, bw / 2, Math.max(1, outW - bw), Math.max(1, outH - bw));
    ctx.restore();
  }
}

/**
 * Clamp requested content dimensions to the canvas limit. When aspect ratio is
 * locked (or a uniform scale is applied), both axes use the same scale factor
 * so the clamp can never introduce stretching.
 */
export function clampResizeDimensionsToMax(
  width: number,
  height: number,
  preserveAspect = true
): { width: number; height: number; wasClamped: boolean } {
  const safeW = Math.max(1, Math.round(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(height) ? height : 1));
  if (safeW <= MAX_CANVAS_DIM && safeH <= MAX_CANVAS_DIM) {
    return { width: safeW, height: safeH, wasClamped: false };
  }

  if (!preserveAspect) {
    return {
      width: Math.min(MAX_CANVAS_DIM, safeW),
      height: Math.min(MAX_CANVAS_DIM, safeH),
      wasClamped: true,
    };
  }

  const scale = Math.min(MAX_CANVAS_DIM / safeW, MAX_CANVAS_DIM / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
    wasClamped: true,
  };
}

