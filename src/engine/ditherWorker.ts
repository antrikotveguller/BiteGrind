export interface WorkerDitherRequest {
  type?: 'process';
  jobId: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  yOffset?: number;
  algorithm: 'floyd-steinberg' | 'atkinson' | 'sierra-lite' | 'ostromoukhov';
  paletteRgb: Uint8Array;
  applyPalette: boolean;
  ditherStrength: number;
  serpentine: boolean;
  brightness: number;
  contrast: number;
  threshold: number;
  grayscale: boolean;
  weightBuffer?: ArrayBuffer;
  weightMode?: 'threshold' | 'scale-bias';
  weightStrength?: number;
  weightInvert?: boolean;
  carryInBuffer?: ArrayBuffer;
  emitCarryOut?: boolean;
}

export interface WorkerControlRequest {
  type: 'release' | 'cancel';
  jobId?: number;
}

let cancelledUpToJobId = 0;

export type WorkerIncomingMessage = WorkerDitherRequest | WorkerControlRequest;

export interface WorkerDitherResponse {
  jobId: number;
  buffer: ArrayBuffer;
  weightBuffer?: ArrayBuffer;
  carryOutBuffer?: ArrayBuffer;
  width: number;
  height: number;
  elapsedMs: number;
  error?: string;
}

const MAX_WORKER_DIM = 4096;
const MAX_WORKER_BAND_PIXELS = 4_194_304;
// 3-row rolling Float32Array ring capped at 4096px width (~144 KB max)
const MAX_WORKER_RING_FLOATS = MAX_WORKER_DIM * 9;

let pooledWorkBuffer = new Float32Array(0);

function getWorkBuffer(neededFloats: number): Float32Array {
  if (neededFloats > MAX_WORKER_RING_FLOATS) {
    throw new Error('Dither worker ring buffer exceeds memory budget');
  }
  if (
    pooledWorkBuffer.length < neededFloats ||
    (pooledWorkBuffer.length > neededFloats * 4 && pooledWorkBuffer.length > 65_536)
  ) {
    pooledWorkBuffer = new Float32Array(neededFloats);
  }
  return pooledWorkBuffer;
}

const OSTROMOUKHOV_KEYFRAMES: Array<[number, number, number, number]> = [
  [0, 13, 0, 5],
  [8, 13, 0, 5],
  [16, 17, 3, 7],
  [24, 21, 5, 10],
  [32, 23, 8, 12],
  [40, 26, 12, 16],
  [48, 30, 16, 20],
  [56, 36, 20, 24],
  [64, 42, 24, 26],
  [72, 48, 28, 28],
  [80, 56, 32, 28],
  [88, 66, 36, 28],
  [96, 78, 42, 26],
  [104, 92, 48, 24],
  [112, 110, 54, 22],
  [120, 128, 58, 20],
  [127, 140, 62, 18],
];

const OSTRO_R = new Float32Array(256);
const OSTRO_DL = new Float32Array(256);
const OSTRO_D = new Float32Array(256);

(function buildOstromoukhovLut() {
  for (let i = 0; i < 128; i++) {
    let k = 0;
    while (k < OSTROMOUKHOV_KEYFRAMES.length - 2 && i > OSTROMOUKHOV_KEYFRAMES[k + 1][0]) {
      k++;
    }
    const [x0, r0, dl0, d0] = OSTROMOUKHOV_KEYFRAMES[k];
    const [x1, r1, dl1, d1] = OSTROMOUKHOV_KEYFRAMES[k + 1];
    const t = x1 === x0 ? 0 : (i - x0) / (x1 - x0);
    const vr = r0 + (r1 - r0) * t;
    const vdl = dl0 + (dl1 - dl0) * t;
    const vd = d0 + (d1 - d0) * t;
    const sum = vr + vdl + vd;
    OSTRO_R[i] = vr / sum;
    OSTRO_DL[i] = vdl / sum;
    OSTRO_D[i] = vd / sum;

    const mirror = 255 - i;
    OSTRO_R[mirror] = OSTRO_R[i];
    OSTRO_DL[mirror] = OSTRO_DL[i];
    OSTRO_D[mirror] = OSTRO_D[i];
  }
})();

let nearestR = 0;
let nearestG = 0;
let nearestB = 0;

function findNearestColor(
  r: number,
  g: number,
  b: number,
  paletteRgb: Uint8Array,
  palCount: number
): void {
  let bestDist = 1e12;
  let br = r;
  let bg = g;
  let bb = b;

  for (let p = 0; p < palCount; p++) {
    const o = p * 3;
    const pr = paletteRgb[o];
    const pg = paletteRgb[o + 1];
    const pb = paletteRgb[o + 2];
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      br = pr;
      bg = pg;
      bb = pb;
    }
  }
  nearestR = br;
  nearestG = bg;
  nearestB = bb;
}

