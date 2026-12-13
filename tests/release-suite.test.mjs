import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('package-lock.json includes all dependencies declared in package.json', () => {
  const pkg = JSON.parse(readUtf8('package.json'));
  const lock = JSON.parse(readUtf8('package-lock.json'));
  const rootDeps = lock.packages?.['']?.dependencies ?? {};

  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    assert.ok(dep in rootDeps, `Missing dependency "${dep}" in package-lock.json root packages`);
    assert.ok(
      `node_modules/${dep}` in (lock.packages ?? {}),
      `Missing node_modules entry for "${dep}" in package-lock.json`
    );
  }
});

test('cutoutModule restore brush restores origAlpha without clamping to 255', () => {
  const src = readUtf8('src/engine/modules/cutoutModule.ts');
  assert.ok(!src.includes('Math.max(origAlpha, 255)'), 'cutoutModule still forces origAlpha to 255');
  assert.ok(src.includes('const targetRestored = origAlpha;'), 'cutoutModule restore must target origAlpha');
});

test('FloatingToolWindow resize handles clear coarse-pointer header buttons', () => {
  const src = readUtf8('src/components/inspector/FloatingToolWindow.tsx');
  assert.ok(src.includes('pointer-coarse:'), 'FloatingToolWindow must define pointer-coarse resize rules');
});

test('FramePipeline aligns weight map with Resize/Rotate/Flip/Padding transforms', () => {
  const src = readUtf8('src/engine/framePipeline.ts');
  assert.ok(src.includes('weightStageScratch'), 'FramePipeline must maintain weightStageScratch buffer');
  assert.ok(
    src.includes('renderResizeTransform(\n            weightSource.source'),
    'FramePipeline must apply renderResizeTransform to weightSource when resize is enabled'
  );
});

test('MediaServiceAdapter and batch exporter distinguish cancelled saves from completed saves', () => {
  const adapterSrc = readUtf8('src/services/mediaAdapter.ts');
  const exporterSrc = readUtf8('src/engine/exporters.ts');
  assert.ok(adapterSrc.includes('saveBlob(blob: Blob, filename: string): Promise<boolean>'));
  assert.ok(exporterSrc.includes("saved ? 'done' : 'cancelled'"));
});

test('Presets controller applies defaults.cropPreset and persists deletePreset safely', () => {
  const src = readUtf8('src/hooks/workspace/usePresetsController.ts');
  assert.ok(src.includes('preset.defaults?.cropPreset'));
  assert.ok(src.includes('applyCropPreset?.(preset.defaults.cropPreset)'));
  assert.ok(!src.includes('setUserPresets((prev) => {\n      const next = prev.filter'));
});

test('Service worker preserves offline cache namespace and SKIP_WAITING update flow', () => {
  const swSrc = readUtf8('public/sw.js');
  const mainSrc = readUtf8('src/main.tsx');
  assert.ok(swSrc.includes("bitegrind-offline-"));
  assert.ok(swSrc.includes("event.data && event.data.type === 'SKIP_WAITING'"));
  assert.ok(mainSrc.includes("postMessage({ type: 'SKIP_WAITING' })"));
});

