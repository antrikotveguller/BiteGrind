import { getMediaAdapter } from '../services/mediaAdapter';
import {
  BatchQueueItem,
  DitherAlgorithmId,
  PipelineConfig,
  SpriteSheetMetadata,
} from '../types/media';
import { isDiffusionAlgorithm } from './ditherEngine';
import { FramePipeline, PipelineModulesInput } from './framePipeline';
import { DEFAULT_RESIZE_CONFIG } from './modules';
import { hexToRgb, normalizeHex } from './palettes';
import {
  sanitizeExportFilename,
  validateAndDecodeImageFile,
} from '../utils/security';

export interface SpriteSheetProcessResult {
  sheetCanvas: HTMLCanvasElement;
  metadata: SpriteSheetMetadata;
}

export interface SpriteSheetProcessOptions {
  mapCutoutToSource?: boolean;
  hasEffectMaskStrokes?: boolean;
  onCutoutBrushSkipped?: () => void;
  onEffectMaskSkipped?: () => void;
  onWeightMapSkipped?: () => void;
  onClamped?: () => void;
}

export interface BatchProcessOptions {
  hasEffectMaskStrokes?: boolean;
  onClamped?: (item: BatchQueueItem) => void;
  onCutoutBrushSkipped?: () => void;
  onEffectMaskSkipped?: () => void;
  onWeightMapSkipped?: () => void;
}

/**
 * Slices an imported sprite sheet into individual cells, processes every cell with
 * cell-local coordinates so dither patterns never shift/flicker between frames,
 * and packs them into a clean stitched sheet + JSON metadata.
 */
