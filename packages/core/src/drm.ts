import type { ContentConfig, Drm } from '@players/config';
import { engineSpec, KEY_SYSTEMS, type KeySystem, selectKeySystem } from '@players/spec';
import type { EngineAdapter } from './engine';
import { PlayerError } from './errors';

/** Diz quais sistemas de DRM o aparelho suporta. Injetável para testes. */
export type KeySystemProbe = () => Promise<KeySystem[]>;

/** Pergunta ao navegador (EME) quais sistemas da spec existem neste aparelho. */
export const probeEmeKeySystems: KeySystemProbe = async () => {
  if (typeof navigator === 'undefined' || !navigator.requestMediaKeySystemAccess) return [];
  const config: MediaKeySystemConfiguration[] = [
    {
      initDataTypes: ['cenc', 'sinf', 'skd', 'keyids'],
      videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }],
    },
  ];
  const checks = KEY_SYSTEMS.map(async (ks) => {
    try {
      await navigator.requestMediaKeySystemAccess(engineSpec.drm.keySystems[ks].eme, config);
      return ks;
    } catch {
      return null;
    }
  });
  return (await Promise.all(checks)).filter((ks): ks is KeySystem => ks !== null);
};

/**
 * Reduz `content.drm` ao único sistema que vai ser usado (spec/engine.json#drm.preference),
 * considerando o que a engine declara e o que o aparelho suporta. Sem DRM: devolve igual.
 */
export async function resolveContentDrm(
  content: ContentConfig,
  { engine, platform, probe }: { engine: EngineAdapter; platform: string; probe: KeySystemProbe },
): Promise<ContentConfig> {
  if (!content.drm) return content;
  const configured = KEY_SYSTEMS.filter((ks) => content.drm?.[ks]);
  const device = await probe();
  const supported = device.filter((ks) => engine.capabilities.keySystems.includes(ks));
  const chosen = selectKeySystem(platform, configured, supported);
  if (!chosen) {
    throw new PlayerError(
      'DRM',
      `Nenhum DRM configurado (${configured.join(', ')}) é suportado aqui (aparelho: ${device.join(', ') || 'nenhum'}; engine ${engine.name}: ${engine.capabilities.keySystems.join(', ')}).`,
    );
  }
  return { ...content, drm: { [chosen]: content.drm[chosen] } as Drm };
}