test('i18n bundles keep 6-language parity for batch cancelled status and credits', () => {
  const localesSrc = readUtf8('src/i18n/locales.ts');
  const extraSrc = readUtf8('src/i18n/extraLocales.ts');
  const cancelledInLocales = (localesSrc.match(/cancelled:\s*'/g) ?? []).length;
  const cancelledInExtra = (extraSrc.match(/cancelled:\s*'/g) ?? []).length;
  assert.equal(cancelledInLocales, 2, 'Expected cancelled key in tr and en locales');
  assert.equal(cancelledInExtra, 4, 'Expected cancelled key in de, es, fr, and ja locales');
});

test('README accurately describes HTML meta CSP instead of HTTP headers', () => {
  const readme = readUtf8('README.md');
  assert.ok(!readme.includes('Content Security Policy headers'));
  assert.ok(readme.includes('Content-Security-Policy'));
});

test('WebGL2 ordered dither flips fragment Y coordinate and matches CPU 4-level fallback quantization', () => {
  const src = readUtf8('src/engine/webglOrderedDither.ts');
  assert.ok(src.includes('int(u_resolution.y) - 1 - int(floor(gl_FragCoord.y))'));
  assert.ok(src.includes('else if (alg > 0)'));
});

test('PostFxProcessor scales aberration, bloom blur, and scanlines with workScale', () => {
  const postFxSrc = readUtf8('src/engine/postFx.ts');
  const pipelineSrc = readUtf8('src/engine/framePipeline.ts');
  assert.ok(postFxSrc.includes('workScale = 1'));
  assert.ok(postFxSrc.includes('Math.round(fx.aberrationOffset * scale)'));
  assert.ok(postFxSrc.includes('5 * workScale'));
  const applyCallsWithScale = (pipelineSrc.match(/this\.postFx\.apply\([^)]*workScale\)/g) ?? []).length;
  assert.equal(applyCallsWithScale, 3, 'All three postFx.apply calls in framePipeline must forward workScale');
});

test('CutoutMaskBuffer avoids WxH scan in paintStroke and uses allocation-free bilinear sampling', () => {
  const src = readUtf8('src/engine/modules/cutoutModule.ts');
  assert.ok(src.includes('public getRawBuffers()'));
  assert.ok(src.includes('if (stroked) {\n      this.strokesPresent = true;\n    }'));
  assert.ok(!src.includes('maskBuffer.sampleStrokeAtNormalized('));
});

test('useWorkspaceHistory memoizes its return object', () => {
  const src = readUtf8('src/hooks/workspace/useWorkspaceHistory.ts');
  assert.ok(src.includes('return useMemo('));
});

test('Manifest, Service Worker, storage keys, and Vite base are isolated for subpath hosting', () => {
  const manifest = JSON.parse(readUtf8('public/manifest.webmanifest'));
  assert.equal(manifest.id, './?app=bitegrind');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons ?? []) {
    assert.ok(icon.src.startsWith('./'), `Icon src must be relative: ${icon.src}`);
  }

  const swSrc = readUtf8('public/sw.js');
  assert.ok(swSrc.includes("key.startsWith('bitegrind-') && key !== CACHE_NAME"));
  assert.ok(swSrc.includes('self.registration?.scope'));

  const mainSrc = readUtf8('src/main.tsx');
  assert.ok(mainSrc.includes("register('./sw.js', { scope: './' })"));

  const viteCfg = readUtf8('vite.config.ts');
  assert.ok(viteCfg.includes("base: './'"));

  const html = readUtf8('index.html');
  assert.ok(!html.includes('href="/'));
  assert.ok(!html.includes('src="/'));

  const presetsSrc = readUtf8('src/engine/presets.ts');
  const themeSrc = readUtf8('src/themes/ThemeContext.tsx');
  const i18nSrc = readUtf8('src/i18n/index.tsx');
  const themeInitSrc = readUtf8('public/theme-init.js');
  assert.ok(presetsSrc.includes("USER_PRESETS_STORAGE_KEY = 'bitegrind_user_presets_v1'"));
  assert.ok(themeSrc.includes("STORAGE_KEY = 'bitegrind_theme'"));
  assert.ok(i18nSrc.includes("STORAGE_KEY = 'bitegrind_locale'"));
  assert.ok(themeInitSrc.includes("'bitegrind_theme'"));
  assert.ok(!presetsSrc.includes('localStorage.clear()'));
  assert.ok(!presetsSrc.includes('sessionStorage.clear()'));
});

test('GitHub Actions workflows do not target deprecated Node 20 action majors', () => {
  const pagesYml = readUtf8('.github/workflows/deploy-pages.yml');
  const desktopYml = readUtf8('.github/workflows/build-desktop.yml');
  for (const [name, yml] of [
    ['deploy-pages.yml', pagesYml],
    ['build-desktop.yml', desktopYml],
  ]) {
    assert.ok(!yml.includes('actions/checkout@v4'), `${name} still uses actions/checkout@v4`);
    assert.ok(!yml.includes('actions/setup-node@v4'), `${name} still uses actions/setup-node@v4`);
    assert.ok(!yml.includes('actions/configure-pages@v5'), `${name} still uses actions/configure-pages@v5`);
    assert.ok(!yml.includes('actions/upload-pages-artifact@v3'), `${name} still uses actions/upload-pages-artifact@v3`);
    assert.ok(!yml.includes('actions/deploy-pages@v4'), `${name} still uses actions/deploy-pages@v4`);
    assert.ok(!yml.includes('actions/upload-artifact@v4'), `${name} still uses actions/upload-artifact@v4`);
    assert.ok(!yml.includes('softprops/action-gh-release@v2'), `${name} still uses softprops/action-gh-release@v2`);
  }
});



