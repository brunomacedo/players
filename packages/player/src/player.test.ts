import { createFakeEngine } from '@players/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { createPlayer, VERSION } from './index';

describe('createPlayer', () => {
  it('monta vídeo, UI e toca com a engine informada', async () => {
    // jsdom não faz layout: simula um player de 1280x720.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1280);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(720);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const engine = createFakeEngine();
    const instance = await createPlayer(container, {
      config: { theme: { primaryColor: '#123456' } },
      engine: () => engine,
      platform: 'web',
    });

    expect(container.querySelector('video')).not.toBeNull();
    expect(container.style.getPropertyValue('--pl-primary')).toBe('#123456');

    await instance.player.load({
      url: 'https://cdn.example.com/a.m3u8',
      ageRating: { rating: '14' },
    });
    await vi.waitFor(() => {
      const rating = container.querySelector<HTMLElement>('[data-pl-id="ageRating.rating"]');
      expect(rating?.textContent).toBe('14');
      // Posição da lista de desenho escalada: x 64 * (720 / 1080).
      expect(Number.parseFloat(rating?.style.left ?? '')).toBeCloseTo((64 * 720) / 1080, 3);
      expect(
        container.querySelector('[data-nav-id="playPause"]')?.classList.contains('is-focused'),
      ).toBe(true);
    });

    // D-PAD: Enter no play/pause pausa.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(instance.player.getSnapshot().state).toBe('paused');

    await instance.destroy();
    expect(container.querySelector('video')).toBeNull();
    vi.restoreAllMocks();
  });

  it('expõe a versão do pacote', () => {
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
