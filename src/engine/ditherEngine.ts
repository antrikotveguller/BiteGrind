import { DitherAlgorithmId, DitherBackend, PipelineConfig } from '../types/media';
import {
  WorkerControlRequest,
  WorkerDitherRequest,
  WorkerDitherResponse,
} from './ditherWorker';
import { paletteToFlatRgb } from './palettes';
import { applyCpuOrderedDither, WebGLOrderedDither } from './webglOrderedDither';

// Max ~2 MP (~8 MB RGBA transfer) per worker band to prevent mobile/4K OOM spikes
const WORKER_BAND_PIXEL_BUDGET = 2_097_152;

export function isDiffusionAlgorithm(alg: DitherAlgorithmId): boolean {
  return (
    alg === 'floyd-steinberg' ||
    alg === 'atkinson' ||
    alg === 'sierra-lite' ||
    alg === 'ostromoukhov'
  );
}

export interface DitherResult {
  canvas: HTMLCanvasElement;
  backend: DitherBackend;
  elapsedMs: number;
}

/**
 * Coordinates GPU (WebGL2 Fragment Shader) Ordered Dithering and
 * CPU (Web Worker) Error-Diffusion Dithering with cancellation and backpressure control.
 */
export class DitherEngine {
  private webgl = new WebGLOrderedDither();
  private worker: Worker | null = null;
  private outputCanvas: HTMLCanvasElement | null = null;
  private latestJobId = 0;
  private activeWorkerJobs = 0;
  private pendingResolve: ((res: WorkerDitherResponse | null) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;
  private reusableWeightBuf: ArrayBuffer | null = null;
  private cachedPaletteKey = '';
  private cachedPaletteRgb: Uint8Array = new Uint8Array(0);

  private getCachedPaletteRgb(colors: string[]): Uint8Array {
    const key = colors.join('|');
    if (key !== this.cachedPaletteKey || this.cachedPaletteRgb.length === 0) {
      this.cachedPaletteKey = key;
      this.cachedPaletteRgb = paletteToFlatRgb(colors);
    }
    return this.cachedPaletteRgb;
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./ditherWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerDitherResponse>) => {
        this.activeWorkerJobs = Math.max(0, this.activeWorkerJobs - 1);
        const res = event.data;
        if (res.weightBuffer && res.weightBuffer.byteLength > 0) {
          this.reusableWeightBuf = res.weightBuffer;
        }
        const resolve = this.pendingResolve;
        const reject = this.pendingReject;
        if (res.jobId === this.latestJobId && resolve) {
          this.pendingResolve = null;
          this.pendingReject = null;
          if (res.error) {
            reject?.(new Error(res.error));
          } else if (res.width <= 0 || res.height <= 0) {
            reject?.(new Error('Dither worker returned invalid frame dimensions'));
          } else {
            resolve(res);
          }
        }
      };
      this.worker.onerror = (ev) => {
        this.activeWorkerJobs = 0;
        const reject = this.pendingReject;
        this.pendingResolve = null;
        this.pendingReject = null;
        if (this.worker) {
          this.worker.terminate();
          this.worker = null;
        }
        reject?.(new Error(ev?.message || 'Dither worker encountered an error'));
      };
    }
    return this.worker;
  }

  private ensureOutputCanvas(width: number, height: number): HTMLCanvasElement {
    if (!this.outputCanvas) {
      this.outputCanvas = document.createElement('canvas');
    }
    if (this.outputCanvas.width !== width || this.outputCanvas.height !== height) {
      this.outputCanvas.width = width;
      this.outputCanvas.height = height;
    }
    return this.outputCanvas;
  }

  public isWorkerBusy(): boolean {
    return this.activeWorkerJobs > 0;
  }

  public cancelPending(): void {
    const cancelledId = this.latestJobId;
    this.latestJobId++;
    if (this.pendingResolve) {
      const resolve = this.pendingResolve;
      this.pendingResolve = null;
      this.pendingReject = null;
      resolve(null);
    }
    if (this.worker && this.activeWorkerJobs > 0) {
      try {
        const cancelMsg: WorkerControlRequest = { type: 'cancel', jobId: cancelledId };
        this.worker.postMessage(cancelMsg);
      } catch {
        // Ignore postMessage failure before terminate
      }
      this.worker.terminate();
      this.worker = null;
      this.activeWorkerJobs = 0;
    }
  }

  private extractWeightLuma(
    weightCanvas: HTMLCanvasElement | null | undefined,
    srcX: number,
    srcY: number,
    bandW: number,
    bandH: number
  ): Uint8Array<ArrayBuffer> | null {
    if (!weightCanvas) return null;
    const wCtx = weightCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) return null;
    const wData = wCtx.getImageData(srcX, srcY, bandW, bandH).data;
    const total = bandW * bandH;

    let buf = this.reusableWeightBuf;
    if (!buf || buf.byteLength < total || (buf.byteLength > total * 4 && buf.byteLength > 1_048_576)) {
      buf = new ArrayBuffer(total);
    }
    this.reusableWeightBuf = null;

    const luma = new Uint8Array(buf, 0, total);
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      luma[i] = Math.round(0.299 * wData[o] + 0.587 * wData[o + 1] + 0.114 * wData[o + 2]);
    }
    return luma;
  }

  private postWorkerBand(
    worker: Worker,
    payload: WorkerDitherRequest
  ): Promise<WorkerDitherResponse | null> {
    return new Promise<WorkerDitherResponse | null>((resolve, reject) => {
      this.pendingResolve = resolve;
      this.pendingReject = reject;
      this.activeWorkerJobs++;

      const transfers: Transferable[] = [payload.buffer];
      if (payload.weightBuffer) transfers.push(payload.weightBuffer);
      if (payload.carryInBuffer) transfers.push(payload.carryInBuffer);
      try {
        worker.postMessage(payload, transfers);
      } catch (err) {
        this.activeWorkerJobs = Math.max(0, this.activeWorkerJobs - 1);
        if (this.pendingResolve === resolve) {
          this.pendingResolve = null;
          this.pendingReject = null;
        }
        reject(err instanceof Error ? err : new Error('Failed to post frame to dither worker'));
      }
    });
  }

  public async processGrid(
    gridCanvas: HTMLCanvasElement,
    gridW: number,
    gridH: number,
    config: PipelineConfig,
    weightGridCanvas?: HTMLCanvasElement | null
  ): Promise<DitherResult | null> {
    const start = performance.now();
    const useWeight = Boolean(config.weightMap?.enabled && weightGridCanvas);

    // 1. CPU / Web Worker Error Diffusion Path (automatically banded on large grids)
    if (isDiffusionAlgorithm(config.ditherAlgorithm)) {
      const ctx = gridCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new Error('2D context unavailable for dithering grid');
      }

      const jobId = ++this.latestJobId;
      if (this.pendingResolve) {
        const prev = this.pendingResolve;
        this.pendingResolve = null;
        this.pendingReject = null;
        prev(null);
      }

      const worker = this.ensureWorker();
      const applyPalette = config.paletteId !== 'none' && config.paletteColors.length > 0;
      const paletteRgb = this.getCachedPaletteRgb(config.paletteColors);
      const outCanvas = this.ensureOutputCanvas(gridW, gridH);
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) {
        throw new Error('2D context unavailable for dither output');
      }

      const totalPixels = gridW * gridH;
      const bandHeight =
        totalPixels <= WORKER_BAND_PIXEL_BUDGET
          ? gridH
          : Math.max(64, Math.floor(WORKER_BAND_PIXEL_BUDGET / Math.max(1, gridW)));

      let carryInBuffer: ArrayBuffer | undefined;

      for (let y0 = 0; y0 < gridH; y0 += bandHeight) {
        if (jobId !== this.latestJobId) {
          return null;
        }

        const bh = Math.min(bandHeight, gridH - y0);
        const hasNextBand = y0 + bh < gridH;
        const bandImageData = ctx.getImageData(0, y0, gridW, bh);
        const weightLuma = useWeight
          ? this.extractWeightLuma(weightGridCanvas, 0, y0, gridW, bh)
          : null;

        const response = await this.postWorkerBand(worker, {
          type: 'process',
          jobId,
          buffer: bandImageData.data.buffer,
          width: gridW,
          height: bh,
          yOffset: y0,
          algorithm: config.ditherAlgorithm as WorkerDitherRequest['algorithm'],
          paletteRgb,
          applyPalette,
          ditherStrength: config.ditherStrength,
          serpentine: config.serpentine,
          brightness: config.brightness,
          contrast: config.contrast,
          threshold: config.threshold,
          grayscale: config.grayscale,
          weightBuffer: weightLuma ? weightLuma.buffer : undefined,
          weightMode: config.weightMap?.mode,
          weightStrength: config.weightMap?.strength,
          weightInvert: config.weightMap?.invert,
          carryInBuffer,
          emitCarryOut: hasNextBand,
        });

        if (!response || response.jobId !== this.latestJobId || jobId !== this.latestJobId) {
          return null;
        }

        const outBand = new ImageData(
          new Uint8ClampedArray(response.buffer),
          response.width,
          response.height
        );
        outCtx.putImageData(outBand, 0, y0);
        carryInBuffer = response.carryOutBuffer;
      }

      return {
        canvas: outCanvas,
        backend: 'worker',
        elapsedMs: performance.now() - start,
      };
    }

    // 2. GPU WebGL2 Ordered Dithering / Passthrough Path
    const isPassthrough =
      config.ditherAlgorithm === 'none' &&
      config.paletteId === 'none' &&
      config.brightness === 0 &&
      config.contrast === 0 &&
      config.threshold === 0 &&
      !config.grayscale &&
      !useWeight;

    if (isPassthrough) {
      return {
        canvas: gridCanvas,
        backend: 'passthrough',
        elapsedMs: performance.now() - start,
      };
    }

    const glCanvas = this.webgl.render(
      gridCanvas,
      gridW,
      gridH,
      config,
      useWeight ? weightGridCanvas : null
    );
    if (glCanvas) {
      return {
        canvas: glCanvas,
        backend: 'webgl2',
        elapsedMs: performance.now() - start,
      };
    }

    const ctx = gridCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('2D context unavailable for CPU ordered dither');
    }
    const imgData = ctx.getImageData(0, 0, gridW, gridH);
    const weightLuma = useWeight
      ? this.extractWeightLuma(weightGridCanvas, 0, 0, gridW, gridH)
      : null;
    applyCpuOrderedDither(imgData, config, weightLuma);
    ctx.putImageData(imgData, 0, 0);
    return {
      canvas: gridCanvas,
      backend: 'passthrough',
      elapsedMs: performance.now() - start,
    };
  }

  public releaseBuffers(): void {
    this.cancelPending();
    this.reusableWeightBuf = null;
    if (this.worker) {
      const releaseMsg: WorkerControlRequest = { type: 'release' };
      this.worker.postMessage(releaseMsg);
    }
    this.webgl.releaseBuffers();
    if (this.outputCanvas) {
      this.outputCanvas.width = 0;
      this.outputCanvas.height = 0;
    }
  }

  public dispose(): void {
    this.cancelPending();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.activeWorkerJobs = 0;
    this.reusableWeightBuf = null;
    this.cachedPaletteKey = '';
    this.cachedPaletteRgb = new Uint8Array(0);
    this.webgl.dispose();
    if (this.outputCanvas) {
      this.outputCanvas.width = 0;
      this.outputCanvas.height = 0;
      this.outputCanvas = null;
    }
  }
}
