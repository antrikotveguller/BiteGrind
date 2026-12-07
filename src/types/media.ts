export type CompareMode =
  | 'processed'
  | 'split'
  | 'split-h'
  | 'side-by-side'
  | 'tile-2x2'
  | 'original';

export type ProcessingStatus = 'idle' | 'loading' | 'ready' | 'exporting' | 'error';

export type SampleSceneId = 'dither-sphere' | 'smpte-grid' | 'isometric-arch';

export type DitherAlgorithmId =
  | 'none'
  | 'bayer-2x2'
  | 'bayer-4x4'
  | 'bayer-8x8'
  | 'halftone'
  | 'scanline-h'
  | 'scanline-v'
  | 'floyd-steinberg'
  | 'atkinson'
  | 'sierra-lite'
  | 'ostromoukhov';

export type DitherBackend = 'webgl2' | 'worker' | 'passthrough';

export type PaletteCategoryId =
  | 'scifi'
  | 'horror'
  | 'cinema'
  | 'consoles'
  | 'atmospheric'
  | 'industrial';

export type PaletteId =
  | 'none'
  | '1bit-bw'
  | 'espresso-2bit'
  | 'gameboy'
  | 'cga-1'
  | 'pico-8'
  | 'warm-sepia'
  | 'acidic-retro'
  | 'matrix'
  | 'cyberpunk-neon'
  | 'amber-crt'
  | 'vector-blueprint'
  | 'blood-ash'
  | 'crypt-mist'
  | 'bruised-nocturne'
  | 'toxic-sludge'
  | 'silent-fog'
  | 'film-noir'
  | 'risograph'
  | 'antique-sepia'
  | 'cyanotype'
  | 'gameboy-pocket'
  | 'ega-classics'
  | 'ps1-stone'
  | 'outrun-sunset'
  | 'obra-dinn'
  | 'doom-mud'
  | 'teletext'
  | 'thermal-camera'
  | 'night-vision'
  | 'frostbite'
  | 'dune'
  | 'pure-ink'
  | 'sin-city'
  | 'gilded-ash'
  | 'chalk-pitch'
  | 'bog-moss'
  | 'pine-autumn'
  | 'deep-ocean'
  | 'rusted-steel'
  | 'copper-patina'
  | 'xray-negative'
  | 'pale-dreams'
  | 'red-room'
  | 'broken-screen'
  | 'extracted'
  | 'custom';

export interface PalettePreset {
  id: PaletteId;
  category: PaletteCategoryId;
  colors: string[];
}