export async function processSpriteSheet(
  sourceImage: HTMLImageElement,
  columns: number,
  rows: number,
  padding: number,
  config: PipelineConfig,
  imageName: string,
  signal?: AbortSignal,
  modules?: PipelineModulesInput,
  options?: SpriteSheetProcessOptions
): Promise<SpriteSheetProcessResult> {
  const cols = Math.max(1, Math.min(32, Math.round(columns)));
  const rws = Math.max(1, Math.min(32, Math.round(rows)));
  const pad = Math.max(0, Math.min(16, Math.round(padding)));

  const cellW = Math.max(1, Math.floor(sourceImage.naturalWidth / cols));
  const cellH = Math.max(1, Math.floor(sourceImage.naturalHeight / rws));
  const droppedRightPx = Math.max(0, sourceImage.naturalWidth - cols * cellW);
  const droppedBottomPx = Math.max(0, sourceImage.naturalHeight - rws * cellH);

  const sheetW = cols * cellW + (cols + 1) * pad;
  const sheetH = rws * cellH + (rws + 1) * pad;
  if (sheetW > 8192 || sheetH > 8192 || sheetW * sheetH > 8192 * 8192) {
    throw new Error('Sprite sheet dimensions exceed safe memory limit');
  }

  const safeImageName = sanitizeExportFilename(imageName, 'spritesheet', 'png');

  const outSheet = document.createElement('canvas');
  outSheet.width = sheetW;
  outSheet.height = sheetH;
  const outCtx = outSheet.getContext('2d');

  const cellSourceCanvas = document.createElement('canvas');
  cellSourceCanvas.width = cellW;
  cellSourceCanvas.height = cellH;
  const cellSrcCtx = cellSourceCanvas.getContext('2d');

  const cellOutCanvas = document.createElement('canvas');
  cellOutCanvas.width = cellW;
  cellOutCanvas.height = cellH;

  const pipeline = new FramePipeline();
  const frames: SpriteSheetMetadata['frames'] = [];
  const hasCutoutBrush = Boolean(modules?.cutout?.enabled && modules?.cutoutBuffer?.hasStrokes());
  const mapCutoutToSource = Boolean(options?.mapCutoutToSource);
  if (hasCutoutBrush && !mapCutoutToSource) {
    options?.onCutoutBrushSkipped?.();
  }
  if (options?.hasEffectMaskStrokes) {
    options.onEffectMaskSkipped?.();
  }
  if (config.weightMap?.enabled) {
    options?.onWeightMapSkipped?.();
  }

  const baseCellModules: PipelineModulesInput | undefined = modules
    ? {
        ...modules,
        resize: DEFAULT_RESIZE_CONFIG,
        cutoutBuffer: mapCutoutToSource ? modules.cutoutBuffer ?? null : null,
      }
    : undefined;
  const fullSrcW = Math.max(1, sourceImage.naturalWidth);
  const fullSrcH = Math.max(1, sourceImage.naturalHeight);
  let clampedReported = false;

  try {
    let idx = 0;
    for (let r = 0; r < rws; r++) {
      for (let c = 0; c < cols; c++) {
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }

        if (cellSrcCtx) {
          cellSrcCtx.clearRect(0, 0, cellW, cellH);
          cellSrcCtx.drawImage(
            sourceImage,
            c * cellW,
            r * cellH,
            cellW,
            cellH,
            0,
            0,
            cellW,
            cellH
          );
        }

        const cellModules: PipelineModulesInput | undefined = baseCellModules
          ? {
              ...baseCellModules,
              cutoutUvRegion: mapCutoutToSource
                ? {
                    u: (c * cellW) / fullSrcW,
                    v: (r * cellH) / fullSrcH,
                    w: cellW / fullSrcW,
                    h: cellH / fullSrcH,
                  }
                : undefined,
            }
          : undefined;

        const cellRes = await pipeline.renderFrame(
          cellSourceCanvas,
          cellW,
          cellH,
          { x: 0, y: 0, width: 1, height: 1 },
          { ...config, previewCropped: true, workingResolutionCap: 'native' },
          cellOutCanvas,
          null,
          null,
          null,
          { isExport: true, modules: cellModules }
        );
        if (!cellRes) {
          throw new Error('Sprite sheet cell render failed');
        }
        if (cellRes.wasClamped && !clampedReported) {
          clampedReported = true;
          options?.onClamped?.();
        }

        const dstX = pad + c * (cellW + pad);
        const dstY = pad + r * (cellH + pad);
        outCtx?.drawImage(cellOutCanvas, dstX, dstY, cellW, cellH);

        frames.push({
          index: idx++,
          col: c,
          row: r,
          x: dstX,
          y: dstY,
          w: cellW,
          h: cellH,
        });

        if (idx % 8 === 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }
    }
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  } finally {
    pipeline.dispose();
    cellSourceCanvas.width = 0;
    cellSourceCanvas.height = 0;
    cellOutCanvas.width = 0;
    cellOutCanvas.height = 0;
  }

  return {
    sheetCanvas: outSheet,
    metadata: {
      meta: {
        app: 'BiteGrind',
        image: safeImageName,
        columns: cols,
        rows: rws,
        frameCount: cols * rws,
        frameWidth: cellW,
        frameHeight: cellH,
        padding: pad,
        sheetWidth: sheetW,
        sheetHeight: sheetH,
        droppedRightPx,
        droppedBottomPx,
      },
      frames,
    },
  };
}

const SAFE_SHADER_ALG_NAMES: Record<DitherAlgorithmId, string> = {
  none: 'none',
  'bayer-2x2': 'bayer-2x2',
  'bayer-4x4': 'bayer-4x4',
  'bayer-8x8': 'bayer-8x8',
  halftone: 'halftone',
  'scanline-h': 'scanline-h',
  'scanline-v': 'scanline-v',
  'floyd-steinberg': 'floyd-steinberg',
  atkinson: 'atkinson',
  'sierra-lite': 'sierra-lite',
  ostromoukhov: 'ostromoukhov',
};

