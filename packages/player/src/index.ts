import pkg from '../package.json';

export type { ContentConfigInput, PlayerConfigInput } from '@players/config';
export type { Player, PlayerSnapshot, Plugin, PluginContext } from '@players/core';
export { type CreatePlayerOptions, createPlayer, type PlayerInstance } from './create-player';
export { ENGINES } from './engines';
export { detectPlatform, type Platform } from './platform';

/** Versão única do player (igual em todos os pacotes e plataformas). */
export const VERSION: string = pkg.version;
