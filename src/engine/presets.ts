import {
  CompareMode,
  CropPresetId,
  DitherAlgorithmId,
  PaletteId,
  PipelineConfig,
  PostFxConfig,
  PresetProfile,
} from '../types/media';
import { BUILTIN_PALETTES, getBuiltinPaletteColors, normalizeHex } from './palettes';
import { DEFAULT_POST_FX } from './postFx';
import {
  MAX_PRESET_BYTES,
  MAX_PRESET_STORAGE_BYTES,
  MAX_USER_PRESETS,
  safeJsonParse,
  safeStorageGet,
  safeStorageSet,
} from '../utils/security';

const USER_PRESETS_STORAGE_KEY = 'bitegrind_user_presets_v1';
const LEGACY_USER_PRESETS_STORAGE_KEY = 'bitegrind-user-presets-v1';

const VALID_ALGORITHMS = new Set<DitherAlgorithmId>([
  'none',
  'bayer-2x2',
  'bayer-4x4',
  'bayer-8x8',
  'halftone',
  'scanline-h',
  'scanline-v',
  'floyd-steinberg',
  'atkinson',
  'sierra-lite',
  'ostromoukhov',
]);

const VALID_PALETTES = new Set<PaletteId>([
  'none',
  'extracted',
  'custom',
  ...BUILTIN_PALETTES.map((p) => p.id),
]);

const VALID_COMPARE_MODES = new Set<CompareMode>([
  'processed',
  'split',
  'split-h',
  'side-by-side',
  'tile-2x2',
  'original',
]);

const VALID_CROP_PRESETS = new Set<CropPresetId>(['free', 'original', '1:1', '4:3', '16:9', '9:16', '4:5']);

export const BUILTIN_PRESETS: PresetProfile[] = [
  {
    version: 1,
    id: '1bit-crisp-ui',
    name: '1-Bit Keskin UI / İkon',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ditherAlgorithm: 'bayer-2x2',
    pixelScale: 1,
    threshold: 4,
    brightness: 2,
    contrast: 18,
    grayscale: true,
    nearestNeighbor: true,
    ditherStrength: 1.0,
    serpentine: true,
    paletteId: '1bit-bw',
    paletteColors: getBuiltinPaletteColors('1bit-bw'),
    postFx: { ...DEFAULT_POST_FX, enabled: false },
    defaults: {
      compareMode: 'processed',
    },
  },
  {
    version: 1,
    id: 'warm-horror-cutscene',
    name: 'Karanlık Korku / Ara Sahne',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ditherAlgorithm: 'ostromoukhov',
    pixelScale: 2,
    threshold: -6,
    brightness: -4,
    contrast: 14,
    grayscale: false,
    nearestNeighbor: true,
    ditherStrength: 0.95,
    serpentine: true,
    paletteId: 'warm-sepia',
    paletteColors: getBuiltinPaletteColors('warm-sepia'),
    postFx: {
      ...DEFAULT_POST_FX,
      enabled: true,
      scanlinesEnabled: true,
      scanlineIntensity: 0.24,
      scanlineSpacing: 3,
      grainEnabled: true,
      grainIntensity: 0.08,
      bloomEnabled: false,
      aberrationEnabled: false,
    },
    defaults: {
      cropPreset: '16:9',
      compareMode: 'processed',
    },
  },
  {
    version: 1,
    id: 'pixel-sprite-sheet',
    name: 'Piksel Sprite Sheet',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ditherAlgorithm: 'bayer-4x4',
    pixelScale: 3,
    threshold: 0,
    brightness: 0,
    contrast: 8,
    grayscale: false,
    nearestNeighbor: true,
    ditherStrength: 0.85,
    serpentine: true,
    paletteId: 'pico-8',
    paletteColors: getBuiltinPaletteColors('pico-8'),
    postFx: { ...DEFAULT_POST_FX, enabled: false },
    defaults: {
      cropPreset: '1:1',
      compareMode: 'processed',
    },
  },
  {
    version: 1,
    id: 'warm-sepia-texture',
    name: 'Sıcak Sepya Doku',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ditherAlgorithm: 'bayer-8x8',
    pixelScale: 1,
    threshold: 2,
    brightness: 0,
    contrast: 6,
    grayscale: false,
    nearestNeighbor: true,
    ditherStrength: 0.9,
    serpentine: true,
    paletteId: 'warm-sepia',
    paletteColors: getBuiltinPaletteColors('warm-sepia'),
    postFx: { ...DEFAULT_POST_FX, enabled: false },
    defaults: {
      cropPreset: '1:1',
      compareMode: 'tile-2x2',
    },
  },
  {
    version: 1,
    id: 'low-contrast-textures',
    name: 'Düşük Kontrast Dokular',
    builtin: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ditherAlgorithm: 'atkinson',
    pixelScale: 1,
    threshold: 0,
    brightness: 4,
    contrast: -12,
    grayscale: false,
    nearestNeighbor: true,
    ditherStrength: 0.75,
    serpentine: true,
    paletteId: 'espresso-2bit',
    paletteColors: getBuiltinPaletteColors('espresso-2bit'),
    postFx: { ...DEFAULT_POST_FX, enabled: false },
    defaults: {
      cropPreset: '1:1',
      compareMode: 'tile-2x2',
    },
  },
];

