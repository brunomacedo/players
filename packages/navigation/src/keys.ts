import { keys, type NavKey } from '@players/spec';

export type { NavKey };

/**
 * `KeyboardEvent` -> tecla lógica, pela tabela `browser` de spec/keys.json
 * (cobre navegadores, Tizen, webOS e WebViews). Procura por `key`, depois por `keyCode`.
 */
export function toNavKey(event: Pick<KeyboardEvent, 'key' | 'keyCode'>): NavKey | null {
  return keys.browser.byKey[event.key] ?? keys.browser.byKeyCode[String(event.keyCode)] ?? null;
}

const MEDIA_KEYS: ReadonlySet<NavKey> = new Set([
  'playPause',
  'play',
  'pause',
  'stop',
  'fastForward',
  'rewind',
]);

/** Teclas de mídia agem direto, sem precisar mostrar os controles antes. */
export function isMediaKey(key: NavKey): boolean {
  return MEDIA_KEYS.has(key);
}
