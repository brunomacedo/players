import type { ContentConfig } from '@players/config';
import type { EngineEvent } from './engine';
import type { PlayerError } from './errors';

export type PlaybackState =
  'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'buffering' | 'ended' | 'error';

/** Fotografia imutável do player. A UI só lê isto. */
export interface PlayerSnapshot {
  state: PlaybackState;
  content: ContentConfig | null;
  currentTime: number;
  duration: number;
  live: boolean;
  volume: number;
  muted: boolean;
  /** Já tocou ao menos uma vez desde o último `load`. */
  hasStarted: boolean;
  /** Um intervalo de anúncio está em andamento (informado pelo plugin de ads). */
  adActive: boolean;
  /** O selo de classificação indicativa deve estar visível. */
  ageRatingVisible: boolean;
  error: PlayerError | null;
}

/** Ações que não vêm da engine: comandos do core e de plugins. */
export type ControlAction =
  | { type: 'load'; content: ContentConfig }
  | { type: 'adBreakStart' }
  | { type: 'adBreakEnd' }
  | { type: 'ageRatingShow' }
  | { type: 'ageRatingHide' }
  | { type: 'reset' };

export type PlayerAction = EngineEvent | ControlAction;

export const initialSnapshot: PlayerSnapshot = {
  state: 'idle',
  content: null,
  currentTime: 0,
  duration: 0,
  live: false,
  volume: 1,
  muted: false,
  hasStarted: false,
  adActive: false,
  ageRatingVisible: false,
  error: null,
};

/**
 * Regras de transição do player. Função pura: (estado, ação) -> novo estado.
 * Toda regra de negócio de reprodução deve viver aqui ou em um plugin.
 */
export function reduce(s: PlayerSnapshot, action: PlayerAction): PlayerSnapshot {
  switch (action.type) {
    case 'reset':
      return { ...initialSnapshot, volume: s.volume, muted: s.muted };
    case 'load':
      return {
        ...initialSnapshot,
        volume: s.volume,
        muted: s.muted,
        state: 'loading',
        content: action.content,
        live: action.content.live ?? false,
      };
    case 'loading':
      return { ...s, state: 'loading', error: null };
    case 'ready':
      return {
        ...s,
        state: s.state === 'loading' ? 'ready' : s.state,
        duration: action.duration,
        live: s.content?.live ?? action.live,
      };
    case 'playing':
      return { ...s, state: 'playing', hasStarted: true };
    case 'paused':
      // Antes do primeiro play, "paused" não muda o estado (ex.: autoplay bloqueado).
      if (s.state === 'loading' || s.state === 'ready' || s.state === 'ended') return s;
      return { ...s, state: 'paused' };
    case 'buffering':
      if (s.state === 'idle' || s.state === 'error' || s.state === 'ended') return s;
      return { ...s, state: 'buffering' };
    case 'time':
      return { ...s, currentTime: action.currentTime, duration: action.duration };
    case 'volume':
      return { ...s, volume: action.volume, muted: action.muted };
    case 'ended':
      return { ...s, state: 'ended' };
    case 'error':
      return { ...s, state: 'error', error: action.error };
    case 'adBreakStart':
      return { ...s, adActive: true, ageRatingVisible: false };
    case 'adBreakEnd':
      return { ...s, adActive: false };
    case 'ageRatingShow':
      return s.content?.ageRating ? { ...s, ageRatingVisible: true } : s;
    case 'ageRatingHide':
      return { ...s, ageRatingVisible: false };
  }
}

/** Atalho usado pela UI e pelas regras de navegação. */
export function isActivelyPlaying(s: PlayerSnapshot): boolean {
  return s.state === 'playing' || s.state === 'buffering';
}
