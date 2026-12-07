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
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then((registration) => {
      let reloadAfterUpdate = false;

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;

        installing.addEventListener('statechange', () => {
          if (
            installing.state === 'installed' &&
            navigator.serviceWorker.controller &&
            window.confirm('BiteGrind için yeni bir sürüm hazır. Şimdi yenilemek ister misiniz? Kaydedilmemiş çalışmalarınızı önce kaydedin.')
          ) {
            reloadAfterUpdate = true;
            installing.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloadAfterUpdate) window.location.reload();
      });
    }).catch(() => {
      // Service worker registration failure should never interrupt runtime execution
    });
  });
}
