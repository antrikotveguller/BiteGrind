import { MaskBrushMode, ResizeCanvasConfig } from '../types/media';
import { renderResizeTransform, ResizeDimensions } from './modules/resizeModule';

export interface MaskStageTransform {
  cfg: ResizeCanvasConfig;
  dims: ResizeDimensions;
  workScale: number;
}

export interface EffectMaskSnapshot {
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  alphaData: Uint8Array;
  hasStrokes: boolean;
}

/**
 * Offscreen selective dithering mask buffer aligned to source/working dimensions.
 * Maintains a single pooled Uint8Array alpha channel (0..255) and a reusable
 * offscreen mask canvas updated only within each stroke's dirty bounding box.
 */
export class MaskBuffer {
  private maskCanvas: HTMLCanvasElement;
  private scratchA: HTMLCanvasElement;
  private scratchB: HTMLCanvasElement;
  private alphaData: Uint8Array = new Uint8Array(0);
  private maskImageData: ImageData | null = null;
  private width = 0;
  private height = 0;
  private sourceWidth = 0;
  private sourceHeight = 0;
  private strokesPresent = false;

  constructor() {
    this.maskCanvas = document.createElement('canvas');
    this.scratchA = document.createElement('canvas');
    this.scratchB = document.createElement('canvas');
  }

