import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  GraduationCap,
  Heart,
  Link2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { getMediaAdapter } from '../services/mediaAdapter';
import { RuntimePlatform } from '../utils/platform';
import { BiteGrindMark } from './BiteGrindMark';
import { SocialLinks } from './SocialLinks';

interface AboutContactModalProps {
  open: boolean;
  onClose: () => void;
  onReplaySplash: () => void;
  runtimePlatform: RuntimePlatform;
  canInstallPwa: boolean;
  showIosInstallHint: boolean;
  onInstallPwa: () => void;
}

export function AboutContactModal({
  open,
  onClose,
  onReplaySplash,
  runtimePlatform,
  canInstallPwa,
  showIosInstallHint,
  onInstallPwa,
}: AboutContactModalProps) {
  const { t } = useI18n();
  const [legalExpanded, setLegalExpanded] = useState(false);
  const [copiedLegal, setCopiedLegal] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setLegalExpanded(false);
      setCopiedLegal(false);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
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

  const handleCopyLegal = async () => {
    const { legal } = t.tutorial;
    const formatSectionBlock = (
      heading: string,
      sections: Array<{ title: string; bullets: string[] }>
    ) =>
      [
        heading,
        ...sections.map((section, idx) =>
          [`${idx + 1}. ${section.title}`, ...section.bullets.map((bullet) => `- ${bullet}`)].join(
            '\n'
          )
        ),
      ].join('\n\n');

    const fullText = [
      legal.title,
      formatSectionBlock(legal.privacyHeading, legal.privacySections),
      formatSectionBlock(legal.termsHeading, legal.termsSections),
      legal.imprintNote,
    ].join('\n\n');

    const ok = await getMediaAdapter().copyToClipboard(fullText);
    if (ok) {
      setCopiedLegal(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedLegal(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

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
        aria-label={t.aboutModal.modalTitle}
        className="w-full max-w-3xl max-h-[90dvh] rounded border shadow-2xl flex flex-col overflow-hidden"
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
            <User className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <h2
                className="text-sm font-semibold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.aboutModal.modalTitle}
              </h2>
              <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t.aboutModal.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.aboutModal.close}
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

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* Developer Identity & Facts */}
          <section
            className="p-4 rounded border space-y-3.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <BiteGrindMark size={24} variant="header" />
                </div>
                <div className="min-w-0">
                  <h3
                    className="text-sm font-semibold leading-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.aboutModal.developerName}
                  </h3>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--accent)' }}>
                    {t.aboutModal.developerRole}
                  </p>
                </div>
              </div>
              <span
                className="px-2 py-0.5 rounded border text-[10px] font-mono-tabular whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {t.footer.runtimeLabel[runtimePlatform]}
              </span>
            </div>

            {/* Structured Fact Boxes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div
                className="px-3 py-2 rounded border flex items-center gap-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    {t.aboutModal.metaBirthLabel}
                  </div>
                  <div className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {t.aboutModal.metaBirthValue}
                  </div>
                </div>
              </div>

              <div
                className="px-3 py-2 rounded border flex items-center gap-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    {t.aboutModal.metaEducationLabel}
                  </div>
                  <div className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {t.aboutModal.metaEducationValue}
                  </div>
                </div>
              </div>
            </div>

            {/* Biography */}
            <div className="space-y-2 pt-1">
              <div
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {t.aboutModal.bioTitle}
              </div>
              {t.aboutModal.bioParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="text-xs leading-relaxed"
                  style={{ color: idx === 0 ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                >
                  {para}
                </p>
              ))}
            </div>
          </section>

          {/* Creative Focus / Disciplines */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.aboutModal.disciplinesTitle}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {t.aboutModal.disciplines.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded border space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-baseline gap-2">
                    <span
                      className="text-[11px] font-mono-tabular font-semibold shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {item.title}
                    </h4>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Contact & Social / Project Links */}
          <section
            className="p-4 rounded border space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Link2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.aboutModal.linksTitle}
                </h3>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t.aboutModal.linksSubtitle}
              </p>
            </div>

            <SocialLinks variant="labeled" />
          </section>

          {/* Special Thanks */}
          <section
            className="p-4 rounded border space-y-1"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.aboutModal.thanksTitle}
              </h3>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.aboutModal.thanksBody}
            </p>
          </section>

          {/* Privacy Policy & User Agreement */}
          <section
            className="p-4 rounded border space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              aria-expanded={legalExpanded}
              onClick={() => setLegalExpanded((prev) => !prev)}
              className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <h3
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.tutorial.legal.title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.footer.legalTooltip}
                </p>
              </div>
              <span
                className="p-1 rounded border shrink-0 mt-0.5"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {legalExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            </button>

            {legalExpanded && (
              <div
                className="pt-3 border-t space-y-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCopyLegal}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: copiedLegal ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: copiedLegal ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: copiedLegal ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {copiedLegal ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                    <span>
                      {copiedLegal ? t.tutorial.legal.copied : t.tutorial.legal.copyButton}
                    </span>
                  </button>
                </div>

                {/* 1. Privacy Policy */}
                <div className="space-y-2">
                  <h4
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.tutorial.legal.privacyHeading}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {t.tutorial.legal.privacySections.map((section, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded border space-y-1.5"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            className="text-[11px] font-mono-tabular font-semibold shrink-0"
                            style={{ color: 'var(--accent)' }}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <h5
                            className="text-xs font-semibold leading-snug"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {section.title}
                          </h5>
                        </div>
                        <ul className="space-y-1">
                          {section.bullets.map((bullet, bIdx) => (
                            <li
                              key={bIdx}
                              className="flex items-start gap-2 text-xs leading-relaxed"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1 h-1 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--accent)' }}
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. User Agreement */}
                <div className="space-y-2">
                  <h4
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.tutorial.legal.termsHeading}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {t.tutorial.legal.termsSections.map((section, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded border space-y-1.5"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            className="text-[11px] font-mono-tabular font-semibold shrink-0"
                            style={{ color: 'var(--accent)' }}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <h5
                            className="text-xs font-semibold leading-snug"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {section.title}
                          </h5>
                        </div>
                        <ul className="space-y-1">
                          {section.bullets.map((bullet, bIdx) => (
                            <li
                              key={bIdx}
                              className="flex items-start gap-2 text-xs leading-relaxed"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1 h-1 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--accent)' }}
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className="p-3 rounded border flex items-start gap-2 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ShieldCheck
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent)' }}
                  />
                  <p>{t.tutorial.legal.imprintNote}</p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-3 text-[11px] shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span className="truncate">
            {showIosInstallHint ? t.footer.iosInstallHint : t.aboutModal.otherProjectsNote}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{t.footer.installApp}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onReplaySplash();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RotateCcw className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{t.splash.replayButton}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
