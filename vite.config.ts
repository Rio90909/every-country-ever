import crypto from 'crypto';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'earthquest-offline-pwa-build',
        apply: 'build',
        writeBundle(_, bundle) {
          const dir = path.resolve(import.meta.dirname, 'dist');
          const types: Record<string, string> = {
            html: 'text/html',
            js: 'text/javascript',
            css: 'text/css',
            webmanifest: 'application/manifest+json',
            svg: 'image/svg+xml',
            png: 'image/png',
          };
          // V7.34 code-split: entry, stylesheet AND every lazy chunk, so
          // offline Learn/Quiz/detail still work; plus named public resources.
          const files = [
            'index.html',
            'manifest.webmanifest',
            'icons/icon.svg',
            'icons/icon-192.png',
            'icons/icon-512.png',
            'icons/icon-512-maskable.png',
            'icons/apple-touch-icon.png',
            ...Object.keys(bundle).filter((file) => /^assets\/[\w-]+\.(js|css)$/.test(file)),
          ];
          if (!files.some((f) => f.endsWith('.js')) || !files.some((f) => f.endsWith('.css')))
            throw Error('Core entry missing');
          const digest = (value: Buffer | string) =>
            crypto.createHash('sha256').update(value).digest('hex');
          const assets = files.sort().map((file) => {
            const bytes = fs.readFileSync(path.join(dir, file));
            return {
              path: './' + file,
              bytes: bytes.length,
              sha256: digest(bytes),
              contentType: types[path.extname(file).slice(1)],
            };
          });
          const worker = fs.readFileSync('src/pwa/worker.js', 'utf8');
          const boot =
            '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>EarthQuest recovery</title>' +
            fs.readFileSync('index.html', 'utf8').match(/<main[\s\S]*?<\/main>/)![0] +
            '</html>';
          const buildId = digest(JSON.stringify(assets) + worker + boot).slice(0, 32);
          const manifest = JSON.stringify({ buildId, assets }, null, 2);
          fs.writeFileSync(path.join(dir, 'core-manifest.json'), manifest);
          fs.writeFileSync(
            path.join(dir, 'sw.js'),
            'const CORE_MANIFEST=' +
              manifest +
              ';\nconst BOOT_HTML=' +
              JSON.stringify(boot) +
              ';\n' +
              worker,
          );
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