  private ensureBackingBuffers(w: number, h: number): void {
    const needed = w * h;
    if (this.alphaData.length < needed || (this.alphaData.length > needed * 4 && this.alphaData.length > 1_048_576)) {
      this.alphaData = new Uint8Array(needed);
    }
    this.alphaData.fill(0, 0, needed);

    this.maskCanvas.width = w;
    this.maskCanvas.height = h;
    const ctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      this.maskImageData = ctx.createImageData(w, h);
    } else {
      this.maskImageData = null;
    }
  }

  /**
   * Aligns the working mask buffer to the active working resolution while
   * keeping native source coordinates for pointer/crop mapping.
   * Clears automatically if source media dimensions change; resamples existing
   * strokes cleanly if only the working resolution cap changes.
   */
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

    const preserveExisting =
      sameSource && this.strokesPresent && this.width > 0 && this.height > 0;

    if (preserveExisting) {
      this.scratchA.width = this.width;
      this.scratchA.height = this.height;
      const sCtx = this.scratchA.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, this.width, this.height);
        sCtx.drawImage(this.maskCanvas, 0, 0);
      }
    }

    this.sourceWidth = sw;
    this.sourceHeight = sh;
    this.width = ww;
    this.height = wh;
    this.ensureBackingBuffers(ww, wh);

    if (preserveExisting) {
      const mCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
      if (mCtx && this.maskImageData) {
        mCtx.clearRect(0, 0, ww, wh);
        mCtx.imageSmoothingEnabled = true;
        mCtx.drawImage(this.scratchA, 0, 0, this.scratchA.width, this.scratchA.height, 0, 0, ww, wh);
        const resampled = mCtx.getImageData(0, 0, ww, wh);
        const rData = resampled.data;
        const mData = this.maskImageData.data;
        let hasAlpha = false;
        const len = ww * wh;
        for (let i = 0; i < len; i++) {
          const a = rData[i * 4 + 3];
          this.alphaData[i] = a;
          const p = i * 4;
          mData[p] = 255;
          mData[p + 1] = 255;
          mData[p + 2] = 255;
          mData[p + 3] = a;
          if (a > 2) hasAlpha = true;
        }
        this.strokesPresent = hasAlpha;
      }
    } else {
      this.strokesPresent = false;
    }
  }

  public resize(width: number, height: number): void {
    this.resizeWorking(width, height, width, height);
  }

  public getWidth(): number {
    return this.width;
  }

  public getHeight(): number {
    return this.height;
  }

  public hasStrokes(): boolean {
    return this.strokesPresent;
  }

  public clear(): void {
    const len = this.width * this.height;
    if (len > 0) {
      this.alphaData.fill(0, 0, len);
    }
    if (this.maskImageData) {
      this.maskImageData.data.fill(0);
    }
    const ctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    if (ctx && this.width > 0 && this.height > 0) {
      ctx.clearRect(0, 0, this.width, this.height);
    }
    this.strokesPresent = false;
  }

  public invertBuffer(): boolean {
    if (this.width <= 0 || this.height <= 0 || !this.maskImageData) return false;
    const ctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;

    const len = this.width * this.height;
    const data = this.maskImageData.data;
    let nonZero = false;

    for (let i = 0; i < len; i++) {
      const nextA = 255 - this.alphaData[i];
      this.alphaData[i] = nextA;
      const p = i * 4;
      data[p] = 255;
      data[p + 1] = 255;
      data[p + 2] = 255;
      data[p + 3] = nextA;
      if (nextA > 2) nonZero = true;
    }

    ctx.putImageData(this.maskImageData, 0, 0);
    this.strokesPresent = nonZero;
    return nonZero;
  }

  /**
   * Paints or erases a smooth capsule stroke between native-media coordinates
   * (x0, y0) -> (x1, y1) directly into the pooled Uint8Array buffer and syncs
   * only the dirty bounding box to maskCanvas.
   */
  public paintStroke(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radiusPx: number,
    hardness: number,
    mode: MaskBrushMode
  ): void {
    if (this.width <= 0 || this.height <= 0 || !this.maskImageData) return;
    const ctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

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
    const imgData = this.maskImageData;
    const pixels = imgData.data;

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
        const idx = rowOffset + px;
        const nextAlpha =
          mode === 'paint'
            ? Math.max(this.alphaData[idx], brushAlpha)
            : Math.min(this.alphaData[idx], 255 - brushAlpha);

        this.alphaData[idx] = nextAlpha;
        const p = idx * 4;
        pixels[p] = 255;
        pixels[p + 1] = 255;
        pixels[p + 2] = 255;
        pixels[p + 3] = nextAlpha;
      }
    }

    ctx.putImageData(imgData, 0, 0, minX, minY, maxX - minX + 1, maxY - minY + 1);

    if (mode === 'paint') {
      this.strokesPresent = true;
    } else {
      this.strokesPresent = this.checkHasNonZeroAlpha();
    }
  }

  private checkHasNonZeroAlpha(): boolean {
    const len = this.width * this.height;
    for (let i = 0; i < len; i++) {
      if (this.alphaData[i] > 2) return true;
    }
    return false;
  }

  /**
   * Blends processedCanvas over rawSource using the mask buffer.
   * Native-space crop coordinates (srcX..srcH) are scaled into working mask space automatically.
   * Optional maskRect lets callers composite pre-FX vs post-FX canvases using cropped mask coordinates.
   */
  public applyComposite(
    rawSource: CanvasImageSource,
    processedCanvas: HTMLCanvasElement,
    srcX: number,
    srcY: number,
    srcW: number,
    srcH: number,
    outW: number,
    outH: number,
    strength: number,
    inverted: boolean,
    maskRect?: { x: number; y: number; w: number; h: number },
    stageTransform?: MaskStageTransform
  ): void {
    if (!this.strokesPresent || this.width <= 0 || this.height <= 0) return;

    if (this.scratchA.width !== outW || this.scratchA.height !== outH) {
      this.scratchA.width = outW;
      this.scratchA.height = outH;
    }
    if (this.scratchB.width !== outW || this.scratchB.height !== outH) {
      this.scratchB.width = outW;
      this.scratchB.height = outH;
    }

    const ctxA = this.scratchA.getContext('2d');
    const ctxB = this.scratchB.getContext('2d');
    const procCtx = processedCanvas.getContext('2d');
    if (!ctxA || !ctxB || !procCtx) return;

    const scaleX = this.width / Math.max(1, this.sourceWidth || this.width);
    const scaleY = this.height / Math.max(1, this.sourceHeight || this.height);
    const mx = (maskRect ? maskRect.x : srcX) * scaleX;
    const my = (maskRect ? maskRect.y : srcY) * scaleY;
    const mw = Math.max(1, (maskRect ? maskRect.w : srcW) * scaleX);
    const mh = Math.max(1, (maskRect ? maskRect.h : srcH) * scaleY);

    // Prepare effective mask alpha in scratchB (using scratchA as temporary transform buffer if needed)
    if (stageTransform?.cfg.enabled) {
      if (inverted) {
        renderResizeTransform(
          this.maskCanvas,
          mx,
          my,
          mw,
          mh,
          stageTransform.cfg,
          stageTransform.dims,
          this.scratchA,
          stageTransform.workScale,
          false
        );
        ctxB.globalCompositeOperation = 'source-over';
        ctxB.globalAlpha = 1;
        ctxB.clearRect(0, 0, outW, outH);
        ctxB.fillStyle = 'rgba(255,255,255,1)';
        ctxB.fillRect(0, 0, outW, outH);
        ctxB.globalCompositeOperation = 'destination-out';
        ctxB.drawImage(this.scratchA, 0, 0, outW, outH);
        ctxB.globalCompositeOperation = 'source-over';
      } else {
        renderResizeTransform(
          this.maskCanvas,
          mx,
          my,
          mw,
          mh,
          stageTransform.cfg,
          stageTransform.dims,
          this.scratchB,
          stageTransform.workScale,
          false
        );
      }
    } else {
      ctxB.globalCompositeOperation = 'source-over';
      ctxB.globalAlpha = 1;
      ctxB.clearRect(0, 0, outW, outH);
      if (inverted) {
        ctxB.fillStyle = 'rgba(255,255,255,1)';
        ctxB.fillRect(0, 0, outW, outH);
        ctxB.globalCompositeOperation = 'destination-out';
        ctxB.drawImage(this.maskCanvas, mx, my, mw, mh, 0, 0, outW, outH);
        ctxB.globalCompositeOperation = 'source-over';
      } else {
        ctxB.drawImage(this.maskCanvas, mx, my, mw, mh, 0, 0, outW, outH);
      }
    }

    // 1. Copy processed output into scratchA and clip to mask alpha
    ctxA.globalCompositeOperation = 'source-over';
    ctxA.globalAlpha = 1;
    ctxA.clearRect(0, 0, outW, outH);
    ctxA.drawImage(processedCanvas, 0, 0, outW, outH);

    // Clip scratchA (processed) to mask alpha
    ctxA.globalCompositeOperation = 'destination-in';
    ctxA.drawImage(this.scratchB, 0, 0, outW, outH);
    ctxA.globalCompositeOperation = 'source-over';

    // 2. Draw raw source onto processedCanvas, then composite masked processedCanvas on top
    procCtx.save();
    procCtx.globalCompositeOperation = 'source-over';
    procCtx.globalAlpha = 1;
    procCtx.clearRect(0, 0, outW, outH);
    procCtx.drawImage(rawSource, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
    procCtx.globalAlpha = Math.max(0, Math.min(1, strength));
    procCtx.drawImage(this.scratchA, 0, 0, outW, outH);
    procCtx.restore();
  }

  /**
   * Renders a subtle semi-transparent visualization of the mask onto a viewport overlay canvas.
   * Never touches the exported processedCanvas.
   */
  public renderOverlay(
    overlayCanvas: HTMLCanvasElement,
    srcX: number,
    srcY: number,
    srcW: number,
    srcH: number,
    outW: number,
    outH: number,
    inverted: boolean,
    stageTransform?: MaskStageTransform
  ): void {
    if (overlayCanvas.width !== outW || overlayCanvas.height !== outH) {
      overlayCanvas.width = outW;
      overlayCanvas.height = outH;
    }
    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, outW, outH);
    if (!this.strokesPresent || this.width <= 0 || this.height <= 0) return;

    const scaleX = this.width / Math.max(1, this.sourceWidth || this.width);
    const scaleY = this.height / Math.max(1, this.sourceHeight || this.height);
    const mx = srcX * scaleX;
    const my = srcY * scaleY;
    const mw = Math.max(1, srcW * scaleX);
    const mh = Math.max(1, srcH * scaleY);

    let drawSource: CanvasImageSource = this.maskCanvas;
    let drawSx = mx;
    let drawSy = my;
    let drawSw = mw;
    let drawSh = mh;

    if (stageTransform?.cfg.enabled) {
      if (this.scratchB.width !== outW || this.scratchB.height !== outH) {
        this.scratchB.width = outW;
        this.scratchB.height = outH;
      }
      renderResizeTransform(
        this.maskCanvas,
        mx,
        my,
        mw,
        mh,
        stageTransform.cfg,
        stageTransform.dims,
        this.scratchB,
        stageTransform.workScale,
        false
      );
      drawSource = this.scratchB;
      drawSx = 0;
      drawSy = 0;
      drawSw = outW;
      drawSh = outH;
    }

    ctx.save();
    if (inverted) {
      ctx.fillStyle = 'rgba(200, 125, 85, 0.42)';
      ctx.fillRect(0, 0, outW, outH);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(drawSource, drawSx, drawSy, drawSw, drawSh, 0, 0, outW, outH);
    } else {
      ctx.drawImage(drawSource, drawSx, drawSy, drawSw, drawSh, 0, 0, outW, outH);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = 'rgba(200, 125, 85, 0.42)';
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.restore();
  }

  public cloneSnapshot(): EffectMaskSnapshot {
    const len = this.width * this.height;
    return {
      width: this.width,
      height: this.height,
      sourceWidth: this.sourceWidth,
      sourceHeight: this.sourceHeight,
      alphaData: this.alphaData.slice(0, len),
      hasStrokes: this.strokesPresent,
    };
  }

  public restoreSnapshot(snap: EffectMaskSnapshot | null): void {
    if (!snap || snap.width <= 0 || snap.height <= 0) {
      this.clear();
      return;
    }
    this.sourceWidth = snap.sourceWidth;
    this.sourceHeight = snap.sourceHeight;
    this.width = snap.width;
    this.height = snap.height;
    this.ensureBackingBuffers(snap.width, snap.height);
    const len = snap.width * snap.height;
    if (snap.alphaData.length >= len && this.maskImageData) {
      const mData = this.maskImageData.data;
      let nonZero = false;
      for (let i = 0; i < len; i++) {
        const a = snap.alphaData[i];
        this.alphaData[i] = a;
        const p = i * 4;
        mData[p] = 255;
        mData[p + 1] = 255;
        mData[p + 2] = 255;
        mData[p + 3] = a;
        if (a > 2) nonZero = true;
      }
      const ctx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
      ctx?.putImageData(this.maskImageData, 0, 0);
      this.strokesPresent = snap.hasStrokes && nonZero;
    } else {
      this.strokesPresent = false;
    }
  }

  public dispose(): void {
    this.maskCanvas.width = 0;
    this.maskCanvas.height = 0;
    this.scratchA.width = 0;
    this.scratchA.height = 0;
    this.scratchB.width = 0;
    this.scratchB.height = 0;
    this.alphaData = new Uint8Array(0);
    this.maskImageData = null;
    this.width = 0;
    this.height = 0;
    this.sourceWidth = 0;
    this.sourceHeight = 0;
    this.strokesPresent = false;
  }
}
