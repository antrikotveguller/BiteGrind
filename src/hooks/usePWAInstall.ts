import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canRegisterServiceWorker,
  detectRuntimePlatform,
  isDesktopPlatform,
  RuntimePlatform,
} from '../utils/platform';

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

export function usePWAInstall(updatePromptText: string): PWAInstallState {
  const [platform, setPlatform] = useState<RuntimePlatform>(() => detectRuntimePlatform());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const updatePromptRef = useRef(updatePromptText);
  updatePromptRef.current = updatePromptText;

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

  useEffect(() => {
    if (!canRegisterServiceWorker()) return;

    let registration: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;
    let reloadAfterUpdate = false;
    let disposed = false;

    const promptForUpdate = (worker: ServiceWorker) => {
      if (
        navigator.serviceWorker.controller &&
        window.confirm(updatePromptRef.current)
      ) {
        reloadAfterUpdate = true;
        worker.postMessage({ type: 'SKIP_WAITING' });
      }
    };

    const onInstallingStateChange = () => {
      const worker = installingWorker;
      if (
        worker?.state === 'installed' &&
        navigator.serviceWorker.controller
      ) {
        promptForUpdate(worker);
      }
    };

    const onUpdateFound = () => {
      installingWorker = registration?.installing ?? null;
      installingWorker?.addEventListener('statechange', onInstallingStateChange);
    };

    const onControllerChange = () => {
      if (reloadAfterUpdate) window.location.reload();
    };

    const registerServiceWorker = () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((result) => {
          if (disposed) return;
          registration = result;
          registration.addEventListener('updatefound', onUpdateFound);
          if (registration.waiting) {
            promptForUpdate(registration.waiting);
          }
        })
        .catch(() => {
          // Service worker registration failure should never interrupt runtime execution
        });
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    if (document.readyState === 'complete') {
      registerServiceWorker();
    } else {
      window.addEventListener('load', registerServiceWorker, { once: true });
    }

    return () => {
      disposed = true;
      window.removeEventListener('load', registerServiceWorker);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      registration?.removeEventListener('updatefound', onUpdateFound);
      installingWorker?.removeEventListener('statechange', onInstallingStateChange);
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
