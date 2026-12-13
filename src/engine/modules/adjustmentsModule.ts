import { AdjustmentsConfig } from '../../types/media';

export const DEFAULT_ADJUSTMENTS_CONFIG: AdjustmentsConfig = {
  autoLevel: false,
  autoContrast: false,
  sharpen: 0,
  blur: 0,
  noiseReduction: 0,
  vignette: 0,
  grain: 0,
  vintageMode: 'none',
  edgeMode: 'none',
  pixelateSize: 1,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  gamma: 1.0,
  shadows: 0,
  highlights: 0,
};

export function hasActiveAdjustments(cfg: AdjustmentsConfig): boolean {
  return (
    cfg.autoLevel ||
    cfg.autoContrast ||
    cfg.sharpen > 0 ||
    cfg.blur > 0 ||
    cfg.noiseReduction > 0 ||
    cfg.vignette > 0 ||
    cfg.grain > 0 ||
    cfg.vintageMode !== 'none' ||
    cfg.edgeMode !== 'none' ||
    cfg.pixelateSize > 1 ||
    cfg.brightness !== 0 ||
    cfg.contrast !== 0 ||
    cfg.saturation !== 0 ||
    cfg.exposure !== 0 ||
    Math.abs(cfg.gamma - 1.0) > 0.01 ||
    cfg.shadows !== 0 ||
    cfg.highlights !== 0
  );
}

let mosaicScratchCanvas: HTMLCanvasElement | null = null;
let convScratchBuf = new Uint8ClampedArray(0);

export function releaseAdjustmentScratchBuffers(): void {
  if (mosaicScratchCanvas) {
    mosaicScratchCanvas.width = 0;
    mosaicScratchCanvas.height = 0;
    mosaicScratchCanvas = null;
  }
  convScratchBuf = new Uint8ClampedArray(0);
}

function ensureConvScratch(len: number): Uint8ClampedArray {
  if (
    convScratchBuf.length < len ||
    (convScratchBuf.length > len * 4 && convScratchBuf.length > 4_194_304)
  ) {
    convScratchBuf = new Uint8ClampedArray(len);
  }
  return convScratchBuf;
}

function applyBoxBlurRgba(data: Uint8ClampedArray, w: number, h: number, radius: number): void {
  const r = Math.max(1, Math.min(12, Math.round(radius)));
  const scratch = ensureConvScratch(data.length);
  scratch.set(data.subarray(0, data.length));

  // Horizontal pass: scratch -> data (weight by alpha to prevent bleeding transparent black)
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const outIdx = (row + x) * 4;
      if (scratch[outIdx + 3] === 0) continue;

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 0;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      for (let kx = x0; kx <= x1; kx++) {
        const i4 = (row + kx) * 4;
        if (scratch[i4 + 3] === 0) continue;
        sr += scratch[i4];
        sg += scratch[i4 + 1];
        sb += scratch[i4 + 2];
        count++;
      }
      if (count > 0) {
        data[outIdx] = Math.round(sr / count);
        data[outIdx + 1] = Math.round(sg / count);
        data[outIdx + 2] = Math.round(sb / count);
      }
    }
  }

  // Vertical pass: data -> scratch -> data
  scratch.set(data.subarray(0, data.length));
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      const outIdx = (row + x) * 4;
      if (scratch[outIdx + 3] === 0) continue;

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 0;
      for (let ky = y0; ky <= y1; ky++) {
        const i4 = (ky * w + x) * 4;
        if (scratch[i4 + 3] === 0) continue;
        sr += scratch[i4];
        sg += scratch[i4 + 1];
        sb += scratch[i4 + 2];
        count++;
      }
      if (count > 0) {
        data[outIdx] = Math.round(sr / count);
        data[outIdx + 1] = Math.round(sg / count);
        data[outIdx + 2] = Math.round(sb / count);
      }
    }
  }
}

