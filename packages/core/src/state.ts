import type { ContentConfig, PlayerConfig } from '@players/config';
import {
  applyEvent,
  type Effect,
  machineContext,
  type PlaybackState,
  type SpecEvent,
  type SpecSnapshot,
  stateMachine,
} from '@players/spec';
import type { EngineEvent } from './engine';
import type { PlayerError } from './errors';

export type { PlaybackState };

/**
 * Fotografia imutável do player. Os campos de regra vêm da spec
 * (spec/state-machine.json); `content` e `error` são os objetos completos.
 */
export interface PlayerSnapshot extends SpecSnapshot {
  content: ContentConfig | null;
  error: PlayerError | null;
}

/** Ações que não vêm da engine: comandos do core, de plugins e timers. */
export type ControlAction =
  | { type: 'load'; content: ContentConfig }
  | { type: 'adBreakStart' }
  | { type: 'adBreakEnd' }
  | { type: 'reset' }
  | { type: `timer.${string}` };

export type PlayerAction = EngineEvent | ControlAction;

export const initialSnapshot: PlayerSnapshot = {
  ...stateMachine.initial,
  content: null,
  error: null,
};

export interface ReduceResult {
  snapshot: PlayerSnapshot;
  effects: Effect[];
}

/** Ação do TypeScript -> evento da spec. */
function toSpecEvent(action: PlayerAction): SpecEvent {
  switch (action.type) {
    case 'load':
      return {
        type: 'load',
        contentLive: action.content.live ?? null,
        hasAgeRating: Boolean(action.content.ageRating),
        ageRatingSeconds: action.content.ageRating?.displaySeconds ?? 0,
      };
    case 'error':
      return { type: 'error', code: action.error.code };
    default:
      return action as SpecEvent;
  }
}

/**
 * Regras de transição. Toda regra vive na spec; aqui só anexamos `content` e `error`.
 * Função pura. Retorna o mesmo snapshot se nada mudou.
 */
export function reduce(
  s: PlayerSnapshot,
  action: PlayerAction,
  config: PlayerConfig,
): ReduceResult {
  const { snapshot: specNext, effects } = applyEvent(s, toSpecEvent(action), config);
  let content = s.content;
  let error = s.error;
  if (action.type === 'load') content = action.content;
  if (action.type === 'reset') content = null;
  if (action.type === 'error') error = action.error;
  if (specNext.errorCode === null) error = null;

  if (specNext === s && content === s.content && error === s.error) return { snapshot: s, effects };
  return { snapshot: { ...specNext, content, error }, effects };
}

/** Valor derivado da spec (ex.: "canSeek", "activelyPlaying"). */
export function derived(s: PlayerSnapshot, config: PlayerConfig, name: string): boolean {
  return machineContext(s, config)[name] === true;
}

export function isActivelyPlaying(s: PlayerSnapshot, config: PlayerConfig): boolean {
  return derived(s, config, 'activelyPlaying');
}
