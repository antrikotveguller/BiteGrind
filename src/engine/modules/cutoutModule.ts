import { hexToRgb, normalizeHex } from '../palettes';
import { CutoutBrushMode, CutoutConfig } from '../../types/media';

export const DEFAULT_CUTOUT_CONFIG: CutoutConfig = {
  enabled: false,
  keyingEnabled: true,
  keyColor: '#FFFFFF',
  keySeed: null,
  tolerance: 32,
  feather: 8,
  contiguous: true,
  brushMode: 'erase',
  brushSize: 36,
  hardness: 0.75,
  hasBrushStrokes: false,
};

export interface CutoutMaskSnapshot {
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  eraseData: Uint8Array;
  restoreData: Uint8Array;
  hasStrokes: boolean;
}

/**
 * Independent RGBA alpha brush buffer for Background Removal / Cutout.
 * Tracks manual Erase and Restore strokes separately from the selective Dither/FX mask.
 */
export class CutoutMaskBuffer {
  private eraseData: Uint8Array = new Uint8Array(0);
  private restoreData: Uint8Array = new Uint8Array(0);
  private scratchCanvas: HTMLCanvasElement;
  private width = 0;
  private height = 0;
  private sourceWidth = 0;
  private sourceHeight = 0;
  private strokesPresent = false;

  constructor() {
    this.scratchCanvas = document.createElement('canvas');
  }

  private ensureChannelBuffers(w: number, h: number): void {
    const needed = w * h;
    if (
      this.eraseData.length < needed ||
      (this.eraseData.length > needed * 4 && this.eraseData.length > 1_048_576)
    ) {
      this.eraseData = new Uint8Array(needed);
      this.restoreData = new Uint8Array(needed);
    }
    this.eraseData.fill(0, 0, needed);
    this.restoreData.fill(0, 0, needed);
  }

  private resampleChannel(
    prev: Uint8Array,
    prevW: number,
    prevH: number,
    nextW: number,
    nextH: number
  ): Uint8Array {
    const out = new Uint8Array(nextW * nextH);
    const sx = prevW / nextW;
    const sy = prevH / nextH;
    for (let y = 0; y < nextH; y++) {
      const py = Math.min(prevH - 1, Math.floor((y + 0.5) * sy));
      const pRow = py * prevW;
      const oRow = y * nextW;
      for (let x = 0; x < nextW; x++) {
        const px = Math.min(prevW - 1, Math.floor((x + 0.5) * sx));
        out[oRow + x] = prev[pRow + px];
      }
    }
    return out;
  }

  public resizeWorking(
    sourceWidth: number,
    sourceHeight: number,
    workingWidth: number,
    workingHeight: number
  ): void {
    const sw = Math.max(1, Math.round(sourceWidth));
    const sh = Math.max(1, Math.round(sourceHeight));
    const ww = Math.max(1, Math.round(workingWidth));
    const wh = Math.max(1, Math.round(workingHeight));

    const sameSource = this.sourceWidth === sw && this.sourceHeight === sh;
    if (sameSource && this.width === ww && this.height === wh) {
      return;
    }

    const preserve = sameSource && this.strokesPresent && this.width > 0 && this.height > 0;
    const prevW = this.width;
    const prevH = this.height;
    const prevErase = preserve ? this.eraseData.slice(0, prevW * prevH) : null;
    const prevRestore = preserve ? this.restoreData.slice(0, prevW * prevH) : null;

    this.sourceWidth = sw;
    this.sourceHeight = sh;
    this.width = ww;
    this.height = wh;
    this.ensureChannelBuffers(ww, wh);

    if (preserve && prevErase && prevRestore) {
      const nextE = this.resampleChannel(prevErase, prevW, prevH, ww, wh);
      const nextR = this.resampleChannel(prevRestore, prevW, prevH, ww, wh);
      this.eraseData.set(nextE);
      this.restoreData.set(nextR);
      this.strokesPresent = this.checkHasStrokes();
    } else {
      this.strokesPresent = false;
    }
  }

  private checkHasStrokes(): boolean {
    const len = this.width * this.height;
    for (let i = 0; i < len; i++) {
      if (this.eraseData[i] > 2 || this.restoreData[i] > 2) return true;
    }
    return false;
  }

