/**
 * Roda spec/conformance/*.json contra o SDK web (TypeScript).
 * Todo SDK (web, Android...) tem um runner equivalente lendo os MESMOS arquivos.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ContentConfigSchema,
  PlayerConfigSchema,
  parseContentConfig,
  parsePlayerConfig,
} from '@players/config';
import { createFocusGrid, toNavKey } from '@players/navigation';
import {
  applyEvent,
  buildScene,
  buildView,
  decideInput,
  type Effect,
  icons,
  initUi,
  layout,
  type NavKey,
  reduceUi,
  SCENE_KINDS,
  type SceneItem,
  type SpecEvent,
  type SpecSnapshot,
  selectKeySystem,
  stateMachine,
  type UiEffect,
  type UiEvent,
  type UiReducerState,
} from '@players/spec';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const SPEC = join(import.meta.dirname, '../../../spec');
const read = <T>(file: string): T => JSON.parse(readFileSync(join(SPEC, file), 'utf8')) as T;

interface ReducerCase {
  name: string;
  config?: unknown;
  given?: Partial<SpecSnapshot>;
  events: SpecEvent[];
  expect: { snapshot?: Partial<SpecSnapshot>; effects?: Effect[] };
}

describe('conformance: reducer', () => {
  const { cases } = read<{ cases: ReducerCase[] }>('conformance/reducer.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const config = parsePlayerConfig(c.config ?? {});
    let snapshot: SpecSnapshot = { ...stateMachine.initial, ...c.given };
    const effects: Effect[] = [];
    for (const event of c.events) {
      const result = applyEvent(snapshot, event, config);
      snapshot = result.snapshot;
      effects.push(...result.effects);
    }
    if (c.expect.snapshot) expect(snapshot).toMatchObject(c.expect.snapshot);
    if (c.expect.effects) expect(effects).toEqual(c.expect.effects);
  });
});

interface InputFile {
  base: { snapshot: Partial<SpecSnapshot>; controlsVisible: boolean; focused: string | null };
  cases: Array<{
    name: string;
    given: {
      key: NavKey;
      controlsVisible?: boolean;
      focused?: string | null;
      snapshot?: Partial<SpecSnapshot>;
      config?: unknown;
    };
    expect: unknown[];
  }>;
}

describe('conformance: input', () => {
  const { base, cases } = read<InputFile>('conformance/input.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, { given, expect: expected }) => {
    const commands = decideInput({
      key: given.key,
      snapshot: { ...stateMachine.initial, ...base.snapshot, ...given.snapshot },
      config: parsePlayerConfig(given.config ?? {}),
      controlsVisible: given.controlsVisible ?? base.controlsVisible,
      focused: given.focused === undefined ? base.focused : given.focused,
    });
    expect(commands).toEqual(expected);
  });
});

interface FocusCase {
  name: string;
  enabled?: string[];
  start: string;
  moves: Array<'up' | 'down' | 'left' | 'right'>;
  expect: Array<string | null>;
  expectCurrent?: string;
}

describe('conformance: focus', () => {
  const { cases } = read<{ cases: FocusCase[] }>('conformance/focus.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const grid = createFocusGrid({
      layout: layout.rows,
      initial: c.start,
      isEnabled: (id) => !c.enabled || c.enabled.includes(id),
    });
    expect(c.moves.map((m) => grid.move(m))).toEqual(c.expect);
    if (c.expectCurrent) expect(grid.current).toBe(c.expectCurrent);
  });
});

interface UiReducerFile {
  base: { snapshot: Partial<SpecSnapshot>; state: UiReducerState };
  cases: Array<{
    name: string;
    given?: {
      init?: boolean;
      snapshot?: Partial<SpecSnapshot>;
      state?: Partial<UiReducerState>;
      config?: unknown;
    };
    steps: Array<{ snapshot?: Partial<SpecSnapshot>; event: UiEvent }>;
    expect: { state?: Partial<UiReducerState>; effects?: UiEffect[] };
  }>;
}

describe('conformance: ui-reducer', () => {
  const { base, cases } = read<UiReducerFile>('conformance/ui-reducer.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const config = parsePlayerConfig(c.given?.config ?? {});
    let snapshot: SpecSnapshot = {
      ...stateMachine.initial,
      ...base.snapshot,
      ...c.given?.snapshot,
    };
    const effects: UiEffect[] = [];
    let state: UiReducerState = { ...base.state, ...c.given?.state };
    if (c.given?.init) {
      const result = initUi({ snapshot, config });
      state = result.state;
      effects.push(...result.effects);
    }
    for (const step of c.steps) {
      snapshot = { ...snapshot, ...step.snapshot };
      const result = reduceUi(state, step.event, { snapshot, config });
      state = result.state;
      effects.push(...result.effects);
    }
    if (c.expect.state) expect(state).toMatchObject(c.expect.state);
    if (c.expect.effects) expect(effects).toEqual(c.expect.effects);
  });
});

describe('conformance: keys (browser)', () => {
  const { browser } = read<{
    browser: Array<{ key: string; keyCode: number; expect: NavKey | null }>;
  }>('conformance/keys.json');
  it.each(browser.map((c) => [`${JSON.stringify(c.key)}/${c.keyCode}`, c] as const))(
    '%s',
    (_name, c) => {
      expect(toNavKey({ key: c.key, keyCode: c.keyCode })).toBe(c.expect);
    },
  );
});

describe('conformance: config', () => {
  const { cases } = read<{
    cases: Array<{
      name: string;
      target: 'player' | 'content';
      input: unknown;
      valid: boolean;
      expect?: object;
    }>;
  }>('conformance/config.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const parse = c.target === 'player' ? parsePlayerConfig : parseContentConfig;
    if (!c.valid) {
      expect(() => parse(c.input)).toThrow();
      return;
    }
    expect(parse(c.input)).toMatchObject(c.expect ?? {});
  });
});

describe('conformance: drm', () => {
  const { cases } = read<{
    cases: Array<{
      name: string;
      platform: string;
      configured: string[];
      supported: string[];
      expect: string | null;
    }>;
  }>('conformance/drm.json');
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(selectKeySystem(c.platform, c.configured, c.supported)).toBe(c.expect);
  });
});

interface UiCase {
  name: string;
  config?: unknown;
  snapshot?: Partial<SpecSnapshot>;
  content?: unknown;
  controlsVisible: boolean;
  focused: string | null;
  expect: {
    overlays: Array<{ id: string }>;
    controls: Array<Array<Record<string, unknown>>> | null;
  };
}
const uiCases = read<{ cases: UiCase[] }>('conformance/ui.json').cases;
const sceneCases = read<{ cases: Array<{ ui: string; width: number; expect: SceneItem[] }> }>(
  'conformance/scene.json',
).cases;

function viewOf(c: UiCase) {
  const config = parsePlayerConfig(c.config ?? {});
  const view = buildView({
    snapshot: { ...stateMachine.initial, ...c.snapshot, content: c.content ?? null },
    config,
    controlsVisible: c.controlsVisible,
    focused: c.focused,
  });
  return { config, view };
}

describe('conformance: ui', () => {
  it.each(uiCases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(viewOf(c).view).toEqual(c.expect);
  });
});

describe('conformance: scene', () => {
  it.each(sceneCases.map((c) => [`${c.ui} (${c.width})`, c] as const))('%s', (_name, c) => {
    const ui = uiCases.find((u) => u.name === c.ui);
    if (!ui) throw new Error(`scene.json cita caso inexistente em ui.json: ${c.ui}`);
    const { config, view } = viewOf(ui);
    const scene = buildScene({ view, config, width: c.width });
    expect(scene.map((i) => i.id)).toEqual(c.expect.map((i) => i.id));
    scene.forEach((item, index) => {
      const expected = c.expect[index] as SceneItem;
      for (const key of ['x', 'y', 'w', 'h'] as const) {
        const a = item[key];
        const b = expected[key];
        if (a === null || b === null) expect(a).toBe(b);
        else expect(a, `${item.id}.${key}`).toBeCloseTo(b, 6);
      }
      expect({ ...item, x: 0, y: 0, w: 0, h: 0 }).toEqual({ ...expected, x: 0, y: 0, w: 0, h: 0 });
    });
  });
});

/**
 * Gate de "tudo em todos": cada peça de spec/layout.json precisa aparecer em algum caso de
 * ui.json/scene.json. Como todo SDK roda esses casos (lógica) e desenha cada caso de ui.json
 * nos e2e de paridade, uma peça nova na spec não passa sem existir em todos os players.
 */