export interface CropRect {
  /** Normalized 0..1 coordinates relative to source dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CropPresetId = 'free' | 'original' | '1:1' | '4:3' | '16:9' | '9:16' | '4:5';

export type CropShapeType = 'rectangle' | 'rounded' | 'circle' | 'polygon' | 'star';

export interface CropShapeConfig {
  shape: CropShapeType;
  cornerRadius: number; // 0..50 %
  polygonSides: number; // 3..12
  starInnerRatio: number; // 0.2..0.85
  feather: number; // 0..48 px
}

export type ResizeResampleMode = 'smooth' | 'nearest';
export type ResizePaddingMode = 'transparent' | 'color';

export interface ResizeCanvasConfig {
  enabled: boolean;
  width: number; // 0 means follow source crop width
  height: number; // 0 means follow source crop height
  scalePercent: number; // 10..400
  lockAspect: boolean;
  resample: ResizeResampleMode;
  rotationDeg: number; // -180..180
  flipH: boolean;
  flipV: boolean;
  paddingPx: number; // 0..256
  paddingMode: ResizePaddingMode;
  paddingColor: string;
  borderWidth: number; // 0..48
  borderColor: string;
}

export type CutoutBrushMode = 'erase' | 'restore';

export interface CutoutConfig {
  enabled: boolean;
  keyingEnabled: boolean;
  keyColor: string;
  keySeed: { x: number; y: number } | null; // normalized 0..1 optional seed
  tolerance: number; // 0..180
  feather: number; // 0..48
  contiguous: boolean;
  brushMode: CutoutBrushMode;
  brushSize: number; // 4..200 px
  hardness: number; // 0.05..1
  hasBrushStrokes: boolean;
}

export type VintageToneMode = 'none' | 'sepia' | 'antique' | 'fade';
export type EdgeEffectMode = 'none' | 'edge' | 'emboss';

export interface AdjustmentsConfig {
  autoLevel: boolean;
  autoContrast: boolean;
  sharpen: number; // 0..100
  blur: number; // 0..10
  noiseReduction: number; // 0..100
  vignette: number; // 0..100
  grain: number; // 0..100
  vintageMode: VintageToneMode;
  edgeMode: EdgeEffectMode;
  pixelateSize: number; // 1..32
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  exposure: number; // -2..2 EV
  gamma: number; // 0.25..2.5
  shadows: number; // -100..100
  highlights: number; // -100..100
}

export interface PostFxConfig {
  enabled: boolean;
  scanlinesEnabled: boolean;
  scanlineIntensity: number; // 0..1
  scanlineSpacing: number; // 2..6 px
  bloomEnabled: boolean;
  bloomIntensity: number; // 0..1
  bloomThreshold: number; // 0..1
  grainEnabled: boolean;
  grainIntensity: number; // 0..0.4
  aberrationEnabled: boolean;
  aberrationOffset: number; // 0..8 px
}

export type MaskBrushMode = 'paint' | 'erase';

export type MaskTarget = 'dither-and-fx' | 'dither-only' | 'fx-only';

export interface MaskConfig {
  enabled: boolean;
  brushMode: MaskBrushMode;
  target: MaskTarget;
  inverted: boolean;
  brushSize: number; // px in source space (8..200)
  hardness: number; // 0..1
  strength: number; // 0..1
  showOverlay: boolean;
  hasStrokes: boolean;
}

export type WeightMapMode = 'threshold' | 'scale-bias';

export interface WeightMapConfig {
  enabled: boolean;
  sourceName: string;
  mode: WeightMapMode;
  strength: number; // 0..1
  invert: boolean;
}

export interface PresetProfile {
  version: 1;
  id: string;
  name: string;
  builtin?: boolean;
  createdAt: string;
  updatedAt: string;
  ditherAlgorithm: DitherAlgorithmId;
  pixelScale: number;
  threshold: number;
  brightness: number;
  contrast: number;
  grayscale: boolean;
  nearestNeighbor: boolean;
  ditherStrength: number;
  serpentine: boolean;
  paletteId: PaletteId;
  paletteColors: string[];
  postFx: PostFxConfig;
  defaults?: {
    cropPreset?: CropPresetId;
    compareMode?: CompareMode;
  };
}

export type WorkingResolutionCap = 'auto' | '720p' | '1080p' | '4k' | 'native';

export interface PipelineConfig {
  /** Integer downscale factor (1 = native, 2..16 = retro pixel grid) */
  pixelScale: number;
  /** Brightness offset (-50 to +50) */
  brightness: number;
  /** Contrast offset (-50 to +50) */
  contrast: number;
  /** Luminance threshold bias (-64 to +64) */
  threshold: number;
  /** Convert luminance to monochrome before dithering */
  grayscale: boolean;
  /** Keep crisp nearest-neighbor scaling */
  nearestNeighbor: boolean;
  /** Preview only the cropped region or full frame with overlay */
  previewCropped: boolean;
  /** Active dithering algorithm */
  ditherAlgorithm: DitherAlgorithmId;
  /** Error diffusion multiplier (0.1 to 1.5) or ordered spread strength */
  ditherStrength: number;
  /** Alternating left-to-right scanlines for error diffusion */
  serpentine: boolean;
  /** Active palette preset or custom/extracted */
  paletteId: PaletteId;
  /** Active hex colors used by the palette mapper */
  paletteColors: string[];
  /** Number of colors when extracting palette from active image */
  extractColorCount: 4 | 8 | 16;
  /** Preview working resolution cap to control buffer RAM */
  workingResolutionCap: WorkingResolutionCap;
  /** Post-processing FX layer settings */
  postFx: PostFxConfig;
  /** Optional Weight Map modulation settings */
  weightMap: WeightMapConfig;
}

export interface LoadedMedia {
  id: string;
  name: string;
  sourceUrl: string;
  isObjectUrl: boolean;
  width: number;
  height: number;
  imageElement: HTMLImageElement;
}

export interface ViewportState {
  zoom: number;
  panX: number;
  panY: number;
  compareMode: CompareMode;
  splitPosition: number;
  showCropOverlay: boolean;
  isPanToolActive: boolean;
  showTileGuides: boolean;
  isMaskBrushActive: boolean;
  isEyedropperActive: boolean;
  isCutoutBrushActive: boolean;
  isCutoutPickerActive: boolean;
}

export interface ProcessingStats {
  width: number;
  height: number;
  workingWidth: number;
  workingHeight: number;
  processingMs: number;
  status: ProcessingStatus;
  backend: DitherBackend;
  cacheWarm: boolean;
  workerBusy: boolean;
  renderSeq: number;
}

export interface BatchQueueItem {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  status: 'queued' | 'processing' | 'done' | 'error';
  error?: string;
}

export interface SpriteSheetMetadata {
  meta: {
    app: string;
    image: string;
    columns: number;
    rows: number;
    frameCount: number;
    frameWidth: number;
    frameHeight: number;
    padding: number;
    sheetWidth: number;
    sheetHeight: number;
    droppedRightPx: number;
    droppedBottomPx: number;
  };
  frames: Array<{
    index: number;
    col: number;
    row: number;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}
