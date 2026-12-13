import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { canRegisterServiceWorker } from './utils/platform';

createRoot(document.getElementById('root')!).render(<App />);

window.addEventListener('dragover', (event) => {
  event.preventDefault();
});

window.addEventListener('drop', (event) => {
  event.preventDefault();
});

if (typeof document !== 'undefined' && 'fonts' in document && typeof document.fonts.load === 'function') {
  void Promise.allSettled([
    document.fonts.load('500 13px "JetBrains Mono"'),
    document.fonts.load('600 18px "JetBrains Mono"'),
    document.fonts.load('700 32px "JetBrains Mono"'),
  ]);
}

if (canRegisterServiceWorker()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch(() => {
        // Service worker registration failure should never interrupt runtime execution
      });
  });
}
