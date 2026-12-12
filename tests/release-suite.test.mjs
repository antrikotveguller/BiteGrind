import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

/**
 * Evaluates pure object/const exports from a TypeScript file in an isolated VM
 * without external dependencies. Used for verifying exact runtime data parity
 * (e.g. i18n dictionaries and theme definitions).
 */
function evalLocaleObjects() {
  const localesRaw = readRepoFile('src/i18n/locales.ts');
  const trStart = localesRaw.indexOf('const tr:');
  const locEnd = localesRaw.indexOf('export const LOCALE_DICTIONARIES');
  const localesSlice = localesRaw
    .slice(trStart, locEnd)
    .replace(/const (tr|en)\s*:\s*TranslationSchema\s*=/g, 'const $1 =').replace(/^export /gm, '');

  const extraRaw = readRepoFile('src/i18n/extraLocales.ts');
  const deStart = extraRaw.indexOf('export const de:');
  const extraEnd = extraRaw.indexOf('export const EXTRA_LOCALE_DICTIONARIES');
  const extraSlice = extraRaw
    .slice(deStart, extraEnd)
    .replace(/export const (de|es|fr|ja)\s*:\s*TranslationSchema\s*=/g, 'const $1 =');

  const script = `${localesSlice}\n${extraSlice}\n({ tr, en, de, es, fr, ja });`;
  return vm.runInNewContext(script, {});
}

function collectKeyPaths(obj, prefix = '') {
  const keys = [];
  if (Array.isArray(obj)) {
    keys.push(`${prefix}[]#len=${obj.length}`);
    obj.forEach((item, idx) => {
      if (item && typeof item === 'object') {
        keys.push(...collectKeyPaths(item, `${prefix}[${idx}]`));
      }
    });
    return keys;
  }
  if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj).sort()) {
      const next = prefix ? `${prefix}.${k}` : k;
      const v = obj[k];
      if (v && typeof v === 'object') {
        keys.push(...collectKeyPaths(v, next));
      } else {
        keys.push(next);
      }
    }
  }
  return keys;
}

