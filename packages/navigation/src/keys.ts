/** Teclas lógicas. Todo o resto do código trabalha com estas, nunca com keyCodes. */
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

/** Por `KeyboardEvent.key` (navegadores, Android TV WebView, teclados). */
const BY_KEY: Record<string, NavKey> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'enter',
  ' ': 'playPause',
  Escape: 'back',
  Backspace: 'back',
  GoBack: 'back',
  BrowserBack: 'back',
  MediaPlayPause: 'playPause',
  MediaPlay: 'play',
  MediaPause: 'pause',
  MediaStop: 'stop',
  MediaFastForward: 'fastForward',
  MediaRewind: 'rewind',
};

/**
 * Por `keyCode`, para TVs cujo `key` vem vazio ou "Unidentified".
 * Fonte: documentação de controle remoto do Samsung Tizen e do LG webOS.
 */
const BY_KEY_CODE: Record<number, NavKey> = {
  37: 'left',
  38: 'up',
  39: 'right',
  40: 'down',
  13: 'enter',
  10009: 'back', // Tizen: Return
  461: 'back', // webOS: Back
  8: 'back',
  27: 'back',
  10252: 'playPause', // Tizen: MediaPlayPause
  415: 'play',
  19: 'pause',
  413: 'stop',
  417: 'fastForward',
  412: 'rewind',
};

export function toNavKey(event: Pick<KeyboardEvent, 'key' | 'keyCode'>): NavKey | null {
  return BY_KEY[event.key] ?? BY_KEY_CODE[event.keyCode] ?? null;
}

/** Teclas de mídia agem direto, sem precisar mostrar os controles antes. */
export function isMediaKey(key: NavKey): boolean {
  return (
    key === 'playPause' ||
    key === 'play' ||
    key === 'pause' ||
    key === 'stop' ||
    key === 'fastForward' ||
    key === 'rewind'
  );
}
