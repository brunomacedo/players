import { type ContentConfig, type Drm, resolveFormat } from '@players/config';
import {
  bindVideoElement,
  createListenerSet,
  type EngineAdapter,
  type EngineEvent,
  type EngineFactory,
  PlayerError,
  videoElementControls,
} from '@players/core';
import Hls, { type ErrorData, type HlsConfig } from 'hls.js';

/** Config de DRM do projeto -> config EME do hls.js. */
export function toHlsDrmConfig(drm: Drm | undefined): Partial<HlsConfig> {
  if (!drm) return {};
  const drmSystems: HlsConfig['drmSystems'] = {};
  const headersByUrl: Record<string, Record<string, string>> = {};
  if (drm.widevine) {
    drmSystems['com.widevine.alpha'] = { licenseUrl: drm.widevine.licenseUrl };
    headersByUrl[drm.widevine.licenseUrl] = drm.widevine.headers;
  }
  if (drm.playready) {
    drmSystems['com.microsoft.playready'] = { licenseUrl: drm.playready.licenseUrl };
    headersByUrl[drm.playready.licenseUrl] = drm.playready.headers;
  }
  if (drm.fairplay) {
    drmSystems['com.apple.fps'] = {
      licenseUrl: drm.fairplay.licenseUrl,
      serverCertificateUrl: drm.fairplay.certificateUrl,
    };
    headersByUrl[drm.fairplay.licenseUrl] = drm.fairplay.headers;
  }
  return {
    emeEnabled: true,
    drmSystems,
    licenseXhrSetup(xhr, url) {
      xhr.open('POST', url, true);
      for (const [name, value] of Object.entries(headersByUrl[url] ?? {})) {
        xhr.setRequestHeader(name, value);
      }
    },
  };
}

function toPlayerError(data: ErrorData): PlayerError {
  const code =
    data.type === Hls.ErrorTypes.NETWORK_ERROR
      ? 'NETWORK'
      : data.type === Hls.ErrorTypes.KEY_SYSTEM_ERROR
        ? 'DRM'
        : data.type === Hls.ErrorTypes.MEDIA_ERROR
          ? 'DECODE'
          : 'UNKNOWN';
  return new PlayerError(code, `hls.js error: ${data.details}`, data);
}

export const createHlsJsEngine: EngineFactory = ({ options }) => {
  const events = createListenerSet<EngineEvent>();
  let video: HTMLVideoElement | null = null;
  let hls: Hls | null = null;
  let unbindVideo = () => {};

  const engine: EngineAdapter = {
    name: 'hlsjs',
    // DASH não; ClearKey do projeto (chaves locais) também não: hls.js só faz ClearKey via servidor.
    capabilities: { formats: ['hls', 'mp4'], keySystems: ['widevine', 'playready', 'fairplay'] },
    ...videoElementControls(() => video),

    attach(el) {
      video = el;
      // hls.js não reporta erros quando usamos HLS nativo ou MP4, então o <video> reporta.
      unbindVideo = bindVideoElement(el, events.emit, { emitErrors: !Hls.isSupported() });
    },

    async load(content: ContentConfig) {
      if (!video) throw new PlayerError('UNKNOWN', 'attach() não foi chamado');
      hls?.destroy();
      hls = null;
      const format = resolveFormat(content);

      if (format === 'dash') {
        throw new PlayerError(
          'FORMAT_NOT_SUPPORTED',
          'hls.js não toca DASH. Use a engine "shaka".',
        );
      }
      // MP4 progressivo ou Safari/iOS com HLS nativo (FairPlay nativo fica para a engine shaka).
      if (format === 'mp4' || !Hls.isSupported()) {
        video.src = content.url;
        return;
      }

      hls = new Hls({ ...(options.hlsjs as Partial<HlsConfig>), ...toHlsDrmConfig(content.drm) });
      // Erro fatal antes do manifesto (404, rede...) encerra o load; depois vira evento.
      const parsed = new Promise<void>((resolve, reject) => {
        let loaded = false;
        hls?.once(Hls.Events.MANIFEST_PARSED, () => {
          loaded = true;
          resolve();
        });
        hls?.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (loaded) events.emit({ type: 'error', error: toPlayerError(data) });
          else reject(toPlayerError(data));
        });
      });
      hls.loadSource(content.url);
      hls.attachMedia(video);
      await parsed;
    },

    subscribe: events.subscribe,

    async destroy() {
      unbindVideo();
      events.clear();
      hls?.destroy();
      hls = null;
      video = null;
    },
  };
  return engine;
};
