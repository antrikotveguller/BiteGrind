import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { BiteGrindMark } from './BiteGrindMark';

interface SplashScreenProps {
  visible: boolean;
  onFinish: () => void;
}

/**
 * Lightweight, GPU-composited retro-dither startup overlay (~3.65s total).
 * Immediately dismissible on click or any key press so power users are never delayed.
 */
export function SplashScreen({ visible, onFinish }: SplashScreenProps) {
  const { t } = useI18n();
  const [fadingOut, setFadingOut] = useState(false);
  const finishedRef = useRef(false);

  const dismiss = useCallback(() => {
    setFadingOut((prev) => (prev ? prev : true));
  }, []);

  useEffect(() => {
    if (!visible) {
      setFadingOut(false);
      finishedRef.current = false;
      return;
    }

    finishedRef.current = false;
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 3250);

    return () => {
      window.clearTimeout(fadeTimer);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || !fadingOut) return;
    const doneTimer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinish();
    }, 420);
    return () => window.clearTimeout(doneTimer);
  }, [fadingOut, onFinish, visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
      dismiss();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [dismiss, visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.app.title}
      onClick={dismiss}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center select-none cursor-pointer splash-dither-backdrop transition-opacity duration-[420ms]"
      style={{
        opacity: fadingOut ? 0 : 1,
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex flex-col items-center text-center px-6">
        <div className="mb-5">
          <BiteGrindMark size={92} variant="splash" animated={true} />
        </div>

        <h1
          className="text-3xl sm:text-4xl font-bold tracking-[0.06em] font-mono-tabular anim-bg-wordmark"
          style={{ color: 'var(--text-primary)' }}
        >
          {t.app.title}
        </h1>

        <p
          className="mt-2.5 text-xs sm:text-[13px] font-medium tracking-wide anim-bg-credit"
          style={{ color: 'var(--text-secondary)' }}
        >
          {t.splash.developerCredit}
        </p>
      </div>

      <span
        className="absolute bottom-6 text-[11px] font-mono-tabular tracking-wide opacity-60 anim-bg-credit"
        style={{ color: 'var(--text-muted)' }}
      >
        {t.splash.skipHint}
      </span>
    </div>
  );
}
