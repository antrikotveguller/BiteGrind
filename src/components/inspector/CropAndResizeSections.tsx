import { useState } from 'react';
import { ChevronDown, ChevronRight, Lock, RotateCcw, RotateCw, Unlock } from 'lucide-react';
import { computeCroppedBaseDimensions, computeResizeDimensions } from '../../engine/modules';
import { clampResizeDimensionsToMax } from '../../engine/modules/resizeModule';
import { useI18n } from '../../i18n';
import {
  CropPresetId,
  CropRect,
  CropShapeConfig,
  CropShapeType,
  LoadedMedia,
  ResizeCanvasConfig,
} from '../../types/media';
import { CollapsibleSection } from './InspectorShared';

interface CropSectionProps {
  crop: CropRect;
  cropPreset: CropPresetId;
  cropShape: CropShapeConfig;
  showCropOverlay: boolean;
  previewCropped: boolean;
  onToggleCropOverlay: () => void;
  onTogglePreviewCropped: (next: boolean) => void;
  onCropChange: (next: CropRect) => void;
  onCropPresetChange: (preset: CropPresetId) => void;
  onCropShapeChange: (updater: (prev: CropShapeConfig) => CropShapeConfig) => void;
  onResetCrop: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

const CROP_PRESET_LIST: CropPresetId[] = [
  'free',
  'original',
  '1:1',
  '4:3',
  '16:9',
  '9:16',
  '4:5',
];

const CROP_SHAPE_LIST: CropShapeType[] = [
  'rectangle',
  'rounded',
  'circle',
  'polygon',
  'star',
];

export function CropSection({
  crop,
  cropPreset,
  cropShape,
  showCropOverlay,
  previewCropped,
  onToggleCropOverlay,
  onTogglePreviewCropped,
  onCropChange,
  onCropPresetChange,
  onCropShapeChange,
  onResetCrop,
  isOpen,
  onToggle,
  statusHint,
}: CropSectionProps) {
  const { t } = useI18n();
  const [showCoordinates, setShowCoordinates] = useState(false);

  const updateCropPercent = (key: keyof CropRect, pctValue: number) => {
    if (!Number.isFinite(pctValue)) return;
    const val = Math.max(0, Math.min(100, pctValue)) / 100;
    const minSize = 0.05;
    if (key === 'x') {
      const nx = Math.min(1 - minSize, val);
      onCropChange({ ...crop, x: nx, width: Math.min(crop.width, 1 - nx) });
    } else if (key === 'y') {
      const ny = Math.min(1 - minSize, val);
      onCropChange({ ...crop, y: ny, height: Math.min(crop.height, 1 - ny) });
    } else if (key === 'width') {
      const nw = Math.max(minSize, Math.min(1 - crop.x, val));
      onCropChange({ ...crop, width: nw });
    } else if (key === 'height') {
      const nh = Math.max(minSize, Math.min(1 - crop.y, val));
      onCropChange({ ...crop, height: nh });
    }
  };

  return (
    <CollapsibleSection
      title={t.inspector.sections.crop}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <div className="space-y-2">
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.toggleOverlay}</span>
          <input
            type="checkbox"
            checked={showCropOverlay}
            onChange={onToggleCropOverlay}
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.previewCropped}</span>
          <input
            type="checkbox"
            checked={previewCropped}
            onChange={(e) => onTogglePreviewCropped(e.target.checked)}
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>
      </div>