function collectPlaceholders(obj, prefix = '', out = new Map()) {
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectPlaceholders(item, `${prefix}[${idx}]`, out));
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) {
      collectPlaceholders(obj[k], prefix ? `${prefix}.${k}` : k, out);
    }
    return out;
  }
  if (typeof obj === 'string') {
    const matches = [...obj.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
    if (matches.length > 0) {
      out.set(prefix, matches.join(','));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Six-Language Key & Placeholder Parity
// ---------------------------------------------------------------------------
test('6-language key and placeholder parity (tr, en, de, es, fr, ja)', () => {
  const dicts = evalLocaleObjects();
  const codes = ['tr', 'en', 'de', 'es', 'fr', 'ja'];
  const baseKeys = collectKeyPaths(dicts.en);
  const basePlaceholders = collectPlaceholders(dicts.en);

  for (const code of codes) {
    assert.ok(dicts[code], `Missing locale dictionary: ${code}`);
    const keys = collectKeyPaths(dicts[code]);
    assert.deepEqual(keys, baseKeys, `Key/array-length mismatch in locale "${code}"`);

    const placeholders = collectPlaceholders(dicts[code]);
    assert.deepEqual(
      Object.fromEntries(placeholders),
      Object.fromEntries(basePlaceholders),
      `Placeholder mismatch in locale "${code}"`
    );
  }
});

// ---------------------------------------------------------------------------
// 2. Five-Theme Token Parity & #10100F / Overlay Tokens
// ---------------------------------------------------------------------------
test('5-theme CSS token parity across index.css, themes.ts, and theme-init.js', () => {
  const css = readRepoFile('src/index.css');
  const themesTs = readRepoFile('src/themes/themes.ts');
  const themeInitJs = readRepoFile('public/theme-init.js');

  const themes = ['espresso', 'walnut', 'moss', 'slate', 'sand'];
  const requiredTokens = [
    '--bg-canvas',
    '--bg-panel',
    '--bg-elevated',
    '--bg-viewport',
    '--border-subtle',
    '--border-strong',
    '--text-primary',
    '--text-secondary',
    '--text-muted',
    '--accent',
    '--accent-secondary',
    '--accent-hover',
    '--accent-fg',
    '--accent-soft',
    '--danger',
    '--grid-dot',
    '--scrim',
    '--overlay-bg',
    '--overlay-text',
  ];

  assert.ok(css.includes('#10100F'), 'index.css must define #10100F');

  for (const theme of themes) {
    assert.ok(themesTs.includes(`id: '${theme}'`), `themes.ts missing ${theme}`);
    assert.ok(themeInitJs.includes(`${theme}:`), `theme-init.js missing ${theme}`);

    const blockRe = new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([\\s\\S]*?)\\}`, 'm');
    const match = css.match(blockRe);
    assert.ok(match, `index.css missing [data-theme="${theme}"] block`);
    for (const token of requiredTokens) {
      assert.ok(match[1].includes(`${token}:`), `Theme "${theme}" missing CSS token ${token}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Area 1: Cropped Base & Resize Geometry + 4096px Clamping
// ---------------------------------------------------------------------------
test('Crop & Resize geometry parity and 4096px proportional clamping', () => {
  const cropSrc = readRepoFile('src/engine/modules/cropModule.ts');
  const resizeSrc = readRepoFile('src/engine/modules/resizeModule.ts');

  const cropFnStart = cropSrc.indexOf('export function computeCroppedBaseDimensions');
  const cropFnEnd = cropSrc.indexOf('export function hasActiveCropShape');
  const cropFnSlice = cropSrc
    .slice(cropFnStart, cropFnEnd)
    .replace('export function computeCroppedBaseDimensions', 'function computeCroppedBaseDimensions')
    .replace(/\(([^)]*)\):\s*\{[^}]*\}/, '($1)')
    .replace(/:\s*(number|CropRect)/g, '');

  const resizeDefStart = resizeSrc.indexOf('export const DEFAULT_RESIZE_CONFIG');
  const resizeFnEnd = resizeSrc.indexOf('/**\n * Resamples');
  const resizeSlice = resizeSrc
    .slice(resizeDefStart, resizeFnEnd)
    .replace(/export const DEFAULT_RESIZE_CONFIG:\s*ResizeCanvasConfig\s*=/, 'const DEFAULT_RESIZE_CONFIG =')
    .replace(/export interface ResizeDimensions \{[\s\S]*?\n\}/, '')
    .replace(/export function (\w+)\(([^)]*)\):\s*\w+/g, 'function $1($2)')
    .replace(/:\s*(ResizeCanvasConfig|number)/g, '');

  const modScript = `
    ${cropFnSlice}
    ${resizeSlice}
    ({ computeCroppedBaseDimensions, computeResizeDimensions, DEFAULT_RESIZE_CONFIG });
  `;

  const { computeCroppedBaseDimensions, computeResizeDimensions, DEFAULT_RESIZE_CONFIG } =
    vm.runInNewContext(modScript, { Math });

  // Portrait 1200x2400 cropped to 50%x50% -> 600x1200
  const cropped = computeCroppedBaseDimensions(1200, 2400, { x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
  assert.deepEqual({ ...cropped }, { cx: 300, cy: 600, cw: 600, ch: 1200 });

  // Resize disabled -> follows cropped base
  const disabledDims = computeResizeDimensions(cropped.cw, cropped.ch, DEFAULT_RESIZE_CONFIG);
  assert.equal(disabledDims.outW, 600);
  assert.equal(disabledDims.outH, 1200);
  assert.equal(disabledDims.wasClamped, false);

  // Extreme aspect ratio clamping at 4096px
  const clamped = computeResizeDimensions(4000, 2000, {
    ...DEFAULT_RESIZE_CONFIG,
    enabled: true,
    width: 6000,
    height: 3000,
  });
  assert.equal(clamped.wasClamped, true);
  assert.equal(clamped.outW, 4096);
  assert.equal(clamped.outH, 2048);

  // Single source of truth used across pipeline, UI, and hook
  for (const file of [
    'src/engine/framePipeline.ts',
    'src/components/inspector/CropAndResizeSections.tsx',
    'src/components/InspectorPanel.tsx',
    'src/hooks/useMediaWorkspace.ts',
  ]) {
    assert.ok(
      readRepoFile(file).includes('computeCroppedBaseDimensions'),
      `${file} must use computeCroppedBaseDimensions`
    );
  }
});

// ---------------------------------------------------------------------------
// 4. Area 2: Alpha Threshold < 8, Bayer Y-Flip & Real Worker Cancellation
// ---------------------------------------------------------------------------
test('Alpha threshold < 8, WebGL Bayer Y-flip, and worker cancellation invariants', () => {
  const webglSrc = readRepoFile('src/engine/webglOrderedDither.ts');
  const workerSrc = readRepoFile('src/engine/ditherWorker.ts');
  const engineSrc = readRepoFile('src/engine/ditherEngine.ts');

  assert.ok(webglSrc.includes('u_resolution.y) - 1 - int(gl_FragCoord.y)'), 'Missing WebGL top-down Y flip');
  assert.ok(webglSrc.includes('texel.a < (7.5 / 255.0)'), 'WebGL shader must use alpha < 8 threshold');
  assert.ok(webglSrc.includes('data[idx + 3] < 8'), 'CPU ordered dither must use alpha < 8 threshold');
  assert.ok(workerSrc.includes('pixels[pIdx + 3] < 8'), 'Worker diffusion must use alpha < 8 threshold');
  assert.ok(engineSrc.includes('this.worker.terminate()'), 'cancelPending must terminate active worker');
  assert.ok(workerSrc.includes("msg.type === 'cancel'"), 'ditherWorker must support cancel control message');
});

// ---------------------------------------------------------------------------
// 5. Area 3: Cutout Cache, Mask O(1) Erase & Batch/Sprite Skipped Warnings
// ---------------------------------------------------------------------------
test('CutoutKeyingCache, MaskBuffer O(1) erase, and Batch/Sprite skipped warnings', () => {
  const cutoutSrc = readRepoFile('src/engine/modules/cutoutModule.ts');
  const maskSrc = readRepoFile('src/engine/masking.ts');
  const modalSrc = readRepoFile('src/components/GameDevToolsModal.tsx');
  const exportersSrc = readRepoFile('src/engine/exporters.ts');

  assert.ok(cutoutSrc.includes('class CutoutKeyingCache'), 'CutoutKeyingCache missing');
  assert.ok(!maskSrc.includes('checkHasNonZeroAlpha'), 'MaskBuffer must not scan full buffer on erase pointermove');
  assert.ok(maskSrc.includes('this.nonZeroCount'), 'MaskBuffer must track nonZeroCount in O(1)');

  // Batch handler must surface all 3 skipped warnings
  const batchSlice = modalSrc.slice(modalSrc.indexOf('handleStartBatch'));
  assert.ok(batchSlice.includes('t.gameDevModal.cutoutBrushUnmappedNotice'));
  assert.ok(batchSlice.includes('t.gameDevModal.effectMaskSkippedNotice'));
  assert.ok(batchSlice.includes('t.gameDevModal.weightMapSkippedNotice'));

  // Exporters must invoke all 3 callbacks
  assert.ok(exportersSrc.includes('onCutoutBrushSkipped'));
  assert.ok(exportersSrc.includes('onEffectMaskSkipped'));
  assert.ok(exportersSrc.includes('onWeightMapSkipped'));
});

// ---------------------------------------------------------------------------
// 6. Area 4 & 5: Async Races, Stable Shortcut Callback, Layout-Safe `?`
// ---------------------------------------------------------------------------
test('WeightMap async race guard, stable shortcut callback, and layout-safe ? shortcut', () => {
  const wsSrc = readRepoFile('src/hooks/useMediaWorkspace.ts');
  const scSrc = readRepoFile('src/hooks/workspace/useWorkspaceShortcuts.ts');
  const ftwSrc = readRepoFile('src/components/inspector/FloatingToolWindow.tsx');

  assert.ok(wsSrc.includes('weightMapRequestOrderRef'), 'Missing weightMapRequestOrderRef race guard');
  assert.ok(wsSrc.includes('shortcutSetMaskConfig'), 'Missing stable shortcutSetMaskConfig callback');
  assert.ok(!scSrc.includes("e.code === 'Slash'"), 'Must not use physical Slash key for ? shortcut');
  assert.ok(scSrc.includes("e.key === '?'"), 'Must use e.key === "?" for ? shortcut');
  assert.ok(ftwSrc.includes('coarse:min-w-[44px] coarse:min-h-[44px]'), 'FloatingToolWindow buttons need 44px coarse hit area');
});

// ---------------------------------------------------------------------------
// 7. Area 6: Electron file: Restriction & CSP
// ---------------------------------------------------------------------------
test('Electron restricts file: requests to packaged dist directory and CSP is strict', () => {
  const electronMain = readRepoFile('electron/main.cjs');
  const viteCfg = readRepoFile('vite.config.ts');
  const tauriCfg = readRepoFile('src-tauri/tauri.conf.json');

  assert.ok(electronMain.includes('fileURLToPath'), 'electron/main.cjs must resolve file: URLs via fileURLToPath');
  assert.ok(electronMain.includes("path.resolve(__dirname, '..', 'dist')"), 'electron/main.cjs must restrict file: to dist');
  assert.ok(electronMain.includes('contextIsolation: true'));
  assert.ok(electronMain.includes('nodeIntegration: false'));
  assert.ok(electronMain.includes('sandbox: true'));
  assert.ok(electronMain.includes('webSecurity: true'));
  assert.ok(viteCfg.includes("media-src 'none'"));
  assert.ok(tauriCfg.includes("media-src 'none'"));
});

// ---------------------------------------------------------------------------
// 8. Security: sanitizeExportFilename
// ---------------------------------------------------------------------------
test('sanitizeExportFilename strips path traversal, control chars, and Windows reserved names', () => {
  const secSrc = readRepoFile('src/utils/security.ts');
  const start = secSrc.indexOf('const WINDOWS_RESERVED_RE');
  const end = secSrc.indexOf('export function safeStorageGet');
  const fnSlice = secSrc
    .slice(start, end)
    .replace(/export function sanitizeExportFilename\(([\s\S]*?)\):\s*string/, 'function sanitizeExportFilename(rawName, fallbackBase = "bitegrind-output", forcedExtension)');

  const { sanitizeExportFilename } = vm.runInNewContext(`${fnSlice}; ({ sanitizeExportFilename });`, {});

  assert.equal(sanitizeExportFilename('../../etc/passwd', 'out', 'png'), 'passwd.png');
  assert.equal(sanitizeExportFilename('CON.png', 'bitegrind-output', 'png'), 'bitegrind-output.png');
  assert.equal(sanitizeExportFilename('my<file>:"name?.png', 'out', 'png'), 'myfilename.png');
  assert.equal(sanitizeExportFilename('sprite-01.webp', 'out', 'png'), 'sprite-01.webp.png');
});

// ---------------------------------------------------------------------------
// 9. Pixel-level CPU Ordered Dither & Alpha < 8 Threshold
// ---------------------------------------------------------------------------
test('applyCpuOrderedDither enforces alpha < 8 transparency and preserves alpha >= 8', () => {
  const palSrc = readRepoFile('src/engine/palettes.ts');
  const wglSrc = readRepoFile('src/engine/webglOrderedDither.ts');

  const palSlice = `
    function normalizeHex(hex) {
      const clean = String(hex || '').trim().replace(/^#/, '');
      if (/^[0-9a-f]{3}$/i.test(clean)) return '#' + clean.split('').map((c) => c + c).join('').toUpperCase();
      if (/^[0-9a-f]{6}$/i.test(clean)) return '#' + clean.toUpperCase();
      return '#11100F';
    }
    function paletteToFlatRgb(colors) {
      const out = new Uint8Array(colors.length * 3);
      for (let i = 0; i < colors.length; i++) {
        const h = normalizeHex(colors[i]).slice(1);
        out[i * 3] = parseInt(h.slice(0, 2), 16);
        out[i * 3 + 1] = parseInt(h.slice(2, 4), 16);
        out[i * 3 + 2] = parseInt(h.slice(4, 6), 16);
      }
      return out;
    }
  `;

  const algStart = wglSrc.indexOf('function algorithmToInt');
  const algEnd = wglSrc.indexOf('/**\n * GPU WebGL2');
  const algSlice = wglSrc
    .slice(algStart, algEnd)
    .replace(/function algorithmToInt\([^)]*\):\s*number/, 'function algorithmToInt(id)');

  const cpuStart = wglSrc.indexOf('export function applyCpuOrderedDither');
  const cpuSlice = wglSrc
    .slice(cpuStart)
    .replace(/export function applyCpuOrderedDither\([\s\S]*?\):\s*void/, 'function applyCpuOrderedDither(imageData, config, weightLuma)');

  const { applyCpuOrderedDither } = vm.runInNewContext(
    `${palSlice}\n${algSlice}\n${cpuSlice}\n({ applyCpuOrderedDither });`,
    { Math, Uint8Array }
  );

  // 4 pixels: alpha 0, alpha 7 (must be zeroed), alpha 8 (must survive), alpha 255 (must survive)
  const data = new Uint8ClampedArray([
    120, 120, 120, 0,
    120, 120, 120, 7,
    120, 120, 120, 8,
    200, 150, 100, 255,
  ]);
  const imageData = { width: 2, height: 2, data };
  applyCpuOrderedDither(imageData, {
    ditherAlgorithm: 'bayer-2x2',
    ditherStrength: 1.0,
    threshold: 0,
    brightness: 0,
    contrast: 0,
    grayscale: false,
    paletteId: 'none',
    paletteColors: [],
  });

  // Alpha 0 and 7 -> cleared to (0,0,0,0)
  assert.deepEqual(Array.from(data.slice(0, 4)), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(data.slice(4, 8)), [0, 0, 0, 0]);
  // Alpha 8 and 255 -> alpha preserved
  assert.equal(data[11], 8);
  assert.equal(data[15], 255);
});

test('modules/index.ts barrel exports computeCroppedBaseDimensions and CutoutKeyingCache', () => {
  const barrel = readRepoFile('src/engine/modules/index.ts');
  assert.ok(barrel.includes('computeCroppedBaseDimensions'));
  assert.ok(barrel.includes('CutoutKeyingCache'));
});

// ---------------------------------------------------------------------------
// 11. Resize + Crop Overlay Conflict & Source-Space Preset Parity
// ---------------------------------------------------------------------------
test('Crop Overlay is suppressed when Resize or previewCropped is active and presets use source coordinates', () => {
  const cvSrc = readRepoFile('src/components/CanvasViewport.tsx');
  const cropSrc = readRepoFile('src/engine/modules/cropModule.ts');
  const resizeSrc = readRepoFile('src/engine/modules/resizeModule.ts');

  const visStart = cvSrc.indexOf('export function isCropOverlayVisibleForState');
  const visEnd = cvSrc.indexOf('export function computeBrushCursorShape');
  const visSlice = cvSrc
    .slice(visStart, visEnd)
    .replace(
      /export function isCropOverlayVisibleForState\(([\s\S]*?)\):\s*boolean/,
      'function isCropOverlayVisibleForState(showCropOverlay, previewCropped, resizeEnabled)'
    )
    .replace(/:\s*boolean/g, '');

  const cropStart = cropSrc.indexOf('export const DEFAULT_CROP_RECT');
  const cropEnd = cropSrc.indexOf('function getPolygonVertices');
  const cropSlice = cropSrc
    .slice(cropStart, cropEnd)
    .replace(/export const DEFAULT_CROP_RECT:\s*CropRect\s*=/, 'const DEFAULT_CROP_RECT =')
    .replace(/export const DEFAULT_CROP_SHAPE_CONFIG:[\s\S]*?\};/, '')
    .replace(/export function (\w+)\(([^)]*)\):\s*(?:\{[^}]*\}|[\w| ]+)\s*\{/g, 'function $1($2) {')
    .replace(/:\s*(CropPresetId|CropShapeConfig|CropRect|number)/g, '');

  const resizeDefStart = resizeSrc.indexOf('export const DEFAULT_RESIZE_CONFIG');
  const resizeFnEnd = resizeSrc.indexOf('/**\n * Resamples');
  const resizeSlice = resizeSrc
    .slice(resizeDefStart, resizeFnEnd)
    .replace(/export const DEFAULT_RESIZE_CONFIG:\s*ResizeCanvasConfig\s*=/, 'const DEFAULT_RESIZE_CONFIG =')
    .replace(/export interface ResizeDimensions \{[\s\S]*?\n\}/, '')
    .replace(/export function (\w+)\(([^)]*)\):\s*\w+/g, 'function $1($2)')
    .replace(/:\s*(ResizeCanvasConfig|number)/g, '');

  const {
    isCropOverlayVisibleForState,
    computeCropRectForPreset,
    computeCroppedBaseDimensions,
    computeResizeDimensions,
    DEFAULT_RESIZE_CONFIG,
  } = vm.runInNewContext(
    `${visSlice}\n${cropSlice}\n${resizeSlice}\n({ isCropOverlayVisibleForState, computeCropRectForPreset, computeCroppedBaseDimensions, computeResizeDimensions, DEFAULT_RESIZE_CONFIG });`,
    { Math }
  );

  assert.equal(isCropOverlayVisibleForState(true, false, false), true);
  assert.equal(isCropOverlayVisibleForState(true, true, false), false);
  assert.equal(isCropOverlayVisibleForState(true, false, true), false);
  assert.equal(isCropOverlayVisibleForState(false, false, false), false);

  // Preset 1:1 on 1600x800 source produces centered square in source-space coordinates
  const presetRect = computeCropRectForPreset('1:1', 1600, 800);
  const croppedBase = computeCroppedBaseDimensions(1600, 800, presetRect);
  assert.equal(croppedBase.cw, croppedBase.ch);
  assert.equal(croppedBase.cw, 688);

  // Resize 50% on cropped 688x688 base gives 344x344 consistently
  const resized = computeResizeDimensions(croppedBase.cw, croppedBase.ch, {
    ...DEFAULT_RESIZE_CONFIG,
    enabled: true,
    scalePercent: 50,
  });
  assert.equal(resized.outW, 344);
  assert.equal(resized.outH, 344);

  assert.ok(cvSrc.includes('{isCropOverlayVisible && ('), 'CanvasViewport must gate Crop Overlay on isCropOverlayVisible');
  assert.ok(cvSrc.includes('if (!isCropOverlayVisible)'), 'CanvasViewport pan fallback must check isCropOverlayVisible');
  assert.ok(cvSrc.includes('computeCroppedBaseDimensions(media.width, media.height, crop)'), 'clientToSourceMaskCoords must use computeCroppedBaseDimensions');
});

