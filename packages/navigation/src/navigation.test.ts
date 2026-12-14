import { describe, expect, it } from 'vitest';
import { createFocusGrid } from './focus-grid';
import { toNavKey } from './keys';

describe('toNavKey', () => {
  it.each([
    [{ key: 'ArrowLeft', keyCode: 37 }, 'left'],
    [{ key: 'Unidentified', keyCode: 10009 }, 'back'], // Tizen Return
    [{ key: '', keyCode: 461 }, 'back'], // webOS Back
    [{ key: 'MediaPlayPause', keyCode: 179 }, 'playPause'],
    [{ key: 'Unidentified', keyCode: 415 }, 'play'],
    [{ key: 'a', keyCode: 65 }, null],
  ])('%o -> %s', (event, expected) => {
    expect(toNavKey(event)).toBe(expected);
  });
});

describe('createFocusGrid', () => {
  const layout = [['seekbar'], ['rewind', 'playPause', 'forward']];

  it('começa no initial e navega na linha', () => {
    const grid = createFocusGrid({ layout, initial: 'rewind' });
    expect(grid.move('right')).toBe('playPause');
    expect(grid.move('right')).toBe('forward');
    expect(grid.move('right')).toBeNull();
    expect(grid.current).toBe('forward');
  });

  it('sobe e desce entre linhas', () => {
    const grid = createFocusGrid({ layout, initial: 'forward' });
    expect(grid.move('up')).toBe('seekbar');
    expect(grid.move('up')).toBeNull();
    expect(grid.move('down')).toBe('playPause'); // centro da linha de botões
  });

  it('pula itens desabilitados', () => {
    let seekEnabled = true;
    const grid = createFocusGrid({
      layout,
      initial: 'playPause',
      isEnabled: (id) => id !== 'seekbar' || seekEnabled,
    });
    seekEnabled = false;
    expect(grid.move('up')).toBeNull();
    grid.focus('seekbar');
    expect(grid.current).toBe('playPause');
  });

  it('ensureValid recupera quando o item focado some', () => {
    let ads = false;
    const grid = createFocusGrid({
      layout,
      initial: 'seekbar',
      isEnabled: (id) => !(ads && id === 'seekbar'),
    });
    ads = true;
    expect(grid.ensureValid()).toBe('rewind');
  });
});
