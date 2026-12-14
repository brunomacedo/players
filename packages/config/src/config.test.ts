import { describe, expect, it } from 'vitest';
import { resolveFormat } from './index';

// Validação e defaults são cobertos por spec/conformance/config.json
// (packages/player/src/conformance.test.ts).

describe('resolveFormat', () => {
  it.each([
    ['https://x.com/a.m3u8?token=1', 'hls'],
    ['https://x.com/a.mpd', 'dash'],
    ['https://x.com/a.mp4', 'mp4'],
  ])('%s -> %s', (url, format) => {
    expect(resolveFormat({ url, format: undefined })).toBe(format);
  });

  it('respeita format explícito', () => {
    expect(resolveFormat({ url: 'https://x.com/manifest', format: 'dash' })).toBe('dash');
  });
});
