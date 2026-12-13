import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eraser,
  FlipHorizontal2,
  Pipette,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { AdjustmentsConfig, CutoutConfig, LoadedMedia } from '../../types/media';
import { CollapsibleSection } from './InspectorShared';

interface CutoutSectionProps {
  media: LoadedMedia | null;
  cutout: CutoutConfig;
  isCutoutBrushActive: boolean;
  isCutoutPickerActive: boolean;
  onCutoutChange: (updater: (prev: CutoutConfig) => CutoutConfig) => void;
  onToggleCutoutBrush: () => void;
  onToggleCutoutPicker: () => void;
  onInvertCutoutMask: () => void;
  onClearCutoutMask: () => void;
  onResetCutout: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function CutoutSection({
  media,
  cutout,
  isCutoutBrushActive,
  isCutoutPickerActive,
  onCutoutChange,
  onToggleCutoutBrush,
  onToggleCutoutPicker,
  onInvertCutoutMask,
  onClearCutoutMask,
  onResetCutout,
  isOpen,
  onToggle,
  statusHint,
}: CutoutSectionProps) {
  const { t } = useI18n();

  return (
    <CollapsibleSection
      title={t.inspector.sections.cutout}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
        <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.enableLabel}</span>
        <input
          type="checkbox"
          checked={cutout.enabled}
          onChange={(e) => onCutoutChange((prev) => ({ ...prev, enabled: e.target.checked }))}
          className="accent-[var(--accent)] cursor-pointer"
        />
      </label>

      {/* Color Key Cleanup */}
      <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.keyingEnable}</span>
          <input
            type="checkbox"
            checked={cutout.keyingEnabled}
            onChange={(e) =>
              onCutoutChange((prev) => ({
                ...prev,
                enabled: e.target.checked ? true : prev.enabled,
                keyingEnabled: e.target.checked,
              }))
            }
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <div className="flex items-center gap-2 min-w-0">
          <input
            type="color"
            value={cutout.keyColor}
            onChange={(e) =>
              onCutoutChange((prev) => ({
                ...prev,
                enabled: true,
                keyingEnabled: true,
                keyColor: e.target.value,
              }))
            }
            className="w-8 h-7 p-0.5 rounded border cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          />
          <span className="text-xs font-mono-tabular flex-1 min-w-0 truncate" style={{ color: 'var(--text-primary)' }}>
            {cutout.keyColor.toUpperCase()}
          </span>
          <button
            type="button"
            disabled={!media}
            onClick={onToggleCutoutPicker}
            title={t.inspector.cutout.pickFromCanvas}
            aria-pressed={isCutoutPickerActive}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: isCutoutPickerActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: isCutoutPickerActive ? 'var(--accent)' : 'var(--border-subtle)',
              color: isCutoutPickerActive ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Pipette className="w-3 h-3 shrink-0" />
            <span>{t.inspector.cutout.pickButton}</span>
          </button>
        </div>

        {(cutout.keyingEnabled || isCutoutPickerActive) && (
          <div className="space-y-2 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.toleranceLabel}</span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {cutout.tolerance}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={160}
                step={1}
                value={cutout.tolerance}
                onChange={(e) =>
                  onCutoutChange((prev) => ({
                    ...prev,
                    enabled: true,
                    keyingEnabled: true,
                    tolerance: Number(e.target.value),
                  }))
                }
                className="w-full studio-range"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.featherLabel}</span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {cutout.feather}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={48}
                step={1}
                value={cutout.feather}
                onChange={(e) =>
                  onCutoutChange((prev) => ({
                    ...prev,
                    enabled: true,
                    keyingEnabled: true,
                    feather: Number(e.target.value),
                  }))
                }
                className="w-full studio-range"
              />
            </div>

            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.contiguousLabel}</span>
              <input
                type="checkbox"
                checked={cutout.contiguous}
                onChange={(e) =>
                  onCutoutChange((prev) => ({ ...prev, contiguous: e.target.checked }))
                }
                className="accent-[var(--accent)] cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>

