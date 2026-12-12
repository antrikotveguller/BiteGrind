import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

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

