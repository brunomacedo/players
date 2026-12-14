/** Tipos da spec (pasta /spec). Os JSON são a fonte; estes tipos só descrevem o formato. */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Veja a "Linguagem de condições" em spec/README.md. */
export type Condition = boolean | { [key: string]: Json };

/** Valor literal, referência "$caminho" ou escolha por condição. */
export type ValueSpec = Json;

export type PlaybackState =
  'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'buffering' | 'ended' | 'error';

/** Campos do snapshot definidos em spec/state-machine.json#initial. */
export interface SpecSnapshot {
  state: PlaybackState;
  currentTime: number;
  duration: number;
  live: boolean;
  volume: number;
  muted: boolean;
  hasStarted: boolean;
  adActive: boolean;
  ageRatingVisible: boolean;
  ageRatingShown: boolean;
  errorCode: string | null;
  contentLive: boolean | null;
  hasAgeRating: boolean;
  ageRatingSeconds: number;
}

/** Eventos aceitos pela máquina de estados. */
export type SpecEvent =
  | { type: 'reset' }
  | { type: 'load'; contentLive: boolean | null; hasAgeRating: boolean; ageRatingSeconds: number }
  | { type: 'loading' }
  | { type: 'ready'; duration: number; live: boolean }
  | { type: 'playing' }
  | { type: 'paused' }
  | { type: 'buffering' }
  | { type: 'time'; currentTime: number; duration: number }
  | { type: 'volume'; volume: number; muted: boolean }
  | { type: 'ended' }
  | { type: 'error'; code: string }
  | { type: 'adBreakStart' }
  | { type: 'adBreakEnd' }
  | { type: `timer.${string}` };

export type Effect =
  { type: 'startTimer'; timer: string; seconds: number } | { type: 'cancelTimer'; timer: string };

export interface MachineStep {
  when?: Condition;
  reset?: { keep: string[] };
  set?: Record<string, Json>;
  assign?: Record<string, string>;
  effects?: Array<Record<string, Json>>;
}

export interface StateMachineSpec {
  states: PlaybackState[];
  initial: SpecSnapshot;
  derived: Record<string, Condition>;
  events: Record<string, MachineStep[]>;
}

export type NavKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'enter'
  | 'back'
  | 'playPause'
  | 'play'
  | 'pause'
  | 'stop'
  | 'fastForward'
  | 'rewind';

export type Direction = 'up' | 'down' | 'left' | 'right';

/** Comandos que as regras de entrada produzem (já com `activateFocused` expandido). */
export type UiCommand =
  | { type: 'showControls' }
  | { type: 'hideControls' }
  | { type: 'togglePlay' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'exit' }
  | { type: 'seekBy'; steps: number }
  | { type: 'moveFocus'; direction: Direction };

export interface InputSpec {
  rules: Array<{ when?: Condition; do: Array<Record<string, Json>> }>;
}

export interface ControlSpec {
  kind: 'button' | 'seekbar';
  label: ValueSpec;
  icon?: ValueSpec;
  visible: Condition;
  enabled: Condition;
  variant?: ValueSpec;
  activate: Array<Record<string, Json>>;
}

export interface LayoutSpec {
  rows: string[][];
  initialFocus: string;
  controls: Record<string, ControlSpec>;
  controlsVisibility: {
    hiddenWhen: Condition;
    forceVisibleWhen: Condition;
    autoHideAfterSeconds: ValueSpec;
  };
  overlays: Array<{
    id: string;
    region: string;
    visible: Condition;
    descriptorsSeparator?: string;
    textWhenNoDescriptors?: string;
  }>;
}

export interface IconsSpec {
  viewBox: number;
  paths: Record<string, string>;
}

export interface ThemeSpec {
  reference: { width: number; height: number };
  fonts: { family: string; regular: string; bold: string };
  sizes: Record<string, number>;
  durationsMs: Record<string, number>;
  opacity: Record<string, number>;
  colors: Record<string, string>;
}

export interface AgeRatingEntry {
  color: string;
  label: string;
  age?: number;
}

export interface KeysSpec {
  logical: NavKey[];
  browser: { byKey: Record<string, NavKey>; byKeyCode: Record<string, NavKey> };
  tizen: { registerKeys: string[] };
  android: { byKeyCode: Record<string, NavKey> };
}

export type Strings = Record<string, string>;

export type KeySystem = 'widevine' | 'playready' | 'fairplay' | 'clearkey';

export interface EngineSpec {
  commands: string[];
  events: Record<string, Record<string, string>>;
  errorCodes: string[];
  drm: {
    keySystems: Record<KeySystem, { eme: string; uuid: string }>;
    preference: Record<string, KeySystem[]>;
  };
}
