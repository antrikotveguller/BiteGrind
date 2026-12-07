import { CropPresetId, CropRect, CropShapeConfig, CropShapeType } from '../../types/media';

export const DEFAULT_CROP_RECT: CropRect = { x: 0, y: 0, width: 1, height: 1 };

export const DEFAULT_CROP_SHAPE_CONFIG: CropShapeConfig = {
  shape: 'rectangle',
  cornerRadius: 18,
  polygonSides: 6,
  starInnerRatio: 0.45,
  feather: 0,
};

export function computeCroppedBaseDimensions(
  sourceWidth: number,
  sourceHeight: number,
  crop: CropRect
): { cx: number; cy: number; cw: number; ch: number } {
  const safeSrcW = Math.max(1, Math.round(sourceWidth));
  const safeSrcH = Math.max(1, Math.round(sourceHeight));
  const cx = Math.max(0, Math.min(safeSrcW - 1, Math.round(crop.x * safeSrcW)));
  const cy = Math.max(0, Math.min(safeSrcH - 1, Math.round(crop.y * safeSrcH)));
  const cw = Math.max(1, Math.min(safeSrcW - cx, Math.round(crop.width * safeSrcW)));
  const ch = Math.max(1, Math.min(safeSrcH - cy, Math.round(crop.height * safeSrcH)));
  return { cx, cy, cw, ch };
}

export function hasActiveCropShape(cfg: CropShapeConfig): boolean {
  return cfg.shape !== 'rectangle' || cfg.feather > 0;
}

export function getAspectRatioForPreset(
  preset: CropPresetId,
  srcWidth: number,
  srcHeight: number
): number | null {
  switch (preset) {
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
      return 16 / 9;
    case '9:16':
      return 9 / 16;
    case '4:5':
      return 4 / 5;
    case 'original':
      return srcWidth > 0 && srcHeight > 0 ? srcWidth / srcHeight : null;
    case 'free':
    default:
      return null;
  }
}

export function computeCropRectForPreset(
  preset: CropPresetId,
  srcWidth: number,
  srcHeight: number
): CropRect {
  if (preset === 'free' || preset === 'original') {
    return { ...DEFAULT_CROP_RECT };
  }
  const ratio = getAspectRatioForPreset(preset, srcWidth, srcHeight);
  if (!ratio || srcWidth <= 0 || srcHeight <= 0) {
    return { ...DEFAULT_CROP_RECT };
  }

  const frameAspect = srcWidth / srcHeight;
  const normRatio = ratio / frameAspect;

  let w = 0.86;
  let h = w / normRatio;
  if (h > 0.86) {
    h = 0.86;
    w = h * normRatio;
  }

  return {
    x: Math.max(0, (1 - w) / 2),
    y: Math.max(0, (1 - h) / 2),
    width: Math.min(1, w),
    height: Math.min(1, h),
  };
}

function getPolygonVertices(
  shape: CropShapeType,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  starInnerRatio: number
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  if (shape === 'star') {
    const points = Math.max(3, Math.min(12, Math.round(sides)));
    const inner = Math.max(0.18, Math.min(0.88, starInnerRatio));
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / points;
      const scale = i % 2 === 0 ? 1 : inner;
      pts.push([cx + Math.cos(angle) * rx * scale, cy + Math.sin(angle) * ry * scale]);
    }
    return pts;
  }

  const n = Math.max(3, Math.min(12, Math.round(sides)));
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
    pts.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return pts;
}

export function traceShapePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cfg: CropShapeConfig
): void {
  ctx.beginPath();
  if (cfg.shape === 'rectangle') {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }

  if (cfg.shape === 'rounded') {
    const radius = Math.min(w, h) * 0.5 * (Math.max(0, Math.min(50, cfg.cornerRadius)) / 50);
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, radius);
    } else {
      const r = radius;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    }
    ctx.closePath();
    return;
  }

  if (cfg.shape === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  const pts = getPolygonVertices(
    cfg.shape,
    x + w / 2,
    y + h / 2,
    w / 2,
    h / 2,
    cfg.polygonSides,
    cfg.starInnerRatio
  );
  if (pts.length > 0) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
  }
  ctx.closePath();
}

export function buildShapeSvgPath(
  cfg: CropShapeConfig,
  w: number,
  h: number
): string {
  if (w <= 0 || h <= 0) return '';
  if (cfg.shape === 'rectangle') {
    return `M 0 0 H ${w} V ${h} H 0 Z`;
  }
  if (cfg.shape === 'rounded') {
    const r = Math.min(w, h) * 0.5 * (Math.max(0, Math.min(50, cfg.cornerRadius)) / 50);
    return `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
  }
  if (cfg.shape === 'circle') {
    const cx = w / 2;
    const rx = w / 2;
    const ry = h / 2;
    return `M ${cx} 0 A ${rx} ${ry} 0 1 1 ${cx} ${h} A ${rx} ${ry} 0 1 1 ${cx} 0 Z`;
  }
  const pts = getPolygonVertices(
    cfg.shape,
    w / 2,
    h / 2,
    w / 2,
    h / 2,
    cfg.polygonSides,
    cfg.starInnerRatio
  );
  if (pts.length === 0) return '';
  return (
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
      .join(' ') + ' Z'
  );
}

let sharedShapeMaskCanvas: HTMLCanvasElement | null = null;

/**
 * Applies a soft-feathered geometric shape mask onto `targetCanvas` using RGBA alpha (`destination-in`).
 */
export function applyCropShapeMask(
  targetCanvas: HTMLCanvasElement,
  regionX: number,
  regionY: number,
  regionW: number,
  regionH: number,
  cfg: CropShapeConfig,
  workScale = 1
): void {
  if (!hasActiveCropShape(cfg)) return;
  const tw = targetCanvas.width;
  const th = targetCanvas.height;
  if (tw <= 0 || th <= 0 || regionW <= 0 || regionH <= 0) return;

  const targetCtx = targetCanvas.getContext('2d');
  if (!targetCtx) return;

  if (!sharedShapeMaskCanvas) {
    sharedShapeMaskCanvas = document.createElement('canvas');
  }
  const maskCanvas = sharedShapeMaskCanvas;
  if (maskCanvas.width !== tw || maskCanvas.height !== th) {
    maskCanvas.width = tw;
    maskCanvas.height = th;
  }
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return;

  const scaledFeather = Math.max(0, cfg.feather * Math.max(0.1, workScale));
  const maxInset = Math.min(regionW, regionH) * 0.42;
  const inset = Math.min(maxInset, scaledFeather * 0.9);

  mCtx.clearRect(0, 0, tw, th);
  mCtx.save();
  if (scaledFeather > 0.25) {
    mCtx.filter = `blur(${scaledFeather.toFixed(2)}px)`;
  }
  mCtx.fillStyle = '#FFFFFF';
  traceShapePath(
    mCtx,
    regionX + inset,
    regionY + inset,
    Math.max(1, regionW - inset * 2),
    Math.max(1, regionH - inset * 2),
    cfg
  );
  mCtx.fill();
  mCtx.restore();

  targetCtx.save();
  targetCtx.globalCompositeOperation = 'destination-in';
  targetCtx.globalAlpha = 1;
  targetCtx.drawImage(maskCanvas, 0, 0);
  targetCtx.restore();
}
