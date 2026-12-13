import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const PRODUCTION_CSP =
  "default-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'none'; font-src 'self' data:; connect-src 'self' blob: data: ipc: http://ipc.localhost; worker-src 'self' blob:; child-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self';";

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-production-csp',
        apply: 'build',
        transformIndexHtml(html: string): string {
          const metaTag = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
          return html.replace(/<head([^>]*)>/i, `<head$1>\n    ${metaTag}`);
        },
      },
      {
        name: 'inject-sw-precache-manifest',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const swPath = path.join(distDir, 'sw.js');
          const assetsRoot = path.join(distDir, 'assets');
          if (!fs.existsSync(swPath)) {
            return;
          }

          const bundledAssets: string[] = [];
          const walk = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                walk(full);
              } else if (entry.isFile() && !entry.name.endsWith('.map')) {
                const rel = path.relative(distDir, full).split(path.sep).join('/');
                bundledAssets.push(`./${rel}`);
              }
            }
          };
          walk(assetsRoot);
          bundledAssets.sort();

          const hash = crypto.createHash('sha256');
          for (const asset of bundledAssets) {
            hash.update(asset);
          }
          const indexPath = path.join(distDir, 'index.html');
          if (fs.existsSync(indexPath)) {
            hash.update(fs.readFileSync(indexPath));
          }
          const themeInitPath = path.join(distDir, 'theme-init.js');
          if (fs.existsSync(themeInitPath)) {
            hash.update(fs.readFileSync(themeInitPath));
          }
          const buildId = hash.digest('hex').slice(0, 10);

          let swSource = fs.readFileSync(swPath, 'utf8');
          swSource = swSource
            .replace('__BITEGRIND_BUILD_ID__', buildId)
            .replace(
              '/* __BITEGRIND_PRECACHE_ASSETS__ */ []',
              JSON.stringify(bundledAssets)
            );
          fs.writeFileSync(swPath, swSource, 'utf8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              },
              {
                name: 'i18n-locales',
                test: /[\\/]src[\\/]i18n[\\/](extraLocales|locales)\.ts$/,
              },
            ],
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
