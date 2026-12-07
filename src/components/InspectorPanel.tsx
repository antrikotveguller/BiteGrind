import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Brush,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Palette,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeCroppedBaseDimensions,
  hasActiveAdjustments,
  hasActiveCropShape,
  hasActiveCutout,
  hasActiveResize,
} from '../engine/modules';
import { useI18n } from '../i18n';
import { PipelineConfig } from '../types/media';
import { CropSection, ResizeCanvasSection } from './inspector/CropAndResizeSections';
import { AdjustmentsSection, CutoutSection } from './inspector/CutoutAndAdjustmentsSections';
import { FloatingToolWindow } from './inspector/FloatingToolWindow';
import {
  DockToolId,
  InspectorEmbeddedProvider,
  InspectorPanelProps,
} from './inspector/InspectorShared';
import { ExportSection } from './inspector/OutputSections';
import { MediaSourceSection, PresetsSection } from './inspector/PresetsAndSourceSections';
import {
  DitherEngineSection,
  MaskingSection,
  PaletteSystemSection,
  PostFxSection,
  PreProcessSection,
  WeightMapSection,
} from './inspector/ProcessingSections';

export type { DockToolId } from './inspector/InspectorShared';

const FLOATING_MEDIA_QUERY = '(min-width: 768px) and (min-height: 501px)';
const LANDSCAPE_SIDE_DRAWER_QUERY = '(max-height: 500px) and (min-width: 560px)';

interface DockItemSpec {
  id: DockToolId;
  Icon: typeof ImageIcon;
}

const SOURCE_TRANSFORM_ITEMS: DockItemSpec[] = [
  { id: 'mediaSource', Icon: ImageIcon },
  { id: 'resize', Icon: Maximize2 },
];

const CROP_SHAPE_ITEMS: DockItemSpec[] = [{ id: 'crop', Icon: Crop }];

const CUTOUT_ITEMS: DockItemSpec[] = [{ id: 'cutout', Icon: Scissors }];

const COLOR_TONE_ITEMS: DockItemSpec[] = [{ id: 'adjustments', Icon: SlidersHorizontal }];

const DITHER_RETRO_ITEMS: DockItemSpec[] = [
  { id: 'presets', Icon: Bookmark },
  { id: 'ditherEngine', Icon: Grid3X3 },
  { id: 'paletteSystem', Icon: Palette },
];

const MASK_FX_ITEMS: DockItemSpec[] = [
  { id: 'masking', Icon: Brush },
  { id: 'weightMap', Icon: Layers },
  { id: 'postFx', Icon: Sparkles },
];

