import type { PlaybackState, PlayerSnapshot, Plugin } from '@players/core';

export type AnalyticsEventName =
  'load' | 'play' | 'pause' | 'buffering' | 'ended' | 'error' | 'adBreakStart' | 'adBreakEnd';

/** Evento normalizado, igual para qualquer ferramenta de analytics. */
export interface AnalyticsEvent {
  name: AnalyticsEventName;
  timestamp: number;
  currentTime: number;
  duration: number;
  live: boolean;
  contentUrl: string | null;
  /** `content.metadata` da config de conteúdo (ids, título, categoria...). */
  metadata: Record<string, unknown>;
  errorCode?: string;
}

/** O cliente implementa só isto para plugar a própria ferramenta (GA4, Mux, Conviva, NPAW...). */
export type AnalyticsSink = (event: AnalyticsEvent) => void;

const STATE_TO_EVENT: Partial<Record<PlaybackState, AnalyticsEventName>> = {
  playing: 'play',
  paused: 'pause',
  buffering: 'buffering',
  ended: 'ended',
  error: 'error',
};

function toEvent(name: AnalyticsEventName, s: PlayerSnapshot): AnalyticsEvent {
  return {
    name,
    timestamp: Date.now(),
    currentTime: s.currentTime,
    duration: s.duration,
    live: s.live,
    contentUrl: s.content?.url ?? null,
    metadata: s.content?.metadata ?? {},
    ...(s.error ? { errorCode: s.error.code } : {}),
  };
}

/** Ligado/desligado por `config.modules.analytics`. */
export function createAnalyticsPlugin(sink: AnalyticsSink): Plugin {
  return {
    name: 'analytics',
    setup({ player }) {
      const offState = player.on('statechange', ({ to, snapshot }) => {
        const name = STATE_TO_EVENT[to];
        if (name) sink(toEvent(name, snapshot));
      });
      const offAction = player.on('action', ({ action, snapshot }) => {
        if (
          action.type === 'load' ||
          action.type === 'adBreakStart' ||
          action.type === 'adBreakEnd'
        ) {
          sink(toEvent(action.type, snapshot));
        }
      });
      return () => {
        offState();
        offAction();
      };
    },
  };
}

/** Sink de exemplo/depuração. */
export const consoleSink: AnalyticsSink = (event) => console.info('[analytics]', event.name, event);
