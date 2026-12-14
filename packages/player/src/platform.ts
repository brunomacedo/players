export type Platform = 'web' | 'tizen' | 'webos' | 'androidtv';

interface TvGlobals {
  tizen?: {
    application: { getCurrentApplication(): { exit(): void } };
    tvinputdevice?: { registerKeyBatch(keys: string[]): void };
  };
  webOS?: { platformBack(): void };
  /** Bridge injetado pelo shell Android TV (MainActivity.kt). */
  PlayersAndroid?: { exit(): void };
}

const globals = () => globalThis as unknown as TvGlobals;

/** Detecta a plataforma pelo ambiente. Shells podem forçar via `createPlayer({ platform })`. */
export function detectPlatform(): Platform {
  const g = globals();
  if (g.tizen) return 'tizen';
  if (g.webOS || /Web0S|webOS/i.test(navigator.userAgent)) return 'webos';
  if (g.PlayersAndroid) return 'androidtv';
  return 'web';
}

/** O que "sair do player" significa em cada plataforma (tecla Voltar na tela inicial). */
export function exitApp(platform: Platform): void {
  const g = globals();
  switch (platform) {
    case 'tizen':
      g.tizen?.application.getCurrentApplication().exit();
      break;
    case 'webos':
      g.webOS?.platformBack();
      break;
    case 'androidtv':
      g.PlayersAndroid?.exit();
      break;
    case 'web':
      // Na web o player vive dentro do site do cliente: quem decide é o `onExit`.
      break;
  }
}

/** Teclas de mídia que o Tizen só entrega ao app se forem registradas. */
const TIZEN_MEDIA_KEYS = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaStop',
  'MediaFastForward',
  'MediaRewind',
];

/** Prepara o controle remoto da plataforma. Chamado uma vez pelo `createPlayer`. */
export function setupRemoteKeys(platform: Platform): void {
  if (platform !== 'tizen') return;
  try {
    globals().tizen?.tvinputdevice?.registerKeyBatch(TIZEN_MEDIA_KEYS);
  } catch {
    // Fora de uma TV real (ex.: emulador sem privilégio) as teclas de mídia ficam indisponíveis.
  }
}