function processDiffusion(req: WorkerDitherRequest): WorkerDitherResponse {
  const start = performance.now();
  const {
    jobId,
    buffer,
    width,
    height,
    yOffset = 0,
    algorithm,
    paletteRgb,
    applyPalette,
    ditherStrength,
    serpentine,
    brightness,
    contrast,
    threshold,
    grayscale,
    weightBuffer,
    weightMode = 'threshold',
    weightStrength = 0.6,
    weightInvert = false,
    carryInBuffer,
    emitCarryOut = false,
  } = req;

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width > MAX_WORKER_DIM ||
    height > MAX_WORKER_DIM
  ) {
    throw new Error('Dither dimensions exceed safe worker limit');
  }
  const totalPixels = width * height;
  if (totalPixels > MAX_WORKER_BAND_PIXELS) {
    throw new Error('Dither band exceeds worker memory budget');
  }
  if (!buffer || buffer.byteLength < totalPixels * 4) {
    throw new Error('Invalid pixel buffer size');
  }

  const pixels = new Uint8ClampedArray(buffer);
  const rowStride = width * 3;
  const ring = getWorkBuffer(rowStride * 3);
  ring.fill(0, 0, rowStride * 3);

  const weights = weightBuffer ? new Uint8Array(weightBuffer) : null;
  const hasWeights = Boolean(weights && weights.length >= totalPixels);

  const brightOffset = (brightness / 50) * 64;
  const threshOffset = (threshold / 64) * 64;
  const contrastVal = (contrast / 50) * 100;
  const contrastFactor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));

  const fillRow = (y: number, slotOffset: number) => {
    const rowPixelStart = y * width;
    for (let x = 0; x < width; x++) {
      const i = rowPixelStart + x;
      const pIdx = i * 4;
      const wIdx = slotOffset + x * 3;

      let weightThreshBias = 0;
      if (hasWeights && weights && weightMode === 'threshold') {
        let w = weights[i] / 255;
        if (weightInvert) w = 1 - w;
        weightThreshBias = (w - 0.5) * 2 * 72 * weightStrength;
      }

      let r = pixels[pIdx] + brightOffset;
      let g = pixels[pIdx + 1] + brightOffset;
      let b = pixels[pIdx + 2] + brightOffset;

      r = contrastFactor * (r - 128) + 128 + threshOffset + weightThreshBias;
      g = contrastFactor * (g - 128) + 128 + threshOffset + weightThreshBias;
      b = contrastFactor * (b - 128) + 128 + threshOffset + weightThreshBias;

      if (grayscale) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = luma;
        g = luma;
        b = luma;
      }

      ring[wIdx] = r < 0 ? 0 : r > 255 ? 255 : r;
      ring[wIdx + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      ring[wIdx + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  };

  const preloadRows = Math.min(3, height);
  for (let r = 0; r < preloadRows; r++) {
    fillRow(r, r * rowStride);
  }

  if (carryInBuffer && carryInBuffer.byteLength >= rowStride * 2 * 4) {
    const carryIn = new Float32Array(carryInBuffer);
    for (let i = 0; i < rowStride * 2; i++) {
      ring[i] += carryIn[i];
    }
  }

  const palCount = Math.floor(paletteRgb.length / 3);
  const baseStrength = Math.max(0.05, Math.min(1.5, ditherStrength));
  const maxYLookahead = emitCarryOut ? height + 2 : height;

  for (let y = 0; y < height; y++) {
    const row0 = (y % 3) * rowStride;
    const row1 = ((y + 1) % 3) * rowStride;
    const row2 = ((y + 2) % 3) * rowStride;

    const addError = (nx: number, ny: number, er: number, eg: number, eb: number, weight: number) => {
      if (nx < 0 || nx >= width || ny < y || ny >= maxYLookahead) return;
      const rowOffset = ny === y ? row0 : ny === y + 1 ? row1 : row2;
      const idx = rowOffset + nx * 3;
      ring[idx] += er * weight;
      ring[idx + 1] += eg * weight;
      ring[idx + 2] += eb * weight;
    };

    const reverse = serpentine && ((yOffset + y) & 1) === 1;
    const dir = reverse ? -1 : 1;
    const xStart = reverse ? width - 1 : 0;
    const xEnd = reverse ? -1 : width;

    for (let x = xStart; x !== xEnd; x += dir) {
      const pPos = y * width + x;
      const wIdx = row0 + x * 3;
      const pIdx = pPos * 4;
      if (pixels[pIdx + 3] < 8) {
        pixels[pIdx] = 0;
        pixels[pIdx + 1] = 0;
        pixels[pIdx + 2] = 0;
        pixels[pIdx + 3] = 0;
        continue;
      }

      const oldR = ring[wIdx] < 0 ? 0 : ring[wIdx] > 255 ? 255 : ring[wIdx];
      const oldG = ring[wIdx + 1] < 0 ? 0 : ring[wIdx + 1] > 255 ? 255 : ring[wIdx + 1];
      const oldB = ring[wIdx + 2] < 0 ? 0 : ring[wIdx + 2] > 255 ? 255 : ring[wIdx + 2];

      let newR: number, newG: number, newB: number;
      if (applyPalette && palCount > 0) {
        findNearestColor(oldR, oldG, oldB, paletteRgb, palCount);
        newR = nearestR;
        newG = nearestG;
        newB = nearestB;
      } else {
        newR = Math.round((oldR / 255) * 3) * 85;
        newG = Math.round((oldG / 255) * 3) * 85;
        newB = Math.round((oldB / 255) * 3) * 85;
      }

      pixels[pIdx] = newR;
      pixels[pIdx + 1] = newG;
      pixels[pIdx + 2] = newB;

      let localStrength = baseStrength;
      if (hasWeights && weights && weightMode === 'scale-bias') {
        let w = weights[pPos] / 255;
        if (weightInvert) w = 1 - w;
        const wSigned = (w - 0.5) * 2;
        localStrength = Math.max(
          0.05,
          Math.min(2.0, baseStrength * (1 + wSigned * 0.85 * weightStrength))
        );
      }

      const errR = (oldR - newR) * localStrength;
      const errG = (oldG - newG) * localStrength;
      const errB = (oldB - newB) * localStrength;

      if (algorithm === 'floyd-steinberg') {
        addError(x + dir, y, errR, errG, errB, 7 / 16);
        addError(x - dir, y + 1, errR, errG, errB, 3 / 16);
        addError(x, y + 1, errR, errG, errB, 5 / 16);
        addError(x + dir, y + 1, errR, errG, errB, 1 / 16);
      } else if (algorithm === 'atkinson') {
        const w = 1 / 8;
        addError(x + dir, y, errR, errG, errB, w);
        addError(x + dir * 2, y, errR, errG, errB, w);
        addError(x - dir, y + 1, errR, errG, errB, w);
        addError(x, y + 1, errR, errG, errB, w);
        addError(x + dir, y + 1, errR, errG, errB, w);
        addError(x, y + 2, errR, errG, errB, w);
      } else if (algorithm === 'sierra-lite') {
        addError(x + dir, y, errR, errG, errB, 2 / 4);
        addError(x - dir, y + 1, errR, errG, errB, 1 / 4);
        addError(x, y + 1, errR, errG, errB, 1 / 4);
      } else {
        const lumaIdx = Math.max(
          0,
          Math.min(255, Math.round(0.299 * oldR + 0.587 * oldG + 0.114 * oldB))
        );
        addError(x + dir, y, errR, errG, errB, OSTRO_R[lumaIdx]);
        addError(x - dir, y + 1, errR, errG, errB, OSTRO_DL[lumaIdx]);
        addError(x, y + 1, errR, errG, errB, OSTRO_D[lumaIdx]);
      }
    }

    if (y + 3 < height) {
      fillRow(y + 3, row0);
    } else if (emitCarryOut && y + 3 < height + 2) {
      ring.fill(0, row0, row0 + rowStride);
    }
  }

  let carryOutBuffer: ArrayBuffer | undefined;
  if (emitCarryOut) {
    const carryOut = new Float32Array(rowStride * 2);
    const carry0 = (height % 3) * rowStride;
    const carry1 = ((height + 1) % 3) * rowStride;
    carryOut.set(ring.subarray(carry0, carry0 + rowStride), 0);
    carryOut.set(ring.subarray(carry1, carry1 + rowStride), rowStride);
    carryOutBuffer = carryOut.buffer;
  }

  return {
    jobId,
    buffer: pixels.buffer,
    weightBuffer,
    carryOutBuffer,
    width,
    height,
    elapsedMs: performance.now() - start,
  };
}

self.onmessage = (event: MessageEvent<WorkerIncomingMessage>) => {
  const msg = event.data;
  if (msg && msg.type === 'release') {
    pooledWorkBuffer = new Float32Array(0);
    return;
  }
  if (msg && msg.type === 'cancel') {
    if (typeof msg.jobId === 'number' && msg.jobId > cancelledUpToJobId) {
      cancelledUpToJobId = msg.jobId;
    }
    return;
  }

  const req = msg as WorkerDitherRequest;
  if (req && req.jobId <= cancelledUpToJobId) {
    self.postMessage({
      jobId: req.jobId,
      buffer: new ArrayBuffer(0),
      width: 0,
      height: 0,
      elapsedMs: 0,
      error: 'Cancelled',
    } as WorkerDitherResponse);
    return;
  }
  try {
    const response = processDiffusion(req);
    const transfers: Transferable[] = [response.buffer];
    if (response.weightBuffer) {
      transfers.push(response.weightBuffer);
    }
    if (response.carryOutBuffer) {
      transfers.push(response.carryOutBuffer);
    }
    self.postMessage(response, { transfer: transfers });
  } catch (err) {
    const errRes: WorkerDitherResponse = {
      jobId: req?.jobId ?? -1,
      buffer: new ArrayBuffer(0),
      width: 0,
      height: 0,
      elapsedMs: 0,
      error: err instanceof Error ? err.message : 'Worker processing failed',
    };
    self.postMessage(errRes);
  }
};
