/**
 * Runner de spec/conformance/engine.json (contrato de engine) para o SDK web.
 * Roda no navegador de verdade (apps/web/contract.html, via e2e) porque precisa de mídia real.
 */
import type { ContentConfigInput } from '@players/config';
import { type Condition, evaluate, type KeySystem } from '@players/spec';
import type { EngineAdapter, EngineEvent } from '../engine';
import { createPlayerCore } from '../player';
import type { PlayerSnapshot } from '../state';

export interface ContractContent {
  fixture: string;
  format: 'hls' | 'dash' | 'mp4';
  drm?: Record<string, unknown>;
  /** Caso só vale onde este DRM NÃO existe (aparelho ou engine). */
  unsupportedKeySystem?: KeySystem;
}

export type ContractStep =
  | { do: 'load' | 'play' | 'pause' }
  | { do: 'seek'; seconds: number }
  | { do: 'setVolume'; value: number }
  | { do: 'setMuted'; value: boolean }
  | { waitForEvent: Condition }
  | { waitForState: Condition };

export interface ContractCase {
  name: string;
  content: string;
  steps: ContractStep[];
  expect: { snapshot: Partial<PlayerSnapshot> };
}

export interface ContractFile {
  timeoutSeconds: number;
  contents: Record<string, ContractContent>;
  cases: ContractCase[];
}

/** O caso vale para esta engine neste aparelho? */
export function caseApplies(
  content: ContractContent,
  engine: Pick<EngineAdapter, 'capabilities'>,
  deviceKeySystems: readonly KeySystem[],
): boolean {
  const { formats, keySystems } = engine.capabilities;
  if (!formats.includes(content.format)) return false;
  const usable = (ks: KeySystem) => keySystems.includes(ks) && deviceKeySystems.includes(ks);
  if (content.unsupportedKeySystem) return !usable(content.unsupportedKeySystem);
  const needed = Object.keys(content.drm ?? {}) as KeySystem[];
  return needed.every(usable);
}

export interface ContractResult {
  ok: boolean;
  failure?: string;
  snapshot: PlayerSnapshot;
  events: EngineEvent[];
}

/** Compara como `toMatchObject` (só as chaves esperadas). */
function partialMismatch(expected: object, actual: object): string | null {
  for (const [key, value] of Object.entries(expected)) {
    const got = (actual as Record<string, unknown>)[key];
    if (JSON.stringify(got ?? null) !== JSON.stringify(value)) {
      return `${key}: esperado ${JSON.stringify(value)}, obtido ${JSON.stringify(got)}`;
    }
  }
  return null;
}

/** Executa um caso. `baseUrl` aponta para a pasta spec/fixtures servida pelo SDK. */
export async function runContractCase(
  file: ContractFile,
  c: ContractCase,
  {
    engine,
    baseUrl,
    platform = 'web',
  }: { engine: EngineAdapter; baseUrl: string; platform?: string },
): Promise<ContractResult> {
  const { fixture, format, drm } = file.contents[c.content] as ContractContent;
  const events: EngineEvent[] = [];
  const player = createPlayerCore({ config: { autoplay: false }, engine, platform });
  engine.subscribe((event) => events.push(event));
  const timeoutMs = file.timeoutSeconds * 1000;

  const waitFor = (what: string, test: () => boolean) =>
    new Promise<void>((resolve, reject) => {
      const started = Date.now();
      const tick = () => {
        if (test()) return resolve();
        if (Date.now() - started > timeoutMs) return reject(new Error(`timeout esperando ${what}`));
        setTimeout(tick, 50);
      };
      tick();
    });

  let failure: string | undefined;
  try {
    for (const [index, step] of c.steps.entries()) {
      if ('waitForEvent' in step) {
        const cond = step.waitForEvent;
        // Eventos já recebidos contam: a engine pode ter emitido antes do passo começar.
        await waitFor(`evento ${JSON.stringify(cond)} (passo ${index})`, () =>
          events.some((e) =>
            evaluate(cond, { ...e, ...('error' in e ? { code: e.error.code } : {}) }),
          ),
        );
        continue;
      }
      if ('waitForState' in step) {
        const cond = step.waitForState;
        await waitFor(`estado ${JSON.stringify(cond)} (passo ${index})`, () =>
          evaluate(cond, player.getSnapshot() as unknown as Record<string, unknown>),
        );
        continue;
      }
      switch (step.do) {
        case 'load':
          await player.load({
            url: new URL(fixture, baseUrl).href,
            format,
            drm,
          } as ContentConfigInput);
          break;
        case 'play':
          await player.play();
          break;
        case 'pause':
          player.pause();
          break;
        case 'seek':
          player.seek(step.seconds);
          break;
        case 'setVolume':
          player.setVolume(step.value);
          break;
        case 'setMuted':
          player.setMuted(step.value);
          break;
      }
    }
    const mismatch = partialMismatch(c.expect.snapshot, player.getSnapshot());
    if (mismatch) failure = `snapshot final: ${mismatch}`;
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }
  const snapshot = player.getSnapshot();
  await player.destroy();
  return { ok: !failure, failure, snapshot, events };
}
