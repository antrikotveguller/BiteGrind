import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const PRODUCTION_CSP =
  "default-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'none'; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; child-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self';";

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
          const distDir = path.resolve(__dirname, 'dist');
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
          const hashFiles = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                hashFiles(full);
              } else if (entry.isFile() && full !== swPath && !entry.name.endsWith('.map')) {
                hash.update(path.relative(distDir, full).split(path.sep).join('/'));
                hash.update(fs.readFileSync(full));
              }
            }
          };
          hashFiles(distDir);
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
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