// ---------------------------------------------------------------------------
// 12. Brush Cursor Scaling with Non-Uniform Resize, Rotation & Zoom
// ---------------------------------------------------------------------------
test('computeBrushCursorShape scales source-space brush width/height/rotation by resize and zoom', () => {
  const cvSrc = readRepoFile('src/components/CanvasViewport.tsx');
  const cropSrc = readRepoFile('src/engine/modules/cropModule.ts');
  const resizeSrc = readRepoFile('src/engine/modules/resizeModule.ts');

  const cropStart = cropSrc.indexOf('export function computeCroppedBaseDimensions');
  const cropEnd = cropSrc.indexOf('export function hasActiveCropShape');
  const cropSlice = cropSrc
    .slice(cropStart, cropEnd)
    .replace('export function computeCroppedBaseDimensions', 'function computeCroppedBaseDimensions')
    .replace(/\(([^)]*)\):\s*\{[^}]*\}/, '($1)')
    .replace(/:\s*(number|CropRect)/g, '');

  const resizeDefStart = resizeSrc.indexOf('export const DEFAULT_RESIZE_CONFIG');
  const resizeFnEnd = resizeSrc.indexOf('/**\n * Resamples');
  const resizeSlice = resizeSrc
    .slice(resizeDefStart, resizeFnEnd)
    .replace(/export const DEFAULT_RESIZE_CONFIG:\s*ResizeCanvasConfig\s*=/, 'const DEFAULT_RESIZE_CONFIG =')
    .replace(/export interface ResizeDimensions \{[\s\S]*?\n\}/, '')
    .replace(/export function (\w+)\(([^)]*)\):\s*\w+/g, 'function $1($2)')
    .replace(/:\s*(ResizeCanvasConfig|number)/g, '');

  const fnStart = cvSrc.indexOf('export function computeBrushCursorShape');
  const fnEnd = cvSrc.indexOf('const COMPARE_MODES');
  const fnSlice = cvSrc
    .slice(fnStart, fnEnd)
    .replace(
      /export function computeBrushCursorShape\(([\s\S]*?)\):\s*\{[^}]*\}/,
      'function computeBrushCursorShape(brushSize, zoom, media, crop, resize)'
    );

  const { computeBrushCursorShape, DEFAULT_RESIZE_CONFIG } = vm.runInNewContext(
    `${cropSlice}\n${resizeSlice}\n${fnSlice}\n({ computeBrushCursorShape, DEFAULT_RESIZE_CONFIG });`,
    { Math }
  );

  const media = { width: 1000, height: 1000 };
  const fullCrop = { x: 0, y: 0, width: 1, height: 1 };

  assert.deepEqual(
    { ...computeBrushCursorShape(40, 1, media, fullCrop, DEFAULT_RESIZE_CONFIG) },
    { width: 40, height: 40, rotationDeg: 0 }
  );
  assert.deepEqual(
    { ...computeBrushCursorShape(40, 1.5, media, fullCrop, DEFAULT_RESIZE_CONFIG) },
    { width: 60, height: 60, rotationDeg: 0 }
  );
  // Non-uniform resize (2000x500) + 45deg rotation + 0.5x zoom
  assert.deepEqual(
    {
      ...computeBrushCursorShape(40, 0.5, media, fullCrop, {
        ...DEFAULT_RESIZE_CONFIG,
        enabled: true,
        lockAspect: false,
        width: 2000,
        height: 500,
        rotationDeg: 45,
        paddingPx: 100,
      }),
    },
    { width: 40, height: 10, rotationDeg: 45 }
  );
  assert.deepEqual(
    { ...computeBrushCursorShape(2, 0.5, media, fullCrop, DEFAULT_RESIZE_CONFIG) },
    { width: 6, height: 6, rotationDeg: 0 }
  );

  assert.ok(cvSrc.includes('const activeBrushSize = canCutoutBrushNow ? cutout.brushSize : maskConfig.brushSize;'));
  assert.ok(cvSrc.includes('computeBrushCursorShape('));
});