export function loadUserPresets(): PresetProfile[] {
  let raw = safeStorageGet(USER_PRESETS_STORAGE_KEY);
  let migratedFromLegacy = false;
  if (!raw) {
    raw = safeStorageGet(LEGACY_USER_PRESETS_STORAGE_KEY);
    migratedFromLegacy = Boolean(raw);
  }
  if (!raw) return [];
  const parsedRes = safeJsonParse(raw, MAX_PRESET_STORAGE_BYTES);
  if (parsedRes.ok === false || !Array.isArray(parsedRes.data)) return [];

  const valid: PresetProfile[] = [];
  for (const item of parsedRes.data.slice(0, MAX_USER_PRESETS)) {
    const res = validatePresetObject(item);
    if (res.ok) valid.push({ ...res.preset, builtin: false });
  }
  if (migratedFromLegacy && valid.length > 0 && saveUserPresets(valid)) {
    try {
      window.localStorage.removeItem(LEGACY_USER_PRESETS_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
  }
  return valid;
}

export function saveUserPresets(presets: PresetProfile[]): boolean {
  const clean = presets.filter((p) => !p.builtin).slice(0, MAX_USER_PRESETS);
  const res = safeStorageSet(
    USER_PRESETS_STORAGE_KEY,
    JSON.stringify(clean),
    MAX_PRESET_STORAGE_BYTES
  );
  return res.ok;
}

export function sanitizePresetName(rawName: string): string {
  // eslint-disable-next-line no-control-regex
  return rawName.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 64);
}

export function createPresetFromConfig(
  name: string,
  config: PipelineConfig,
  defaults?: PresetProfile['defaults']
): PresetProfile {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: sanitizePresetName(name) || 'Özel Ön Ayar',
    builtin: false,
    createdAt: now,
    updatedAt: now,
    ditherAlgorithm: config.ditherAlgorithm,
    pixelScale: config.pixelScale,
    threshold: config.threshold,
    brightness: config.brightness,
    contrast: config.contrast,
    grayscale: config.grayscale,
    nearestNeighbor: config.nearestNeighbor,
    ditherStrength: config.ditherStrength,
    serpentine: config.serpentine,
    paletteId: config.paletteId,
    paletteColors: [...config.paletteColors],
    postFx: { ...config.postFx },
    defaults: defaults ? { ...defaults } : undefined,
  };
}

export function applyPresetToConfig(
  prev: PipelineConfig,
  preset: PresetProfile
): PipelineConfig {
  const paletteColors =
    preset.paletteColors.length >= 2
      ? [...preset.paletteColors]
      : preset.paletteId !== 'none' &&
          preset.paletteId !== 'custom' &&
          preset.paletteId !== 'extracted'
        ? getBuiltinPaletteColors(preset.paletteId)
        : prev.paletteColors;

  return {
    ...prev,
    ditherAlgorithm: preset.ditherAlgorithm,
    pixelScale: Math.max(1, Math.min(16, Math.round(preset.pixelScale))),
    threshold: Math.max(-64, Math.min(64, Math.round(preset.threshold))),
    brightness: Math.max(-50, Math.min(50, Math.round(preset.brightness))),
    contrast: Math.max(-50, Math.min(50, Math.round(preset.contrast))),
    grayscale: Boolean(preset.grayscale),
    nearestNeighbor: Boolean(preset.nearestNeighbor),
    ditherStrength: Math.max(0.1, Math.min(1.5, Number(preset.ditherStrength))),
    serpentine: Boolean(preset.serpentine),
    paletteId: preset.paletteId,
    paletteColors,
    postFx: { ...DEFAULT_POST_FX, ...preset.postFx },
  };
}

export function serializePresetJson(preset: PresetProfile): string {
  const clean: PresetProfile = {
    ...preset,
    builtin: false,
  };
  return JSON.stringify(clean, null, 2);
}