describe('paridade: cobertura da spec pelos casos de conformidade', () => {
  const views = uiCases.map((c) => c.expect);
  const shownOverlays = new Set(views.flatMap((v) => v.overlays.map((o) => o.id)));
  const shownControls = views.flatMap((v) => v.controls?.flat() ?? []);
  const values = (spec: unknown): string[] =>
    Array.isArray(spec) ? spec.map((o: { value: unknown }) => String(o.value)) : [String(spec)];

  it.each(layout.overlays.map((o) => o.id))('overlay "%s" tem caso em ui.json', (id) => {
    expect(shownOverlays).toContain(id);
  });

  it.each(Object.entries(layout.controls))(
    'controle "%s": todas as variantes e ícones têm caso',
    (id, control) => {
      const shown = shownControls.filter((c) => c.id === id);
      expect(shown.length).toBeGreaterThan(0);
      for (const variant of control.kind === 'seekbar' ? values(control.variant) : []) {
        expect(shown.map((c) => c.variant)).toContain(variant);
      }
      for (const icon of control.kind === 'button' ? values(control.icon) : []) {
        expect(Object.keys(icons.paths)).toContain(icon);
        expect(shown.map((c) => c.icon)).toContain(icon);
      }
    },
  );

  it('todo tipo de item da lista de desenho aparece em scene.json', () => {
    const kinds = new Set(sceneCases.flatMap((c) => c.expect.map((i) => i.kind)));
    expect([...kinds].sort()).toEqual([...SCENE_KINDS].sort());
  });
});

