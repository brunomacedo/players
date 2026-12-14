import { parsePlayerConfig } from '@players/config';
import { describe, expect, it } from 'vitest';
import { formatTime } from './format';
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
  it('escala os tamanhos da spec pela altura do player e aplica o tema', () => {
    const root = document.createElement('div');
    Object.defineProperty(root, 'clientHeight', { value: 540 });
    applyTokens(root, parsePlayerConfig({ theme: { primaryColor: '#123456' } }).theme);
    expect(root.style.getPropertyValue('--pl-button-size')).toBe('44px'); // 88 * 0.5
    expect(root.style.getPropertyValue('--pl-focus-scale')).toBe('1.12');
    expect(root.style.getPropertyValue('--pl-primary')).toBe('#123456');
  });
});
