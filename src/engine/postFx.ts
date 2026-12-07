import { PostFxConfig } from '../types/media';

export const DEFAULT_POST_FX: PostFxConfig = {
  enabled: false,
  scanlinesEnabled: false,
  scanlineIntensity: 0.32,
  scanlineSpacing: 3,
  bloomEnabled: false,
  bloomIntensity: 0.35,
  bloomThreshold: 0.58,
  grainEnabled: false,
  grainIntensity: 0.12,
  aberrationEnabled: false,
  aberrationOffset: 2,
};

export function hasActivePostFx(fx: PostFxConfig): boolean {
  if (!fx.enabled) return false;
  return (
    (fx.scanlinesEnabled && fx.scanlineIntensity > 0) ||
    (fx.bloomEnabled && fx.bloomIntensity > 0) ||
    (fx.grainEnabled && fx.grainIntensity > 0) ||
    (fx.aberrationEnabled && fx.aberrationOffset > 0)
  );
}

/**
 * Modular Post-Processing FX layer applied after dithering & palette mapping.
 * Uses reusable scratch canvases for low-overhead interactive editing.
 */
export class PostFxProcessor {
  private bloomExtractCanvas: HTMLCanvasElement | null = null;
  private bloomBlurCanvas: HTMLCanvasElement | null = null;
  private aberrationScratch: Uint8ClampedArray | null = null;

  private ensureCanvas(
    current: HTMLCanvasElement | null,
    w: number,
    h: number
  ): HTMLCanvasElement {
    const c = current ?? document.createElement('canvas');
    if (c.width !== w || c.height !== h) {
      c.width = Math.max(1, w);
      c.height = Math.max(1, h);
    }
    return c;
  }

