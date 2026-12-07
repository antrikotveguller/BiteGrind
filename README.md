# BiteGrind

**BiteGrind** is a local-first retro creative suite for 2D photo & image editing, crop & geometric shape masking, background cutout & color keying, canvas resize & framing, pixelation, ordered/error-diffusion dithering, custom visual palette creation, selective brush masking, CRT post-processing, and game-ready sprite-sheet & shader exports. All processing runs directly on your device using WebGL2, Canvas 2D, and reusable-buffer Web Workers with no cloud uploads or API keys required.

## Core Capabilities

- **2D Framing, Cutout & Tone Prep**: Interactive Crop & Geometric Shape Masks (rectangle, rounded rectangle, circle, polygon, star, custom corner radius), Cutout / Background Removal (color keying, edge feathering, alpha brush), Resize & Canvas Framing (dimensions & percentage scale, smooth/nearest resample, rotation, flip, padded canvas & border), and Quick/Classic tone adjustments (auto level, auto contrast, sharpen, blur, noise reduction, vignette, grain, vintage mode, edge mode, pixelate, brightness, contrast, saturation, exposure, gamma, shadows, highlights).
- **Pixel & Dither Pipeline**: Ordered Bayer matrices (2×2, 4×4, 8×8), Halftone, Scanline modes, and Web Worker error diffusion (Floyd–Steinberg, Atkinson, Sierra Lite, Ostromoukhov with serpentine scanning), pre-process tone/scale controls, and CRT Post-FX (scanlines, bloom, film grain, chromatic aberration).
- **44 Built-In Palettes & Visual Palette Builder**: Curated retro hardware and artistic palettes, Median-Cut color extraction (4/8/16 colors), canvas eyedropper sampling, dark/light shade generation, and up to 50 user presets stored locally or shared as validated `.json` files.
- **Precision Inspection & Masking**: Live Before/After vertical & horizontal split comparison, side-by-side view, seamless `2×2` tile inspection, grayscale weight maps, and a selective mask brush.
- **Game Dev & Export Tools**: Lossless RGBA `PNG`, high-quality lossy RGBA `WebP` (0.94 quality, alpha transparency preserved), and white-flattened `JPEG` image exports at `1×` / `2×` (proportionally clamped to a safe `4096 px` maximum dimension), jitter-free Sprite Sheet slicing (`.png` + `.json`; preserves Crop Shape & Adjustments, bypasses Resize/Canvas framing, maps manual cutout brush strokes only when the sprite source is the currently loaded photo, and skips Selective Effect Mask strokes and Weight Maps with an on-screen notice), Batch queue processing (preserves Crop Shape & Adjustments, bypasses Resize/Canvas framing, applies color-keying only, and skips manual cutout brush strokes, Selective Effect Mask strokes, and Weight Maps with an on-screen notice), and synchronized Godot 4 (`.gdshader`) / Unity URP (`.hlsl`) shader generation.
- **Settings, Multilingual & Offline Ready**: Top-bar Settings modal consolidating 6 languages (`tr`, `en`, `de`, `es`, `fr`, `ja`), 5 low-glare themes (`Espresso`, `Walnut`, `Moss`, `Slate`, `Sand`), and Performance & Memory controls (working resolution cap & buffer release), installable as a PWA with offline asset caching and packageable for Windows via Tauri v2 or Electron.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Graphics Engine**: WebGL2 shaders, offscreen Canvas 2D, and reusable-buffer Web Workers
- **Desktop Packaging**: Tauri v2 (`src-tauri/`) and Electron (`electron/`)

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server on port 3000 |
| `npm run build` | Build production web bundle to `dist/` |
| `npm run preview` | Preview the built production bundle |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run automated Node.js regression & parity tests (`tests/*.test.mjs`) |
| `npm run tauri:dev` | Launch Tauri v2 desktop development window |
| `npm run tauri:build` | Build Windows installers (`.exe` / `.msi`) with Tauri v2 |
| `npm run electron:dev` | Launch Electron desktop development window |
| `npm run electron:build` | Build Windows NSIS & portable executables with Electron Builder |

## Known Limitations & Desktop Build Notes

- **Tauri v2 Lockfile**: `src-tauri/Cargo.lock` is not pre-generated; run `cargo generate-lockfile` inside `src-tauri/` in a Rust-equipped environment before `npm run tauri:build`.
- **Shader Export**: Diffusion algorithms (`floyd-steinberg`, `atkinson`, `sierra-lite`, `ostromoukhov`) automatically fall back to ordered `bayer-4x4` in exported Godot/Unity fragment shaders.

## Privacy & Security

- Zero telemetry, zero external API calls, and zero server uploads — image files stay strictly in local browser or desktop memory.
- Production builds embed a Content Security Policy (CSP) meta tag with `media-src 'none'` and validate imported images, weight maps, and presets before processing.

## License

## License

**Copyright © 2026 Arif Kılıç. All Rights Reserved.**

The source code, user interface design, and software components of **BiteGrind** are proprietary and protected by copyright law. Copying, modifying, distributing, or reselling the software or its source code without explicit written permission is prohibited.

**Generated Assets:** Users are free to use any visual outputs, sprite sheets, and artwork generated with BiteGrind in both personal and commercial projects. See the [LICENSE](./LICENSE) file for full details.

### Known limitations

- At reduced preview working resolutions, pixel-based effects such as chromatic aberration and scanlines can differ slightly from full-resolution exports because their offsets and spacing are quantized to whole working pixels.
