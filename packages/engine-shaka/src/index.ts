import type { ContentConfig, Drm } from '@players/config';
import {
  bindVideoElement,
  createListenerSet,
  type EngineAdapter,
  type EngineEvent,
  type EngineFactory,
  PlayerError,
  type PlayerErrorCode,
  videoElementControls,
} from '@players/core';
import shaka from 'shaka-player';

const MIME: Record<string, string> = {
  hls: 'application/x-mpegurl',
  dash: 'application/dash+xml',
  mp4: 'video/mp4',
};

/** Config de DRM do projeto -> config `drm` do Shaka. */
export function toShakaDrmConfig(drm: Drm | undefined): Record<string, unknown> {
  if (!drm) return { servers: {}, advanced: {}, clearKeys: {} };
  const servers: Record<string, string> = {};
  const advanced: Record<string, Record<string, unknown>> = {};
  if (drm.widevine) {
    servers['com.widevine.alpha'] = drm.widevine.licenseUrl;
    advanced['com.widevine.alpha'] = { headers: drm.widevine.headers };
  }
  if (drm.playready) {
    servers['com.microsoft.playready'] = drm.playready.licenseUrl;
    advanced['com.microsoft.playready'] = { headers: drm.playready.headers };
  }
  if (drm.fairplay) {
    servers['com.apple.fps'] = drm.fairplay.licenseUrl;
    advanced['com.apple.fps'] = {
      headers: drm.fairplay.headers,
      serverCertificateUri: drm.fairplay.certificateUrl,
    };
  }
  return { servers, advanced, clearKeys: drm.clearkey?.keys ?? {} };
}

function toPlayerError(error: shaka.util.Error): PlayerError {
  const { Category } = shaka.util.Error;
  const byCategory: Partial<Record<number, PlayerErrorCode>> = {
    [Category.NETWORK]: 'NETWORK',
    [Category.DRM]: 'DRM',
    [Category.MEDIA]: 'DECODE',
    [Category.MANIFEST]: 'FORMAT_NOT_SUPPORTED',
  };
  return new PlayerError(
    byCategory[error.category] ?? 'UNKNOWN',
    `Shaka error ${error.code}`,
    error,
  );
}

export const createShakaEngine: EngineFactory = ({ options }) => {
  shaka.polyfill.installAll();
  const events = createListenerSet<EngineEvent>();
  let video: HTMLVideoElement | null = null;
  let player: shaka.Player | null = null;
  let unbindVideo = () => {};

  const engine: EngineAdapter = {
    name: 'shaka',
    capabilities: {
      formats: ['hls', 'dash', 'mp4'],
      keySystems: ['widevine', 'playready', 'fairplay', 'clearkey'],
    },
    ...videoElementControls(() => video),

    attach(el) {
      video = el;
      unbindVideo = bindVideoElement(el, events.emit);
    },

    async load(content: ContentConfig) {
      if (!video) throw new PlayerError('UNKNOWN', 'attach() não foi chamado');
      if (!shaka.Player.isBrowserSupported()) {
        throw new PlayerError('FORMAT_NOT_SUPPORTED', 'Navegador sem suporte ao Shaka Player');
      }
      if (!player) {
        player = new shaka.Player();
        player.addEventListener('error', (event) => {
          const detail = (event as unknown as { detail: shaka.util.Error }).detail;
          events.emit({ type: 'error', error: toPlayerError(detail) });
        });
        await player.attach(video);
      }
      // `options.shaka` permite ao cliente passar config avançada do Shaka sem mudar o código.
      player.resetConfiguration();
      player.configure({
        ...(options.shaka as object | undefined),
        drm: toShakaDrmConfig(content.drm),
      });
      try {
        await player.load(
          content.url,
          content.startTime ?? null,
          content.format ? MIME[content.format] : null,
        );
      } catch (cause) {
        throw cause instanceof shaka.util.Error ? toPlayerError(cause) : cause;
      }
    },

    subscribe: events.subscribe,

    async destroy() {
      unbindVideo();
      events.clear();
      await player?.destroy();
      player = null;
      video = null;
    },
  };
  return engine;
};
