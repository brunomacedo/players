import type { EngineListener } from './engine';
import { PlayerError } from './errors';

/**
 * Traduz eventos padrão de `<video>` para `EngineEvent`.
 * Compartilhado pelas engines baseadas em MSE (Shaka, hls.js...).
 * Erros de mídia só são emitidos se `emitErrors` for true, porque Shaka/hls.js
 * já reportam erros mais ricos por conta própria.
 */
export function bindVideoElement(
  video: HTMLVideoElement,
  emit: EngineListener,
  { emitErrors = false }: { emitErrors?: boolean } = {},
): () => void {
  const isLive = () => video.duration === Number.POSITIVE_INFINITY;
  const handlers: Record<string, () => void> = {
    loadstart: () => emit({ type: 'loading' }),
    loadedmetadata: () => emit({ type: 'ready', duration: video.duration, live: isLive() }),
    playing: () => emit({ type: 'playing' }),
    pause: () => emit({ type: 'paused' }),
    waiting: () => emit({ type: 'buffering' }),
    seeked: () => emit({ type: video.paused ? 'paused' : 'playing' }),
    ended: () => emit({ type: 'ended' }),
    timeupdate: () =>
      emit({ type: 'time', currentTime: video.currentTime, duration: video.duration }),
    volumechange: () => emit({ type: 'volume', volume: video.volume, muted: video.muted }),
  };
  if (emitErrors) {
    handlers.error = () =>
      emit({
        type: 'error',
        error: new PlayerError('DECODE', video.error?.message || 'Erro de mídia', video.error),
      });
  }
  for (const [type, handler] of Object.entries(handlers)) video.addEventListener(type, handler);
  return () => {
    for (const [type, handler] of Object.entries(handlers))
      video.removeEventListener(type, handler);
  };
}

/** Comandos de reprodução comuns a qualquer engine que usa `<video>`. */
export function videoElementControls(getVideo: () => HTMLVideoElement | null) {
  const video = () => {
    const el = getVideo();
    if (!el) throw new PlayerError('UNKNOWN', 'Engine sem <video>: chame attach() antes.');
    return el;
  };
  return {
    play: () => video().play(),
    pause: () => video().pause(),
    seek: (seconds: number) => {
      video().currentTime = seconds;
    },
    setVolume: (volume: number) => {
      video().volume = volume;
    },
    setMuted: (muted: boolean) => {
      video().muted = muted;
    },
  };
}
