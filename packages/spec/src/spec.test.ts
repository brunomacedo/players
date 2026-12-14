import { describe, expect, it } from 'vitest';
import configSchema from '../../../spec/config.schema.json';
import { ageRatings, engineSpec, keys, layout, stateMachine, strings, theme } from './data';
import { choose, evaluate } from './rules';
import type { Condition } from './types';

/** Consistência interna da spec: referências quebradas falham aqui, antes de qualquer SDK. */
describe('integridade da spec', () => {
  it('todo id da grade de foco tem controle e todo controle está na grade', () => {
    const inRows = layout.rows.flat().sort();
    expect(Object.keys(layout.controls).sort()).toEqual(inRows);
    expect(inRows).toContain(layout.initialFocus);
  });

  it('todos os idiomas têm as mesmas chaves', () => {
    const base = Object.keys(strings['pt-BR'] ?? {}).sort();
    for (const table of Object.values(strings)) expect(Object.keys(table).sort()).toEqual(base);
  });

  it('rótulos usados no layout e na classificação existem nos textos', () => {
    const used = new Set<string>(['live', 'ad', 'error']);
    const ctxs = [{ activelyPlaying: true }, { activelyPlaying: false }];
    for (const control of Object.values(layout.controls)) {
      for (const ctx of ctxs) used.add(String(choose(control.label, ctx)));
    }
    for (const system of Object.values(ageRatings)) {
      for (const entry of Object.values(system)) used.add(entry.label);
    }
    for (const key of used) expect(strings['pt-BR']).toHaveProperty(key);
  });

  it('tabela de classificação bate com o enum do schema', () => {
    const ratingEnum = configSchema.$defs.contentConfig.properties.ageRating.properties.rating.enum;
    expect(Object.keys(ageRatings.BR ?? {}).sort()).toEqual([...ratingEnum].sort());
  });

  it('estados usados em `set` existem', () => {
    for (const steps of Object.values(stateMachine.events)) {
      for (const step of steps) {
        const state = step.set?.state;
        if (state !== undefined) expect(stateMachine.states).toContain(state);
      }
    }
  });

  it('teclas mapeadas são teclas lógicas', () => {
    const mapped = [
      ...Object.values(keys.browser.byKey),
      ...Object.values(keys.browser.byKeyCode),
      ...Object.values(keys.android.byKeyCode),
    ];
    for (const key of mapped) expect(keys.logical).toContain(key);
  });

  it('todo evento de engine é um evento da máquina de estados', () => {
    for (const event of Object.keys(engineSpec.events)) {
      expect(Object.keys(stateMachine.events)).toContain(event);
    }
  });

  it('DRM: preferências só usam sistemas conhecidos, que também existem no schema', () => {
    const known = Object.keys(engineSpec.drm.keySystems).sort();
    const inSchema = Object.keys(configSchema.$defs.contentConfig.properties.drm.properties).sort();
    expect(inSchema).toEqual(known);
    for (const order of Object.values(engineSpec.drm.preference)) {
      for (const ks of order) expect(known).toContain(ks);
    }
  });

  it('tamanhos do tema são números positivos', () => {
    for (const value of Object.values(theme.sizes)) expect(value).toBeGreaterThan(0);
  });
});

describe('linguagem de condições', () => {
  const ctx = { state: 'playing', duration: 10, live: false, config: { modules: { ads: true } } };

  it.each([
    [true, true],
    [false, false],
    [{ state: 'playing' }, true],
    [{ state: { in: ['paused', 'playing'] } }, true],
    [{ duration: { gt: 5 } }, true],
    [{ duration: { lt: 5 } }, false],
    [{ 'config.modules.ads': true }, true],
    [{ missing: null }, true],
    [{ missing: { exists: true } }, false],
    [{ not: { live: true } }, true],
    [{ any: [{ live: true }, { state: 'playing' }] }, true],
    [{ all: [{ live: true }, { state: 'playing' }] }, false],
  ])('%j -> %s', (condition, expected) => {
    expect(evaluate(condition as Condition, ctx)).toBe(expected);
  });

  it('operador desconhecido falha alto', () => {
    expect(() => evaluate({ state: { regex: 'x' } }, ctx)).toThrow(/Operador/);
  });
});
