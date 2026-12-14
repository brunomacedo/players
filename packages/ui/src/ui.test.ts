import { parsePlayerConfig } from '@players/config';
import { formatTime } from '@players/spec';
import { describe, expect, it } from 'vitest';
import { applyTokens } from './tokens';

describe('formatTime', () => {
  it.each([
    [0, '0:00'],
    [75, '1:15'],
    [3725, '1:02:05'],
    [Number.NaN, '0:00'],
  ])('%s -> %s', (input, output) => expect(formatTime(input)).toBe(output));
});

describe('applyTokens', () => {
  it('aplica as cores do cliente como variáveis CSS', () => {
    const root = document.createElement('div');
    applyTokens(root, parsePlayerConfig({ theme: { primaryColor: '#123456' } }).theme);
    expect(root.style.getPropertyValue('--pl-primary')).toBe('#123456');
  });
});
