import React, { createContext, useContext, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  AdjustmentsConfig,
  CropPresetId,
  CropRect,
  CropShapeConfig,
  CutoutConfig,
  DitherAlgorithmId,
  DitherBackend,
  LoadedMedia,
  MaskConfig,
  PaletteId,
  PipelineConfig,
  PresetProfile,
  ResizeCanvasConfig,
  SampleSceneId,
} from '../../types/media';

export type DockToolId =
  | 'mediaSource'
  | 'crop'
  | 'cutout'
  | 'resize'
  | 'adjustments'
  | 'presets'
  | 'ditherEngine'
  | 'paletteSystem'
  | 'masking'
  | 'weightMap'
  | 'postFx'
  | 'export';

const InspectorEmbeddedContext = createContext(false);

export function InspectorEmbeddedProvider({
  value,
  children,
}: {
  value: boolean;
  children: React.ReactNode;
}) {
  return (
    <InspectorEmbeddedContext.Provider value={value}>
      {children}
    </InspectorEmbeddedContext.Provider>
  );
}

export interface InspectorPanelProps {
  workspaceBoundsRef: React.RefObject<HTMLDivElement | null>;
  activeTool?: DockToolId | null;
  minimized?: boolean;
  onActiveToolChange?: (tool: DockToolId | null) => void;
  onMinimizedChange?: (minimized: boolean) => void;
  media: LoadedMedia | null;
  selectedSampleScene: SampleSceneId;
  onSelectSampleScene: (scene: SampleSceneId) => void;
  onSelectFiles: (files: FileList | null) => void;
  onUnloadMedia: () => void;
  // Presets
  allPresets: PresetProfile[];
  activePresetId: string | null;
  presetFeedback: { type: 'error' | 'info'; text: string } | null;
  onDismissPresetFeedback: () => void;
  onApplyPreset: (preset: PresetProfile) => void;
  onSaveNewPreset: (name: string) => void;
  onOverwritePreset: (id: string) => void;
  onRenamePreset: (id: string, name: string) => void;
  onDeletePreset: (id: string) => void;
  onExportPresetJson: (preset: PresetProfile) => void;
  onImportPresetFile: (file: File) => void;
  // Masking
  maskConfig: MaskConfig;
  isMaskBrushActive: boolean;
  onToggleMaskBrush: () => void;
  onMaskConfigChange: (updater: (prev: MaskConfig) => MaskConfig) => void;
  onInvertMaskBuffer: () => void;
  onClearMask: () => void;
  // Weight Map
  customWeightMapName: string | null;
  onLoadWeightMapFile: (file: File) => void;
  onClearWeightMap: () => void;
  // Crop & Shape
  crop: CropRect;
  cropPreset: CropPresetId;
  cropShape: CropShapeConfig;
  showCropOverlay: boolean;
  onToggleCropOverlay: () => void;
  onCropChange: (next: CropRect) => void;
  onCropPresetChange: (preset: CropPresetId) => void;
  onCropShapeChange: (updater: (prev: CropShapeConfig) => CropShapeConfig) => void;
  onResetCrop: () => void;
  // Resize & Canvas
  resize: ResizeCanvasConfig;
  onResizeChange: (updater: (prev: ResizeCanvasConfig) => ResizeCanvasConfig) => void;
  onResetResize: () => void;
  // Background Removal / Cutout
  cutout: CutoutConfig;
  isCutoutBrushActive: boolean;
  isCutoutPickerActive: boolean;
  onCutoutChange: (updater: (prev: CutoutConfig) => CutoutConfig) => void;
  onToggleCutoutBrush: () => void;
  onToggleCutoutPicker: () => void;
  onInvertCutoutMask: () => void;
  onClearCutoutMask: () => void;
  onResetCutout: () => void;
  // Quick & Classic Adjustments
  adjustments: AdjustmentsConfig;
  onAdjustmentsChange: (updater: (prev: AdjustmentsConfig) => AdjustmentsConfig) => void;
  onResetAdjustments: () => void;
  // Pipeline Config
  config: PipelineConfig;
  activeBackend: DitherBackend;
  isDiffusionActive: boolean;
  onConfigChange: (updater: (prev: PipelineConfig) => PipelineConfig) => void;
  onResetPreProcess: () => void;
  onResetDither: () => void;
  onResetPostFx: () => void;
  onSelectPalettePreset: (id: PaletteId) => void;
  onExtractPalette: () => void;
  selectedPaletteIndex: number;
  onSelectPaletteIndex: (index: number) => void;
  isEyedropperActive: boolean;
  onToggleEyedropper: () => void;
  onUpdatePaletteColor: (index: number, hex: string) => void;
  onAddPaletteColor: () => void;
  onRemovePaletteColor: (index: number) => void;
  onMovePaletteColor: (index: number, delta: -1 | 1) => void;
  onGeneratePaletteShade: (index: number, direction: 'dark' | 'light') => void;
  onCopyPaletteToCustom: () => void;
  // Export
  exportFormat: 'png' | 'webp' | 'jpeg';
  exportScale: 1 | 2;
  exportFilename: string;
  isExporting: boolean;
  onExportFormatChange: (fmt: 'png' | 'webp' | 'jpeg') => void;
  onExportScaleChange: (scale: 1 | 2) => void;
  onExportFilenameChange: (name: string) => void;
  onExportImageOrFrame: () => void;
}

interface SectionProps {
  title: string;
  defaultOpen?: boolean;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
  children: React.ReactNode;
}

export function CollapsibleSection({
  title,
  defaultOpen = true,
  isOpen,
  onToggle,
  statusHint,
  children,
}: SectionProps) {
  const embedded = useContext(InspectorEmbeddedContext);
  const [internalOpen, setInternalOpen] = useState(defaultOpen);

  if (embedded) {
    return <div className="inspector-controls p-4 space-y-4 sm:space-y-3.5">{children}</div>;
  }

  const open = isOpen !== undefined ? isOpen : internalOpen;

  const handleToggle = () => {
    if (onToggle) {
      onToggle();
    } else {
      setInternalOpen((prev) => !prev);
    }
  };

  return (
    <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="w-full min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer hover:bg-[color:var(--bg-elevated)]/40"
        style={{
          color: 'var(--text-primary)',
          backgroundColor: open ? 'var(--bg-elevated)' : 'transparent',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold tracking-wide truncate">{title}</span>
          {statusHint && (
            <span
              className="text-[11px] font-medium shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              · {statusHint}
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        )}
      </button>
      {open && (
        <div className="inspector-controls px-4 pb-4 pt-2 space-y-4 sm:space-y-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

export const ORDERED_ALGORITHMS: DitherAlgorithmId[] = [
  'bayer-2x2',
  'bayer-4x4',
  'bayer-8x8',
  'halftone',
  'scanline-h',
  'scanline-v',
];

export const DIFFUSION_ALGORITHMS: DitherAlgorithmId[] = [
  'floyd-steinberg',
  'atkinson',
  'sierra-lite',
  'ostromoukhov',
];
