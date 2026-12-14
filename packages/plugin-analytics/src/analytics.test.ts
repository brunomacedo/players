import { createPlayerCore } from '@players/core';
import { createFakeEngine } from '@players/core/testing';
import { describe, expect, it } from 'vitest';
import { type AnalyticsEvent, createAnalyticsPlugin } from './index';

describe('createAnalyticsPlugin', () => {
  it('entrega eventos normalizados ao sink', async () => {
    const events: AnalyticsEvent[] = [];
    const player = createPlayerCore({
      config: { modules: { analytics: true } },
      engine: createFakeEngine(),
      plugins: [createAnalyticsPlugin((e) => events.push(e))],
    });
    await player.load({ url: 'https://cdn.example.com/a.m3u8', metadata: { id: 'ep-1' } });
    player.pause();
    expect(events.map((e) => e.name)).toEqual(['load', 'play', 'pause']);
    expect(events[0]?.metadata).toEqual({ id: 'ep-1' });
  });

  it('fica desligado por padrão (modules.analytics = false)', async () => {
    const events: AnalyticsEvent[] = [];
    const player = createPlayerCore({
      config: {},
      engine: createFakeEngine(),
      plugins: [createAnalyticsPlugin((e) => events.push(e))],
    });
    await player.load({ url: 'https://cdn.example.com/a.m3u8' });
    expect(events).toEqual([]);
  });
});
