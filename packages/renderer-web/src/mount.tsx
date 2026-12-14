import type { PlayerConfig } from '@players/config';
import type { Player } from '@players/core';
import { type NavKey, toNavKey } from '@players/navigation';
import { render } from 'preact';
import { PlayerView } from './components/PlayerView';
import { applyTokens } from './tokens';

export interface MountUiOptions {
  /** Elemento que contém o `<video>`. A UI é desenhada por cima dele. */
  root: HTMLElement;
  player: Player;
  config: PlayerConfig;
  /** De onde vêm as teclas. Padrão: `window`. */
  keyTarget?: EventTarget;
  onExit?(): void;
}

export interface MountedUi {
  /** Injeta uma tecla lógica (usado por shells nativos, ex.: botão Voltar do Android). */
  pressKey(key: NavKey): void;
  unmount(): void;
}

export function mountPlayerUi({
  root,
  player,
  config,
  keyTarget = window,
  onExit = () => {},
}: MountUiOptions): MountedUi {
  root.classList.add('pl-root');
  // Tamanhos da spec escalados pela altura do player; recalcula ao redimensionar.
  const resize = () => applyTokens(root, config.theme);
  resize();
  window.addEventListener('resize', resize);

  const layer = document.createElement('div');
  layer.className = 'pl-ui';
  root.appendChild(layer);

  let keyHandler: ((key: NavKey) => void) | null = null;
  const onKeyDown = (event: Event) => {
    const key = toNavKey(event as KeyboardEvent);
    if (!key || !keyHandler) return;
    event.preventDefault();
    keyHandler(key);
  };
  keyTarget.addEventListener('keydown', onKeyDown);

  const bindKeys = (handler: (key: NavKey) => void) => {
    keyHandler = handler;
    return () => {
      if (keyHandler === handler) keyHandler = null;
    };
  };

  render(<PlayerView player={player} config={config} bindKeys={bindKeys} onExit={onExit} />, layer);

  return {
    pressKey: (key) => keyHandler?.(key),
    unmount() {
      keyTarget.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resize);
      render(null, layer);
      layer.remove();
      root.classList.remove('pl-root');
    },
  };
}
