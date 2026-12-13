import { useState } from 'react';
import {
  Brush,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Pipette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { BUILTIN_PALETTES, PALETTE_CATEGORIES } from '../../engine/palettes';
import {
  DitherAlgorithmId,
  DitherBackend,
  LoadedMedia,
  MaskConfig,
  PaletteCategoryId,
  PaletteId,
  PipelineConfig,
  WeightMapMode,
} from '../../types/media';
import { CollapsibleSection, DIFFUSION_ALGORITHMS, ORDERED_ALGORITHMS } from './InspectorShared';

interface DitherEngineSectionProps {
  config: PipelineConfig;
  activeBackend: DitherBackend;
  isDiffusionActive: boolean;
  onConfigChange: (updater: (prev: PipelineConfig) => PipelineConfig) => void;
  onResetDither: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function DitherEngineSection({
  config,
  activeBackend,
  isDiffusionActive,
  onConfigChange,
  onResetDither,
  isOpen,
  onToggle,
  statusHint,
}: DitherEngineSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.ditherEngine}
      defaultOpen={true}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span style={{ color: 'var(--text-muted)' }}>{t.inspector.dither.algorithmLabel}</span>
          <span className="font-mono-tabular" style={{ color: 'var(--accent)' }}>
            {t.status.backends[activeBackend]}
          </span>
        </div>
        <select
          value={config.ditherAlgorithm}
          onChange={(e) =>
            onConfigChange((prev) => ({
              ...prev,
              ditherAlgorithm: e.target.value as DitherAlgorithmId,
            }))
          }
          className="w-full px-2.5 py-1.5 text-xs rounded border outline-none cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="none">{t.inspector.dither.algorithms.none}</option>
          <optgroup label={t.inspector.dither.groupOrdered}>
            {ORDERED_ALGORITHMS.map((alg) => (
              <option key={alg} value={alg}>
                {t.inspector.dither.algorithms[alg]}
              </option>
            ))}
          </optgroup>
          <optgroup label={t.inspector.dither.groupDiffusion}>
            {DIFFUSION_ALGORITHMS.map((alg) => (
              <option key={alg} value={alg}>
                {t.inspector.dither.algorithms[alg]}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.dither.thresholdLabel}
          </span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
            {config.threshold > 0 ? `+${config.threshold}` : config.threshold}
          </span>
        </div>
        <input
          type="range"
          min={-64}
          max={64}
          step={1}
          value={config.threshold}
          onChange={(e) =>
            onConfigChange((prev) => ({ ...prev, threshold: Number(e.target.value) }))
          }
          className="w-full studio-range"
        />
      </div>

      {config.ditherAlgorithm !== 'none' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>
              {t.inspector.dither.strengthLabel}
            </span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
              {Math.round(config.ditherStrength * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.5}
            step={0.05}
            value={config.ditherStrength}
            onChange={(e) =>
              onConfigChange((prev) => ({
                ...prev,
                ditherStrength: Number(e.target.value),
              }))
            }
            className="w-full studio-range"
          />
        </div>
      )}

      {isDiffusionActive && (
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.dither.serpentineLabel}
          </span>
          <input
            type="checkbox"
            checked={config.serpentine}
            onChange={(e) =>
              onConfigChange((prev) => ({ ...prev, serpentine: e.target.checked }))
            }
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>
      )}

      <button
        type="button"
        onClick={onResetDither}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.dither.resetDither}</span>
      </button>
    </CollapsibleSection>
  );
}