// ---------------------------------------------------------------------------
// 13. Undo Checkpoint Transaction Coalescing (Real Execution >450ms & Cancel)
// ---------------------------------------------------------------------------
test('useWorkspaceHistory executes >450ms continuous stroke as 1 undoable step and supports redo/cancel', () => {
  const histSrc = readRepoFile('src/hooks/workspace/useWorkspaceHistory.ts');
  const start = histSrc.indexOf('const MAX_HISTORY_ENTRIES');
  const body = histSrc
    .slice(start)
    .replace(/interface UseWorkspaceHistoryParams \{[\s\S]*?\n\}/, '')
    .replace(/function estimateSnapshotBytes\(([^)]*)\):\s*number/, 'function estimateSnapshotBytes(snap)')
    .replace(
      /function enforceHistoryBudget\(([\s\S]*?)\):\s*void/,
      'function enforceHistoryBudget(past, future, prioritize)'
    )
    .replace(
      /function cloneSnapshotData\(([\s\S]*?)\):\s*WorkspaceSnapshot/,
      'function cloneSnapshotData(snap, cutoutMask, effectMask)'
    )
    .replace(
      /export function useWorkspaceHistory\(\{([\s\S]*?)\}:\s*UseWorkspaceHistoryParams\)/,
      'function useWorkspaceHistory({$1})'
    )
    .replace(/useRef<[^>]+>/g, 'useRef')
    .replace(/useMemo<[^>]+>/g, 'useMemo')
    .replace(/\(coalesceKey\?:\s*string\)/g, '(coalesceKey)')
    .replace(/\(transactionKey:\s*string\)/g, '(transactionKey)')
    .replace(/\):\s*WorkspaceSnapshot\s*=>/g, ') =>')
    .replace(/(\w|\))!(?=[.;,)\]])/g, '$1');

  // Build a deterministic React hook harness and mutable workspace state
  let fakeNow = 1000;
  const FakeDate = { now: () => fakeNow };
  const stateSlots = [];
  let slotIdx = 0;
  function mockUseState(init) {
    const idx = slotIdx++;
    if (!(idx in stateSlots)) stateSlots[idx] = init;
    return [stateSlots[idx], (v) => { stateSlots[idx] = typeof v === 'function' ? v(stateSlots[idx]) : v; }];
  }
  function mockUseRef(init) {
    const idx = slotIdx++;
    if (!(idx in stateSlots)) stateSlots[idx] = { current: init };
    return stateSlots[idx];
  }

  let currentStrokeVal = 0;
  const makeSnap = (val) => ({
    crop: { x: 0, y: 0, width: 1, height: 1 },
    cropPreset: 'free',
    cropShape: { shape: 'rectangle', cornerRadius: 18, polygonSides: 6, starInnerRatio: 0.45, feather: 0 },
    resize: { enabled: false },
    cutout: { keySeed: null },
    cutoutMask: null,
    adjustments: {},
    config: { paletteColors: [], postFx: {}, weightMap: {} },
    maskConfig: { strokeVal: val },
    effectMask: null,
  });

  const maskBuf = {
    hasStrokes: () => currentStrokeVal > 0,
    cloneSnapshot: () => ({ alphaData: new Uint8Array([currentStrokeVal]) }),
    restoreSnapshot: (snap) => { currentStrokeVal = snap ? snap.alphaData[0] : 0; },
  };
  const cutoutBuf = {
    hasStrokes: () => false,
    cloneSnapshot: () => null,
    restoreSnapshot: () => {},
  };

  const factory = vm.runInNewContext(
    `${body}\n({ useWorkspaceHistory });`,
    {
      Date: FakeDate,
      useState: mockUseState,
      useRef: mockUseRef,
      useCallback: (fn) => fn,
      useMemo: (fn) => fn(),
      Uint8Array,
    }
  ).useWorkspaceHistory;

  const runHook = () => {
    slotIdx = 0;
    return factory({
      getCurrentSnapshot: () => makeSnap(currentStrokeVal),
      applySnapshot: (s) => { currentStrokeVal = s.maskConfig.strokeVal; },
      cutoutBufferRef: { current: cutoutBuf },
      maskBufferRef: { current: maskBuf },
    });
  };

  let h = runHook();
  // Stroke 1: lasts 1500ms (> 450ms coalesce window) across multiple pointermove calls
  h.beginTransaction('effect-mask-stroke');
  currentStrokeVal = 10;
  fakeNow = 1600; // +600ms
  h.recordCheckpoint('effect-mask-stroke');
  currentStrokeVal = 20;
  fakeNow = 2500; // +1500ms
  h.recordCheckpoint('effect-mask-stroke');
  currentStrokeVal = 30;
  h.endTransaction();

  h = runHook();
  assert.equal(h.canUndo, true);
  assert.equal(currentStrokeVal, 30);

  // Single undo must revert the entire >450ms stroke back to 0
  h.undo();
  h = runHook();
  assert.equal(currentStrokeVal, 0);
  assert.equal(h.canUndo, false);
  assert.equal(h.canRedo, true);

  // Redo restores the completed stroke (30)
  h.redo();
  h = runHook();
  assert.equal(currentStrokeVal, 30);

  // Interrupted stroke followed by endGestureCoalescing + new stroke creates 2nd independent step
  h.beginTransaction('effect-mask-stroke');
  currentStrokeVal = 55;
  h.endGestureCoalescing();
  h = runHook();
  assert.equal(h.canUndo, true);
  h.undo();
  h = runHook();
  assert.equal(currentStrokeVal, 30);
  h.undo();
  h = runHook();
  assert.equal(currentStrokeVal, 0);
});


