export type PlayerErrorCode =
  'NETWORK' | 'DRM' | 'DECODE' | 'FORMAT_NOT_SUPPORTED' | 'ENGINE_NOT_IMPLEMENTED' | 'UNKNOWN';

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
