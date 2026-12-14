// Gate de paridade do SDK web: cada caso de spec/conformance/ui.json é desenhado de verdade
// (apps/web/dist/ui.html) e cada item da lista de desenho (buildScene) precisa estar no DOM,
// na posição e no tamanho da spec. O SDK Android faz o mesmo no emulador (UiParityTest).
// Prints em apps/web/e2e/out/ (a CI publica como artefato para comparar com o Android).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
const spec = (file) => JSON.parse(readFileSync(join(root, '../../spec', file), 'utf8'));
const cases = spec('conformance/ui.json').cases;
// Mesmo quadro do teste Android: 960x540 (escala 0,5).
const W = 960;
const H = 540;
const TOLERANCE = 1;

let server;
let browser;
let baseUrl;

before(async () => {
  mkdirSync(out, { recursive: true });
  server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  baseUrl = server.resolvedUrls.local[0];
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
});

/** Caixa esperada em pixels reais; foco (scale) cresce a partir do centro, como no Android. */
function expected(item, scale) {
  const s = item.scale ?? 1;
  const w = item.w === null ? null : item.w * scale * s;
  const h = item.h * scale * s;
  const x = item.x * scale - (item.w === null ? 0 : (item.w * scale * (s - 1)) / 2);
  const y = item.y * scale - (item.h * scale * (s - 1)) / 2;
  return { x, y, w, h };
}

describe('paridade: SDK web desenha a lista de desenho da spec', () => {
  cases.forEach((c, index) => {
    test(c.name, async () => {
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`${baseUrl}ui.html?case=${index}&w=${W}&h=${H}`);
      await page.waitForFunction(() => document.body.dataset.state === 'ready');
      // Spinner parado: medição e print estáveis (o Android também desenha o quadro inicial).
      await page.addStyleTag({ content: '.pl-spinner { animation: none !important; }' });

      const { items, rendered, fonts } = await page.evaluate(
        async ({ index, W, H }) => {
          const { buildSceneForCase } = window.__ui;
          const items = buildSceneForCase(index, W, H);
          const rendered = {};
          for (const el of document.querySelectorAll('[data-pl-id]')) {
            const r = el.getBoundingClientRect();
            rendered[el.dataset.plId] = { x: r.left, y: r.top, w: r.width, h: r.height };
          }
          const fonts = ['400', '700'].map((w) => document.fonts.check(`${w} 20px Roboto`));
          return { items, rendered, fonts };
        },
        { index, W, H },
      );

      assert.deepEqual(fonts, [true, true], 'fontes da spec (Roboto) carregadas');
      assert.deepEqual(
        Object.keys(rendered).sort(),
        items.map((i) => i.id).sort(),
        'cada item da cena tem exatamente um elemento',
      );
      const scale = H / 1080;
      for (const item of items) {
        const want = expected(item, scale);
        const got = rendered[item.id];
        const near = (a, b, what) =>
          assert.ok(Math.abs(a - b) <= TOLERANCE, `${item.id}.${what}: esperado ${b}, obtido ${a}`);
        near(got.y, want.y, 'y');
        near(got.h, want.h, 'h');
        if (want.w === null) {
          // Rótulo: largura do texto. Confere o ponto de ancoragem.
          const anchorX = item.anchor === 'center' ? got.x + got.w / 2 : got.x;
          near(anchorX, want.x, 'x(anchor)');
          assert.ok(got.w > 2 * (item.padX ?? 0) * scale, `${item.id}: rótulo sem texto`);
        } else {
          near(got.x, want.x, 'x');
          near(got.w, want.w, 'w');
        }
      }
      await page.screenshot({ path: join(out, `ui-${String(index).padStart(2, '0')}.png`) });
      assert.deepEqual(errors, []);
      await page.close();
    });
  });
});
