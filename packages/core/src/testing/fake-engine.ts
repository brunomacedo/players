import type { ContentConfig } from '@players/config';
import type { EngineAdapter, EngineEvent, EngineListener } from '../engine';

/** Engine falsa para testes: registra chamadas e permite emitir eventos manualmente. */
export interface FakeEngine extends EngineAdapter {
  calls: string[];
  loaded: ContentConfig | null;
  emit(event: EngineEvent): void;
}

export function createFakeEngine(): FakeEngine {
  const listeners = new Set<EngineListener>();
  const engine: FakeEngine = {
    name: 'fake',
    capabilities: { formats: ['hls', 'dash', 'mp4'], keySystems: ['widevine', 'playready'] },
    calls: [],
    loaded: null,
    emit: (event) => {
      for (const l of listeners) l(event);
    },
    attach: () => engine.calls.push('attach'),
    async load(content) {
      engine.calls.push('load');
      engine.loaded = content;
      engine.emit({ type: 'ready', duration: 100, live: false });
    },
    async play() {
      engine.calls.push('play');
      engine.emit({ type: 'playing' });
    },
    pause() {
      engine.calls.push('pause');
      engine.emit({ type: 'paused' });
    },
    seek: (s) => engine.calls.push(`seek:${s}`),
    setVolume: (v) => engine.calls.push(`volume:${v}`),
    setMuted: (m) => engine.calls.push(`muted:${m}`),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async destroy() {
      engine.calls.push('destroy');
      listeners.clear();
    },
  };
  return engine;
}