      {/* Manual Alpha Brush */}
      <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          disabled={!media}
          onClick={onToggleCutoutBrush}
          aria-pressed={isCutoutBrushActive}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          style={{
            backgroundColor: isCutoutBrushActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
            borderColor: isCutoutBrushActive ? 'var(--accent)' : 'var(--border-subtle)',
            color: isCutoutBrushActive ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <Eraser className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t.inspector.cutout.brushToggle}</span>
        </button>

        {(isCutoutBrushActive || cutout.hasBrushStrokes) && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              {(['erase', 'restore'] as const).map((bm) => {
                const active = cutout.brushMode === bm;
                return (
                  <button
                    key={bm}
                    type="button"
                    onClick={() => onCutoutChange((prev) => ({ ...prev, brushMode: bm }))}
                    className="py-1 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap truncate cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {bm === 'erase' ? t.inspector.cutout.eraseMode : t.inspector.cutout.restoreMode}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.brushSize}</span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {cutout.brushSize} px
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={160}
                step={1}
                value={cutout.brushSize}
                onChange={(e) =>
                  onCutoutChange((prev) => ({ ...prev, brushSize: Number(e.target.value) }))
                }
                className="w-full studio-range"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.cutout.hardness}</span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {Math.round(cutout.hardness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={cutout.hardness}
                onChange={(e) =>
                  onCutoutChange((prev) => ({ ...prev, hardness: Number(e.target.value) }))
                }
                className="w-full studio-range"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!media || !cutout.hasBrushStrokes}
                onClick={onInvertCutoutMask}
                className="flex items-center justify-center gap-1 py-1 px-1.5 text-[11px] rounded border whitespace-nowrap truncate cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FlipHorizontal2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{t.inspector.cutout.invertStrokes}</span>
              </button>

              <button
                type="button"
                disabled={!media || !cutout.hasBrushStrokes}
                onClick={onClearCutoutMask}
                className="flex items-center justify-center gap-1 py-1 px-1.5 text-[11px] rounded border whitespace-nowrap truncate cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{t.inspector.cutout.clearStrokes}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onResetCutout}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.cutout.resetCutout}</span>
      </button>
    </CollapsibleSection>
  );
}

interface AdjustmentsSectionProps {
  adjustments: AdjustmentsConfig;
  onAdjustmentsChange: (updater: (prev: AdjustmentsConfig) => AdjustmentsConfig) => void;
  onResetAdjustments: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function AdjustmentsSection({
  adjustments,
  onAdjustmentsChange,
  onResetAdjustments,
  isOpen,
  onToggle,
  statusHint,
}: AdjustmentsSectionProps) {
  const { t } = useI18n();
  const [showFilters, setShowFilters] = useState(
    () => adjustments.vintageMode !== 'none' || adjustments.edgeMode !== 'none'
  );
  const [showFineTone, setShowFineTone] = useState(
    () =>
      adjustments.exposure !== 0 ||
      adjustments.gamma !== 1 ||
      adjustments.shadows !== 0 ||
      adjustments.highlights !== 0
  );

  const toggleQuickNumeric = (
    key: 'sharpen' | 'blur' | 'noiseReduction' | 'vignette' | 'grain' | 'pixelateSize',
    onValue: number,
    offValue = 0
  ) => {
    onAdjustmentsChange((prev) => ({
      ...prev,
      [key]: prev[key] > offValue ? offValue : onValue,
    }));
  };

  return (
    <CollapsibleSection
      title={t.inspector.sections.adjustments}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      {/* PhotoScape-style Quick Actions */}
      <div className="space-y-1.5">
        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.adjustments.quickHeading}
        </span>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() =>
              onAdjustmentsChange((prev) => ({ ...prev, autoLevel: !prev.autoLevel }))
            }
            className="flex items-center justify-center gap-1 py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor: adjustments.autoLevel ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: adjustments.autoLevel ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.autoLevel ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>{t.inspector.adjustments.autoLevel}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onAdjustmentsChange((prev) => ({ ...prev, autoContrast: !prev.autoContrast }))
            }
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor: adjustments.autoContrast
                ? 'var(--accent-soft)'
                : 'var(--bg-canvas)',
              borderColor: adjustments.autoContrast ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.autoContrast ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.autoContrast}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('sharpen', 45)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor: adjustments.sharpen > 0 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: adjustments.sharpen > 0 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.sharpen > 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.sharpen}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('blur', 2)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor: adjustments.blur > 0 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: adjustments.blur > 0 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.blur > 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.blur}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('noiseReduction', 55)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor:
                adjustments.noiseReduction > 0 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor:
                adjustments.noiseReduction > 0 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.noiseReduction > 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.noiseReduction}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('vignette', 45)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor:
                adjustments.vignette > 0 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: adjustments.vignette > 0 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.vignette > 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.vignette}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('grain', 28)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor: adjustments.grain > 0 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: adjustments.grain > 0 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.grain > 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.grain}
          </button>

          <button
            type="button"
            onClick={() => toggleQuickNumeric('pixelateSize', 8, 1)}
            className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
            style={{
              backgroundColor:
                adjustments.pixelateSize > 1 ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor:
                adjustments.pixelateSize > 1 ? 'var(--accent)' : 'var(--border-subtle)',
              color: adjustments.pixelateSize > 1 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.inspector.adjustments.pixelate}
          </button>
        </div>

        {/* Classic Photo Modes Progressive Disclosure */}
        <div className="pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-expanded={showFilters}
            className="w-full flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer hover:text-[color:var(--text-primary)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="truncate">{t.inspector.adjustments.filtersGroup}</span>
            <span
              className="flex items-center gap-1.5 shrink-0"
              style={{
                color:
                  adjustments.vintageMode !== 'none' || adjustments.edgeMode !== 'none'
                    ? 'var(--accent)'
                    : 'var(--text-muted)',
              }}
            >
              {showFilters ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showFilters && (
            <div className="space-y-1.5 pt-1.5">
              <div className="grid grid-cols-3 gap-1">
                {(['sepia', 'antique', 'fade'] as const).map((vm) => {
                  const active = adjustments.vintageMode === vm;
                  return (
                    <button
                      key={vm}
                      type="button"
                      onClick={() =>
                        onAdjustmentsChange((prev) => ({
                          ...prev,
                          vintageMode: prev.vintageMode === vm ? 'none' : vm,
                        }))
                      }
                      className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {t.inspector.adjustments.vintageModes[vm]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1">
                {(['edge', 'emboss'] as const).map((em) => {
                  const active = adjustments.edgeMode === em;
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() =>
                        onAdjustmentsChange((prev) => ({
                          ...prev,
                          edgeMode: prev.edgeMode === em ? 'none' : em,
                        }))
                      }
                      className="py-1 px-1.5 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {t.inspector.adjustments.edgeModes[em]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Fine-tune sliders when quick spatial filters are active */}
        {adjustments.sharpen > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.sharpen}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.sharpen}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={adjustments.sharpen}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({ ...prev, sharpen: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {adjustments.blur > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.blur}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.blur} px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={adjustments.blur}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({ ...prev, blur: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {adjustments.noiseReduction > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.adjustments.noiseReduction}
              </span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.noiseReduction}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={adjustments.noiseReduction}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({
                  ...prev,
                  noiseReduction: Number(e.target.value),
                }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {adjustments.vignette > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.adjustments.vignette}
              </span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.vignette}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={adjustments.vignette}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({ ...prev, vignette: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {adjustments.grain > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.grain}</span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.grain}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={adjustments.grain}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({ ...prev, grain: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}

        {adjustments.pixelateSize > 1 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.adjustments.pixelate}
              </span>
              <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {adjustments.pixelateSize}×
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={48}
              step={1}
              value={adjustments.pixelateSize}
              onChange={(e) =>
                onAdjustmentsChange((prev) => ({ ...prev, pixelateSize: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>
        )}
      </div>

      {/* Core Tone Sliders */}
      <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.brightness}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {adjustments.brightness}
            </span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            step={1}
            value={adjustments.brightness}
            onChange={(e) =>
              onAdjustmentsChange((prev) => ({ ...prev, brightness: Number(e.target.value) }))
            }
            className="w-full studio-range"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.contrast}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {adjustments.contrast}
            </span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            step={1}
            value={adjustments.contrast}
            onChange={(e) =>
              onAdjustmentsChange((prev) => ({ ...prev, contrast: Number(e.target.value) }))
            }
            className="w-full studio-range"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.saturation}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {adjustments.saturation}
            </span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            step={1}
            value={adjustments.saturation}
            onChange={(e) =>
              onAdjustmentsChange((prev) => ({ ...prev, saturation: Number(e.target.value) }))
            }
            className="w-full studio-range"
          />
        </div>

        {/* Fine Tone Controls Progressive Disclosure */}
        <div className="pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setShowFineTone((prev) => !prev)}
            aria-expanded={showFineTone}
            className="w-full flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer hover:text-[color:var(--text-primary)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="truncate">{t.inspector.adjustments.fineToneGroup}</span>
            <span
              className="flex items-center gap-1.5 shrink-0"
              style={{
                color:
                  adjustments.exposure !== 0 ||
                  adjustments.gamma !== 1 ||
                  adjustments.shadows !== 0 ||
                  adjustments.highlights !== 0
                    ? 'var(--accent)'
                    : 'var(--text-muted)',
              }}
            >
              {showFineTone ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showFineTone && (
            <div className="space-y-2.5 pt-2">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.exposure}</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {adjustments.exposure > 0 ? `+${adjustments.exposure.toFixed(1)}` : adjustments.exposure.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={0.1}
                  value={adjustments.exposure}
                  onChange={(e) =>
                    onAdjustmentsChange((prev) => ({ ...prev, exposure: Number(e.target.value) }))
                  }
                  className="w-full studio-range"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.gamma}</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {adjustments.gamma.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={2.5}
                  step={0.05}
                  value={adjustments.gamma}
                  onChange={(e) =>
                    onAdjustmentsChange((prev) => ({ ...prev, gamma: Number(e.target.value) }))
                  }
                  className="w-full studio-range"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.shadows}</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {adjustments.shadows}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={adjustments.shadows}
                  onChange={(e) =>
                    onAdjustmentsChange((prev) => ({ ...prev, shadows: Number(e.target.value) }))
                  }
                  className="w-full studio-range"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.adjustments.highlights}</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {adjustments.highlights}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={adjustments.highlights}
                  onChange={(e) =>
                    onAdjustmentsChange((prev) => ({ ...prev, highlights: Number(e.target.value) }))
                  }
                  className="w-full studio-range"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onResetAdjustments}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.adjustments.resetAdjustments}</span>
      </button>
    </CollapsibleSection>
  );
}