function finiteClamp(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function getShaderAlgorithmCode(alg: DitherAlgorithmId): {
  effective: DitherAlgorithmId;
  safeName: string;
  wasDiffusionFallback: boolean;
} {
  const safeName = SAFE_SHADER_ALG_NAMES[alg] ?? 'bayer-4x4';
  if (isDiffusionAlgorithm(alg)) {
    return { effective: 'bayer-4x4', safeName, wasDiffusionFallback: true };
  }
  return {
    effective: alg in SAFE_SHADER_ALG_NAMES ? alg : 'bayer-4x4',
    safeName,
    wasDiffusionFallback: false,
  };
}

function sanitizePaletteColors(colors: string[]): string[] {
  const validColors = colors
    .slice(0, 32)
    .map((c) => normalizeHex(c))
    .filter((c) => /^#[0-9A-F]{6}$/i.test(c));
  return validColors.length > 0 ? validColors : ['#11100F', '#F3EFE8'];
}

function buildPaletteVecList(safeColors: string[], lang: 'glsl' | 'hlsl'): string {
  const vecType = lang === 'glsl' ? 'vec3' : 'float3';
  return safeColors
    .map((hex) => {
      const [r, g, b] = hexToRgb(hex);
      return `  ${vecType}(${(r / 255).toFixed(4)}, ${(g / 255).toFixed(4)}, ${(b / 255).toFixed(4)})`;
    })
    .join(',\n');
}

/**
 * Generates a starter Godot 4 (.gdshader) canvas_item shader matching the active pipeline settings.
 */
export function generateGodotShader(config: PipelineConfig): string {
  const { effective, safeName, wasDiffusionFallback } = getShaderAlgorithmCode(
    config.ditherAlgorithm
  );
  const usePalette = config.paletteId !== 'none';
  const colors = usePalette ? sanitizePaletteColors(config.paletteColors) : [];
  const palCount = Math.max(1, colors.length);

  const safePixelScale = finiteClamp(config.pixelScale, 1, 16, 2);
  const safeContrast = finiteClamp(config.contrast, -50, 50, 0);
  const safeBrightness = finiteClamp(config.brightness, -50, 50, 0);
  const safeThreshold = finiteClamp(config.threshold, -64, 64, 0);
  const safeDitherStrength = finiteClamp(config.ditherStrength, 0.1, 1.5, 1.0);
  const safeScanIntensity = finiteClamp(config.postFx.scanlineIntensity, 0, 1, 0.2);
  const safeScanSpacing = Math.round(finiteClamp(config.postFx.scanlineSpacing, 2, 6, 3));
  const safeAberration = finiteClamp(config.postFx.aberrationOffset, 0, 8, 0);

  const contrastVal = (safeContrast / 50) * 100;
  const contrastFactor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));
  const brightOffset = (safeBrightness / 50) * 0.25;
  const threshOffset = (safeThreshold / 64) * 0.25;

  const fallbackNote = wasDiffusionFallback
    ? `// NOTE: Active mode "${safeName}" is a sequential CPU error-diffusion algorithm.\n// Fragment shaders run per-pixel in parallel, so ordered Bayer 4x4 is emitted below.\n`
    : '';

  let matrixFn = `float dither_pattern(ivec2 p) {\n  return 0.5;\n}`;
  if (effective === 'bayer-2x2') {
    matrixFn = `float dither_pattern(ivec2 p) {
  int idx = (p.x & 1) + (p.y & 1) * 2;
  const float m[4] = float[4](0.0, 2.0, 3.0, 1.0);
  return m[idx] / 4.0;
}`;
  } else if (effective === 'bayer-4x4') {
    matrixFn = `float dither_pattern(ivec2 p) {
  int idx = (p.x & 3) + (p.y & 3) * 4;
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return m[idx] / 16.0;
}`;
  } else if (effective === 'bayer-8x8') {
    matrixFn = `float bayer2(ivec2 p) {
  int idx = (p.x & 1) + (p.y & 1) * 2;
  const float m[4] = float[4](0.0, 2.0, 3.0, 1.0);
  return m[idx] / 4.0;
}

float dither_pattern(ivec2 p) {
  float b2_0 = bayer2(p & 1);
  float b2_1 = bayer2((p >> 1) & 1);
  float b2_2 = bayer2((p >> 2) & 1);
  return (b2_0 * 16.0 + b2_1 * 4.0 + b2_2) / 16.0;
}`;
  } else if (effective === 'halftone') {
    matrixFn = `float dither_pattern(ivec2 p) {
  int idx = (p.x & 3) + (p.y & 3) * 4;
  const float h[16] = float[16](
    12.0,  5.0,  6.0, 13.0,
     4.0,  0.0,  1.0,  7.0,
    11.0,  3.0,  2.0,  8.0,
    15.0, 10.0,  9.0, 14.0
  );
  return h[idx] / 16.0;
}`;
  } else if (effective === 'scanline-h') {
    matrixFn = `float dither_pattern(ivec2 p) {
  const float s[4] = float[4](0.125, 0.625, 0.875, 0.375);
  return s[p.y & 3];
}`;
  } else if (effective === 'scanline-v') {
    matrixFn = `float dither_pattern(ivec2 p) {
  const float s[4] = float[4](0.125, 0.625, 0.875, 0.375);
  return s[p.x & 3];
}`;
  }

  return `// BiteGrind — Godot 4 Retro Dither CanvasItem Shader
shader_type canvas_item;
${fallbackNote}
uniform float pixel_scale : hint_range(1.0, 16.0, 1.0) = ${safePixelScale.toFixed(1)};
uniform float brightness = ${brightOffset.toFixed(4)};
uniform float contrast = ${contrastFactor.toFixed(4)};
uniform float threshold_bias = ${threshOffset.toFixed(4)};
uniform float dither_strength = ${safeDitherStrength.toFixed(3)};
uniform bool grayscale = ${config.grayscale ? 'true' : 'false'};
uniform bool scanlines_enabled = ${config.postFx.enabled && config.postFx.scanlinesEnabled ? 'true' : 'false'};
uniform float scanline_intensity = ${safeScanIntensity.toFixed(3)};
uniform int scanline_spacing = ${safeScanSpacing};
uniform float aberration_px = ${config.postFx.enabled && config.postFx.aberrationEnabled ? safeAberration.toFixed(1) : '0.0'};

${
  usePalette
    ? `const int PALETTE_SIZE = ${palCount};
const vec3 PALETTE[${palCount}] = vec3[${palCount}](
${buildPaletteVecList(colors, 'glsl')}
);

vec3 nearest_palette(vec3 c) {
  float best_dist = 1e9;
  vec3 best_col = PALETTE[0];
  for (int i = 0; i < PALETTE_SIZE; i++) {
    vec3 diff = c - PALETTE[i];
    float d = diff.r * diff.r * 0.299 + diff.g * diff.g * 0.587 + diff.b * diff.b * 0.114;
    if (d < best_dist) {
      best_dist = d;
      best_col = PALETTE[i];
    }
  }
  return best_col;
}`
    : ''
}

${matrixFn}

void fragment() {
  vec2 tex_size = vec2(textureSize(TEXTURE, 0));
  vec2 grid_size = max(vec2(1.0), floor(tex_size / pixel_scale));
  vec2 snapped_uv = (floor(UV * grid_size) + 0.5) / grid_size;

  vec4 texel = texture(TEXTURE, snapped_uv);
  if (aberration_px > 0.0) {
    float shift = aberration_px / tex_size.x;
    texel.r = texture(TEXTURE, snapped_uv - vec2(shift, 0.0)).r;
    texel.b = texture(TEXTURE, snapped_uv + vec2(shift, 0.0)).b;
  }

  vec3 rgb = texel.rgb + vec3(brightness);
  rgb = (rgb - 0.5) * contrast + 0.5 + vec3(threshold_bias);
  if (grayscale) {
    float l = dot(rgb, vec3(0.299, 0.587, 0.114));
    rgb = vec3(l);
  }
  rgb = clamp(rgb, 0.0, 1.0);

  ${
    effective !== 'none'
      ? `ivec2 px = ivec2(floor(UV * grid_size));
  float spread = (dither_pattern(px) - 0.46875) * (0.45 * dither_strength);
  rgb = clamp(rgb + vec3(spread), 0.0, 1.0);`
      : ''
  }

  ${usePalette ? 'rgb = nearest_palette(rgb);' : effective !== 'none' ? 'rgb = floor(rgb * 3.0 + 0.5) / 3.0;' : ''}

  if (scanlines_enabled) {
    int sy = int(floor(UV.y * tex_size.y));
    if (sy % scanline_spacing == 0) {
      rgb *= (1.0 - scanline_intensity * 0.65);
    }
  }

  COLOR = vec4(rgb, texel.a);
}
`;
}