export function InspectorPanel(props: InspectorPanelProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const presetInputRef = useRef<HTMLInputElement>(null);
  const weightInputRef = useRef<HTMLInputElement>(null);
  const dockScrollRef = useRef<HTMLDivElement>(null);

  const [internalActiveTool, setInternalActiveTool] = useState<DockToolId | null>(null);
  const [internalMinimized, setInternalMinimized] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLDivElement | null>(null);
  const [scrollState, setScrollState] = useState({ left: false, right: false });
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? !window.matchMedia(FLOATING_MEDIA_QUERY).matches : false
  );
  const [isLandscapeSideDrawer, setIsLandscapeSideDrawer] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(LANDSCAPE_SIDE_DRAWER_QUERY).matches : false
  );

  const activeTool =
    props.activeTool !== undefined ? props.activeTool : internalActiveTool;
  const minimized =
    props.minimized !== undefined ? props.minimized : internalMinimized;

  const setActiveTool = useCallback(
    (next: DockToolId | null) => {
      if (props.onActiveToolChange) {
        props.onActiveToolChange(next);
      } else {
        setInternalActiveTool(next);
      }
    },
    [props.onActiveToolChange]
  );

  const setMinimized = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(minimized) : updater;
      if (props.onMinimizedChange) {
        props.onMinimizedChange(next);
      } else {
        setInternalMinimized(next);
      }
    },
    [minimized, props.onMinimizedChange]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mqFloating = window.matchMedia(FLOATING_MEDIA_QUERY);
    const mqLandscapeSide = window.matchMedia(LANDSCAPE_SIDE_DRAWER_QUERY);
    const syncViewportMode = () => {
      setIsMobileViewport(!mqFloating.matches);
      setIsLandscapeSideDrawer(mqLandscapeSide.matches);
    };
    syncViewportMode();
    mqFloating.addEventListener('change', syncViewportMode);
    mqLandscapeSide.addEventListener('change', syncViewportMode);
    return () => {
      mqFloating.removeEventListener('change', syncViewportMode);
      mqLandscapeSide.removeEventListener('change', syncViewportMode);
    };
  }, []);

  useLayoutEffect(() => {
    setPortalTarget(props.workspaceBoundsRef.current);
  }, [props.workspaceBoundsRef]);

  const syncDockScroll = useCallback(() => {
    const el = dockScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setScrollState({
      left: el.scrollLeft > 4,
      right: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    syncDockScroll();
    const el = dockScrollRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncDockScroll);
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }
    window.addEventListener('resize', syncDockScroll);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncDockScroll);
    };
  }, [syncDockScroll, t]);

  const scrollDockBy = (delta: number) => {
    const el = dockScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleDockClick = (id: DockToolId) => {
    if (activeTool === id) {
      setMinimized((prev) => !prev);
    } else {
      setActiveTool(id);
      setMinimized(false);
    }
  };

  const croppedDims = props.media
    ? computeCroppedBaseDimensions(props.media.width, props.media.height, props.crop)
    : null;
  const cropPixelW = croppedDims ? croppedDims.cw : 0;
  const cropPixelH = croppedDims ? croppedDims.ch : 0;

  const updateFx = (patch: Partial<PipelineConfig['postFx']>) => {
    props.onConfigChange((prev) => ({
      ...prev,
      postFx: { ...prev.postFx, ...patch },
    }));
  };

  const updateWeight = (patch: Partial<PipelineConfig['weightMap']>) => {
    props.onConfigChange((prev) => ({
      ...prev,
      weightMap: { ...prev.weightMap, ...patch },
    }));
  };

  const resizeBaseW = cropPixelW || 1;
  const resizeBaseH = cropPixelH || 1;

  const activeFlags: Record<DockToolId, boolean> = {
    mediaSource: Boolean(props.media),
    crop:
      props.crop.x > 0.001 ||
      props.crop.y > 0.001 ||
      props.crop.width < 0.999 ||
      props.crop.height < 0.999 ||
      hasActiveCropShape(props.cropShape),
    cutout: hasActiveCutout(props.cutout),
    resize: hasActiveResize(props.resize, resizeBaseW, resizeBaseH),
    adjustments: hasActiveAdjustments(props.adjustments),
    presets: props.activePresetId !== null,
    ditherEngine:
      props.config.ditherAlgorithm !== 'none' ||
      props.config.pixelScale > 1 ||
      props.config.brightness !== 0 ||
      props.config.contrast !== 0 ||
      props.config.grayscale,
    paletteSystem: props.config.paletteId !== 'none',
    masking: props.maskConfig.enabled,
    weightMap: props.config.weightMap.enabled,
    postFx: props.config.postFx.enabled,
    export: false,
  };

  const getActiveIcon = (id: DockToolId) => {
    const all = [
      ...SOURCE_TRANSFORM_ITEMS,
      ...CROP_SHAPE_ITEMS,
      ...CUTOUT_ITEMS,
      ...COLOR_TONE_ITEMS,
      ...DITHER_RETRO_ITEMS,
      ...MASK_FX_ITEMS,
      { id: 'export' as const, Icon: Download },
    ];
    const match = all.find((item) => item.id === id);
    if (!match) return null;
    const IconComp = match.Icon;
    return <IconComp className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />;
  };

  const getToolResetHandler = (id: DockToolId): (() => void) | undefined => {
    switch (id) {
      case 'crop':
        return props.onResetCrop;
      case 'cutout':
        return props.onResetCutout;
      case 'resize':
        return props.onResetResize;
      case 'adjustments':
        return props.onResetAdjustments;
      case 'ditherEngine':
        return () => {
          props.onResetDither();
          props.onResetPreProcess();
        };
      case 'paletteSystem':
        return () => props.onSelectPalettePreset('none');
      case 'masking':
        return () => {
          props.onClearMask();
          props.onMaskConfigChange((prev) => ({ ...prev, enabled: false, inverted: false }));
        };
      case 'weightMap':
        return () => {
          props.onClearWeightMap();
          props.onConfigChange((prev) => ({
            ...prev,
            weightMap: { ...prev.weightMap, enabled: false, invert: false },
          }));
        };
      case 'postFx':
        return props.onResetPostFx;
      default:
        return undefined;
    }
  };

  const renderDockTile = ({ id, Icon }: DockItemSpec) => {
    const isCurrent = activeTool === id;
    const isOpen = isCurrent && !minimized;
    const isMin = isCurrent && minimized;
    const isEffectActive = activeFlags[id];
    const fullTitle = t.inspector.sections[id];
    const shortLabel = t.inspector.dock[id];

    return (
      <button
        key={id}
        type="button"
        onClick={() => handleDockClick(id)}
        title={fullTitle}
        aria-pressed={isOpen}
        className="relative whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2.5 py-1 coarse:py-1.5 min-h-[30px] coarse:min-h-[44px] text-[11px] font-medium rounded-md border transition-all duration-150 cursor-pointer hover:text-[color:var(--text-primary)]"
        style={{
          backgroundColor: isOpen
            ? 'var(--accent-soft)'
            : isMin
              ? 'var(--bg-elevated)'
              : 'transparent',
          borderColor: isOpen
            ? 'var(--accent)'
            : isMin
              ? 'var(--border-strong)'
              : 'transparent',
          color: isOpen || isEffectActive ? 'var(--text-primary)' : 'var(--text-secondary)',
        }}
      >
        <Icon
          className="w-3.5 h-3.5 shrink-0 transition-colors"
          style={{
            color: isOpen || isEffectActive ? 'var(--accent)' : 'currentColor',
          }}
        />
        <span>{shortLabel}</span>
        {(isOpen || isMin) && (
          <span
            aria-hidden="true"
            className="absolute left-2 right-2 -bottom-px h-[2px] rounded-full"
            style={{
              backgroundColor: 'var(--accent)',
              opacity: isOpen ? 1 : 0.65,
            }}
          />
        )}
      </button>
    );
  };

  const renderCluster = (groupTitle: string, items: DockItemSpec[]) => (
    <div
      role="group"
      aria-label={groupTitle}
      className="landscape-compact-cluster flex flex-col gap-0.5 px-1.5 pt-1 pb-1 rounded-lg border shrink-0"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <span
        className="px-1 text-[9px] font-semibold uppercase tracking-wider leading-none whitespace-nowrap"
        style={{ color: 'var(--text-muted)' }}
      >
        {groupTitle}
      </span>
      <div className="flex items-center gap-0.5">{items.map(renderDockTile)}</div>
    </div>
  );

  const renderExportTile = () => {
    const isCurrent = activeTool === 'export';
    const isOpen = isCurrent && !minimized;
    const isMin = isCurrent && minimized;

    return (
      <div
        role="group"
        aria-label={t.inspector.dock.groups.exportLabel}
        className="landscape-compact-cluster flex flex-col gap-0.5 px-1.5 pt-1 pb-1 rounded-lg border shrink-0"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: isOpen || isMin ? 'var(--accent)' : 'var(--border-strong)',
        }}
      >
        <span
          className="px-1 text-[9px] font-semibold uppercase tracking-wider leading-none whitespace-nowrap"
          style={{ color: isOpen ? 'var(--accent)' : 'var(--text-muted)' }}
        >
          {t.inspector.dock.groups.exportLabel}
        </span>
        <button
          type="button"
          onClick={() => handleDockClick('export')}
          title={t.inspector.sections.export}
          aria-pressed={isOpen}
          className="relative whitespace-nowrap shrink-0 flex items-center gap-1.5 px-3 py-1 coarse:py-1.5 min-h-[30px] coarse:min-h-[44px] text-[11px] font-semibold rounded-md border transition-all duration-150 cursor-pointer hover:border-[color:var(--accent)]"
          style={{
            backgroundColor: isOpen ? 'var(--accent)' : 'var(--bg-elevated)',
            borderColor: isOpen || isMin ? 'var(--accent)' : 'var(--border-subtle)',
            color: isOpen ? 'var(--accent-fg)' : 'var(--text-primary)',
          }}
        >
          <Download
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: isOpen ? 'var(--accent-fg)' : 'var(--accent)' }}
          />
          <span>{t.inspector.dock.export}</span>
        </button>
      </div>
    );
  };

  const renderActiveToolContent = (toolId: DockToolId) => {
    switch (toolId) {
      case 'mediaSource':
        return (
          <MediaSourceSection
            media={props.media}
            selectedSampleScene={props.selectedSampleScene}
            cropPixelW={cropPixelW}
            cropPixelH={cropPixelH}
            onSelectSampleScene={props.onSelectSampleScene}
            onOpenMediaUpload={() => fileInputRef.current?.click()}
            onUnloadMedia={props.onUnloadMedia}
          />
        );
      case 'crop':
        return (
          <CropSection
            crop={props.crop}
            cropPreset={props.cropPreset}
            cropShape={props.cropShape}
            showCropOverlay={props.showCropOverlay}
            previewCropped={props.config.previewCropped}
            onToggleCropOverlay={props.onToggleCropOverlay}
            onTogglePreviewCropped={(next) =>
              props.onConfigChange((prev) => ({ ...prev, previewCropped: next }))
            }
            onCropChange={props.onCropChange}
            onCropPresetChange={props.onCropPresetChange}
            onCropShapeChange={props.onCropShapeChange}
            onResetCrop={props.onResetCrop}
          />
        );
      case 'cutout':
        return (
          <CutoutSection
            media={props.media}
            cutout={props.cutout}
            isCutoutBrushActive={props.isCutoutBrushActive}
            isCutoutPickerActive={props.isCutoutPickerActive}
            onCutoutChange={props.onCutoutChange}
            onToggleCutoutBrush={props.onToggleCutoutBrush}
            onToggleCutoutPicker={props.onToggleCutoutPicker}
            onInvertCutoutMask={props.onInvertCutoutMask}
            onClearCutoutMask={props.onClearCutoutMask}
            onResetCutout={props.onResetCutout}
          />
        );
      case 'resize':
        return (
          <ResizeCanvasSection
            media={props.media}
            crop={props.crop}
            resize={props.resize}
            onResizeChange={props.onResizeChange}
            onResetResize={props.onResetResize}
          />
        );
      case 'adjustments':
        return (
          <AdjustmentsSection
            adjustments={props.adjustments}
            onAdjustmentsChange={props.onAdjustmentsChange}
            onResetAdjustments={props.onResetAdjustments}
          />
        );
      case 'presets':
        return (
          <PresetsSection
            allPresets={props.allPresets}
            activePresetId={props.activePresetId}
            presetFeedback={props.presetFeedback}
            onDismissPresetFeedback={props.onDismissPresetFeedback}
            onApplyPreset={props.onApplyPreset}
            onSaveNewPreset={props.onSaveNewPreset}
            onOverwritePreset={props.onOverwritePreset}
            onRenamePreset={props.onRenamePreset}
            onDeletePreset={props.onDeletePreset}
            onExportPresetJson={props.onExportPresetJson}
            onOpenPresetImport={() => presetInputRef.current?.click()}
          />
        );
      case 'ditherEngine':
        return (
          <div>
            <DitherEngineSection
              config={props.config}
              activeBackend={props.activeBackend}
              isDiffusionActive={props.isDiffusionActive}
              onConfigChange={props.onConfigChange}
              onResetDither={props.onResetDither}
            />
            <div
              className="mx-4 pt-3 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="text-[11px] font-semibold tracking-wide"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.inspector.sections.preProcess}
              </span>
            </div>
            <PreProcessSection
              config={props.config}
              onConfigChange={props.onConfigChange}
              onResetPreProcess={props.onResetPreProcess}
            />
          </div>
        );
      case 'paletteSystem':
        return (
          <PaletteSystemSection
            media={props.media}
            config={props.config}
            selectedPaletteIndex={props.selectedPaletteIndex}
            isEyedropperActive={props.isEyedropperActive}
            onConfigChange={props.onConfigChange}
            onSelectPalettePreset={props.onSelectPalettePreset}
            onExtractPalette={props.onExtractPalette}
            onSelectPaletteIndex={props.onSelectPaletteIndex}
            onToggleEyedropper={props.onToggleEyedropper}
            onUpdatePaletteColor={props.onUpdatePaletteColor}
            onAddPaletteColor={props.onAddPaletteColor}
            onRemovePaletteColor={props.onRemovePaletteColor}
            onMovePaletteColor={props.onMovePaletteColor}
            onGeneratePaletteShade={props.onGeneratePaletteShade}
            onCopyPaletteToCustom={props.onCopyPaletteToCustom}
          />
        );
      case 'masking':
        return (
          <MaskingSection
            media={props.media}
            maskConfig={props.maskConfig}
            isMaskBrushActive={props.isMaskBrushActive}
            onToggleMaskBrush={props.onToggleMaskBrush}
            onMaskConfigChange={props.onMaskConfigChange}
            onInvertMaskBuffer={props.onInvertMaskBuffer}
            onClearMask={props.onClearMask}
          />
        );
      case 'weightMap':
        return (
          <WeightMapSection
            customWeightMapName={props.customWeightMapName}
            weightMap={props.config.weightMap}
            onUpdateWeight={updateWeight}
            onOpenWeightMapUpload={() => weightInputRef.current?.click()}
            onClearWeightMap={props.onClearWeightMap}
          />
        );
      case 'postFx':
        return (
          <PostFxSection
            postFx={props.config.postFx}
            onUpdateFx={updateFx}
            onResetPostFx={props.onResetPostFx}
          />
        );
      case 'export':
        return (
          <ExportSection
            media={props.media}
            cropPixelW={cropPixelW}
            cropPixelH={cropPixelH}
            resize={props.resize}
            exportFormat={props.exportFormat}
            exportScale={props.exportScale}
            exportFilename={props.exportFilename}
            isExporting={props.isExporting}
            onExportFormatChange={props.onExportFormatChange}
            onExportScaleChange={props.onExportScaleChange}
            onExportFilenameChange={props.onExportFilenameChange}
            onExportImageOrFrame={props.onExportImageOrFrame}
          />
        );
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          props.onSelectFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={presetInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onImportPresetFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={weightInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onLoadWeightMapFile(f);
          e.target.value = '';
        }}
      />

      {/* Desktop: Portal Floating Tool Window into the Workspace Canvas Bounds */}
      {!isMobileViewport &&
        activeTool !== null &&
        portalTarget &&
        createPortal(
          <FloatingToolWindow
            title={t.inspector.sections[activeTool]}
            statusHint={
              activeFlags[activeTool] ? t.inspector.actions.activeIndicator : undefined
            }
            icon={getActiveIcon(activeTool)}
            boundsRef={props.workspaceBoundsRef}
            minimized={minimized}
            onResetTool={getToolResetHandler(activeTool)}
            resetToolTitle={t.inspector.floating.resetTool}
            onMinimize={() => setMinimized(true)}
            onClose={() => {
              setActiveTool(null);
              setMinimized(false);
            }}
          >
            {renderActiveToolContent(activeTool)}
          </FloatingToolWindow>,
          portalTarget
        )}

      {/* Short Landscape Mobile: Non-overlapping Right Side Drawer inside Workspace Bounds */}
      {isMobileViewport &&
        isLandscapeSideDrawer &&
        activeTool !== null &&
        !minimized &&
        portalTarget &&
        createPortal(
          <aside
            role="region"
            aria-label={t.inspector.sections[activeTool]}
            className="shrink-0 w-[min(42vw,320px)] h-full border-l flex flex-col min-h-0 overflow-hidden select-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div
              className="min-h-10 coarse:min-h-[48px] py-0.5 shrink-0 px-2 flex items-center justify-between gap-2 border-b min-w-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {getActiveIcon(activeTool)}
                </span>
                <span
                  className="text-xs font-semibold tracking-wide truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.inspector.sections[activeTool]}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {getToolResetHandler(activeTool) && (
                  <button
                    type="button"
                    onClick={getToolResetHandler(activeTool)}
                    title={t.inspector.floating.resetTool}
                    aria-label={t.inspector.floating.resetTool}
                    className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  title={t.inspector.floating.minimize}
                  aria-label={t.inspector.floating.minimize}
                  className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool(null);
                    setMinimized(false);
                  }}
                  title={t.inspector.floating.close}
                  aria-label={t.inspector.floating.close}
                  className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden select-text">
              <InspectorEmbeddedProvider value={true}>
                {renderActiveToolContent(activeTool)}
              </InspectorEmbeddedProvider>
            </div>
          </aside>,
          portalTarget
        )}

      {/* Portrait / Narrow Mobile: Non-overlapping Collapsible Bottom Tool Sheet */}
      {isMobileViewport && !isLandscapeSideDrawer && activeTool !== null && !minimized && (
        <section
          role="region"
          aria-label={t.inspector.sections[activeTool]}
          className="mobile-tool-sheet shrink-0 w-full max-w-full border-t flex flex-col min-h-0 overflow-hidden select-none safe-area-x"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div
            className="min-h-10 coarse:min-h-[48px] py-0.5 shrink-0 px-3 flex items-center justify-between gap-2 border-b min-w-0"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {getActiveIcon(activeTool)}
              </span>
              <span
                className="text-xs font-semibold tracking-wide truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.inspector.sections[activeTool]}
              </span>
              {activeFlags[activeTool] && (
                <span
                  className="text-[11px] font-medium shrink-0"
                  style={{ color: 'var(--accent)' }}
                >
                  · {t.inspector.actions.activeIndicator}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {getToolResetHandler(activeTool) && (
                <button
                  type="button"
                  onClick={getToolResetHandler(activeTool)}
                  title={t.inspector.floating.resetTool}
                  aria-label={t.inspector.floating.resetTool}
                  className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title={t.inspector.floating.minimize}
                aria-label={t.inspector.floating.minimize}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTool(null);
                  setMinimized(false);
                }}
                title={t.inspector.floating.close}
                aria-label={t.inspector.floating.close}
                className="min-w-[30px] min-h-[30px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden select-text">
            <InspectorEmbeddedProvider value={true}>
              {renderActiveToolContent(activeTool)}
            </InspectorEmbeddedProvider>
          </div>
        </section>
      )}

      {/* Studio Bottom Tool Dock */}
      <nav
        role="toolbar"
        aria-label={t.inspector.dock.ariaLabel}
        className="relative shrink-0 border-t select-none safe-area-x"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Left Scroll Fade & Nudge Affordance */}
        {scrollState.left && (
          <div
            className="absolute left-0 top-0 bottom-0 z-10 flex items-center pl-1.5 pr-4 pointer-events-none"
            style={{
              background: 'linear-gradient(to right, var(--bg-panel) 55%, transparent)',
            }}
          >
            <button
              type="button"
              onClick={() => scrollDockBy(-200)}
              aria-label={t.inspector.dock.scrollLeft}
              className="pointer-events-auto min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1 coarse:p-2 rounded-md border shadow-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Right Scroll Fade & Nudge Affordance */}
        {scrollState.right && (
          <div
            className="absolute right-0 top-0 bottom-0 z-10 flex items-center pr-1.5 pl-4 pointer-events-none"
            style={{
              background: 'linear-gradient(to left, var(--bg-panel) 55%, transparent)',
            }}
          >
            <button
              type="button"
              onClick={() => scrollDockBy(200)}
              aria-label={t.inspector.dock.scrollRight}
              className="pointer-events-auto min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1 coarse:p-2 rounded-md border shadow-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Scrollable 7-Group Segmented Dock */}
        <div
          ref={dockScrollRef}
          onScroll={syncDockScroll}
          className="landscape-compact-dock-scroll studio-dock-scroll overflow-x-auto px-3 py-1"
        >
          <div className="flex items-center justify-between gap-2 min-w-max">
            <div className="flex items-center gap-1.5 mx-auto">
              {renderCluster(t.inspector.dock.groups.sourceTransform, SOURCE_TRANSFORM_ITEMS)}
              {renderCluster(t.inspector.dock.groups.cropShape, CROP_SHAPE_ITEMS)}
              {renderCluster(t.inspector.dock.groups.cutout, CUTOUT_ITEMS)}
              {renderCluster(t.inspector.dock.groups.colorTone, COLOR_TONE_ITEMS)}
              {renderCluster(t.inspector.dock.groups.ditherRetro, DITHER_RETRO_ITEMS)}
              {renderCluster(t.inspector.dock.groups.maskFx, MASK_FX_ITEMS)}
            </div>

            <div
              className="pl-2 border-l shrink-0"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {renderExportTile()}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
