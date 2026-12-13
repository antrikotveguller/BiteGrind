# BiteGrind

**BiteGrind** is a local-first retro creative suite for 2D photo & image editing, crop & geometric shape masking, background cutout & color keying, canvas resize & framing, pixelation, ordered/error-diffusion dithering, custom visual palette creation, selective brush masking, CRT post-processing, and game-ready sprite-sheet & shader exports. All processing runs directly on your device using WebGL2, Canvas 2D, and reusable-buffer Web Workers with no cloud uploads or API keys required.

## Core Capabilities

- **2D Framing, Cutout & Tone Prep**: Interactive Crop & Geometric Shape Masks (`rectangle`, `rounded`, `circle`, `polygon`, `star` with adjustable corner radius, sides, star inner ratio, and edge feathering), Cutout / Background Removal (color keying, edge feathering, alpha brush), Resize & Canvas Framing (dimensions/percentage scale, aspect lock, smooth/nearest resampling, rotation/flip, padded canvas & border), and Quick/Classic tone adjustments (auto level, auto contrast, sharpen, blur, noise reduction, vignette, grain, vintage modes, edge/emboss, pixelate, brightness, contrast, saturation, exposure, gamma, shadows, and highlights).
- **Pixel & Dither Pipeline**: Ordered Bayer matrices (2×2, 4×4, 8×8), Halftone, Scanline modes, and Web Worker error diffusion (Floyd–Steinberg, Atkinson, Sierra Lite, Ostromoukhov with serpentine scanning), pre-process tone/scale controls, and CRT Post-FX (scanlines, bloom, film grain, chromatic aberration).
- **44+ Palettes & Visual Palette Builder**: Curated retro hardware and artistic palettes, Median-Cut color extraction (4/8/16 colors), canvas eyedropper sampling, dark/light shade generation, and up to 50 user presets stored locally or shared as validated `.json` files.
- **Precision Inspection & Masking**: Live Before/After vertical & horizontal split comparison, side-by-side view, seamless `2×2` tile inspection, grayscale weight maps, and a selective mask brush.
- **Game Dev & Export Tools**: Lossless RGBA `PNG`, high-quality lossy RGBA `WebP` (0.94 quality, alpha transparency preserved), and white-flattened `JPEG` image exports at `1×` / `2×` (proportionally clamped to a safe `4096 px` maximum dimension), jitter-free Sprite Sheet slicing (`.png` + `.json`, with mapped cutout brush support when slicing the active image; external sheets and Batch queue processing apply color keying without active-image brush strokes and display a notice), and synchronized Godot 4 (`.gdshader`) / Unity URP (`.hlsl`) shader generation.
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
| `npm test` | Run Node release verification test suite |
| `npm run tauri:dev` | Launch Tauri v2 desktop development window |
| `npm run tauri:build` | Build Windows installers (`.exe` / `.msi`) with Tauri v2 |
| `npm run electron:dev` | Launch Electron desktop development window |
| `npm run electron:build` | Build Windows NSIS & portable executables with Electron Builder |

## Privacy & Security

- Zero telemetry, zero external API calls, and zero server uploads — image files stay strictly in local browser or desktop memory.
- Production web builds inject a strict `<meta http-equiv="Content-Security-Policy">` policy (`media-src 'none'`, `object-src 'none'`), Tauri builds enforce the matching desktop CSP, and imported images, weight maps, and presets are validated before processing.

## License

MIT — see [LICENSE](./LICENSE).