/**
 * Generates a starter Unity URP HLSL fragment shader snippet matching active settings.
 */
export function generateUnityHlslShader(config: PipelineConfig): string {
  const { effective, safeName, wasDiffusionFallback } = getShaderAlgorithmCode(
    config.ditherAlgorithm
  );
  const usePalette = config.paletteId !== 'none';
  const colors = usePalette ? sanitizePaletteColors(config.paletteColors) : [];
  const palCount = Math.max(1, colors.length);

  const safePixelScale = finiteClamp(config.pixelScale, 1, 16, 2);
  const safeContrast = finiteClamp(config.contrast, -50, 50, 0);
  const safeBrightness = finiteClamp(config.brightness, -50, 50, 0);
  const safeThreshold = finiteClamp(config.threshold, -64, 64, 0);
  const safeDitherStrength = finiteClamp(config.ditherStrength, 0.1, 1.5, 1.0);
  const safeScanIntensity = finiteClamp(config.postFx.scanlineIntensity, 0, 1, 0.2);
  const safeScanSpacing = Math.round(finiteClamp(config.postFx.scanlineSpacing, 2, 6, 3));
  const safeAberration = finiteClamp(config.postFx.aberrationOffset, 0, 8, 0);

  const contrastVal = (safeContrast / 50) * 100;
  const contrastFactor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));
  const brightOffset = (safeBrightness / 50) * 0.25;
  const threshOffset = (safeThreshold / 64) * 0.25;

  const fallbackNote = wasDiffusionFallback
    ? `// NOTE: Active mode "${safeName}" is CPU sequential error diffusion.\n// Unity fragment shaders execute in parallel per pixel, so ordered Bayer 4x4 is used below.\n`
    : '';

  return `// BiteGrind — Unity URP HLSL Retro Dither Fragment Include
${fallbackNote}#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

TEXTURE2D(_MainTex);
SAMPLER(sampler_MainTex);
float4 _MainTex_TexelSize; // (1/w, 1/h, w, h)

static const float PIXEL_SCALE = ${safePixelScale.toFixed(1)};
static const float BRIGHTNESS = ${brightOffset.toFixed(4)};
static const float CONTRAST = ${contrastFactor.toFixed(4)};
static const float THRESHOLD_BIAS = ${threshOffset.toFixed(4)};
static const float DITHER_STRENGTH = ${safeDitherStrength.toFixed(3)};
static const bool GRAYSCALE = ${config.grayscale ? 'true' : 'false'};
static const bool SCANLINES_ENABLED = ${config.postFx.enabled && config.postFx.scanlinesEnabled ? 'true' : 'false'};
static const float SCANLINE_INTENSITY = ${safeScanIntensity.toFixed(3)};
static const int SCANLINE_SPACING = ${safeScanSpacing};
static const float ABERRATION_PX = ${config.postFx.enabled && config.postFx.aberrationEnabled ? safeAberration.toFixed(1) : '0.0'};

${
  usePalette
    ? `static const int PALETTE_SIZE = ${palCount};