test('Release fixes: touch resize hit target, transformed masks/weight maps, save cancellation, and crop presets', () => {
  const floating = readRepoFile('src/components/inspector/FloatingToolWindow.tsx');
  assert.match(floating, /top-0 left-3 right-3 h-1\.5 coarse:pointer-events-none/);

  const masking = readRepoFile('src/engine/masking.ts');
  assert.match(masking, /stageTransform\?:/);
  assert.match(masking, /ctxB\.rotate\(\(stageTransform\.cfg\.rotationDeg/);
  assert.match(masking, /ctxB\.scale\(stageTransform\.cfg\.flipH/);

  const pipeline = readRepoFile('src/engine/framePipeline.ts');
  assert.equal((pipeline.match(/\{ cfg: resizeCfg, dims: resizeDims, workScale \}/g) || []).length, 3);
  assert.match(pipeline, /wCtx\.rotate\(\(resizeCfg\.rotationDeg/);
  assert.match(pipeline, /wCtx\.scale\(resizeCfg\.flipH/);
  assert.match(pipeline, /const gridScaleX = gridW \/ Math\.max\(1, outW\)/);
  assert.match(pipeline, /const gridScaleY = gridH \/ Math\.max\(1, outH\)/);
  assert.match(pipeline, /resizeDims\.contentW \* workScale \* gridScaleX/);
  assert.match(pipeline, /resizeDims\.contentH \* workScale \* gridScaleY/);

  const adapter = readRepoFile('src/services/mediaAdapter.ts');
  assert.match(adapter, /saveBlob\(blob: Blob, filename: string\): Promise<boolean>/);
  assert.match(adapter, /if \(!chosenPath\) \{\s*return false;/);

  const exporters = readRepoFile('src/engine/exporters.ts');
  assert.match(exporters, /const saved = await adapter\.saveBlob\(blob, outFilename\);[\s\S]*?if \(!saved\)/);

  const presets = readRepoFile('src/hooks/workspace/usePresetsController.ts');
  assert.match(presets, /if \(preset\.defaults\?\.cropPreset\) setCropPreset\(preset\.defaults\.cropPreset\)/);
  assert.match(presets, /if \(!saveUserPresets\(next\)\)/);

  const main = readRepoFile('src/main.tsx');
  assert.doesNotMatch(main, /window\.confirm\(/);
  const pwa = readRepoFile('src/hooks/usePWAInstall.ts');
  assert.match(pwa, /registration\.waiting/);
  assert.match(pwa, /worker\.postMessage\(\{ type: 'SKIP_WAITING' \}\)/);
  assert.match(pwa, /window\.confirm\(updatePromptRef\.current\)/);

  const workspace = readRepoFile('src/hooks/useMediaWorkspace.ts');
  assert.match(workspace, /const saved = await adapter\.saveBlob\(blob, safeFilename\);\s*if \(!saved\) return;/);
});