describe('conformance: arquivos de conformidade', () => {
  // engine.json precisa de mídia e navegador de verdade: roda em apps/web/e2e/contract.e2e.mjs.
  it('todos os arquivos têm runner', () => {
    expect(readdirSync(join(SPEC, 'conformance')).sort()).toEqual([
      'config.json',
      'drm.json',
      'engine.json',
      'focus.json',
      'input.json',
      'keys.json',
      'reducer.json',
      'scene.json',
      'ui-reducer.json',
      'ui.json',
    ]);
  });
});

/** O zod do SDK web espelha spec/config.schema.json: mesmas chaves, enums e defaults. */
describe('paridade: zod x spec/config.schema.json', () => {
  type Node = Record<string, unknown>;
  const spec = read<{ $defs: Record<string, Node> }>('config.schema.json').$defs;
  const deref = (node: Node): Node => {
    const ref = node.$ref as string | undefined;
    const base = ref ? (spec[ref.replace('#/$defs/', '')] as Node) : node;
    const allOf = (node.allOf as Node[] | undefined)?.map(deref) ?? [];
    const merged: Node = { ...base, ...node };
    for (const part of allOf) {
      merged.properties = { ...(part.properties as Node), ...(merged.properties as Node) };
    }
    return merged;
  };
  /** Resumo comparável: { caminho: "enum|default" } para cada propriedade. */
  const summarize = (node: Node, path = ''): Record<string, string> => {
    const n = deref(node);
    const props = (n.properties ?? {}) as Record<string, Node>;
    const out: Record<string, string> = {};
    for (const [key, child] of Object.entries(props)) {
      const c = deref(child);
      const enumValues =
        (c.enum as unknown[] | undefined) ?? (c.const !== undefined ? [c.const] : []);
      out[`${path}${key}`] =
        `${JSON.stringify([...enumValues].sort())}|${JSON.stringify(c.default ?? null)}`;
      Object.assign(out, summarize(c, `${path}${key}.`));
    }
    return out;
  };
  const fromZod = (schema: z.ZodType) => summarize(z.toJSONSchema(schema, { io: 'input' }) as Node);

  it('config do player', () => {
    expect(fromZod(PlayerConfigSchema)).toEqual(summarize(spec.playerConfig as Node));
  });
  it('config de conteúdo', () => {
    expect(fromZod(ContentConfigSchema)).toEqual(summarize(spec.contentConfig as Node));
  });
});