function applyNoiseReduction(data: Uint8ClampedArray, w: number, h: number, strengthPct: number): void {
  const mix = Math.max(0, Math.min(1, strengthPct / 100));
  const scratch = ensureConvScratch(data.length);
  scratch.set(data.subarray(0, data.length));
  const colorSigma = 48;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const cIdx = (row + x) * 4;
      if (scratch[cIdx + 3] === 0) continue;

      const cr = scratch[cIdx];
      const cg = scratch[cIdx + 1];
      const cb = scratch[cIdx + 2];

      let wr = 0;
      let wg = 0;
      let wb = 0;
      let wSum = 0;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = (ny * w + nx) * 4;
          if (scratch[nIdx + 3] === 0) continue;
          const dr = scratch[nIdx] - cr;
          const dg = scratch[nIdx + 1] - cg;
          const db = scratch[nIdx + 2] - cb;
          const dist = Math.abs(dr) + Math.abs(dg) + Math.abs(db);
          const weight = dist < colorSigma * 3 ? 1 - dist / (colorSigma * 3) : 0.05;
          wr += scratch[nIdx] * weight;
          wg += scratch[nIdx + 1] * weight;
          wb += scratch[nIdx + 2] * weight;
          wSum += weight;
        }
      }

      if (wSum > 0) {
        data[cIdx] = Math.round(cr + (wr / wSum - cr) * mix);
        data[cIdx + 1] = Math.round(cg + (wg / wSum - cg) * mix);
        data[cIdx + 2] = Math.round(cb + (wb / wSum - cb) * mix);
      }
    }
  }
}

function applySharpen(data: Uint8ClampedArray, w: number, h: number, strengthPct: number): void {
  const k = (strengthPct / 100) * 1.15;
  const scratch = ensureConvScratch(data.length);
  scratch.set(data.subarray(0, data.length));

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const cIdx = (row + x) * 4;
      if (scratch[cIdx + 3] === 0) continue;

      const top = ((y - 1) * w + x) * 4;
      const bot = ((y + 1) * w + x) * 4;
      const lft = (row + x - 1) * 4;
      const rgt = (row + x + 1) * 4;

      if (
        scratch[top + 3] === 0 ||
        scratch[bot + 3] === 0 ||
        scratch[lft + 3] === 0 ||
        scratch[rgt + 3] === 0
      ) {
        continue;
      }

      for (let ch = 0; ch < 3; ch++) {
        const val =
          scratch[cIdx + ch] * (1 + 4 * k) -
          (scratch[top + ch] + scratch[bot + ch] + scratch[lft + ch] + scratch[rgt + ch]) * k;
        data[cIdx + ch] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      }
    }
  }
}

function applyEdgeOrEmboss(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  mode: 'edge' | 'emboss'
): void {
  const scratch = ensureConvScratch(data.length);
  scratch.set(data.subarray(0, data.length));

  const lumaAt = (px: number, py: number) => {
    const cx = px < 0 ? 0 : px >= w ? w - 1 : px;
    const cy = py < 0 ? 0 : py >= h ? h - 1 : py;
    const i = (cy * w + cx) * 4;
    return 0.299 * scratch[i] + 0.587 * scratch[i + 1] + 0.114 * scratch[i + 2];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (scratch[idx + 3] === 0) continue;

      if (mode === 'edge') {
        const tl = lumaAt(x - 1, y - 1);
        const t = lumaAt(x, y - 1);
        const tr = lumaAt(x + 1, y - 1);
        const l = lumaAt(x - 1, y);
        const r = lumaAt(x + 1, y);
        const bl = lumaAt(x - 1, y + 1);
        const b = lumaAt(x, y + 1);
        const br = lumaAt(x + 1, y + 1);

        const gx = -tl + tr - 2 * l + 2 * r - bl + br;
        const gy = -tl - 2 * t - tr + bl + 2 * b + br;
        const mag = Math.min(255, Math.round(Math.hypot(gx, gy)));
        data[idx] = mag;
        data[idx + 1] = mag;
        data[idx + 2] = mag;
      } else {
        const tl = (Math.max(0, y - 1) * w + Math.max(0, x - 1)) * 4;
        const br = (Math.min(h - 1, y + 1) * w + Math.min(w - 1, x + 1)) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const v = 128 + (scratch[br + ch] - scratch[tl + ch]) * 1.4;
          data[idx + ch] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
        }
      }
    }
  }
}

function findPercentileBounds(hist: Uint32Array, totalCount: number, lowFrac: number, highFrac: number): [number, number] {
  if (totalCount <= 0) return [0, 255];
  const lowTarget = totalCount * lowFrac;
  const highTarget = totalCount * highFrac;
  let acc = 0;
  let low = 0;
  let high = 255;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      low = i;
      break;
    }
  }
  acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highTarget) {
      high = i;
      break;
    }
  }
  if (high <= low) return [0, 255];
  return [low, high];
}

