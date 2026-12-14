// Contrato de engine (spec/conformance/engine.json) nas engines web reais, no Chromium.
// Cada caso roda em toda engine que declara o formato/DRM do conteúdo; todo caso precisa
// passar em pelo menos uma engine (senão a spec teria regra que nenhum SDK web testa).
// Uso: pnpm e2e (faz o build antes).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contract = JSON.parse(readFileSync(join(root, '../../spec/conformance/engine.json'), 'utf8'));
let server;
let browser;
let page;
const errors = [];

before(async () => {
  server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.resolvedUrls.local[0]}contract.html`);
  await page.waitForFunction(() => 'contract' in window || '__contract' in window);
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
});

describe('contrato de engine (web)', () => {
  for (const c of contract.cases) {
    test(c.name, async (t) => {
      const engines = await page.evaluate(() => window.__contract.engines);
      const results = {};
      for (const engine of engines) {
        results[engine] = await page.evaluate(
          ([e, name]) => window.__contract.run(e, name),
          [engine, c.name],
        );
      }
      t.diagnostic(
        Object.entries(results)
          .map(([e, r]) => `${e}: ${r.status}${r.failure ? ` (${r.failure})` : ''}`)
          .join(' | '),
      );
      for (const [engine, r] of Object.entries(results)) {
        assert.notEqual(
          r.status,
          'failed',
          `${engine}: ${r.failure}\neventos: ${JSON.stringify(r.events)}`,
        );
      }
      assert.ok(
        Object.values(results).some((r) => r.status === 'passed'),
        'nenhuma engine web rodou este caso',
      );
      assert.deepEqual(errors, []);
    });
  }
});
