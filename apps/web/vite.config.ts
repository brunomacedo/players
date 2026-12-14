import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o mesmo dist/ roda num site e dentro dos pacotes de TV (file://).
  base: './',
  build: {
    // Mínimo suportado: Tizen 5 (Chromium 63) e webOS 5 (Chromium 68). Veja docs/plataformas.md.
    target: ['chrome63', 'safari14', 'firefox90'],
    // Engines (Shaka ~600 kB, hls.js ~400 kB) já ficam em chunks separados, carregados sob demanda.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      // index.html: app de demonstração. preview.html: preview com vídeo local (usado no e2e).
      input: { index: 'index.html', preview: 'preview.html' },
    },
  },
});
