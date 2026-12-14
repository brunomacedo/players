import { engineSpec } from './data';
import type { KeySystem } from './types';

/** Plataformas com preferência própria em spec/engine.json#drm.preference. */
export type DrmPlatform = keyof typeof engineSpec.drm.preference | (string & {});

export const KEY_SYSTEMS = Object.keys(engineSpec.drm.keySystems) as KeySystem[];

/**
 * Escolhe o sistema de DRM: o primeiro da preferência da plataforma que o conteúdo
 * configurou e o aparelho suporta. `null` = nenhum possível (erro DRM).
 * Plataforma desconhecida usa a preferência "web".
 */
export function selectKeySystem(
  platform: DrmPlatform,
  configured: readonly string[],
  supported: readonly string[],
): KeySystem | null {
  const { preference } = engineSpec.drm;
  const order = preference[platform] ?? preference.web ?? [];
  return order.find((ks) => configured.includes(ks) && supported.includes(ks)) ?? null;
}