export type PresetParseResult =
  | { ok: true; preset: PresetProfile }
  | { ok: false; errorCode: 'invalid-json' | 'invalid-schema' | 'file-too-large' };

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function validatePostFx(raw: unknown): PostFxConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return {
    enabled: Boolean(r.enabled),
    scanlinesEnabled: Boolean(r.scanlinesEnabled),
    scanlineIntensity: clampNum(r.scanlineIntensity, 0, 1, DEFAULT_POST_FX.scanlineIntensity),
    scanlineSpacing: Math.round(
      clampNum(r.scanlineSpacing, 2, 6, DEFAULT_POST_FX.scanlineSpacing)
    ),
    bloomEnabled: Boolean(r.bloomEnabled),
    bloomIntensity: clampNum(r.bloomIntensity, 0, 1, DEFAULT_POST_FX.bloomIntensity),
    bloomThreshold: clampNum(r.bloomThreshold, 0.1, 0.95, DEFAULT_POST_FX.bloomThreshold),
    grainEnabled: Boolean(r.grainEnabled),
    grainIntensity: clampNum(r.grainIntensity, 0, 0.4, DEFAULT_POST_FX.grainIntensity),
    aberrationEnabled: Boolean(r.aberrationEnabled),
    aberrationOffset: Math.round(
      clampNum(r.aberrationOffset, 0, 8, DEFAULT_POST_FX.aberrationOffset)
    ),
  };
}

export function validatePresetObject(raw: unknown): PresetParseResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errorCode: 'invalid-schema' };
  }
  const obj = raw as Record<string, unknown>;

  if (typeof obj.name !== 'string' || obj.name.trim().length === 0) {
    return { ok: false, errorCode: 'invalid-schema' };
  }
  if (
    typeof obj.ditherAlgorithm !== 'string' ||
    !VALID_ALGORITHMS.has(obj.ditherAlgorithm as DitherAlgorithmId)
  ) {
    return { ok: false, errorCode: 'invalid-schema' };
  }
  if (
    typeof obj.paletteId !== 'string' ||
    !VALID_PALETTES.has(obj.paletteId as PaletteId)
  ) {
    return { ok: false, errorCode: 'invalid-schema' };
  }
  if (typeof obj.pixelScale !== 'number' || !Number.isFinite(obj.pixelScale)) {
    return { ok: false, errorCode: 'invalid-schema' };
  }

  const postFx = validatePostFx(obj.postFx);
  if (!postFx) {
    return { ok: false, errorCode: 'invalid-schema' };
  }

  let paletteColors: string[] = [];
  if (Array.isArray(obj.paletteColors)) {
    paletteColors = obj.paletteColors
      .filter((c): c is string => typeof c === 'string')
      .map((c) => normalizeHex(c))
      .slice(0, 32);
  }
  if (obj.paletteId !== 'none' && paletteColors.length < 2) {
    if (obj.paletteId !== 'custom' && obj.paletteId !== 'extracted') {
      paletteColors = getBuiltinPaletteColors(obj.paletteId as PaletteId);
    } else {
      return { ok: false, errorCode: 'invalid-schema' };
    }
  }

  let defaults: PresetProfile['defaults'] | undefined;
  if (obj.defaults && typeof obj.defaults === 'object') {
    const d = obj.defaults as Record<string, unknown>;
    defaults = {};
    if (
      typeof d.cropPreset === 'string' &&
      VALID_CROP_PRESETS.has(d.cropPreset as CropPresetId)
    ) {
      defaults.cropPreset = d.cropPreset as CropPresetId;
    }
    if (
      typeof d.compareMode === 'string' &&
      VALID_COMPARE_MODES.has(d.compareMode as CompareMode)
    ) {
      defaults.compareMode = d.compareMode as CompareMode;
    }
  }

  const safeName = sanitizePresetName(obj.name);
  if (safeName.length === 0) {
    return { ok: false, errorCode: 'invalid-schema' };
  }
  const safeId =
    typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(obj.id.trim())
      ? obj.id.trim()
      : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const now = new Date().toISOString();
  return {
    ok: true,
    preset: {
      version: 1,
      id: safeId,
      name: safeName,
      builtin: false,
      createdAt:
        typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))
          ? obj.createdAt
          : now,
      updatedAt: now,
      ditherAlgorithm: obj.ditherAlgorithm as DitherAlgorithmId,
      pixelScale: Math.max(1, Math.min(16, Math.round(obj.pixelScale))),
      threshold: Math.round(clampNum(obj.threshold, -64, 64, 0)),
      brightness: Math.round(clampNum(obj.brightness, -50, 50, 0)),
      contrast: Math.round(clampNum(obj.contrast, -50, 50, 0)),
      grayscale: Boolean(obj.grayscale),
      nearestNeighbor: obj.nearestNeighbor === undefined ? true : Boolean(obj.nearestNeighbor),
      ditherStrength: clampNum(obj.ditherStrength, 0.1, 1.5, 1.0),
      serpentine: obj.serpentine === undefined ? true : Boolean(obj.serpentine),
      paletteId: obj.paletteId as PaletteId,
      paletteColors,
      postFx,
      defaults,
    },
  };
}

export function parseAndValidatePresetJson(rawText: string): PresetParseResult {
  const parsed = safeJsonParse(rawText, MAX_PRESET_BYTES);
  if (parsed.ok === false) {
    return {
      ok: false,
      errorCode: parsed.reason === 'too-large' ? 'file-too-large' : 'invalid-json',
    };
  }
  return validatePresetObject(parsed.data);
}
