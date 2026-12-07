import { getBuiltinPaletteColors } from '../../engine/palettes';
import { DEFAULT_POST_FX } from '../../engine/postFx';
import { TranslationSchema } from '../../i18n/types';
import {
  MaskConfig,
  PipelineConfig,
  ViewportState,
} from '../../types/media';

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  pixelScale: 2,
  brightness: 0,
  contrast: 0,
  threshold: 0,
  grayscale: false,
  nearestNeighbor: true,
  previewCropped: false,
  ditherAlgorithm: 'bayer-4x4',
  ditherStrength: 1.0,
  serpentine: true,
  paletteId: 'warm-sepia',
  paletteColors: getBuiltinPaletteColors('warm-sepia'),
  extractColorCount: 8,
  workingResolutionCap: 'auto',
  postFx: DEFAULT_POST_FX,
  weightMap: {
    enabled: false,
    sourceName: '',
    mode: 'threshold',
    strength: 0.65,
    invert: false,
  },
};

export const DEFAULT_MASK_CONFIG: MaskConfig = {
  enabled: false,
  brushMode: 'paint',
  target: 'dither-and-fx',
  inverted: false,
  brushSize: 48,
  hardness: 0.5,
  strength: 1.0,
  showOverlay: true,
  hasStrokes: false,
};

export const DEFAULT_VIEWPORT: ViewportState = {
  zoom: 1,
  panX: 0,
  panY: 0,
  compareMode: 'processed',
  splitPosition: 50,
  showCropOverlay: false,
  isPanToolActive: false,
  showTileGuides: true,
  isMaskBrushActive: false,
  isEyedropperActive: false,
  isCutoutBrushActive: false,
  isCutoutPickerActive: false,
};

export interface LoadedWeightMap {
  name: string;
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
}

export function mapImageErrorCode(
  code: string,
  viewportText: TranslationSchema['viewport']
): string {
  if (code === 'file-too-large') return viewportText.fileTooLargeImage;
  if (code === 'dimension-too-large') return viewportText.imageDimensionTooLarge;
  if (code === 'empty-file' || code === 'corrupt-file') return viewportText.emptyOrCorruptFile;
  if (code === 'unsupported-type') return viewportText.unsupportedFile;
  return viewportText.loadError;
}
