import { engineSpec } from '@players/spec';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLAYER_ERROR_CODES } from './errors';
import { createPlayerCore } from './player';
import type { Plugin, PluginContext } from './plugin';
import { createFakeEngine } from './testing/fake-engine';

const url = 'https://cdn.example.com/a.m3u8';

describe('createPlayerCore', () => {
  it('load com autoplay chama load e play na engine', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({ config: {}, engine });
    await player.load({ url, startTime: 5 });
    expect(engine.calls).toEqual(['load', 'seek:5', 'play']);
    expect(player.getSnapshot().state).toBe('playing');
  });

  it('sem autoplay fica em ready', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({ config: { autoplay: false }, engine });
    await player.load({ url });
    expect(player.getSnapshot().state).toBe('ready');
  });

  it('togglePlay alterna entre tocar e pausar', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({ config: {}, engine });
    await player.load({ url });
    await player.togglePlay();
    expect(player.getSnapshot().state).toBe('paused');
    await player.togglePlay();
    expect(player.getSnapshot().state).toBe('playing');
  });

  it('seek é limitado à duração', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({ config: {}, engine });
    await player.load({ url });
    player.seek(500);
    player.seekBy(-1000);
    expect(engine.calls.slice(-2)).toEqual(['seek:100', 'seek:0']);
  });

  it('erro de load vira estado error', async () => {
    const engine = createFakeEngine();
    engine.load = () => Promise.reject(new Error('404'));
    const player = createPlayerCore({ config: {}, engine });
    await player.load({ url });
    expect(player.getSnapshot()).toMatchObject({ state: 'error' });
    expect(player.getSnapshot().error?.message).toBe('404');
  });

  it('respeita módulos desligados na config', () => {
    const setup = vi.fn();
    const ads: Plugin = { name: 'ads', setup };
    createPlayerCore({
      config: { modules: { ads: false } },
      engine: createFakeEngine(),
      plugins: [ads],
    });
    expect(setup).not.toHaveBeenCalled();
    createPlayerCore({
      config: { modules: { ads: true } },
      engine: createFakeEngine(),
      plugins: [ads],
    });
    expect(setup).toHaveBeenCalledOnce();
  });

  it('destroy limpa plugins e engine', async () => {
    const cleanup = vi.fn();
    const engine = createFakeEngine();
    const player = createPlayerCore({
      config: {},
      engine,
      plugins: [{ name: 'custom', setup: () => cleanup }],
    });
    await player.destroy();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(engine.calls).toContain('destroy');
  });
});

describe('classificação indicativa (regra da spec + timers do core)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('mostra o selo ao começar a tocar e esconde após displaySeconds', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({ config: {}, engine });
    await player.load({ url, ageRating: { rating: '16', displaySeconds: 3 } });
    expect(player.getSnapshot().ageRatingVisible).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(player.getSnapshot().ageRatingVisible).toBe(false);
  });

  it('espera o pre-roll terminar para mostrar o selo', async () => {
    const engine = createFakeEngine();
    let dispatch: PluginContext['dispatch'] = () => {};
    const ads: Plugin = {
      name: 'ads',
      setup: (ctx) => {
        dispatch = ctx.dispatch;
        return undefined;
      },
    };
    const player = createPlayerCore({
      config: { modules: { ads: true }, autoplay: false },
      engine,
      plugins: [ads],
    });
    await player.load({ url, ageRating: { rating: '16' } });
    dispatch({ type: 'adBreakStart' });
    engine.emit({ type: 'playing' });
    expect(player.getSnapshot().ageRatingVisible).toBe(false);
    dispatch({ type: 'adBreakEnd' });
    engine.emit({ type: 'playing' });
    expect(player.getSnapshot().ageRatingVisible).toBe(true);
  });

  it('não aparece quando o módulo está desligado', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({
      config: { modules: { ageRating: false } },
      engine,
    });
    await player.load({ url, ageRating: { rating: '16' } });
    expect(player.getSnapshot().ageRatingVisible).toBe(false);
  });
});

describe('DRM (spec/engine.json)', () => {
  const drm = {
    widevine: { licenseUrl: 'https://lic.example.com/wv' },
    playready: { licenseUrl: 'https://lic.example.com/pr' },
  };

  it('códigos de erro iguais aos da spec', () => {
    expect([...PLAYER_ERROR_CODES]).toEqual(engineSpec.errorCodes);
  });

  it('a engine recebe só o sistema escolhido pela preferência da plataforma', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({
      config: { autoplay: false },
      engine,
      platform: 'tizen',
      probeKeySystems: async () => ['widevine', 'playready'],
    });
    await player.load({ url, drm });
    expect(Object.keys(engine.loaded?.drm ?? {})).toEqual(['playready']);
  });

  it('sem sistema suportado vira erro DRM e a engine nem carrega', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({
      config: {},
      engine,
      probeKeySystems: async () => ['fairplay'],
    });
    await player.load({ url, drm });
    expect(engine.calls).not.toContain('load');
    expect(player.getSnapshot()).toMatchObject({ state: 'error', errorCode: 'DRM' });
  });

  it('sistema suportado pelo aparelho mas não pela engine não é usado', async () => {
    const engine = createFakeEngine();
    const player = createPlayerCore({
      config: {},
      engine,
      probeKeySystems: async () => ['clearkey'],
    });
    await player.load({ url, drm: { clearkey: { keys: { ['a'.repeat(32)]: 'b'.repeat(32) } } } });
    expect(player.getSnapshot().errorCode).toBe('DRM');
  });
});
