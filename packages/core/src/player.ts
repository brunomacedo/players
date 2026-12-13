import {
  type ContentConfigInput,
  type PlayerConfig,
  type PlayerConfigInput,
  parseContentConfig,
  parsePlayerConfig,
} from '@players/config';
import { Emitter } from './emitter';
import type { EngineAdapter } from './engine';
import { PlayerError } from './errors';
import { isPluginEnabled, type Plugin, type PluginContext } from './plugin';
import {
  initialSnapshot,
  type PlaybackState,
  type PlayerAction,
  type PlayerSnapshot,
  reduce,
} from './state';

export interface PlayerEvents extends Record<string, unknown> {
  /** Toda ação processada pelo reducer (útil para analytics). */
  action: { action: PlayerAction; snapshot: PlayerSnapshot };
  statechange: { from: PlaybackState; to: PlaybackState; snapshot: PlayerSnapshot };
  error: PlayerError;
  destroy: undefined;
}

export interface Player {
  readonly config: PlayerConfig;
  readonly engineName: string;
  getSnapshot(): PlayerSnapshot;
  subscribe(listener: (snapshot: PlayerSnapshot) => void): () => void;
  on<K extends keyof PlayerEvents>(
    type: K,
    handler: (payload: PlayerEvents[K]) => void,
  ): () => void;
  load(content: ContentConfigInput): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  togglePlay(): Promise<void>;
  seek(seconds: number): void;
  seekBy(deltaSeconds: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  destroy(): Promise<void>;
}

export interface CreatePlayerCoreOptions {
  config: PlayerConfigInput | PlayerConfig;
  engine: EngineAdapter;
  plugins?: Plugin[];
  dom?: Partial<PluginContext['dom']>;
}

/** Cria o player headless. Não toca em DOM além do que a engine faz. */
export function createPlayerCore(options: CreatePlayerCoreOptions): Player {
  const config = parsePlayerConfig(options.config);
  const engine = options.engine;
  const events = new Emitter<PlayerEvents>();
  const listeners = new Set<(s: PlayerSnapshot) => void>();
  const cleanups: Array<() => void> = [];
  let snapshot = initialSnapshot;
  let destroyed = false;

  function dispatch(action: PlayerAction): void {
    if (destroyed) return;
    const prev = snapshot;
    snapshot = reduce(prev, action);
    if (snapshot === prev) return;
    events.emit('action', { action, snapshot });
    if (prev.state !== snapshot.state) {
      events.emit('statechange', { from: prev.state, to: snapshot.state, snapshot });
    }
    if (action.type === 'error') events.emit('error', action.error);
    for (const listener of listeners) listener(snapshot);
  }

  cleanups.push(engine.subscribe(dispatch));

  const player: Player = {
    config,
    engineName: engine.name,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    on: (type, handler) => events.on(type, handler),

    async load(input) {
      const content = parseContentConfig(input);
      dispatch({ type: 'load', content });
      try {
        await engine.load(content);
        if (content.startTime) engine.seek(content.startTime);
        if (config.autoplay) await player.play();
      } catch (cause) {
        dispatch({ type: 'error', error: toPlayerError(cause) });
      }
    },

    async play() {
      try {
        await engine.play();
      } catch (cause) {
        // Autoplay bloqueado pelo navegador não é erro fatal: o usuário aperta play.
        if (cause instanceof DOMException && cause.name === 'NotAllowedError') return;
        dispatch({ type: 'error', error: toPlayerError(cause) });
      }
    },

    pause: () => engine.pause(),

    togglePlay() {
      const { state } = snapshot;
      if (state === 'playing' || state === 'buffering') {
        engine.pause();
        return Promise.resolve();
      }
      if (state === 'ended') engine.seek(0);
      return player.play();
    },

    seek(seconds) {
      engine.seek(clampTime(seconds, snapshot));
    },

    seekBy(delta) {
      player.seek(snapshot.currentTime + delta);
    },

    setVolume: (volume) => engine.setVolume(Math.min(1, Math.max(0, volume))),
    setMuted: (muted) => engine.setMuted(muted),

    async destroy() {
      if (destroyed) return;
      for (const cleanup of cleanups.reverse()) cleanup();
      events.emit('destroy', undefined);
      destroyed = true;
      events.clear();
      listeners.clear();
      await engine.destroy();
    },
  };

  const ctx: PluginContext = {
    player,
    config,
    dispatch,
    dom: { video: options.dom?.video ?? null, adContainer: options.dom?.adContainer ?? null },
  };
  for (const plugin of options.plugins ?? []) {
    if (!isPluginEnabled(plugin, config)) continue;
    const cleanup = plugin.setup(ctx);
    if (cleanup) cleanups.push(cleanup);
  }

  return player;
}

function clampTime(seconds: number, s: PlayerSnapshot): number {
  const max = Number.isFinite(s.duration) && s.duration > 0 ? s.duration : Number.POSITIVE_INFINITY;
  return Math.min(max, Math.max(0, seconds));
}

function toPlayerError(cause: unknown): PlayerError {
  if (cause instanceof PlayerError) return cause;
  const message = cause instanceof Error ? cause.message : String(cause);
  return new PlayerError('UNKNOWN', message, cause);
}
