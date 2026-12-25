import { createReadStream, existsSync, statSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { resolve, sep } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Map tiles and label fonts (1.3 GB) stay out of the build. nginx serves them in production, this does it locally.
const kartendateien = (): Plugin => {
  const ordner = resolve(process.env.KARTE_DIR ?? 'karte');
  const liefere = (req: Connect.IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const datei = resolve(ordner, '.' + decodeURIComponent((req.url ?? '/').split('?')[0]!));
    if (!datei.startsWith(ordner + sep) || !existsSync(datei) || !statSync(datei).isFile()) return next();
    const gross = statSync(datei).size;
    const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    const von = r ? +r[1]! : 0;
    const bis = r && r[2] ? Math.min(+r[2], gross - 1) : gross - 1;
    res.writeHead(r ? 206 : 200, { 'Accept-Ranges': 'bytes', 'Content-Length': bis - von + 1, 'Content-Type': 'application/octet-stream', ...(r ? { 'Content-Range': `bytes ${von}-${bis}/${gross}` } : {}) });
    createReadStream(datei, { start: von, end: bis }).pipe(res);
  };
  return {
    name: 'kartendateien',
    configureServer: (s) => { s.middlewares.use('/karte', liefere); },
    configurePreviewServer: (s) => { s.middlewares.use('/karte', liefere); },
  };
};

export default defineConfig({
  plugins: [react(), kartendateien()],
  worker: { format: 'es' },
  preview: { allowedHosts: ['.ts.net'] },
  build: { chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'] },
});
