export type RuntimePlatform = 'web' | 'pwa' | 'tauri' | 'electron';

interface BiteGrindDesktopBridge {
  platform?: string;
}

interface TauriInternalsBridge {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
}

interface DesktopWindow extends Window {
  __TAURI_INTERNALS__?: TauriInternalsBridge;
  __TAURI__?: unknown;
  bitegrindDesktop?: BiteGrindDesktopBridge;
}

interface StandaloneNavigator extends Navigator {
  standalone?: boolean;
}

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') {
    return 'web';
  }

  const win = window as DesktopWindow;

  if (
    win.bitegrindDesktop?.platform === 'electron' ||
    (typeof navigator !== 'undefined' && /\bElectron\/\d+/i.test(navigator.userAgent))
  ) {
    return 'electron';
  }

  if (
    '__TAURI_INTERNALS__' in win ||
    '__TAURI__' in win ||
    win.location.protocol === 'tauri:' ||
    (win.location.hostname === 'tauri.localhost' &&
      (win.location.protocol === 'http:' || win.location.protocol === 'https:'))
  ) {
    return 'tauri';
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as StandaloneNavigator) : null;
  const isStandaloneDisplay =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;

  if (isStandaloneDisplay || nav?.standalone === true) {
    return 'pwa';
  }

  return 'web';
}

export function isDesktopPlatform(platform: RuntimePlatform): boolean {
  return platform === 'tauri' || platform === 'electron';
}

export function canUseTauriExternalOpener(): boolean {
  if (typeof window === 'undefined' || detectRuntimePlatform() !== 'tauri') {
    return false;
  }
  const win = window as DesktopWindow;
  return typeof win.__TAURI_INTERNALS__?.invoke === 'function';
}

export async function openTauriExternalUrl(url: string): Promise<boolean> {
  if (!canUseTauriExternalOpener()) {
    return false;
  }
  const win = window as DesktopWindow;
  try {
    await win.__TAURI_INTERNALS__?.invoke?.('open_external_url', { url });
    return true;
  } catch {
    return false;
  }
}

export function canRegisterServiceWorker(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return false;
  }

  const protocol = window.location.protocol;
  if (protocol !== 'http:' && protocol !== 'https:') {
    return false;
  }

  const platform = detectRuntimePlatform();
  return !isDesktopPlatform(platform);
}