  public hasStrokes(): boolean {
    return this.strokesPresent;
  }

  public getWidth(): number {
    return this.width;
  }

  public getHeight(): number {
    return this.height;
  }

  public clear(): void {
    const len = this.width * this.height;
    if (len > 0) {
      this.eraseData.fill(0, 0, len);
      this.restoreData.fill(0, 0, len);
    }
    this.strokesPresent = false;
  }

  public invertStrokes(): boolean {
    const len = this.width * this.height;
    if (len <= 0) return false;
    let any = false;
    for (let i = 0; i < len; i++) {
      const e = this.eraseData[i];
      const r = this.restoreData[i];
      this.eraseData[i] = r;
      this.restoreData[i] = e;
      if (e > 2 || r > 2) any = true;
    }
    this.strokesPresent = any;
    return any;
  }

  public paintStroke(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radiusPx: number,
    hardness: number,
    mode: CutoutBrushMode
  ): void {
    if (this.width <= 0 || this.height <= 0) return;

    const sx = this.width / Math.max(1, this.sourceWidth || this.width);
    const sy = this.height / Math.max(1, this.sourceHeight || this.height);
    const mx0 = x0 * sx;
    const my0 = y0 * sy;
    const mx1 = x1 * sx;
    const my1 = y1 * sy;
    const mr = Math.max(1.5, radiusPx * ((sx + sy) * 0.5));
    const hard = Math.max(0.05, Math.min(1, hardness));

    const minX = Math.max(0, Math.floor(Math.min(mx0, mx1) - mr - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(mx0, mx1) + mr + 1));
    const minY = Math.max(0, Math.floor(Math.min(my0, my1) - mr - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(my0, my1) + mr + 1));
    if (maxX < minX || maxY < minY) return;

    const abx = mx1 - mx0;
    const aby = my1 - my0;
    const lenSq = abx * abx + aby * aby;
    const innerR = hard >= 0.96 ? Math.max(0, mr - 0.75) : mr * hard * 0.85;
    const featherSpan = Math.max(0.001, mr - innerR);
    let painted = false;

    for (let py = minY; py <= maxY; py++) {
      const cy = py + 0.5;
      const rowOffset = py * this.width;
      for (let px = minX; px <= maxX; px++) {
        const cx = px + 0.5;
        let t = 0;
        if (lenSq > 0.0001) {
          t = ((cx - mx0) * abx + (cy - my0) * aby) / lenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
        }
        const closestX = mx0 + abx * t;
        const closestY = my0 + aby * t;
        const dist = Math.hypot(cx - closestX, cy - closestY);
        if (dist > mr) continue;

        let factor = 1;
        if (dist > innerR) {
          const linear = Math.max(0, Math.min(1, 1 - (dist - innerR) / featherSpan));
          factor = linear * linear * (3 - 2 * linear);
        }

        const brushAlpha = Math.round(factor * 255);
        if (brushAlpha > 2) painted = true;
        const idx = rowOffset + px;
        if (mode === 'erase') {
          this.eraseData[idx] = Math.max(this.eraseData[idx], brushAlpha);
          if (brushAlpha > 0) {
            this.restoreData[idx] = Math.min(this.restoreData[idx], 255 - brushAlpha);
          }
        } else {
          this.restoreData[idx] = Math.max(this.restoreData[idx], brushAlpha);
          if (brushAlpha > 0) {
            this.eraseData[idx] = Math.min(this.eraseData[idx], 255 - brushAlpha);
          }
        }
      }
    }

    if (painted) this.strokesPresent = true;
  }

  public getRawBuffers(): { width: number; height: number; eraseData: Uint8Array; restoreData: Uint8Array } {
    return {
      width: this.width,
      height: this.height,
      eraseData: this.eraseData,
      restoreData: this.restoreData,
    };
  }

