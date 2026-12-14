import type { ContentConfig, ContentFormat } from '@players/config';
import type { KeySystem } from '@players/spec';
import type { PlayerError } from './errors';

/**
 * Eventos que toda engine emite. São os únicos sinais que o core recebe da engine;
 * o reducer (`state.ts`) transforma estes eventos em estado.
 */
export type EngineEvent =
  | { type: 'loading' }
  | { type: 'ready'; duration: number; live: boolean }
  | { type: 'playing' }
  | { type: 'paused' }
  | { type: 'buffering' }
  | { type: 'time'; currentTime: number; duration: number }
  | { type: 'volume'; volume: number; muted: boolean }
  | { type: 'ended' }
  | { type: 'error'; error: PlayerError };

export type EngineListener = (event: EngineEvent) => void;

/**
 * Contrato de engine (Shaka, hls.js, Bitmovin, AVPlay...).
 * Trocar de engine = trocar `engine` na config. Nada fora de `packages/engine-*`
 * pode importar uma biblioteca de engine diretamente.
 */
export interface EngineAdapter {
  readonly name: string;
  /**
   * O que a engine sabe tocar. O core só pede DRM que a engine declara, e os casos de
   * spec/conformance/engine.json rodam contra tudo o que ela declara.
   */
  readonly capabilities: EngineCapabilities;
  /** Liga a engine ao elemento de vídeo. Engines nativas (AVPlay) podem ignorar. */
  attach(video: HTMLVideoElement): void;
  /** `content.drm` chega com no máximo UM sistema: o escolhido pelo core (spec/engine.json). */
  load(content: ContentConfig): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  subscribe(listener: EngineListener): () => void;
  destroy(): Promise<void>;
}

export interface EngineCapabilities {
  formats: readonly ContentFormat[];
  keySystems: readonly KeySystem[];
}

export interface EngineOptions {
  /** `config.engineOptions`, cru. Cada engine valida o que precisa. */
  options: Record<string, unknown>;
}

export type EngineFactory = (options: EngineOptions) => EngineAdapter;