  /**
   * Applies enabled Post-FX layers in-place onto `targetCanvas` within region `(rx, ry, rw, rh)`.
   */
  public apply(
    targetCanvas: HTMLCanvasElement,
    rawRx: number,
    rawRy: number,
    rawRw: number,
    rawRh: number,
    fx: PostFxConfig,
    workScale = 1
  ): void {
    const rx = Math.max(0, Math.min(targetCanvas.width - 1, Math.round(rawRx)));
    const ry = Math.max(0, Math.min(targetCanvas.height - 1, Math.round(rawRy)));
    const rw = Math.max(0, Math.min(targetCanvas.width - rx, Math.round(rawRw)));
    const rh = Math.max(0, Math.min(targetCanvas.height - ry, Math.round(rawRh)));
    if (!hasActivePostFx(fx) || rw <= 0 || rh <= 0) return;

    const targetCtx = targetCanvas.getContext('2d', { willReadFrequently: true });
    if (!targetCtx) return;
    // Keep effect dimensions proportional even below 0.1 working scale.
    // Raster operations that require whole pixels apply their minimum only at the final step.
    const scale = Number.isFinite(workScale) ? Math.max(0, workScale) : 1;

    // 1. Chromatic Aberration + Film Grain (pixel pass on active region if either is enabled)
    const aberrationShift = Math.round(fx.aberrationOffset * scale);
    const runAberration = fx.aberrationEnabled && fx.aberrationOffset > 0 && aberrationShift > 0;
    const runGrain = fx.grainEnabled && fx.grainIntensity > 0;

    if (runAberration || runGrain) {
      const imgData = targetCtx.getImageData(rx, ry, rw, rh);
      const data = imgData.data;

      if (runAberration) {
        const shift = aberrationShift;
        if (
          !this.aberrationScratch ||
          this.aberrationScratch.length < data.length ||
          (this.aberrationScratch.length > data.length * 4 && this.aberrationScratch.length > 4_194_304)
        ) {
          this.aberrationScratch = new Uint8ClampedArray(data.length);
        }
        const srcCopy = this.aberrationScratch;
        srcCopy.set(data);
        for (let y = 0; y < rh; y++) {
          const rowStart = y * rw;
          for (let x = 0; x < rw; x++) {
            const dstIdx = (rowStart + x) * 4;
            if (srcCopy[dstIdx + 3] === 0) continue;
            const rX = Math.max(0, Math.min(rw - 1, x - shift));
            const bX = Math.max(0, Math.min(rw - 1, x + shift));
            if (srcCopy[(rowStart + rX) * 4 + 3] > 0) {
              data[dstIdx] = srcCopy[(rowStart + rX) * 4];
            }
            if (srcCopy[(rowStart + bX) * 4 + 3] > 0) {
              data[dstIdx + 2] = srcCopy[(rowStart + bX) * 4 + 2];
            }
          }
        }
      }

      if (runGrain) {
        const amp = fx.grainIntensity * 68;
        let seed = 1013904223 >>> 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] === 0) continue;
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = ((seed & 0xff) / 255 - 0.5) * amp;
          const r = data[i] + n;
          const g = data[i + 1] + n;
          const b = data[i + 2] + n;
          data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
          data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        }
      }

      targetCtx.putImageData(imgData, rx, ry);
    }

    // 2. Bloom / Glow on bright thresholded areas
    if (fx.bloomEnabled && fx.bloomIntensity > 0) {
      this.applyBloom(targetCanvas, targetCtx, rx, ry, rw, rh, fx, scale);
    }

    // 3. CRT / Scanlines (source-atop preserves transparent regions)
    if (fx.scanlinesEnabled && fx.scanlineIntensity > 0) {
      const spacing = Math.max(2, Math.round(fx.scanlineSpacing * scale));
      const lineThickness = Math.max(1, Math.round(scale));
      const alpha = Math.max(0, Math.min(0.85, fx.scanlineIntensity * 0.65));
      targetCtx.save();
      targetCtx.globalCompositeOperation = 'source-atop';
      targetCtx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
      for (let y = ry; y < ry + rh; y += spacing) {
        targetCtx.fillRect(rx, y, rw, lineThickness);
      }
      targetCtx.restore();
    }
  }

  private applyBloom(
    targetCanvas: HTMLCanvasElement,
    targetCtx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    fx: PostFxConfig,
    scale = 1
  ): void {
    const bw = Math.max(8, Math.round(rw / 4));
    const bh = Math.max(8, Math.round(rh / 4));

    this.bloomExtractCanvas = this.ensureCanvas(this.bloomExtractCanvas, bw, bh);
    this.bloomBlurCanvas = this.ensureCanvas(this.bloomBlurCanvas, bw, bh);

    const extCtx = this.bloomExtractCanvas.getContext('2d', { willReadFrequently: true });
    const blurCtx = this.bloomBlurCanvas.getContext('2d');
    if (!extCtx || !blurCtx) return;

    extCtx.clearRect(0, 0, bw, bh);
    extCtx.drawImage(targetCanvas, rx, ry, rw, rh, 0, 0, bw, bh);

    const imgData = extCtx.getImageData(0, 0, bw, bh);
    const data = imgData.data;
    const thresh = Math.max(0.05, Math.min(0.98, fx.bloomThreshold)) * 255;
    const invRange = 1 / Math.max(1, 255 - thresh);

    for (let i = 0; i < data.length; i += 4) {
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (luma <= thresh) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      } else {
        const gain = Math.min(1, (luma - thresh) * invRange);
        data[i] *= gain;
        data[i + 1] *= gain;
        data[i + 2] *= gain;
      }
    }
    extCtx.putImageData(imgData, 0, 0);

    blurCtx.clearRect(0, 0, bw, bh);
    blurCtx.save();
    const blurPx = Math.max(0, Math.round(5 * scale * 10) / 10);
    blurCtx.filter = `blur(${blurPx}px)`;
    blurCtx.drawImage(this.bloomExtractCanvas, 0, 0);
    blurCtx.filter = 'none';
    blurCtx.globalCompositeOperation = 'destination-in';
    blurCtx.drawImage(targetCanvas, rx, ry, rw, rh, 0, 0, bw, bh);
    blurCtx.restore();

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    targetCtx.globalAlpha = Math.max(0, Math.min(1, fx.bloomIntensity * 0.9));
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.drawImage(this.bloomBlurCanvas, 0, 0, bw, bh, rx, ry, rw, rh);
    targetCtx.restore();
  }

  public releaseBuffers(): void {
    for (const c of [this.bloomExtractCanvas, this.bloomBlurCanvas]) {
      if (c) {
        c.width = 0;
        c.height = 0;
      }
    }
    this.aberrationScratch = null;
  }

  public dispose(): void {
    this.releaseBuffers();
    this.bloomExtractCanvas = null;
    this.bloomBlurCanvas = null;
  }
}
