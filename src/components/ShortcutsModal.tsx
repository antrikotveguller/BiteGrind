import { useEffect } from 'react';
import { BookOpen, Keyboard, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
}

export function ShortcutsModal({ open, onClose, onOpenTutorial }: ShortcutsModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--scrim)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-shortcuts-modal="true"
        aria-label={t.shortcuts.modalTitle}
        className="w-full max-w-md max-h-[90dvh] rounded border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="h-11 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {t.shortcuts.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shortcuts.close}
            className="p-1.5 rounded border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto p-4 divide-y"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {t.shortcuts.items.map((item) => (
            <div
              key={item.keys}
              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>{item.description}</span>
              <kbd
                className="px-2 py-0.5 rounded border font-mono-tabular text-[11px] shrink-0"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        {onOpenTutorial && (
          <div
            className="px-4 py-2.5 border-t flex items-center justify-end shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTutorial();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{t.tutorial.openFullGuide}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