static const float3 PALETTE[${palCount}] = {
${buildPaletteVecList(colors, 'hlsl')}
};

float3 NearestPalette(float3 c) {
  float bestDist = 1e9;
  float3 bestCol = PALETTE[0];
  for (int i = 0; i < PALETTE_SIZE; i++) {
    float3 diff = c - PALETTE[i];
    float d = diff.r * diff.r * 0.299 + diff.g * diff.g * 0.587 + diff.b * diff.b * 0.114;
    if (d < bestDist) {
      bestDist = d;
      bestCol = PALETTE[i];
    }
  }
  return bestCol;
}`
    : ''
}

${
  effective === 'bayer-8x8'
    ? `float Bayer2(int2 p) {
  static const float m[4] = { 0.0, 2.0, 3.0, 1.0 };
  return m[(p.x & 1) + (p.y & 1) * 2] / 4.0;
}

`
    : ''
}float DitherPattern(int2 p) {
${
  effective === 'bayer-2x2'
    ? `  static const float m[4] = { 0.0, 2.0, 3.0, 1.0 };
  return m[(p.x & 1) + (p.y & 1) * 2] / 4.0;`
    : effective === 'bayer-8x8'
      ? `  float b2_0 = Bayer2(p & 1);
  float b2_1 = Bayer2((p >> 1) & 1);
  float b2_2 = Bayer2((p >> 2) & 1);
  return (b2_0 * 16.0 + b2_1 * 4.0 + b2_2) / 16.0;`
      : effective === 'halftone'
        ? `  static const float h[16] = {
    12.0,  5.0,  6.0, 13.0,
     4.0,  0.0,  1.0,  7.0,
    11.0,  3.0,  2.0,  8.0,
    15.0, 10.0,  9.0, 14.0
  };
  return h[(p.x & 3) + (p.y & 3) * 4] / 16.0;`
        : effective === 'scanline-h'
          ? `  static const float s[4] = { 0.125, 0.625, 0.875, 0.375 };
  return s[p.y & 3];`
          : effective === 'scanline-v'
            ? `  static const float s[4] = { 0.125, 0.625, 0.875, 0.375 };
  return s[p.x & 3];`
            : effective === 'none'
              ? `  return 0.5;`
              : `  static const float m[16] = {
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  };
  return m[(p.x & 3) + (p.y & 3) * 4] / 16.0;`
}}

half4 RetroDitherFrag(float2 uv) : SV_Target {
  float2 texSize = _MainTex_TexelSize.zw;
  float2 gridSize = max(float2(1.0, 1.0), floor(texSize / PIXEL_SCALE));
  float2 snappedUV = (floor(uv * gridSize) + 0.5) / gridSize;

  float4 texel = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, snappedUV);
  if (ABERRATION_PX > 0.0) {
    float shift = ABERRATION_PX * _MainTex_TexelSize.x;
    texel.r = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, snappedUV - float2(shift, 0.0)).r;
    texel.b = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, snappedUV + float2(shift, 0.0)).b;
  }

  float3 rgb = texel.rgb + BRIGHTNESS;
  rgb = (rgb - 0.5) * CONTRAST + 0.5 + THRESHOLD_BIAS;
  if (GRAYSCALE) {
    float l = dot(rgb, float3(0.299, 0.587, 0.114));
    rgb = float3(l, l, l);
  }
  rgb = saturate(rgb);

${
  effective !== 'none'
    ? `  int2 px = int2(floor(uv * gridSize));
  float spread = (DitherPattern(px) - 0.46875) * (0.45 * DITHER_STRENGTH);
  rgb = saturate(rgb + spread);`
    : ''
}

  ${usePalette ? 'rgb = NearestPalette(rgb);' : effective !== 'none' ? 'rgb = floor(rgb * 3.0 + 0.5) / 3.0;' : ''}

  if (SCANLINES_ENABLED) {
    int sy = int(floor(uv.y * texSize.y));
    if ((sy % SCANLINE_SPACING) == 0) {
      rgb *= (1.0 - SCANLINE_INTENSITY * 0.65);
    }
  }

  return half4(rgb, texel.a);
}
`;
}

