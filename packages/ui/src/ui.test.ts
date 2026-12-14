import { parseContentConfig, parsePlayerConfig } from '@players/config';
import { initialSnapshot, type PlayerSnapshot } from '@players/core';
import type { NavKey } from '@players/navigation';
import { describe, expect, it } from 'vitest';
import { formatTime } from './format';
import { decideInput } from './input-rules';
import { isControlEnabled } from './layout';

const config = parsePlayerConfig({});
const content = parseContentConfig({ url: 'https://cdn.example.com/a.m3u8' });
const playing: PlayerSnapshot = {
  ...initialSnapshot,
  state: 'playing',
  content,
  duration: 100,
  currentTime: 50,
};

const decide = (key: NavKey, extra: Partial<Parameters<typeof decideInput>[0]> = {}) =>
  decideInput({
    key,
    snapshot: playing,
    config,
    controlsVisible: true,
    focused: 'playPause',
    ...extra,
  });

describe('decideInput (regras D-PAD)', () => {
  it('com controles escondidos, a primeira seta só mostra os controles', () => {
    expect(decide('left', { controlsVisible: false })).toEqual([{ type: 'showControls' }]);
  });

  it('voltar esconde controles tocando, e sai quando já estão escondidos', () => {
    expect(decide('back')).toEqual([{ type: 'hideControls' }]);
    expect(decide('back', { controlsVisible: false })).toEqual([{ type: 'exit' }]);
  });

  it('voltar pausado sai do player', () => {
    expect(decide('back', { snapshot: { ...playing, state: 'paused' } })).toEqual([
      { type: 'exit' },
    ]);
  });

  it('setas no seekbar fazem seek pelo passo da config', () => {
    expect(decide('right', { focused: 'seekbar' })).toContainEqual({ type: 'seekBy', seconds: 10 });
    expect(decide('left', { focused: 'seekbar' })).toContainEqual({ type: 'seekBy', seconds: -10 });
  });

  it('setas fora do seekbar movem o foco', () => {
    expect(decide('up')).toContainEqual({ type: 'moveFocus', direction: 'up' });
  });

  it('teclas de mídia funcionam mesmo com controles escondidos', () => {
    expect(decide('playPause', { controlsVisible: false })).toContainEqual({ type: 'togglePlay' });
  });

  it('não faz seek durante anúncio nem em ao vivo', () => {
    expect(decide('fastForward', { snapshot: { ...playing, adActive: true } })).toEqual([
      { type: 'showControls' },
    ]);
    expect(
      decide('right', { focused: 'seekbar', snapshot: { ...playing, live: true } }),
    ).toContainEqual({
      type: 'moveFocus',
      direction: 'right',
    });
  });

  it('OK no botão ativa o controle focado', () => {
    expect(decide('enter', { focused: 'forward' })).toContainEqual({ type: 'seekBy', seconds: 10 });
  });
});

describe('isControlEnabled', () => {
  it('esconde seek em ao vivo', () => {
    expect(isControlEnabled('seekbar', { ...playing, live: true })).toBe(false);
    expect(isControlEnabled('playPause', { ...playing, live: true })).toBe(true);
  });
});

describe('formatTime', () => {
  it.each([
    [0, '0:00'],
    [75, '1:15'],
    [3725, '1:02:05'],
    [Number.NaN, '0:00'],
  ])('%s -> %s', (input, output) => expect(formatTime(input)).toBe(output));
});
