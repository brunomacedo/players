import {
  createListenerSet,
  type EngineEvent,
  type EngineFactory,
  PlayerError,
} from '@players/core';

/**
 * STUB. AVPlay é o player nativo do Samsung Tizen (`webapis.avplay`).
 * Útil quando MSE/EME do navegador da TV não dá conta (TVs antigas, PlayReady nativo).
 * Para implementar:
 * 1. Shell Tizen deve incluir `<script src="$WEBAPIS/webapis/webapis.js">`.
 * 2. `load`: avplay.open(url) -> setDisplayRect -> setDrm (PlayReady/Widevine) -> prepareAsync.
 * 3. `subscribe`: avplay.setListener({ onbufferingstart, oncurrentplaytime, onstreamcompleted, onerror })
 *    convertendo para `EngineEvent`.
 * 4. O `<video>` recebido em `attach` é ignorado; AVPlay desenha num `<object type="application/avplayer">`.
 */
export const createAvPlayEngine: EngineFactory = () => {
  const events = createListenerSet<EngineEvent>();
  const notImplemented = () => {
    throw new PlayerError('ENGINE_NOT_IMPLEMENTED', 'Engine "avplay" ainda não implementada.');
  };
  return {
    name: 'avplay',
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