  public sampleStrokeAtNormalized(u: number, v: number): { erase: number; restore: number } {
    if (!this.strokesPresent || this.width <= 0 || this.height <= 0) {
      return { erase: 0, restore: 0 };
    }
    const fx = Math.max(0, Math.min(this.width - 1, u * this.width - 0.5));
    const fy = Math.max(0, Math.min(this.height - 1, v * this.height - 0.5));
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = x0 + 1 < this.width ? x0 + 1 : x0;
    const y1 = y0 + 1 < this.height ? y0 + 1 : y0;
    const tx = fx - x0;
    const ty = fy - y0;
    const itx = 1 - tx;
    const ity = 1 - ty;
    const w00 = itx * ity;
    const w10 = tx * ity;
    const w01 = itx * ty;
    const w11 = tx * ty;
    const r0 = y0 * this.width;
    const r1 = y1 * this.width;
    return {
      erase:
        this.eraseData[r0 + x0] * w00 +
        this.eraseData[r0 + x1] * w10 +
        this.eraseData[r1 + x0] * w01 +
        this.eraseData[r1 + x1] * w11,
      restore:
        this.restoreData[r0 + x0] * w00 +
        this.restoreData[r0 + x1] * w10 +
        this.restoreData[r1 + x0] * w01 +
        this.restoreData[r1 + x1] * w11,
    };
  }

  public cloneSnapshot(): CutoutMaskSnapshot {
    const len = this.width * this.height;
    return {
      width: this.width,
      height: this.height,
      sourceWidth: this.sourceWidth,
      sourceHeight: this.sourceHeight,
      eraseData: this.eraseData.slice(0, len),
      restoreData: this.restoreData.slice(0, len),
      hasStrokes: this.strokesPresent,
    };
  }

  public restoreSnapshot(snap: CutoutMaskSnapshot | null): void {
    if (!snap || snap.width <= 0 || snap.height <= 0) {
      this.clear();
      return;
    }
    this.sourceWidth = snap.sourceWidth;
    this.sourceHeight = snap.sourceHeight;
    this.width = snap.width;
    this.height = snap.height;
    const len = snap.width * snap.height;
    this.ensureChannelBuffers(snap.width, snap.height);
    if (snap.eraseData.length >= len && snap.restoreData.length >= len) {
      this.eraseData.set(snap.eraseData.subarray(0, len));
      this.restoreData.set(snap.restoreData.subarray(0, len));
      this.strokesPresent = snap.hasStrokes && this.checkHasStrokes();
    } else {
      this.strokesPresent = false;
    }
  }

  public dispose(): void {
    this.scratchCanvas.width = 0;
    this.scratchCanvas.height = 0;
    this.eraseData = new Uint8Array(0);
    this.restoreData = new Uint8Array(0);
    this.width = 0;
    this.height = 0;
    this.sourceWidth = 0;
    this.sourceHeight = 0;
    this.strokesPresent = false;
  }
}

export function hasActiveCutout(
  cfg: CutoutConfig,
  buffer?: CutoutMaskBuffer | null
): boolean {
  if (!cfg.enabled) return false;
  return Boolean(cfg.keyingEnabled || buffer?.hasStrokes());
}

/**
 * Executes 100% local RGBA background removal (color/chroma keying + contiguous BFS + edge feather + brush mask)
 * directly on `targetCanvas` in-place. Zero external API calls.
 */
export class CutoutKeyingCache {
  private key = '';
  private keyAlpha = new Uint8Array(0);
  private contiguousMask = new Uint8Array(0);
  private queue = new Int32Array(0);
  private pixelCount = 0;

  public getBuffers(total: number): { contiguousMask: Uint8Array; queue: Int32Array; keyAlpha: Uint8Array } {
    if (
      this.contiguousMask.length < total ||
      (this.contiguousMask.length > total * 4 && this.contiguousMask.length > 1_048_576)
    ) {
      this.contiguousMask = new Uint8Array(total);
      this.queue = new Int32Array(total);
      this.keyAlpha = new Uint8Array(total);
    }
    this.contiguousMask.fill(0, 0, total);
    this.pixelCount = total;
    return { contiguousMask: this.contiguousMask, queue: this.queue, keyAlpha: this.keyAlpha };
  }

  public isValid(cacheKey: string, total: number): boolean {
    return Boolean(cacheKey) && this.key === cacheKey && this.pixelCount === total && this.keyAlpha.length >= total;
  }

