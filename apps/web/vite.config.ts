import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import type { Connect } from 'vite';
import { defineConfig, type Plugin } from 'vite';

/** Mídias de teste compartilhadas por todos os SDKs (spec/fixtures), servidas em /fixtures. */
const FIXTURES = resolve(import.meta.dirname, '../../spec/fixtures');
const MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4s': 'video/iso.segment',
  '.mpd': 'application/dash+xml',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
};

function specFixtures(): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const path = decodeURIComponent((req.url ?? '').split('?')[0] ?? '');
    if (!path.startsWith('/fixtures/')) return next();
    const file = normalize(join(FIXTURES, path.slice('/fixtures/'.length)));
    if (!file.startsWith(FIXTURES) || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404;
      return res.end();
    }
    // Range é obrigatório: sem 206 o Chrome não consegue buscar (seek) em MP4 progressivo.
    const size = statSync(file).size;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    const start = range?.[1] ? Number(range[1]) : range?.[2] ? size - Number(range[2]) : 0;
    const end = range?.[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', end - start + 1);
    if (range) {
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    }
    createReadStream(file, { start, end }).pipe(res);
  };
  let outDir = '';
  return {
    name: 'players-spec-fixtures',
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer: (server) => {
      server.middlewares.use(serve);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(serve);
    },
    writeBundle: () => cpSync(FIXTURES, join(outDir, 'fixtures'), { recursive: true }),
  };
}

export default defineConfig({
  // Caminhos relativos: o mesmo dist/ roda num site e dentro dos pacotes de TV (file://).
  base: './',
  plugins: [specFixtures()],
  build: {
    // Mínimo suportado: Tizen 5 (Chromium 63) e webOS 5 (Chromium 68). Veja docs/plataformas.md.
    target: ['chrome63', 'safari14', 'firefox90'],
    // Engines (Shaka ~600 kB, hls.js ~400 kB) já ficam em chunks separados, carregados sob demanda.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      // index.html: demo. preview.html: preview com vídeo local. contract.html: contrato de engine (e2e).
      // ui.html: galeria de paridade (todos os casos de spec/conformance/ui.json desenhados).
      input: {
        index: 'index.html',
        preview: 'preview.html',
        contract: 'contract.html',
        ui: 'ui.html',
      },
    },
  },
});
