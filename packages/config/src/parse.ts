import { z } from 'zod';
import { type ContentConfig, ContentConfigSchema } from './content-config';
import { type PlayerConfig, PlayerConfigSchema } from './player-config';

export class ConfigError extends Error {
  constructor(
    readonly target: 'player' | 'content',
    readonly issues: string,
  ) {
    super(`Config de ${target} inválida:\n${issues}`);
    this.name = 'ConfigError';
  }
}

/** Valida a config do player e aplica defaults. Lança `ConfigError` com mensagens legíveis. */
export function parsePlayerConfig(input: unknown): PlayerConfig {
  const result = PlayerConfigSchema.safeParse(input ?? {});
  if (!result.success) throw new ConfigError('player', z.prettifyError(result.error));
  return result.data;
}

/** Valida a config de conteúdo e aplica defaults. Lança `ConfigError` com mensagens legíveis. */
export function parseContentConfig(input: unknown): ContentConfig {
  const result = ContentConfigSchema.safeParse(input);
  if (!result.success) throw new ConfigError('content', z.prettifyError(result.error));
  return result.data;
}