/**
 * Applies PhotoScape-style quick actions and classic color/tone adjustments in-place on `canvas`,
 * preserving the RGBA alpha channel untouched.
 */
export function applyAdjustmentsToCanvas(
  canvas: HTMLCanvasElement,
  cfg: AdjustmentsConfig,
  workScale = 1
): void {
  if (!hasActiveAdjustments(cfg)) return;
  const w = canvas.width;
  const h = canvas.height;
  if (w <= 0 || h <= 0) return;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  // 1. Pixelate / Mosaic
  if (cfg.pixelateSize > 1) {
    const block = Math.max(2, Math.round(cfg.pixelateSize * Math.max(0.2, workScale)));
    const sw = Math.max(1, Math.round(w / block));
    const sh = Math.max(1, Math.round(h / block));
    if (!mosaicScratchCanvas) {
      mosaicScratchCanvas = document.createElement('canvas');
    }
    if (mosaicScratchCanvas.width !== sw || mosaicScratchCanvas.height !== sh) {
      mosaicScratchCanvas.width = sw;
      mosaicScratchCanvas.height = sh;
    }
    const mCtx = mosaicScratchCanvas.getContext('2d');
    if (mCtx) {
      mCtx.clearRect(0, 0, sw, sh);
      mCtx.imageSmoothingEnabled = true;
      mCtx.drawImage(canvas, 0, 0, w, h, 0, 0, sw, sh);
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mosaicScratchCanvas, 0, 0, sw, sh, 0, 0, w, h);
      ctx.restore();
    }
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // 2. Spatial filters (Noise reduction, Blur, Sharpen, Edge/Emboss)
  if (cfg.noiseReduction > 0) {
    applyNoiseReduction(data, w, h, cfg.noiseReduction);
  }
  if (cfg.blur > 0) {
    applyBoxBlurRgba(data, w, h, Math.max(1, cfg.blur * Math.max(0.25, workScale)));
  }
  if (cfg.sharpen > 0) {
    applySharpen(data, w, h, cfg.sharpen);
  }
  if (cfg.edgeMode !== 'none') {
    applyEdgeOrEmboss(data, w, h, cfg.edgeMode);
  }

  // 3. Auto Level / Auto Contrast Histograms
  let rLow = 0,
    rScale = 1,
    gLow = 0,
    gScale = 1,
    bLow = 0,
    bScale = 1;
  let lumaLow = 0,
    lumaScale = 1;

  if (cfg.autoLevel || cfg.autoContrast) {
    const rHist = new Uint32Array(256);
    const gHist = new Uint32Array(256);
    const bHist = new Uint32Array(256);
    const yHist = new Uint32Array(256);
    let opaqueCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue;
      opaqueCount++;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      rHist[r]++;
      gHist[g]++;
      bHist[b]++;
      const y = Math.max(0, Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
      yHist[y]++;
    }

    if (cfg.autoLevel && opaqueCount > 16) {
      const [rl, rh] = findPercentileBounds(rHist, opaqueCount, 0.005, 0.995);
      const [gl, gh] = findPercentileBounds(gHist, opaqueCount, 0.005, 0.995);
      const [bl, bh] = findPercentileBounds(bHist, opaqueCount, 0.005, 0.995);
      rLow = rl;
      rScale = 255 / Math.max(1, rh - rl);
      gLow = gl;
      gScale = 255 / Math.max(1, gh - gl);
      bLow = bl;
      bScale = 255 / Math.max(1, bh - bl);
    }

    if (cfg.autoContrast && opaqueCount > 16) {
      const [yl, yh] = findPercentileBounds(yHist, opaqueCount, 0.01, 0.99);
      lumaLow = yl;
      lumaScale = 255 / Math.max(1, yh - yl);
    }
  }

  // 4. Unified pixel pass (Exposure, Gamma, Shadows/Highlights, Brightness, Contrast, Saturation, Vintage, Vignette, Grain)
  const expMult = Math.pow(2, cfg.exposure);
  const invGamma = 1 / Math.max(0.25, Math.min(2.5, cfg.gamma));
  const hasGamma = Math.abs(cfg.gamma - 1.0) > 0.01;
  const gammaLut = new Uint8Array(256);
  if (hasGamma) {
    for (let i = 0; i < 256; i++) {
      gammaLut[i] = Math.max(0, Math.min(255, Math.round(Math.pow(i / 255, invGamma) * 255)));
    }
  }

  const brightOffset = (cfg.brightness / 100) * 110;
  const contrastVal = cfg.contrast;
  const contrastFactor = (259 * (contrastVal * 1.6 + 255)) / (255 * (259 - contrastVal * 1.6));
  const satMult = 1 + cfg.saturation / 100;
  const shadowGain = (cfg.shadows / 100) * 0.65;
  const highlightGain = (cfg.highlights / 100) * 0.65;

  const hasVig = cfg.vignette > 0;
  const vigStrength = (cfg.vignette / 100) * 0.88;
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const invHalfW = halfW > 0 ? 1 / halfW : 1;
  const invHalfH = halfH > 0 ? 1 / halfH : 1;

  const hasGrain = cfg.grain > 0;
  const grainAmp = (cfg.grain / 100) * 76;
  let seed = 1013904223 >>> 0;

  for (let y = 0; y < h; y++) {
    const ny = (y - halfH) * invHalfH;
    const nySq = ny * ny;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] === 0) continue;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (cfg.autoLevel) {
        r = (r - rLow) * rScale;
        g = (g - gLow) * gScale;
        b = (b - bLow) * bScale;
      }

      if (cfg.autoContrast) {
        r = (r - lumaLow) * lumaScale;
        g = (g - lumaLow) * lumaScale;
        b = (b - lumaLow) * lumaScale;
      }

      if (cfg.exposure !== 0) {
        r *= expMult;
        g *= expMult;
        b *= expMult;
      }

      r = r < 0 ? 0 : r > 255 ? 255 : r;
      g = g < 0 ? 0 : g > 255 ? 255 : g;
      b = b < 0 ? 0 : b > 255 ? 255 : b;

      if (hasGamma) {
        r = gammaLut[Math.round(r)];
        g = gammaLut[Math.round(g)];
        b = gammaLut[Math.round(b)];
      }

      if (shadowGain !== 0 || highlightGain !== 0) {
        const lumaNorm = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const shWeight = (1 - lumaNorm) * (1 - lumaNorm);
        const hiWeight = lumaNorm * lumaNorm;
        const delta = (shadowGain * shWeight + highlightGain * hiWeight) * 140;
        r += delta;
        g += delta;
        b += delta;
      }

      if (cfg.brightness !== 0 || cfg.contrast !== 0) {
        r = contrastFactor * (r + brightOffset - 128) + 128;
        g = contrastFactor * (g + brightOffset - 128) + 128;
        b = contrastFactor * (b + brightOffset - 128) + 128;
      }

      if (cfg.saturation !== 0) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = luma + (r - luma) * satMult;
        g = luma + (g - luma) * satMult;
        b = luma + (b - luma) * satMult;
      }

      if (cfg.vintageMode === 'sepia') {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b;
        const sg = 0.349 * r + 0.686 * g + 0.168 * b;
        const sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r = sr;
        g = sg;
        b = sb;
      } else if (cfg.vintageMode === 'antique') {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        const mr = l + (r - l) * 0.58;
        const mg = l + (g - l) * 0.52;
        const mb = l + (b - l) * 0.42;
        r = mr * 1.05 + 14;
        g = mg * 0.99 + 8;
        b = mb * 0.84 + 2;
      } else if (cfg.vintageMode === 'fade') {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = l + (r - l) * 0.75;
        g = l + (g - l) * 0.75;
        b = l + (b - l) * 0.78;
        r = r * 0.84 + 24;
        g = g * 0.84 + 22;
        b = b * 0.84 + 26;
      }

      if (hasVig) {
        const nx = (x - halfW) * invHalfW;
        const distSq = nx * nx + nySq;
        const falloff = Math.max(0, Math.min(1, (distSq - 0.25) / 1.55));
        const mult = 1 - falloff * falloff * vigStrength;
        r *= mult;
        g *= mult;
        b *= mult;
      }

      if (hasGrain) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const n = ((seed & 0xff) / 255 - 0.5) * grainAmp;
        r += n;
        g += n;
        b += n;
      }

      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
