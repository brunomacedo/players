import { keys } from '@players/spec';

/** Também é a chave de spec/engine.json#drm.preference. */
export type Platform = 'web' | 'tizen' | 'webos';

interface TvGlobals {
  tizen?: {
    application: { getCurrentApplication(): { exit(): void } };
    tvinputdevice?: { registerKeyBatch(keys: string[]): void };
  };
  webOS?: { platformBack(): void };
}

const globals = () => globalThis as unknown as TvGlobals;

/** Detecta a plataforma pelo ambiente. Shells podem forçar via `createPlayer({ platform })`. */
export function detectPlatform(): Platform {
  const g = globals();
  if (g.tizen) return 'tizen';
  if (g.webOS || /Web0S|webOS/i.test(navigator.userAgent)) return 'webos';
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
    case 'web':
      // Na web o player vive dentro do site do cliente: quem decide é o `onExit`.
      break;
  }
}

/** Prepara o controle remoto (Tizen só entrega teclas de mídia registradas: spec/keys.json). */
export function setupRemoteKeys(platform: Platform): void {
  if (platform !== 'tizen') return;
  try {
    globals().tizen?.tvinputdevice?.registerKeyBatch(keys.tizen.registerKeys);
  } catch {
    // Fora de uma TV real (ex.: emulador sem privilégio) as teclas de mídia ficam indisponíveis.
  }
}
