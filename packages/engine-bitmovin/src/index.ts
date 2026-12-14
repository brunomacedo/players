import {
  createListenerSet,
  type EngineEvent,
  type EngineFactory,
  PlayerError,
} from '@players/core';

/**
 * STUB. Para implementar:
 * 1. `pnpm --filter @players/engine-bitmovin add bitmovin-player`
 * 2. Ler a licença de `options.bitmovin.key` (vem de `config.engineOptions`).
 * 3. Mapear `content.drm` para `source.drm` do Bitmovin (widevine/playready/fairplay).
 * 4. Mapear eventos do Bitmovin para `EngineEvent` (veja engine-shaka como referência).
 */
export const createBitmovinEngine: EngineFactory = () => {
  const events = createListenerSet<EngineEvent>();
  const notImplemented = () => {
    throw new PlayerError('ENGINE_NOT_IMPLEMENTED', 'Engine "bitmovin" ainda não implementada.');
  };
  return {
    name: 'bitmovin',
    capabilities: { formats: [], keySystems: [] },
    attach: () => {},
    load: async () => notImplemented(),
    play: async () => notImplemented(),
    pause: notImplemented,
    seek: notImplemented,
    setVolume: notImplemented,
    setMuted: notImplemented,
    subscribe: events.subscribe,
    destroy: async () => events.clear(),
  };
};