interface PaletteSystemSectionProps {
  media: LoadedMedia | null;
  config: PipelineConfig;
  selectedPaletteIndex: number;
  isEyedropperActive: boolean;
  onConfigChange: (updater: (prev: PipelineConfig) => PipelineConfig) => void;
  onSelectPalettePreset: (id: PaletteId) => void;
  onExtractPalette: () => void;
  onSelectPaletteIndex: (index: number) => void;
  onToggleEyedropper: () => void;
  onUpdatePaletteColor: (index: number, hex: string) => void;
  onAddPaletteColor: () => void;
  onRemovePaletteColor: (index: number) => void;
  onMovePaletteColor: (index: number, delta: -1 | 1) => void;
  onGeneratePaletteShade: (index: number, direction: 'dark' | 'light') => void;
  onCopyPaletteToCustom: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function PaletteSystemSection({
  media,
  config,
  selectedPaletteIndex,
  isEyedropperActive,
  onConfigChange,
  onSelectPalettePreset,
  onExtractPalette,
  onSelectPaletteIndex,
  onToggleEyedropper,
  onUpdatePaletteColor,
  onAddPaletteColor,
  onRemovePaletteColor,
  onMovePaletteColor,
  onGeneratePaletteShade,
  onCopyPaletteToCustom,
  isOpen,
  onToggle,
  statusHint,
}: PaletteSystemSectionProps) {
  const { t } = useI18n();
  const [paletteCategoryFilter, setPaletteCategoryFilter] = useState<'all' | PaletteCategoryId>('all');
  const isCustomOrExtracted = config.paletteId === 'custom' || config.paletteId === 'extracted';

  return (
    <CollapsibleSection
      title={t.inspector.sections.paletteSystem}
      defaultOpen={true}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span style={{ color: 'var(--text-muted)' }}>{t.inspector.palette.categoryLabel}</span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            {BUILTIN_PALETTES.length}
          </span>
        </div>
        <select
          value={paletteCategoryFilter}
          onChange={(e) => setPaletteCategoryFilter(e.target.value as 'all' | PaletteCategoryId)}
          className="w-full px-2.5 py-1.5 text-xs rounded border outline-none cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="all">{t.inspector.palette.allCategories}</option>
          {PALETTE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {t.inspector.palette.categories[cat]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span style={{ color: 'var(--text-muted)' }}>{t.inspector.palette.presetLabel}</span>
          {config.paletteId !== 'none' && (
            <span className="font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
              {config.paletteColors.length} {t.inspector.palette.colorCountSuffix}
            </span>
          )}
        </div>
        <select
          value={config.paletteId}
          onChange={(e) => onSelectPalettePreset(e.target.value as PaletteId)}
          className="w-full px-2.5 py-1.5 text-xs rounded border outline-none cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="none">{t.inspector.palette.presets.none}</option>
          {paletteCategoryFilter === 'all'
            ? PALETTE_CATEGORIES.map((cat) => (
                <optgroup key={cat} label={t.inspector.palette.categories[cat]}>
                  {BUILTIN_PALETTES.filter((p) => p.category === cat).map((p) => (
                    <option key={p.id} value={p.id}>
                      {t.inspector.palette.presets[p.id]}
                    </option>
                  ))}
                </optgroup>
              ))
            : BUILTIN_PALETTES.filter(
                (p) => p.category === paletteCategoryFilter || p.id === config.paletteId
              ).map((p) => (
                <option key={p.id} value={p.id}>
                  {t.inspector.palette.presets[p.id]}
                </option>
              ))}
          <option value="extracted">{t.inspector.palette.presets.extracted}</option>
          <option value="custom">{t.inspector.palette.presets.custom}</option>
        </select>
      </div>

      {config.paletteId !== 'none' && (
        <div
          data-swatch-bar="true"
          className="flex h-5 sm:h-4 rounded-xs overflow-hidden border"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          {config.paletteColors.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              type="button"
              onClick={() => onSelectPaletteIndex(i)}
              aria-label={`${t.inspector.palette.selectedColorLabel} ${i + 1}`}
              className="flex-1 h-full cursor-pointer"
              style={{
                backgroundColor: hex,
                outline:
                  isCustomOrExtracted &&
                  Math.min(selectedPaletteIndex, config.paletteColors.length - 1) === i
                    ? '2px solid var(--accent)'
                    : 'none',
                outlineOffset: '-2px',
              }}
            />
          ))}
        </div>
      )}

      <div
        className="pt-2 border-t space-y-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.palette.extractHeading}
          </span>
          <div className="flex items-center gap-1">
            {([4, 8, 16] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onConfigChange((prev) => ({ ...prev, extractColorCount: cnt }))}
                className="px-1.5 py-0.5 text-[11px] font-mono-tabular rounded border cursor-pointer"
                style={{
                  backgroundColor:
                    config.extractColorCount === cnt ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor:
                    config.extractColorCount === cnt ? 'var(--accent)' : 'var(--border-subtle)',
                  color:
                    config.extractColorCount === cnt ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={!media}
          onClick={onExtractPalette}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>{t.inspector.palette.extractButton}</span>
        </button>
      </div>

      {config.paletteId !== 'none' && (
        <div
          className="pt-2 border-t space-y-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.palette.editorHeading}
            </span>
            {!isCustomOrExtracted ? (
              <button
                type="button"
                onClick={onCopyPaletteToCustom}
                className="text-[11px] underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {t.inspector.palette.copyToCustom}
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!media}
                  onClick={onToggleEyedropper}
                  aria-pressed={isEyedropperActive}
                  title={t.inspector.palette.eyedropperTool}
                  className="flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: isEyedropperActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: isEyedropperActive ? 'var(--accent)' : 'var(--border-subtle)',
                    color: isEyedropperActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Pipette className="w-3 h-3 shrink-0" />
                  <span>{t.inspector.palette.eyedropperTool}</span>
                </button>
                <button
                  type="button"
                  onClick={onAddPaletteColor}
                  disabled={config.paletteColors.length >= 32}
                  className="flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{t.inspector.palette.addColor}</span>
                </button>
              </div>
            )}
          </div>

          {isCustomOrExtracted &&
            (() => {
              const safeSelectedIdx = Math.max(
                0,
                Math.min(selectedPaletteIndex, config.paletteColors.length - 1)
              );
              const selectedHex = config.paletteColors[safeSelectedIdx] ?? '#888888';
              return (
                <div className="space-y-2">
                  {isEyedropperActive && (
                    <p
                      className="text-[11px] px-2 py-1 rounded border"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {t.inspector.palette.eyedropperActiveHint}
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {config.paletteColors.map((hex, index) => {
                      const isSelected = safeSelectedIdx === index;
                      return (
                        <div
                          key={index}
                          onClick={() => onSelectPaletteIndex(index)}
                          className="rounded border p-1 space-y-1 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                          }}
                        >
                          <input
                            type="color"
                            value={hex}
                            aria-label={`${t.inspector.palette.selectedColorLabel} ${index + 1}`}
                            onFocus={() => onSelectPaletteIndex(index)}
                            onChange={(e) => {
                              onSelectPaletteIndex(index);
                              onUpdatePaletteColor(index, e.target.value);
                            }}
                            className="w-full h-7 p-0 border-0 rounded-xs bg-transparent cursor-pointer block"
                          />
                          <div className="flex items-center justify-between gap-0.5">
                            <button
                              type="button"
                              data-compact-action="true"
                              disabled={index === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                onMovePaletteColor(index, -1);
                              }}
                              title={t.inspector.palette.moveEarlier}
                              className="p-0.5 rounded hover:opacity-80 cursor-pointer disabled:opacity-30 flex items-center justify-center"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              data-compact-action="true"
                              disabled={index === config.paletteColors.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                onMovePaletteColor(index, 1);
                              }}
                              title={t.inspector.palette.moveLater}
                              className="p-0.5 rounded hover:opacity-80 cursor-pointer disabled:opacity-30 flex items-center justify-center"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                            {config.paletteColors.length > 2 && (
                              <button
                                type="button"
                                data-compact-action="true"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemovePaletteColor(index);
                                }}
                                title={t.inspector.palette.removeColor}
                                className="p-0.5 rounded hover:opacity-80 cursor-pointer flex items-center justify-center"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className="p-2 rounded border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-xs border shrink-0"
                          style={{
                            backgroundColor: selectedHex,
                            borderColor: 'var(--border-strong)',
                          }}
                        />
                        <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {t.inspector.palette.shadesHeading}
                        </span>
                      </div>
                      <span
                        className="text-[11px] font-mono-tabular"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        #{safeSelectedIdx + 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={config.paletteColors.length >= 32}
                        onClick={() => onGeneratePaletteShade(safeSelectedIdx, 'dark')}
                        className="px-2 py-1 text-[11px] font-medium rounded border cursor-pointer disabled:opacity-40"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {t.inspector.palette.addDarkShade}
                      </button>
                      <button
                        type="button"
                        disabled={config.paletteColors.length >= 32}
                        onClick={() => onGeneratePaletteShade(safeSelectedIdx, 'light')}
                        className="px-2 py-1 text-[11px] font-medium rounded border cursor-pointer disabled:opacity-40"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {t.inspector.palette.addLightShade}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
        </div>
      )}
    </CollapsibleSection>
  );
}

interface MaskingSectionProps {
  media: LoadedMedia | null;
  maskConfig: MaskConfig;
  isMaskBrushActive: boolean;
  onToggleMaskBrush: () => void;
  onMaskConfigChange: (updater: (prev: MaskConfig) => MaskConfig) => void;
  onInvertMaskBuffer: () => void;
  onClearMask: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function MaskingSection({
  media,
  maskConfig,
  isMaskBrushActive,
  onToggleMaskBrush,
  onMaskConfigChange,
  onInvertMaskBuffer,
  onClearMask,
  isOpen,
  onToggle,
  statusHint,
}: MaskingSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.masking}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <label className="flex items-center justify-between gap-2 text-xs font-medium cursor-pointer">
        <span style={{ color: 'var(--text-primary)' }}>{t.inspector.masking.enableLabel}</span>
        <input
          type="checkbox"
          checked={maskConfig.enabled}
          onChange={(e) =>
            onMaskConfigChange((prev) => ({ ...prev, enabled: e.target.checked }))
          }
          className="accent-[var(--accent)] cursor-pointer"
        />
      </label>

      <button
        type="button"
        disabled={!media}
        onClick={onToggleMaskBrush}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer disabled:opacity-45"
        style={{
          backgroundColor: isMaskBrushActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
          borderColor: isMaskBrushActive ? 'var(--accent)' : 'var(--border-strong)',
          color: isMaskBrushActive ? 'var(--accent)' : 'var(--text-primary)',
        }}
      >
        <Brush className="w-3.5 h-3.5 shrink-0" />
        <span>{t.viewport.maskBrushTool}</span>
      </button>

      {(maskConfig.enabled || isMaskBrushActive || maskConfig.hasStrokes) && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onMaskConfigChange((prev) => ({ ...prev, brushMode: 'paint' }))}
              className="flex items-center justify-center gap-1.5 py-1.5 px-1.5 text-xs font-medium rounded border whitespace-nowrap truncate cursor-pointer"
              style={{
                backgroundColor:
                  maskConfig.brushMode === 'paint' ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                borderColor:
                  maskConfig.brushMode === 'paint' ? 'var(--accent)' : 'var(--border-subtle)',
                color:
                  maskConfig.brushMode === 'paint' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Brush className="w-3 h-3 shrink-0" />
              <span className="truncate">{t.inspector.masking.paintMode}</span>
            </button>

            <button
              type="button"
              onClick={() => onMaskConfigChange((prev) => ({ ...prev, brushMode: 'erase' }))}
              className="flex items-center justify-center gap-1.5 py-1.5 px-1.5 text-xs font-medium rounded border whitespace-nowrap truncate cursor-pointer"
              style={{
                backgroundColor:
                  maskConfig.brushMode === 'erase' ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                borderColor:
                  maskConfig.brushMode === 'erase' ? 'var(--accent)' : 'var(--border-subtle)',
                color:
                  maskConfig.brushMode === 'erase' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Eraser className="w-3 h-3 shrink-0" />
              <span className="truncate">{t.inspector.masking.eraseMode}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.masking.brushSize}</span>
              <span className="font-mono-tabular">{maskConfig.brushSize} px</span>
            </div>
            <input
              type="range"
              min={8}
              max={200}
              step={2}
              value={maskConfig.brushSize}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({ ...prev, brushSize: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.masking.hardness}</span>
              <span className="font-mono-tabular">{Math.round(maskConfig.hardness * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={maskConfig.hardness}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({ ...prev, hardness: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.masking.strength}</span>
              <span className="font-mono-tabular">{Math.round(maskConfig.strength * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={maskConfig.strength}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({ ...prev, strength: Number(e.target.value) }))
              }
              className="w-full studio-range"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs block" style={{ color: 'var(--text-secondary)' }}>
              {t.inspector.masking.targetLabel}
            </span>
            <select
              value={maskConfig.target}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({
                  ...prev,
                  target: e.target.value as MaskConfig['target'],
                }))
              }
              className="w-full px-2 py-1.5 text-xs rounded border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="dither-and-fx">{t.inspector.masking.targets['dither-and-fx']}</option>
              <option value="dither-only">{t.inspector.masking.targets['dither-only']}</option>
              <option value="fx-only">{t.inspector.masking.targets['fx-only']}</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.masking.showOverlay}</span>
            <input
              type="checkbox"
              checked={maskConfig.showOverlay}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({ ...prev, showOverlay: e.target.checked }))
              }
              className="accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.masking.invertToggle}</span>
            <input
              type="checkbox"
              checked={maskConfig.inverted}
              onChange={(e) =>
                onMaskConfigChange((prev) => ({ ...prev, inverted: e.target.checked }))
              }
              className="accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!media}
              onClick={onInvertMaskBuffer}
              className="py-1.5 px-1.5 text-xs rounded border whitespace-nowrap truncate cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.inspector.masking.invertBuffer}
            </button>
            <button
              type="button"
              disabled={!media || !maskConfig.hasStrokes}
              onClick={onClearMask}
              className="py-1.5 px-1.5 text-xs rounded border whitespace-nowrap truncate cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.inspector.masking.clearMask}
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
        {t.inspector.masking.hint}
      </p>
    </CollapsibleSection>
  );
}

interface WeightMapSectionProps {
  customWeightMapName: string | null;
  weightMap: PipelineConfig['weightMap'];
  onUpdateWeight: (patch: Partial<PipelineConfig['weightMap']>) => void;
  onOpenWeightMapUpload: () => void;
  onClearWeightMap: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function WeightMapSection({
  customWeightMapName,
  weightMap,
  onUpdateWeight,
  onOpenWeightMapUpload,
  onClearWeightMap,
  isOpen,
  onToggle,
  statusHint,
}: WeightMapSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.weightMap}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <label className="flex items-center justify-between gap-2 text-xs font-medium cursor-pointer">
        <span style={{ color: 'var(--text-primary)' }}>{t.inspector.weightMap.enableLabel}</span>
        <input
          type="checkbox"
          checked={weightMap.enabled}
          onChange={(e) => onUpdateWeight({ enabled: e.target.checked })}
          className="accent-[var(--accent)] cursor-pointer"
        />
      </label>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenWeightMapUpload}
          className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Upload className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>{t.inspector.weightMap.loadMap}</span>
        </button>
        {customWeightMapName && (
          <button
            type="button"
            onClick={onClearWeightMap}
            title={t.inspector.weightMap.clearMap}
            className="p-1.5 rounded border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="text-[11px] font-mono-tabular truncate" style={{ color: 'var(--text-muted)' }}>
        {customWeightMapName || t.inspector.weightMap.noMapLoaded}
      </div>

      {(weightMap.enabled || Boolean(customWeightMapName)) && (
        <div className="space-y-3 pt-1">
          <label className="block space-y-1">
            <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.weightMap.modeLabel}
            </span>
            <select
              value={weightMap.mode}
              onChange={(e) => onUpdateWeight({ mode: e.target.value as WeightMapMode })}
              className="w-full px-2.5 py-1.5 text-xs rounded border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="threshold">{t.inspector.weightMap.modes.threshold}</option>
              <option value="scale-bias">{t.inspector.weightMap.modes['scale-bias']}</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.weightMap.strengthLabel}
              </span>
              <span className="font-mono-tabular">{Math.round(weightMap.strength * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weightMap.strength}
              onChange={(e) => onUpdateWeight({ strength: Number(e.target.value) })}
              className="w-full studio-range"
            />
          </div>

          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.weightMap.invertLabel}</span>
            <input
              type="checkbox"
              checked={weightMap.invert}
              onChange={(e) => onUpdateWeight({ invert: e.target.checked })}
              className="accent-[var(--accent)] cursor-pointer"
            />
          </label>
        </div>
      )}
    </CollapsibleSection>
  );
}

interface PostFxSectionProps {
  postFx: PipelineConfig['postFx'];
  onUpdateFx: (patch: Partial<PipelineConfig['postFx']>) => void;
  onResetPostFx: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function PostFxSection({
  postFx,
  onUpdateFx,
  onResetPostFx,
  isOpen,
  onToggle,
  statusHint,
}: PostFxSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.postFx}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <label className="flex items-center justify-between gap-2 text-xs font-medium cursor-pointer">
        <span style={{ color: 'var(--text-primary)' }}>{t.inspector.postFx.masterToggle}</span>
        <input
          type="checkbox"
          checked={postFx.enabled}
          onChange={(e) => onUpdateFx({ enabled: e.target.checked })}
          className="accent-[var(--accent)] cursor-pointer"
        />
      </label>

      {postFx.enabled && (
        <div className="space-y-3 pt-1">
          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.postFx.scanlinesLabel}
              </span>
              <input
                type="checkbox"
                checked={postFx.scanlinesEnabled}
                onChange={(e) => onUpdateFx({ scanlinesEnabled: e.target.checked })}
                className="accent-[var(--accent)] cursor-pointer"
              />
            </label>
            {postFx.scanlinesEnabled && (
              <div className="space-y-1.5 pl-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.scanlineIntensity}
                  </span>
                  <span className="font-mono-tabular">
                    {Math.round(postFx.scanlineIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={postFx.scanlineIntensity}
                  onChange={(e) => onUpdateFx({ scanlineIntensity: Number(e.target.value) })}
                  className="w-full studio-range"
                />
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.scanlineSpacing}
                  </span>
                  <span className="font-mono-tabular">{postFx.scanlineSpacing} px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={6}
                  step={1}
                  value={postFx.scanlineSpacing}
                  onChange={(e) => onUpdateFx({ scanlineSpacing: Number(e.target.value) })}
                  className="w-full studio-range"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.postFx.bloomLabel}</span>
              <input
                type="checkbox"
                checked={postFx.bloomEnabled}
                onChange={(e) => onUpdateFx({ bloomEnabled: e.target.checked })}
                className="accent-[var(--accent)] cursor-pointer"
              />
            </label>
            {postFx.bloomEnabled && (
              <div className="space-y-1.5 pl-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.bloomIntensity}
                  </span>
                  <span className="font-mono-tabular">{Math.round(postFx.bloomIntensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={postFx.bloomIntensity}
                  onChange={(e) => onUpdateFx({ bloomIntensity: Number(e.target.value) })}
                  className="w-full studio-range"
                />
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.bloomThreshold}
                  </span>
                  <span className="font-mono-tabular">{Math.round(postFx.bloomThreshold * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.95}
                  step={0.05}
                  value={postFx.bloomThreshold}
                  onChange={(e) => onUpdateFx({ bloomThreshold: Number(e.target.value) })}
                  className="w-full studio-range"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span style={{ color: 'var(--text-secondary)' }}>{t.inspector.postFx.grainLabel}</span>
              <input
                type="checkbox"
                checked={postFx.grainEnabled}
                onChange={(e) => onUpdateFx({ grainEnabled: e.target.checked })}
                className="accent-[var(--accent)] cursor-pointer"
              />
            </label>
            {postFx.grainEnabled && (
              <div className="space-y-1.5 pl-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.grainIntensity}
                  </span>
                  <span className="font-mono-tabular">{Math.round(postFx.grainIntensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.02}
                  max={0.4}
                  step={0.02}
                  value={postFx.grainIntensity}
                  onChange={(e) => onUpdateFx({ grainIntensity: Number(e.target.value) })}
                  className="w-full studio-range"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span style={{ color: 'var(--text-secondary)' }}>
                {t.inspector.postFx.aberrationLabel}
              </span>
              <input
                type="checkbox"
                checked={postFx.aberrationEnabled}
                onChange={(e) => onUpdateFx({ aberrationEnabled: e.target.checked })}
                className="accent-[var(--accent)] cursor-pointer"
              />
            </label>
            {postFx.aberrationEnabled && (
              <div className="space-y-1.5 pl-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t.inspector.postFx.aberrationOffset}
                  </span>
                  <span className="font-mono-tabular">{postFx.aberrationOffset} px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={postFx.aberrationOffset}
                  onChange={(e) => onUpdateFx({ aberrationOffset: Number(e.target.value) })}
                  className="w-full studio-range"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onResetPostFx}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>{t.inspector.postFx.resetFx}</span>
          </button>
        </div>
      )}
    </CollapsibleSection>
  );
}

interface PreProcessSectionProps {
  config: PipelineConfig;
  onConfigChange: (updater: (prev: PipelineConfig) => PipelineConfig) => void;
  onResetPreProcess: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function PreProcessSection({
  config,
  onConfigChange,
  onResetPreProcess,
  isOpen,
  onToggle,
  statusHint,
}: PreProcessSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.preProcess}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.preProcess.pixelScale}
          </span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
            {config.pixelScale}×
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={16}
          step={1}
          value={config.pixelScale}
          onChange={(e) =>
            onConfigChange((prev) => ({ ...prev, pixelScale: Number(e.target.value) }))
          }
          className="w-full studio-range"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.preProcess.brightness}
          </span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
            {config.brightness > 0 ? `+${config.brightness}` : config.brightness}
          </span>
        </div>
        <input
          type="range"
          min={-50}
          max={50}
          step={1}
          value={config.brightness}
          onChange={(e) =>
            onConfigChange((prev) => ({ ...prev, brightness: Number(e.target.value) }))
          }
          className="w-full studio-range"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.preProcess.contrast}
          </span>
          <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
            {config.contrast > 0 ? `+${config.contrast}` : config.contrast}
          </span>
        </div>
        <input
          type="range"
          min={-50}
          max={50}
          step={1}
          value={config.contrast}
          onChange={(e) =>
            onConfigChange((prev) => ({ ...prev, contrast: Number(e.target.value) }))
          }
          className="w-full studio-range"
        />
      </div>

      <div className="space-y-2 pt-1">
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.preProcess.nearestNeighbor}
          </span>
          <input
            type="checkbox"
            checked={config.nearestNeighbor}
            onChange={(e) =>
              onConfigChange((prev) => ({ ...prev, nearestNeighbor: e.target.checked }))
            }
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span style={{ color: 'var(--text-secondary)' }}>
            {t.inspector.preProcess.grayscale}
          </span>
          <input
            type="checkbox"
            checked={config.grayscale}
            onChange={(e) =>
              onConfigChange((prev) => ({ ...prev, grayscale: e.target.checked }))
            }
            className="accent-[var(--accent)] cursor-pointer"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={onResetPreProcess}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <RotateCcw className="w-3 h-3 shrink-0" />
        <span>{t.inspector.preProcess.reset}</span>
      </button>
    </CollapsibleSection>
  );
}