/**
 * Processes a batch of image files sequentially through the active FramePipeline + Post-FX
 * and saves each processed asset cleanly via MediaServiceAdapter.
 */
export async function runBatchProcess(
  items: BatchQueueItem[],
  config: PipelineConfig,
  format: 'png' | 'webp' | 'jpeg',
  scale: 1 | 2,
  onStatus: (id: string, patch: Partial<BatchQueueItem>) => void,
  signal?: AbortSignal,
  modules?: PipelineModulesInput,
  options?: BatchProcessOptions
): Promise<void> {
  const adapter = getMediaAdapter();
  const pipeline = new FramePipeline();
  const mime =
    format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
  const ext = format === 'jpeg' ? 'jpg' : format;

  const hasCutoutBrush = Boolean(modules?.cutout?.enabled && modules?.cutoutBuffer?.hasStrokes());
  if (hasCutoutBrush) {
    options?.onCutoutBrushSkipped?.();
  }
  if (options?.hasEffectMaskStrokes) {
    options.onEffectMaskSkipped?.();
  }
  if (config.weightMap?.enabled) {
    options?.onWeightMapSkipped?.();
  }

  const batchModules: PipelineModulesInput | undefined = modules
    ? { ...modules, resize: DEFAULT_RESIZE_CONFIG, cutoutBuffer: null }
    : undefined;

  try {
    for (const item of items) {
      if (signal?.aborted) break;
      onStatus(item.id, { status: 'processing', error: undefined });

      let decodedUrl: string | null = null;
      let decodedImg: HTMLImageElement | null = null;
      let outCanvas: HTMLCanvasElement | null = null;
      try {
        const decoded = await validateAndDecodeImageFile(item.file);
        if (decoded.ok === false) {
          throw new Error(decoded.errorCode);
        }
        decodedUrl = decoded.url;
        decodedImg = decoded.image;

        if (signal?.aborted) {
          onStatus(item.id, { status: 'queued', error: undefined });
          break;
        }

        outCanvas = await pipeline.renderExportCanvas(
          decodedImg,
          decoded.width,
          decoded.height,
          { x: 0, y: 0, width: 1, height: 1 },
          config,
          scale,
          null,
          null,
          batchModules,
          () => {
            options?.onClamped?.(item);
          }
        );

        if (signal?.aborted) {
          onStatus(item.id, { status: 'queued', error: undefined });
          break;
        }

        if (format === 'jpeg') {
          const flat = document.createElement('canvas');
          flat.width = outCanvas.width;
          flat.height = outCanvas.height;
          const fCtx = flat.getContext('2d');
          if (fCtx) {
            fCtx.fillStyle = '#FFFFFF';
            fCtx.fillRect(0, 0, flat.width, flat.height);
            fCtx.drawImage(outCanvas, 0, 0);
            outCanvas.width = 0;
            outCanvas.height = 0;
            outCanvas = flat;
          }
        }

        const blob = await new Promise<Blob | null>((resolve) =>
          outCanvas!.toBlob(resolve, mime, 0.94)
        );

        if (signal?.aborted) {
          onStatus(item.id, { status: 'queued', error: undefined });
          break;
        }

        if (!blob) throw new Error('Encode failed');

        const rawStem = item.name.replace(/\.[^.]+$/, '');
        const outFilename = sanitizeExportFilename(`${rawStem}-retro`, 'batch-retro', ext);
        const saved = await adapter.saveBlob(blob, outFilename);
        if (!saved) {
          onStatus(item.id, { status: 'queued', error: undefined });
          break;
        }
        onStatus(item.id, { status: 'done' });
      } catch (err) {
        onStatus(item.id, {
          status: 'error',
          error: err instanceof Error ? err.message : 'Error',
        });
      } finally {
        if (outCanvas) {
          outCanvas.width = 0;
          outCanvas.height = 0;
          outCanvas = null;
        }
        if (decodedImg) {
          decodedImg.src = '';
          decodedImg = null;
        }
        if (decodedUrl) {
          URL.revokeObjectURL(decodedUrl);
          decodedUrl = null;
        }
        pipeline.releaseWorkingBuffers();
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
  } finally {
    pipeline.dispose();
  }
}