      {/* Aspect Ratio Presets */}
      <div className="space-y-1.5">
        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.crop.aspectLabel}
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
          {CROP_PRESET_LIST.map((preset) => {
            const active = cropPreset === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onCropPresetChange(preset)}
                className="py-1 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.inspector.crop.presets[preset]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact Coordinates Progressive Disclosure */}
      <div className="pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setShowCoordinates((prev) => !prev)}
          aria-expanded={showCoordinates}
          className="w-full flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer hover:text-[color:var(--text-primary)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="truncate">{t.inspector.crop.coordinatesToggle}</span>
          <span className="flex items-center gap-1.5 shrink-0 font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            <span>
              {Math.round(crop.width * 100)}×{Math.round(crop.height * 100)}%
            </span>
            {showCoordinates ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>
        </button>

        {showCoordinates && (
          <div className="grid grid-cols-2 gap-2 pt-2">
            {(
              [
                ['x', t.inspector.crop.xLabel],
                ['y', t.inspector.crop.yLabel],
                ['width', t.inspector.crop.wLabel],
                ['height', t.inspector.crop.hLabel],
              ] as [keyof CropRect, string][]
            ).map(([field, label]) => (
              <label key={field} className="block min-w-0 space-y-1">
                <span className="block text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {label}
                </span>
                <input
                  type="number"
                  min={field === 'width' || field === 'height' ? 5 : 0}
                  max={100}
                  step={1}
                  value={Math.round(crop[field] * 100)}
                  onChange={(e) => updateCropPercent(field, Number(e.target.value))}
                  className="w-full min-w-0 px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Shape Mask Selector */}
      <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.crop.shapeLabel}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
          {CROP_SHAPE_LIST.map((shape) => {
            const active = cropShape.shape === shape;
            return (
              <button
                key={shape}
                type="button"
                onClick={() => onCropShapeChange((prev) => ({ ...prev, shape }))}
                className="py-1 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.inspector.crop.shapes[shape]}
              </button>
            );
          })}
        </div>

        {cropShape.shape === 'rounded' && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.cornerRadius}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {cropShape.cornerRadius}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={cropShape.cornerRadius}
              onChange={(e) =>
                onCropShapeChange((prev) => ({ ...prev, cornerRadius: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {(cropShape.shape === 'polygon' || cropShape.shape === 'star') && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.polygonSides}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {cropShape.polygonSides}
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={12}
              step={1}
              value={cropShape.polygonSides}
              onChange={(e) =>
                onCropShapeChange((prev) => ({ ...prev, polygonSides: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {cropShape.shape === 'star' && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.starInnerRatio}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {Math.round(cropShape.starInnerRatio * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.85}
              step={0.01}
              value={cropShape.starInnerRatio}
              onChange={(e) =>
                onCropShapeChange((prev) => ({ ...prev, starInnerRatio: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.crop.shapeFeather}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {cropShape.feather} px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={48}
            step={1}
            value={cropShape.feather}
            onChange={(e) =>
              onCropShapeChange((prev) => ({ ...prev, feather: Number(e.target.value) }))
            }
            className="w-full studio-range"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onResetCrop}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.crop.resetCrop}</span>
      </button>
    </CollapsibleSection>
  );
}

interface ResizeCanvasSectionProps {
  media: LoadedMedia | null;
  crop: CropRect;
  resize: ResizeCanvasConfig;
  onResizeChange: (updater: (prev: ResizeCanvasConfig) => ResizeCanvasConfig) => void;
  onResetResize: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function ResizeCanvasSection({
  media,
  crop,
  resize,
  onResizeChange,
  onResetResize,
  isOpen,
  onToggle,
  statusHint,
}: ResizeCanvasSectionProps) {
  const { t } = useI18n();
  const [showTransform, setShowTransform] = useState(
    () => resize.rotationDeg !== 0 || resize.flipH || resize.flipV
  );
  const [showFrame, setShowFrame] = useState(
    () => resize.paddingPx > 0 || resize.borderWidth > 0
  );

  const croppedDims = media ? computeCroppedBaseDimensions(media.width, media.height, crop) : null;
  const baseW = croppedDims ? croppedDims.cw : 100;
  const baseH = croppedDims ? croppedDims.ch : 100;

  const currentDims = computeResizeDimensions(baseW, baseH, resize);
  const shownW = resize.enabled && resize.width > 0 ? resize.width : currentDims.contentW;
  const shownH = resize.enabled && resize.height > 0 ? resize.height : currentDims.contentH;

  const updateDimension = (axis: 'width' | 'height', rawVal: number) => {
    if (!Number.isFinite(rawVal)) return;
    const requested = Math.max(1, Math.round(rawVal));
    onResizeChange((prev) => {
      const aspect = baseW / Math.max(1, baseH);
      const requestedWidth = axis === 'width'
        ? requested
        : prev.lockAspect
          ? Math.round(requested * aspect)
          : prev.width > 0 ? prev.width : baseW;
      const requestedHeight = axis === 'height'
        ? requested
        : prev.lockAspect
          ? Math.round(requested / aspect)
          : prev.height > 0 ? prev.height : baseH;
      const dims = clampResizeDimensionsToMax(
        requestedWidth,
        requestedHeight,
        prev.lockAspect
      );
      const pct = Math.max(
        10,
        Math.min(400, Math.round(((axis === 'width' ? dims.width / baseW : dims.height / baseH) * 100)))
      );
      return {
        ...prev,
        enabled: true,
        width: dims.width,
        height: dims.height,
        scalePercent: pct,
      };
    });
  };

  const applyScalePercent = (pct: number) => {
    const safePct = Math.max(10, Math.min(400, Math.round(pct)));
    const dims = clampResizeDimensionsToMax(
      (baseW * safePct) / 100,
      (baseH * safePct) / 100,
      true
    );
    onResizeChange((prev) => ({
      ...prev,
      enabled: true,
      scalePercent: safePct,
      width: dims.width,
      height: dims.height,
    }));
  };

  const rotateBy = (delta: number) => {
    onResizeChange((prev) => {
      let next = ((prev.rotationDeg + delta + 180) % 360) - 180;
      if (next <= -180) next += 360;
      return { ...prev, enabled: true, rotationDeg: next };
    });
  };

  return (
    <CollapsibleSection
      title={t.inspector.sections.resize}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
        <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.resize.enableLabel}</span>
        <input
          type="checkbox"
          checked={resize.enabled}
          onChange={(e) =>
            onResizeChange((prev) => {
              const enabled = e.target.checked;
              if (!enabled) {
                return { ...prev, enabled: false };
              }
              const dims = clampResizeDimensionsToMax(
                prev.width > 0 ? prev.width : (baseW * prev.scalePercent) / 100,
                prev.height > 0 ? prev.height : (baseH * prev.scalePercent) / 100,
                prev.lockAspect
              );
              return {
                ...prev,
                enabled: true,
                width: dims.width,
                height: dims.height,
              };
            })
          }
          className="accent-[var(--accent)] cursor-pointer"
        />
      </label>

      {/* Width / Height + Aspect Lock */}
      <div className="flex items-end gap-1.5 min-w-0">
        <label className="flex-1 min-w-0 block space-y-1">
          <span className="block text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.resize.widthLabel}
          </span>
          <input
            type="number"
            min={1}
            max={4096}
            value={shownW}
            onChange={(e) => updateDimension('width', Number(e.target.value))}
            className="w-full min-w-0 px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>

        <button
          type="button"
          onClick={() => onResizeChange((prev) => ({ ...prev, lockAspect: !prev.lockAspect }))}
          title={t.inspector.resize.lockAspect}
          aria-pressed={resize.lockAspect}
          className="p-1.5 rounded border transition-colors cursor-pointer shrink-0"
          style={{
            backgroundColor: resize.lockAspect ? 'var(--accent-soft)' : 'var(--bg-canvas)',
            borderColor: resize.lockAspect ? 'var(--accent)' : 'var(--border-subtle)',
            color: resize.lockAspect ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >
          {resize.lockAspect ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>

        <label className="flex-1 min-w-0 block space-y-1">
          <span className="block text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.resize.heightLabel}
          </span>
          <input
            type="number"
            min={1}
            max={4096}
            value={shownH}
            onChange={(e) => updateDimension('height', Number(e.target.value))}
            className="w-full min-w-0 px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>
      </div>

      {/* Percentage Scale */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px]">
          <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.resize.scaleLabel}</span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            {resize.scalePercent}%
          </span>
        </div>
        <input
          type="range"
          min={10}
          max={400}
          step={1}
          value={resize.scalePercent}
          onChange={(e) => applyScalePercent(Number(e.target.value))}
          className="w-full studio-range"
        />
      </div>

      {/* Resampling Mode */}
      <div className="space-y-1">
        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.resize.resampleLabel}
        </span>
        <div className="grid grid-cols-2 gap-1">
          {(['smooth', 'nearest'] as const).map((mode) => {
            const active = resize.resample === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onResizeChange((prev) => ({ ...prev, enabled: true, resample: mode }))}
                className="py-1 px-2 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.inspector.resize.resampleModes[mode]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rotate & Flip Progressive Disclosure */}
      <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setShowTransform((prev) => !prev)}
          aria-expanded={showTransform}
          className="w-full flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer hover:text-[color:var(--text-primary)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="truncate">{t.inspector.resize.transformGroup}</span>
          <span
            className="flex items-center gap-1.5 shrink-0 font-mono-tabular"
            style={{
              color:
                resize.rotationDeg !== 0 || resize.flipH || resize.flipV
                  ? 'var(--accent)'
                  : 'var(--text-muted)',
            }}
          >
            {resize.rotationDeg !== 0 && <span>{resize.rotationDeg}°</span>}
            {showTransform ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>
        </button>

        {showTransform && (
          <div className="space-y-2 pt-2">
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => rotateBy(-90)}
                className="flex items-center justify-center gap-1 py-1 text-[11px] rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="w-3 h-3" />
                <span>-90°</span>
              </button>
              <button
                type="button"
                onClick={() => rotateBy(90)}
                className="flex items-center justify-center gap-1 py-1 text-[11px] rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCw className="w-3 h-3" />
                <span>+90°</span>
              </button>
              <button
                type="button"
                onClick={() => rotateBy(180)}
                className="py-1 text-[11px] rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                180°
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t.inspector.resize.rotationLabel}
                </span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {resize.rotationDeg}°
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={resize.rotationDeg}
                onChange={(e) =>
                  onResizeChange((prev) => ({
                    ...prev,
                    enabled: true,
                    rotationDeg: Number(e.target.value),
                  }))
                }
                className="w-full studio-range"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onResizeChange((prev) => ({ ...prev, enabled: true, flipH: !prev.flipH }))
                }
                className="py-1 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap truncate cursor-pointer"
                style={{
                  backgroundColor: resize.flipH ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: resize.flipH ? 'var(--accent)' : 'var(--border-subtle)',
                  color: resize.flipH ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.inspector.resize.flipH}
              </button>
              <button
                type="button"
                onClick={() =>
                  onResizeChange((prev) => ({ ...prev, enabled: true, flipV: !prev.flipV }))
                }
                className="py-1 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap truncate cursor-pointer"
                style={{
                  backgroundColor: resize.flipV ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: resize.flipV ? 'var(--accent)' : 'var(--border-subtle)',
                  color: resize.flipV ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.inspector.resize.flipV}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Outer Margin / Padding & Frame Line Progressive Disclosure */}
      <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setShowFrame((prev) => !prev)}
          aria-expanded={showFrame}
          className="w-full flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer hover:text-[color:var(--text-primary)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="truncate">{t.inspector.resize.frameGroup}</span>
          <span
            className="flex items-center gap-1.5 shrink-0 font-mono-tabular"
            style={{
              color:
                resize.paddingPx > 0 || resize.borderWidth > 0
                  ? 'var(--accent)'
                  : 'var(--text-muted)',
            }}
          >
            {(resize.paddingPx > 0 || resize.borderWidth > 0) && (
              <span>{resize.paddingPx + resize.borderWidth}px</span>
            )}
            {showFrame ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>
        </button>

        {showFrame && (
          <div className="space-y-2 pt-2">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t.inspector.resize.paddingLabel}
                </span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {resize.paddingPx} px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={160}
                step={1}
                value={resize.paddingPx}
                onChange={(e) =>
                  onResizeChange((prev) => ({
                    ...prev,
                    enabled: true,
                    paddingPx: Number(e.target.value),
                  }))
                }
                className="w-full studio-range"
              />
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex-1 min-w-0 grid grid-cols-2 gap-1">
                {(['transparent', 'color'] as const).map((pm) => {
                  const active = resize.paddingMode === pm;
                  return (
                    <button
                      key={pm}
                      type="button"
                      onClick={() =>
                        onResizeChange((prev) => ({ ...prev, enabled: true, paddingMode: pm }))
                      }
                      className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {t.inspector.resize.paddingModes[pm]}
                    </button>
                  );
                })}
              </div>
              {resize.paddingMode === 'color' && (
                <input
                  type="color"
                  value={resize.paddingColor}
                  onChange={(e) =>
                    onResizeChange((prev) => ({
                      ...prev,
                      enabled: true,
                      paddingColor: e.target.value,
                    }))
                  }
                  className="w-7 h-7 p-0.5 rounded border cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              )}
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {t.inspector.resize.borderLabel}
                  </span>
                  <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {resize.borderWidth} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={32}
                  step={1}
                  value={resize.borderWidth}
                  onChange={(e) =>
                    onResizeChange((prev) => ({
                      ...prev,
                      enabled: true,
                      borderWidth: Number(e.target.value),
                    }))
                  }
                  className="w-full studio-range"
                />
              </div>
              <input
                type="color"
                value={resize.borderColor}
                onChange={(e) =>
                  onResizeChange((prev) => ({
                    ...prev,
                    enabled: true,
                    borderColor: e.target.value,
                  }))
                }
                className="w-7 h-7 p-0.5 rounded border cursor-pointer shrink-0 mt-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {media && (
        <div className="space-y-1 pt-1">
          <div
            className="text-[11px] font-mono-tabular flex justify-between"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>{t.inspector.resize.outputSizeLabel}</span>
            <span>
              {currentDims.outW}×{currentDims.outH} px
            </span>
          </div>
          {currentDims.wasClamped && (
            <p className="text-[11px] leading-snug" style={{ color: 'var(--accent)' }}>
              {t.inspector.resize.clampedLimitHint}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onResetResize}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.resize.resetResize}</span>
      </button>
    </CollapsibleSection>
  );
}
