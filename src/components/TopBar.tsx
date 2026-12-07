import { BookOpen, HelpCircle, Settings, User } from 'lucide-react';
import { useI18n } from '../i18n';
import { ProcessingStats } from '../types/media';
import { BiteGrindMark } from './BiteGrindMark';

interface TopBarProps {
  stats: ProcessingStats;
  hasMedia: boolean;
  settingsOpen: boolean;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenTutorial: () => void;
  onOpenAbout: () => void;
  onReplaySplash: () => void;
}

export function TopBar({
  stats,
  hasMedia,
  settingsOpen,
  onOpenSettings,
  onOpenShortcuts,
  onOpenTutorial,
  onOpenAbout,
  onReplaySplash,
}: TopBarProps) {
  const { t } = useI18n();
  const statusText = t.status[stats.status];

  return (
    <header
      className="shrink-0 border-b select-none safe-area-top safe-area-x"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="landscape-compact-topbar h-12 coarse:h-auto coarse:min-h-12 coarse:py-1 px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onReplaySplash}
            title={t.splash.replayTooltip}
            className="min-h-[34px] min-w-[34px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center gap-2 shrink-0 rounded px-1.5 py-1 transition-opacity hover:opacity-85 cursor-pointer"
          >
            <BiteGrindMark size={20} variant="header" className="shrink-0" />
            <span
              className="text-sm font-semibold tracking-tight whitespace-nowrap"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.app.title}
            </span>
          </button>
        </div>

        {/* Zone 2 (<1024px): Compact processing & backend readout */}
        <div
          className="flex lg:hidden items-center justify-center gap-1.5 text-[11px] font-mono-tabular whitespace-nowrap min-w-0 flex-1 overflow-hidden px-1"
          style={{ color: 'var(--text-secondary)' }}
          aria-live="polite"
        >
          {hasMedia ? (
            <>
              <span className="hidden sm:inline shrink-0">
                {stats.width}×{stats.height}
              </span>
              <span
                className="hidden sm:inline shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--text-muted)' }}
              >
                ·
              </span>
              <span className="shrink-0">
                {stats.processingMs.toFixed(0)} {t.status.msUnit}
              </span>
              <span aria-hidden="true" className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                ·
              </span>
              <span
                className="truncate"
                style={{ color: stats.workerBusy ? 'var(--accent)' : 'var(--text-primary)' }}
              >
                {stats.workerBusy ? t.status.workerActive : t.status.backends[stats.backend]}
              </span>
            </>
          ) : (
            <span className="truncate" style={{ color: 'var(--text-muted)' }}>
              {statusText}
            </span>
          )}
        </div>

        {/* Zone 2 (>=1024px): Full unboxed processing readout */}
        <div
          className="hidden lg:flex items-center gap-2 text-xs font-mono-tabular whitespace-nowrap shrink-0"
          style={{ color: 'var(--text-secondary)' }}
          aria-live="polite"
        >
          {hasMedia ? (
            <>
              <span>
                {stats.width}×{stats.height}
                {stats.workingWidth > 0 && stats.workingWidth < stats.width && (
                  <span style={{ color: 'var(--text-muted)' }}>
                    {' '}
                    ({t.status.workingResLabel}: {stats.workingWidth}×{stats.workingHeight})
                  </span>
                )}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                ·
              </span>
              <span>
                {stats.processingMs.toFixed(1)} {t.status.msUnit}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--text-primary)' }}>
                {t.status.backends[stats.backend]}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--accent)' }}>
                {stats.workerBusy
                  ? t.status.workerActive
                  : stats.cacheWarm && stats.status === 'ready'
                    ? t.status.cacheWarm
                    : statusText}
              </span>
            </>
          ) : (
            <>
              <span>{t.status.noMedia}</span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                ·
              </span>
              <span>{statusText}</span>
            </>
          )}
        </div>

        {/* Zone 3: Guide + About + Shortcuts + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTutorial}
            title={t.tutorial.buttonTooltip}
            aria-label={t.tutorial.buttonTooltip}
            className="min-h-[34px] min-w-[34px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1.5 px-2.5 py-1 coarse:py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:border-[color:var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">{t.tutorial.buttonLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            title={t.aboutModal.buttonTooltip}
            aria-label={t.aboutModal.buttonTooltip}
            className="min-h-[34px] min-w-[34px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center gap-1.5 px-2.5 py-1 coarse:py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:border-[color:var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <User className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden md:inline">{t.aboutModal.buttonLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title={t.shortcuts.buttonTooltip}
            aria-label={t.shortcuts.buttonTooltip}
            className="min-h-[34px] min-w-[34px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0 hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title={t.settingsModal.buttonTooltip}
            aria-label={t.settingsModal.buttonTooltip}
            aria-expanded={settingsOpen}
            className="min-h-[34px] min-w-[34px] coarse:min-h-[44px] coarse:min-w-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded border transition-colors cursor-pointer shrink-0 hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
            style={{
              backgroundColor: settingsOpen ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              borderColor: settingsOpen ? 'var(--accent)' : 'var(--border-subtle)',
              color: settingsOpen ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
