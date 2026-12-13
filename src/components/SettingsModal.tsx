import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Gauge,
  Globe,
  Palette,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { THEMES, ThemeId } from '../themes/themes';
import { useTheme } from '../themes/ThemeContext';
import {
  PipelineConfig,
  ProcessingStats,
  WorkingResolutionCap,
} from '../types/media';
import { GameDevTab } from './GameDevToolsModal';
import { GameDevToolsSection } from './inspector/OutputSections';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  config: PipelineConfig;
  stats: ProcessingStats;
  onConfigChange: (updater: (prev: PipelineConfig) => PipelineConfig) => void;
  onReleaseCache: () => void;
  onOpenGameDevTool: (tab: GameDevTab) => void;
}

export function SettingsModal({
  open,
  onClose,
  config,
  stats,
  onConfigChange,
  onReleaseCache,
  onOpenGameDevTool,
}: SettingsModalProps) {
  const { t, locale, setLocale, availableLocales } = useI18n();
  const { theme, setTheme } = useTheme();
  const [cacheNotice, setCacheNotice] = useState(false);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);

  useEffect(() => {
    if (!open) {
      setCacheNotice(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleClearCache = () => {
    onReleaseCache();
    setCacheNotice(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'var(--scrim)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.settingsModal.modalTitle}
        className="w-full max-w-2xl max-h-[90dvh] rounded-lg border floating-palette-shadow flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 flex items-center justify-between gap-4 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <h2
                className="text-sm font-semibold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.settingsModal.modalTitle}
              </h2>
              <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t.settingsModal.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.settingsModal.close}
            className="p-1.5 rounded border cursor-pointer shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Settings Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-5">
          {/* Language Selector */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.settingsModal.languageTitle}
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableLocales.map((loc) => {
                const isSelected = loc.code === locale;
                return (
                  <button
                    key={loc.code}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setLocale(loc.code)}
                    className="px-3 py-2 rounded border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{loc.nativeName}</div>
                      <div
                        className="text-[10px] font-mono-tabular uppercase"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {loc.shortLabel}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Theme Switcher */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.settingsModal.themeTitle}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {THEMES.map((item) => {
                const isSelected = item.id === theme;
                const info = t.themes[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setTheme(item.id as ThemeId)}
                    className="px-3 py-2.5 rounded border flex items-start gap-2.5 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="flex items-center shrink-0 mt-0.5 rounded-sm overflow-hidden border"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      {item.swatches.map((hex, idx) => (
                        <span
                          key={idx}
                          className="w-2.5 h-3.5 block"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-xs font-medium flex items-center justify-between gap-2"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span className="truncate">{info.name}</span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        )}
                      </div>
                      <div
                        className="text-[11px] leading-snug mt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {info.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Performance & Memory */}
          <section
            className="p-4 rounded border space-y-3.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2">
              <Gauge className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.settingsModal.performanceTitle}
              </h3>
            </div>

            {/* Live Pipeline & Memory Metrics */}
            <div className="grid grid-cols-2 gap-2">
              <div
                className="px-3 py-2 rounded border"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {t.settingsModal.backendLabel}
                </div>
                <div
                  className="text-xs font-mono-tabular font-medium mt-0.5 truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.status.backends[stats.backend]} ·{' '}
                  {stats.workerBusy ? t.status.workerActive : t.settingsModal.workerIdle}
                </div>
              </div>

              <div
                className="px-3 py-2 rounded border"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {t.settingsModal.cacheStatusLabel}
                </div>
                <div
                  className="text-xs font-mono-tabular font-medium mt-0.5 truncate"
                  style={{ color: stats.cacheWarm ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  {stats.cacheWarm ? t.status.cacheWarm : t.settingsModal.cacheCold}
                </div>
              </div>

              <div
                className="px-3 py-2 rounded border"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {t.settingsModal.workingResMetricLabel}
                </div>
                <div
                  className="text-xs font-mono-tabular font-medium mt-0.5 truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {stats.workingWidth > 0
                    ? `${stats.workingWidth}×${stats.workingHeight}`
                    : '—'}
                </div>
              </div>

              <div
                className="px-3 py-2 rounded border"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {t.settingsModal.renderTimeLabel}
                </div>
                <div
                  className="text-xs font-mono-tabular font-medium mt-0.5 truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {stats.processingMs > 0
                    ? `${stats.processingMs.toFixed(1)} ${t.status.msUnit}`
                    : '—'}
                </div>
              </div>
            </div>

            {/* Working Resolution Cap Control */}
            <label className="block space-y-1.5">
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t.inspector.performance.workingResLabel}
              </span>
              <select
                value={config.workingResolutionCap}
                onChange={(e) =>
                  onConfigChange((prev) => ({
                    ...prev,
                    workingResolutionCap: e.target.value as WorkingResolutionCap,
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {(['auto', '720p', '1080p', '4k', 'native'] as WorkingResolutionCap[]).map((cap) => (
                  <option key={cap} value={cap}>
                    {t.inspector.performance.workingResCaps[cap]}
                  </option>
                ))}
              </select>
            </label>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.inspector.performance.optimizationNote}
            </p>

            {/* Clear Working Cache */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleClearCache}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{t.settingsModal.clearCacheButton}</span>
              </button>

              {cacheNotice && (
                <span className="text-[11px]" style={{ color: 'var(--accent)' }}>
                  {t.settingsModal.cacheClearedNote}
                </span>
              )}
            </div>
          </section>

          {/* Quiet Advanced Disclosure for Game Dev Tools */}
          <div className="border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setShowAdvancedTools((prev) => !prev)}
              aria-expanded={showAdvancedTools}
              className="w-full py-2 flex items-center justify-between text-left transition-colors cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="text-[11px] font-medium">
                {t.inspector.actions.advancedTools} · {t.inspector.sections.gameDevTools}
              </span>
              {showAdvancedTools ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
            {showAdvancedTools && (
              <div className="pt-2">
                <GameDevToolsSection
                  onOpenGameDevTool={(tab) => {
                    onClose();
                    onOpenGameDevTool(tab);
                  }}
                  embedded
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