  public markValid(cacheKey: string, total: number): void {
    this.key = cacheKey;
    this.pixelCount = total;
  }

  public getKeyAlpha(): Uint8Array {
    return this.keyAlpha;
  }

  public invalidate(): void {
    this.key = '';
    this.pixelCount = 0;
  }

  public release(): void {
    this.key = '';
    this.pixelCount = 0;
    this.keyAlpha = new Uint8Array(0);
    this.contiguousMask = new Uint8Array(0);
    this.queue = new Int32Array(0);
  }
}

export function applyCutoutToCanvas(
  targetCanvas: HTMLCanvasElement,
  cfg: CutoutConfig,
  maskBuffer: CutoutMaskBuffer | null | undefined,
  srcRect: { x: number; y: number; w: number; h: number },
  sourceWidth: number,
  sourceHeight: number,
  keyingCache?: CutoutKeyingCache | null,
  sourceKey?: string
): void {
  if (!hasActiveCutout(cfg, maskBuffer)) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  if (w <= 0 || h <= 0) return;

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const [kr, kg, kb] = hexToRgb(normalizeHex(cfg.keyColor));
  const tol = Math.max(0, Math.min(200, cfg.tolerance));
  const feather = Math.max(0, Math.min(64, cfg.feather));
  const maxDist = tol + feather;

  const colorDistAt = (idx4: number): number => {
    const dr = data[idx4] - kr;
    const dg = data[idx4 + 1] - kg;
    const db = data[idx4 + 2] - kb;
    return Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
  };

  const seedStr = cfg.keySeed ? `${cfg.keySeed.x.toFixed(5)},${cfg.keySeed.y.toFixed(5)}` : 'none';
  const cacheKey = cfg.keyingEnabled && sourceKey
    ? `${sourceKey}|${w}x${h}|${srcRect.x},${srcRect.y},${srcRect.w},${srcRect.h}|${sourceWidth}x${sourceHeight}|${cfg.keyColor}|${tol}|${feather}|${cfg.contiguous ? 1 : 0}|${seedStr}`
    : '';
  const canUseCache = Boolean(cfg.keyingEnabled && keyingCache && cacheKey && keyingCache.isValid(cacheKey, total));
  let cachedKeyAlpha: Uint8Array | null = canUseCache && keyingCache ? keyingCache.getKeyAlpha() : null;
  let writeKeyAlpha: Uint8Array | null = null;
  let contiguousMask: Uint8Array | null = null;

  if (cfg.keyingEnabled && !canUseCache) {
    const pooled = keyingCache ? keyingCache.getBuffers(total) : null;
    writeKeyAlpha = pooled ? pooled.keyAlpha : null;
    if (cfg.contiguous) {
      contiguousMask = pooled ? pooled.contiguousMask : new Uint8Array(total);
      const queue = pooled ? pooled.queue : new Int32Array(total);
      let head = 0;
      let tail = 0;

      const tryEnqueue = (px: number, py: number) => {
        if (px < 0 || px >= w || py < 0 || py >= h) return;
        const pIdx = py * w + px;
        if (contiguousMask![pIdx] !== 0) return;
        const idx4 = pIdx * 4;
        if (data[idx4 + 3] === 0) {
          contiguousMask![pIdx] = 1;
          queue[tail++] = pIdx;
          return;
        }
        if (colorDistAt(idx4) <= maxDist) {
          contiguousMask![pIdx] = 1;
          queue[tail++] = pIdx;
        }
      };

      for (let x = 0; x < w; x++) {
        tryEnqueue(x, 0);
        tryEnqueue(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        tryEnqueue(0, y);
        tryEnqueue(w - 1, y);
      }

      if (cfg.keySeed) {
        const seedSrcX = cfg.keySeed.x * sourceWidth;
        const seedSrcY = cfg.keySeed.y * sourceHeight;
        const u = (seedSrcX - srcRect.x) / Math.max(1, srcRect.w);
        const v = (seedSrcY - srcRect.y) / Math.max(1, srcRect.h);
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
          tryEnqueue(Math.floor(u * (w - 1)), Math.floor(v * (h - 1)));
        }
      }

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;

        if (cx > 0) tryEnqueue(cx - 1, cy);
        if (cx + 1 < w) tryEnqueue(cx + 1, cy);
        if (cy > 0) tryEnqueue(cx, cy - 1);
        if (cy + 1 < h) tryEnqueue(cx, cy + 1);
      }
    }
  }

  const useMaskBuf = Boolean(maskBuffer && maskBuffer.hasStrokes());
  const rawBuf = useMaskBuf && maskBuffer ? maskBuffer.getRawBuffers() : null;
  const bufW = rawBuf?.width ?? 0;
  const bufH = rawBuf?.height ?? 0;
  const eraseArr = rawBuf?.eraseData ?? null;
  const restoreArr = rawBuf?.restoreData ?? null;

  for (let y = 0; y < h; y++) {
    const vNorm =
      (srcRect.y + ((y + 0.5) / h) * srcRect.h) / Math.max(1, sourceHeight);
    for (let x = 0; x < w; x++) {
      const pIdx = y * w + x;
      const idx4 = pIdx * 4;
      const origAlpha = data[idx4 + 3];
      let nextAlpha = origAlpha;

      if (cfg.keyingEnabled) {
        if (cachedKeyAlpha) {
          nextAlpha = cachedKeyAlpha[pIdx];
        } else {
          if (origAlpha > 0) {
            const eligible = !contiguousMask || contiguousMask[pIdx] === 1;
            if (eligible) {
              const dist = colorDistAt(idx4);
              if (dist <= tol) {
                nextAlpha = 0;
              } else if (feather > 0 && dist < maxDist) {
                const t = (dist - tol) / feather;
                const smooth = t * t * (3 - 2 * t);
                nextAlpha = Math.round(origAlpha * smooth);
              }
            }
          }
          if (writeKeyAlpha) {
            writeKeyAlpha[pIdx] = nextAlpha;
          }
        }
      }

      if (eraseArr && restoreArr && bufW > 0 && bufH > 0) {
        const uNorm =
          (srcRect.x + ((x + 0.5) / w) * srcRect.w) / Math.max(1, sourceWidth);
        const fx = Math.max(0, Math.min(bufW - 1, uNorm * bufW - 0.5));
        const fy = Math.max(0, Math.min(bufH - 1, vNorm * bufH - 0.5));
        const x0 = fx | 0;
        const y0 = fy | 0;
        const x1 = x0 + 1 < bufW ? x0 + 1 : x0;
        const y1 = y0 + 1 < bufH ? y0 + 1 : y0;
        const tx = fx - x0;
        const ty = fy - y0;
        const itx = 1 - tx;
        const ity = 1 - ty;
        const w00 = itx * ity;
        const w10 = tx * ity;
        const w01 = itx * ty;
        const w11 = tx * ty;
        const r0 = y0 * bufW;
        const r1 = y1 * bufW;
        const erase =
          eraseArr[r0 + x0] * w00 +
          eraseArr[r0 + x1] * w10 +
          eraseArr[r1 + x0] * w01 +
          eraseArr[r1 + x1] * w11;
        const restore =
          restoreArr[r0 + x0] * w00 +
          restoreArr[r0 + x1] * w10 +
          restoreArr[r1 + x0] * w01 +
          restoreArr[r1 + x1] * w11;
        if (restore > 0) {
          // Restore only up to the source pixel alpha; never make transparent source pixels opaque.
          const targetRestored = origAlpha;
          nextAlpha = Math.max(
            nextAlpha,
            Math.round(nextAlpha + (targetRestored - nextAlpha) * (restore / 255))
          );
        }
        if (erase > 0) {
          nextAlpha = Math.round(nextAlpha * (1 - erase / 255));
        }
      }

      data[idx4 + 3] = nextAlpha < 0 ? 0 : nextAlpha > 255 ? 255 : nextAlpha;
    }
  }

  if (cfg.keyingEnabled && !canUseCache && keyingCache && cacheKey) {
    keyingCache.markValid(cacheKey, total);
  }

  ctx.putImageData(imgData, 0, 0);
}
