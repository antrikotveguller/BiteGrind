import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brush,
  Check,
  Code2,
  Columns2,
  Compass,
  Copy,
  Grid,
  Grid2x2,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { getMediaAdapter } from '../services/mediaAdapter';
import { BiteGrindMark } from './BiteGrindMark';
import { GameDevTab } from './GameDevToolsModal';

export type TutorialTab = 'overview' | 'workflow' | 'shortcuts' | 'tips' | 'legal';

interface TutorialModalProps {
  open: boolean;
  initialTab?: TutorialTab;
  onClose: () => void;
  onLoadSamplePhoto: () => void;
  onQuickInspect: (action: 'split' | 'tile-2x2' | 'mask') => void;
  onOpenGameDevTool: (tab: GameDevTab) => void;
  onReplaySplash: () => void;
}

export function TutorialModal({
  open,
  initialTab = 'overview',
  onClose,
  onLoadSamplePhoto,
  onQuickInspect,
  onOpenGameDevTool,
  onReplaySplash,
}: TutorialModalProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<TutorialTab>(initialTab);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [copiedLegal, setCopiedLegal] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    } else {
      setCopiedLegal(false);
    }
  }, [initialTab, open]);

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

  const steps = t.tutorial.workflow.steps;
  const safeStepIdx = Math.max(0, Math.min(steps.length - 1, activeStepIdx));
  const currentStep = steps[safeStepIdx];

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

  const renderStepActions = (stepId: (typeof steps)[number]['id']) => {
    const btnStyle = {
      backgroundColor: 'var(--bg-elevated)',
      borderColor: 'var(--border-subtle)',
      color: 'var(--text-primary)',
    };

    if (stepId === 'load') {
      return (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onLoadSamplePhoto();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.openPhotoSample}</span>
          </button>
        </div>
      );
    }

    if (stepId === 'inspect-mask') {
      return (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onQuickInspect('split');
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.enableSplitView}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onQuickInspect('tile-2x2');
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <Grid2x2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.enableTileView}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onQuickInspect('mask');
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <Brush className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.enableMaskBrush}</span>
          </button>
        </div>
      );
    }

    if (stepId === 'export') {
      return (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGameDevTool('spritesheet');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <Grid className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.openSpriteSheetTool}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGameDevTool('shader');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={btnStyle}
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t.tutorial.workflow.actions.openShaderTool}</span>
          </button>
        </div>
      );
    }

    return null;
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
        aria-label={t.tutorial.modalTitle}
        className="w-full max-w-4xl max-h-[90dvh] rounded border shadow-2xl flex flex-col overflow-hidden"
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
            <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <h2
                className="text-sm font-semibold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.tutorial.modalTitle}
              </h2>
              <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t.tutorial.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.tutorial.close}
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

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label={t.tutorial.modalTitle}
          className="px-4 py-2 flex items-center gap-1.5 border-b overflow-x-auto shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            onClick={() => setTab('overview')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: tab === 'overview' ? 'var(--bg-elevated)' : 'transparent',
              borderColor: tab === 'overview' ? 'var(--border-strong)' : 'transparent',
              color: tab === 'overview' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tutorial.tabs.overview}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'workflow'}
            onClick={() => setTab('workflow')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: tab === 'workflow' ? 'var(--bg-elevated)' : 'transparent',
              borderColor: tab === 'workflow' ? 'var(--border-strong)' : 'transparent',
              color: tab === 'workflow' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tutorial.tabs.workflow}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'shortcuts'}
            onClick={() => setTab('shortcuts')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: tab === 'shortcuts' ? 'var(--bg-elevated)' : 'transparent',
              borderColor: tab === 'shortcuts' ? 'var(--border-strong)' : 'transparent',
              color: tab === 'shortcuts' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Keyboard className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tutorial.tabs.shortcuts}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tips'}
            onClick={() => setTab('tips')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: tab === 'tips' ? 'var(--bg-elevated)' : 'transparent',
              borderColor: tab === 'tips' ? 'var(--border-strong)' : 'transparent',
              color: tab === 'tips' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tutorial.tabs.tips}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'legal'}
            onClick={() => setTab('legal')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: tab === 'legal' ? 'var(--bg-elevated)' : 'transparent',
              borderColor: tab === 'legal' ? 'var(--border-strong)' : 'transparent',
              color: tab === 'legal' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tutorial.tabs.legal}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {tab === 'overview' && (
            <div className="p-5 space-y-6">
              {/* Program Introduction Write-Up */}
              <section
                className="p-4 rounded border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <BiteGrindMark size={22} variant="header" className="shrink-0" />
                    <h3
                      className="text-sm font-semibold tracking-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t.tutorial.overview.aboutTitle}
                    </h3>
                  </div>
                  <span
                    className="text-[11px] font-mono-tabular"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.tutorial.overview.aboutBadge}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {t.tutorial.overview.aboutParagraphs.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-xs leading-relaxed"
                      style={{ color: pIdx === 0 ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                    >
                      {para}
                    </p>
                  ))}
                </div>
              </section>

              {/* What BiteGrind Is Used For */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <h3
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.tutorial.overview.useCasesTitle}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {t.tutorial.overview.useCases.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded border space-y-1.5"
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
                        <h4
                          className="text-xs font-semibold leading-snug"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.title}
                        </h4>
                      </div>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.body}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Under-the-Hood Pipeline Order */}
              <section className="space-y-2.5">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t.tutorial.overview.pipelineTitle}
                </h3>

                <div
                  className="rounded border divide-y"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {t.tutorial.overview.pipelineSteps.map((step, sIdx) => (
                    <div
                      key={sIdx}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-3 text-xs"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-2 sm:w-48 shrink-0">
                        <span
                          className="font-mono-tabular text-[11px] font-semibold"
                          style={{ color: 'var(--accent)' }}
                        >
                          {String(sIdx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {step.label}
                        </span>
                      </div>
                      <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Privacy & Quick Action Footer */}
              <section
                className="p-3.5 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <ShieldCheck
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent)' }}
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {t.tutorial.overview.privacyTitle}
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t.tutorial.overview.privacyBody}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSamplePhoto();
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{t.tutorial.overview.trySamplePhoto}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('workflow')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    <span>{t.tutorial.overview.goToWorkflow}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {tab === 'workflow' && currentStep && (
            <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] min-h-[400px]">
              {/* Left Step Selector */}
              <nav
                aria-label={t.tutorial.tabs.workflow}
                className="p-3 border-b md:border-b-0 md:border-r flex flex-col gap-1"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {steps.map((step, idx) => {
                  const isActive = idx === safeStepIdx;
                  const numStr = String(idx + 1).padStart(2, '0');
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActiveStepIdx(idx)}
                      className="w-full text-left px-3 py-2.5 rounded border transition-colors cursor-pointer flex items-start gap-2.5"
                      style={{
                        backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                        borderColor: isActive ? 'var(--border-strong)' : 'transparent',
                      }}
                    >
                      <span
                        className="text-[11px] font-mono-tabular font-semibold pt-0.5 shrink-0"
                        style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {numStr}
                      </span>
                      <span
                        className="text-xs font-medium leading-snug"
                        style={{ color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                      >
                        {step.title}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Right Active Step Detail */}
              <div className="p-5 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div
                      className="text-[11px] font-mono-tabular font-medium"
                      style={{ color: 'var(--accent)' }}
                    >
                      {t.tutorial.workflow.stepPrefix} {String(safeStepIdx + 1).padStart(2, '0')} /{' '}
                      {String(steps.length).padStart(2, '0')}
                    </div>
                    <h3
                      className="text-base font-semibold leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {currentStep.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {currentStep.summary}
                    </p>
                  </div>

                  <div
                    className="border-t pt-4 space-y-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {currentStep.details.map((detail, dIdx) => (
                      <div key={dIdx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                        <span
                          className="font-mono-tabular text-[11px] pt-0.5 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {dIdx + 1}.
                        </span>
                        <p style={{ color: 'var(--text-primary)' }}>{detail}</p>
                      </div>
                    ))}
                  </div>

                  {currentStep.proTip && (
                    <div
                      className="p-3 rounded border text-xs leading-relaxed space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="text-[11px] font-mono-tabular font-semibold"
                        style={{ color: 'var(--accent)' }}
                      >
                        {t.tutorial.workflow.proTipLabel}
                      </div>
                      <p style={{ color: 'var(--text-secondary)' }}>{currentStep.proTip}</p>
                    </div>
                  )}

                  {renderStepActions(currentStep.id)}
                </div>

                {/* Step Navigation Footer */}
                <div
                  className="pt-3 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    disabled={safeStepIdx === 0}
                    onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.tutorial.workflow.prevStep}</span>
                  </button>

                  <button
                    type="button"
                    disabled={safeStepIdx === steps.length - 1}
                    onClick={() => setActiveStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    <span>{t.tutorial.workflow.nextStep}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="p-5 space-y-4">
              <div className="space-y-2">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.tutorial.shortcuts.intro}
                </p>
                <div
                  className="px-3 py-2 rounded border text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {t.tutorial.shortcuts.focusNote}
                </div>
              </div>

              <div
                className="rounded border overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="px-4 py-2 flex items-center justify-between text-[11px] font-semibold border-b"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{t.tutorial.shortcuts.colAction}</span>
                  <span>{t.tutorial.shortcuts.colKey}</span>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {t.tutorial.shortcuts.items.map((item) => (
                    <div
                      key={item.keys}
                      className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span style={{ color: 'var(--text-primary)' }}>{item.description}</span>
                      <kbd
                        className="px-2 py-0.5 rounded border font-mono-tabular text-[11px] shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'tips' && (
            <div className="p-5 space-y-4">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t.tutorial.tips.intro}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {t.tutorial.tips.items.map((tip, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded border space-y-1.5"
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
                      <h3
                        className="text-xs font-semibold leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {tip.title}
                      </h3>
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {tip.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'legal' && (
            <div className="p-5 space-y-6">
              <div
                className="p-4 rounded border flex flex-wrap items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--accent)' }}
                  />
                  <h3
                    className="text-sm font-semibold leading-snug"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.tutorial.legal.title}
                  </h3>
                </div>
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
              <section className="space-y-2.5">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--accent)' }}
                >
                  {t.tutorial.legal.privacyHeading}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {t.tutorial.legal.privacySections.map((section, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded border space-y-2"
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
                        <h5
                          className="text-xs font-semibold leading-snug"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {section.title}
                        </h5>
                      </div>
                      <ul className="space-y-1.5">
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
              </section>

              {/* 2. User Agreement / Terms of Use */}
              <section className="space-y-2.5">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--accent)' }}
                >
                  {t.tutorial.legal.termsHeading}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {t.tutorial.legal.termsSections.map((section, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded border space-y-2"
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
                        <h5
                          className="text-xs font-semibold leading-snug"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {section.title}
                        </h5>
                      </div>
                      <ul className="space-y-1.5">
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
              </section>

              {/* Imprint / Ownership & Legal Responsibility Highlight */}
              <div
                className="p-3.5 rounded border flex items-start gap-2.5 text-xs leading-relaxed"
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
        </div>

        {/* Minimal About / Developer Credit Footer */}
        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-3 text-[11px] shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <BiteGrindMark size={15} variant="header" className="shrink-0" />
            <span className="truncate">{t.splash.developerCredit}</span>
          </div>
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
  );
}
