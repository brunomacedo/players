/** Códigos de erro normalizados: spec/engine.json#errorCodes (paridade testada). */
export const PLAYER_ERROR_CODES = [
  'NETWORK',
  'DRM',
  'DECODE',
  'FORMAT_NOT_SUPPORTED',
  'ENGINE_NOT_IMPLEMENTED',
  'UNKNOWN',
] as const;
export type PlayerErrorCode = (typeof PLAYER_ERROR_CODES)[number];

/** Erro normalizado. Toda engine converte seus erros nativos para este formato. */
export class PlayerError extends Error {
  constructor(
    readonly code: PlayerErrorCode,
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'PlayerError';
  }
}
