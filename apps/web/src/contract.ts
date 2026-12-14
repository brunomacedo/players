/**
 * Contrato de engine no navegador: roda spec/conformance/engine.json em cada engine web.
 * O e2e (e2e/contract.e2e.mjs) chama `window.__contract`. Também dá para rodar à mão no console.
 */
import { type EngineName, parsePlayerConfig } from '@players/config';
import { type EngineFactory, probeEmeKeySystems } from '@players/core';
import { type ContractFile, caseApplies, runContractCase } from '@players/core/contract';
import { ENGINES } from '@players/player';
import contractJson from '../../../spec/conformance/engine.json';

const file = contractJson as unknown as ContractFile;
const stage = document.getElementById('stage') as HTMLElement;
const log = document.getElementById('log') as HTMLElement;
const baseUrl = new URL('fixtures/', location.href).href;

/** Engines web com implementação real (stubs declaram capacidades vazias e não rodam casos). */
const engineNames = Object.keys(ENGINES) as EngineName[];

async function createEngine(name: EngineName) {
  // <video> novo por caso: nada (tempo, chaves de DRM, buffer) vaza de um caso para outro.
  const video = document.createElement('video');
  video.setAttribute('playsinline', '');
  stage.replaceChildren(video);
  const load = ENGINES[name] as () => Promise<EngineFactory>;
  const factory = await load();
  const engine = factory({ options: parsePlayerConfig({ engine: name }).engineOptions });
  engine.attach(video);
  return engine;
}

async function run(engineName: EngineName, caseName: string) {
  const c = file.cases.find((x) => x.name === caseName);
  if (!c) throw new Error(`Caso inexistente: ${caseName}`);
  const engine = await createEngine(engineName);
  const device = await probeEmeKeySystems();
  const content = file.contents[c.content];
  if (!content || !caseApplies(content, engine, device)) {
    await engine.destroy();
    return { status: 'skipped' as const };
  }
  const result = await runContractCase(file, c, { engine, baseUrl });
  return {
    status: result.ok ? ('passed' as const) : ('failed' as const),
    failure: result.failure,
    snapshot: { state: result.snapshot.state, errorCode: result.snapshot.errorCode },
    events: result.events.map((e) =>
      e.type === 'time' ? `time ${e.currentTime.toFixed(1)}/${e.duration.toFixed(1)}` : e.type,
    ),
  };
}

async function runAll() {
  const lines: string[] = [];
  for (const c of file.cases) {
    for (const engine of engineNames) {
      const r = await run(engine, c.name);
      lines.push(
        `${r.status.padEnd(7)} ${engine.padEnd(9)} ${c.name}${'failure' in r && r.failure ? ` -> ${r.failure}` : ''}`,
      );
      log.textContent = lines.join('\n');
    }
  }
  return lines;
}

Object.assign(window, {
  __contract: { cases: file.cases.map((c) => c.name), engines: engineNames, run, runAll },
});
