import { useCallback, useEffect, useState } from 'react';
import { detectRuntimePlatform, isDesktopPlatform, RuntimePlatform } from '../utils/platform';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PWAInstallState {
  platform: RuntimePlatform;
  isOffline: boolean;
  canInstall: boolean;
  showIOSHint: boolean;
  promptInstall: () => Promise<void>;
}

function isIOSSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIOS) return false;
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return !isOtherBrowser;
}

export function usePWAInstall(): PWAInstallState {
  const [platform, setPlatform] = useState<RuntimePlatform>(() => detectRuntimePlatform());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const syncPlatform = () => {
      setPlatform(detectRuntimePlatform());
    };

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setPlatform('pwa');
    };

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    mediaQuery?.addEventListener?.('change', syncPlatform);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      mediaQuery?.removeEventListener?.('change', syncPlatform);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } catch {
      // Ignore canceled prompt errors
    }
  }, [deferredPrompt]);

  const isDesktop = isDesktopPlatform(platform);
  const canInstall = !isDesktop && platform !== 'pwa' && deferredPrompt !== null;
  const showIOSHint =
    !isDesktop && platform === 'web' && deferredPrompt === null && isIOSSafariBrowser();

  return {
    platform,
    isOffline,
    canInstall,
    showIOSHint,
    promptInstall,
  };
}
