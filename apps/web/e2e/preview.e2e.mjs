// Teste ponta a ponta do SDK web num navegador real (Chromium via Playwright).
// Roda contra o build de produção (apps/web/dist/preview.html) com o vídeo local
// spec/fixtures/sample.mp4, sem depender de rede.
// Uso: pnpm e2e (faz o build antes).
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { preview } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let server;
let browser;
let baseUrl;

before(async () => {
  server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  baseUrl = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
});

/** Abre o preview e falha o teste em qualquer erro de JS da página. */
async function open(contextOptions = { viewport: { width: 1280, height: 900 } }) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${baseUrl}preview.html`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, {
    timeout: 15000,
  });
  return { page, errors, close: () => context.close() };
}

/** Controles visíveis = botão play/pause desenhado (lista de desenho, data-pl-id). */
const CONTROLS = '[data-pl-id="playPause"]';
const state = (page) => page.evaluate(() => document.body.dataset.state);
const time = (page) => page.evaluate(() => document.querySelector('video').currentTime);
const focused = (page) =>
  page.evaluate(() => document.querySelector('.is-focused')?.dataset.navId ?? null);
const waitState = (page, s) =>
  page.waitForFunction((x) => document.body.dataset.state === x, s, { timeout: 10000 });

describe('preview do player (SDK web)', () => {
  test('D-PAD: tocar, selo de classificação, seek, auto-hide e voltar', async () => {
    const { page, errors, close } = await open();
    assert.equal(await focused(page), 'playPause', 'foco inicial vem de spec/layout.json');

    await page.keyboard.press('Enter');
    await waitState(page, 'playing');
    const badge = page.locator('[data-pl-id="ageRating.rating"]');
    await badge.waitFor();
    assert.equal(await badge.innerText(), '12');
    assert.equal(
      await page.locator('[data-pl-id="ageRating.text"]').innerText(),
      'Violência, Linguagem imprópria',
    );

    await page.keyboard.press('ArrowUp');
    assert.equal(await focused(page), 'seekbar');
    const before = await time(page);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    assert.ok((await time(page)) >= before + 9, 'seta direita no seekbar avança 10 s');

    // Sem interação por 5 s (spec: controlsHideAfterSeconds), os controles somem.
    await page.locator(CONTROLS).waitFor({ state: 'detached', timeout: 8000 });
    const hiddenAt = await time(page);
    await page.keyboard.press('ArrowLeft');
    await page.locator(CONTROLS).waitFor();
    assert.ok((await time(page)) >= hiddenAt, 'primeira tecla só revela os controles, sem seek');

    // Selo some depois de displaySeconds (10 s).
    await badge.waitFor({ state: 'detached', timeout: 12000 });

    await page.keyboard.press('Escape');
    await page.locator(CONTROLS).waitFor({ state: 'detached' });
    assert.equal(await state(page), 'playing', 'voltar com controles visíveis só esconde');

    await page.keyboard.press(' ');
    await waitState(page, 'paused');
    assert.deepEqual(errors, []);
    await close();
  });

  test('trocar a engine para hls.js mantém o mesmo comportamento', async () => {
    const { page, errors, close } = await open();
    await page.click('[data-engine="hlsjs"]');
    await page.waitForFunction(() => document.body.dataset.engine === 'hlsjs');
    await waitState(page, 'playing');
    await page.locator('[data-pl-id="ageRating.rating"]').waitFor();
    await page.click('[data-key="MediaPlayPause"]');
    await waitState(page, 'paused');
    assert.deepEqual(errors, []);
    await close();
  });

  test('celular: toque revela os controles e a página não rola de lado', async () => {
    const { page, errors, close } = await open({ ...devices['iPhone 13'] });
    await page.locator(CONTROLS).waitFor();
    await page.click('[data-key="Enter"]');
    await waitState(page, 'playing');
    await page.locator(CONTROLS).waitFor({ state: 'detached', timeout: 8000 });
    await page.locator('.pl-overlay').tap();
    await page.locator(CONTROLS).waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 0, `sem rolagem horizontal (sobra ${overflow}px)`);
    assert.deepEqual(errors, []);
    await close();
  });

  test('tema do cliente e tamanhos da spec escalados pela altura do player', async () => {
    const { page, close } = await open();
    await page.click('[data-color="#0055FF"]');
    await page.waitForFunction(
      () =>
        document.querySelector('.pl-root')?.style.getPropertyValue('--pl-primary') === '#0055FF',
    );
    await page.locator(CONTROLS).waitFor();
    const size = await page.evaluate(() => {
      const root = document.querySelector('.pl-root');
      const button = document.querySelector('[data-pl-id="playPause"]');
      return { h: root.clientHeight, button: button.offsetWidth };
    });
    // spec/theme.json: buttonSize 88 numa tela de 1080.
    assert.ok(Math.abs(size.button - (88 * size.h) / 1080) < 1);
    await close();
  });
});
