import { parseContentConfig } from '@players/config';
import { describe, expect, it } from 'vitest';
import { PlayerError } from './errors';
import { initialSnapshot, type PlayerAction, type PlayerSnapshot, reduce } from './state';

const content = parseContentConfig({ url: 'https://cdn.example.com/a.m3u8' });
const run = (actions: PlayerAction[], from: PlayerSnapshot = initialSnapshot) =>
  actions.reduce(reduce, from);

describe('reduce', () => {
  it('fluxo feliz: load -> ready -> playing -> paused -> ended', () => {
    let s = run([{ type: 'load', content }]);
    expect(s.state).toBe('loading');
    s = run([{ type: 'ready', duration: 60, live: false }], s);
    expect(s.state).toBe('ready');
    s = run([{ type: 'playing' }], s);
    expect(s).toMatchObject({ state: 'playing', hasStarted: true });
    s = run([{ type: 'paused' }], s);
    expect(s.state).toBe('paused');
    s = run([{ type: 'ended' }], s);
    expect(s.state).toBe('ended');
  });

  it('ignora "paused" antes do primeiro play (autoplay bloqueado)', () => {
    const s = run([
      { type: 'load', content },
      { type: 'ready', duration: 10, live: false },
      { type: 'paused' },
    ]);
    expect(s.state).toBe('ready');
  });

  it('load preserva volume e mudo, e limpa o resto', () => {
    const s = run([
      { type: 'volume', volume: 0.3, muted: true },
      { type: 'error', error: new PlayerError('NETWORK', 'x') },
      { type: 'load', content },
    ]);
    expect(s).toMatchObject({ volume: 0.3, muted: true, error: null, state: 'loading' });
  });

  it('live vem do conteúdo quando informado, senão da engine', () => {
    const live = parseContentConfig({ url: 'https://cdn.example.com/a.m3u8', live: true });
    expect(
      run([
        { type: 'load', content: live },
        { type: 'ready', duration: 0, live: false },
      ]).live,
    ).toBe(true);
    expect(
      run([
        { type: 'load', content },
        { type: 'ready', duration: Infinity, live: true },
      ]).live,
    ).toBe(true);
  });

  it('selo de classificação só aparece se o conteúdo tiver ageRating', () => {
    expect(run([{ type: 'load', content }, { type: 'ageRatingShow' }]).ageRatingVisible).toBe(
      false,
    );
    const rated = parseContentConfig({
      url: 'https://cdn.example.com/a.m3u8',
      ageRating: { rating: '12' },
    });
    expect(
      run([{ type: 'load', content: rated }, { type: 'ageRatingShow' }]).ageRatingVisible,
    ).toBe(true);
  });

  it('início de anúncio esconde o selo de classificação', () => {
    const rated = parseContentConfig({
      url: 'https://cdn.example.com/a.m3u8',
      ageRating: { rating: '12' },
    });
    const s = run([
      { type: 'load', content: rated },
      { type: 'ageRatingShow' },
      { type: 'adBreakStart' },
    ]);
    expect(s).toMatchObject({ adActive: true, ageRatingVisible: false });
  });
});
