import type { EngineName } from '@players/config';
import type { EngineFactory } from '@players/core';

/**
 * Registro de engines. Import dinâmico: o bundle final só baixa a engine escolhida na config.
 * Nova engine = novo pacote `engine-*` + uma linha aqui + um valor em `EngineNameSchema`
 * e em spec/config.schema.json. Engines de outras plataformas (ex.: media3, Android) ficam de fora.
 */
export const ENGINES: Partial<Record<EngineName, () => Promise<EngineFactory>>> = {
  shaka: () => import('@players/engine-shaka').then((m) => m.createShakaEngine),
  hlsjs: () => import('@players/engine-hlsjs').then((m) => m.createHlsJsEngine),
  bitmovin: () => import('@players/engine-bitmovin').then((m) => m.createBitmovinEngine),
  avplay: () => import('@players/engine-avplay').then((m) => m.createAvPlayEngine),
};
