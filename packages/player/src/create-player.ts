import { type PlayerConfigInput, parsePlayerConfig } from '@players/config';
import {
  ageRatingPlugin,
  createPlayerCore,
  type EngineFactory,
  type Player,
  type Plugin,
} from '@players/core';
import { type MountedUi, mountPlayerUi } from '@players/ui';
import { ENGINES } from './engines';
import { detectPlatform, exitApp, type Platform, setupRemoteKeys } from './platform';

export interface CreatePlayerOptions {
  /** Config do cliente (validada aqui). */
  config?: PlayerConfigInput;
  /** Plugins extras (ads, analytics...). Cada um respeita `config.modules`. */
  plugins?: Plugin[];
  /** Força uma plataforma (o shell sabe onde está). Padrão: detectada. */
  platform?: Platform;
  /** Substitui a engine da config (útil em testes). */
  engine?: EngineFactory;
  /** Chamado quando o usuário aperta Voltar fora dos controles. Padrão: sair do app na TV. */
  onExit?(): void;
}

export interface PlayerInstance {
  player: Player;
  ui: MountedUi;
  platform: Platform;
  destroy(): Promise<void>;
}

/**
 * Monta o player completo dentro de `container`.
 * Ordem: config -> engine -> core + plugins -> UI.
 */
export async function createPlayer(
  container: HTMLElement,
  options: CreatePlayerOptions = {},
): Promise<PlayerInstance> {
  const config = parsePlayerConfig(options.config);
  const platform = options.platform ?? detectPlatform();
  setupRemoteKeys(platform);

  const video = document.createElement('video');
  video.setAttribute('playsinline', '');
  container.appendChild(video);
  const adContainer = document.createElement('div');
  adContainer.className = 'pl-ad-container';
  container.appendChild(adContainer);

  const engineFactory = options.engine ?? (await ENGINES[config.engine]());
  const engine = engineFactory({ options: config.engineOptions });
  engine.attach(video);

  const player = createPlayerCore({
    config,
    engine,
    plugins: [ageRatingPlugin, ...(options.plugins ?? [])],
    dom: { video, adContainer },
  });

  const ui = mountPlayerUi({
    root: container,
    player,
    config,
    onExit: options.onExit ?? (() => exitApp(platform)),
  });

  return {
    player,
    ui,
    platform,
    async destroy() {
      ui.unmount();
      await player.destroy();
      video.remove();
      adContainer.remove();
    },
  };
}
