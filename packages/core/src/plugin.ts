import type { ModuleName, PlayerConfig } from '@players/config';
import type { Player } from './player';
import type { ControlAction } from './state';

/** Ações que plugins podem disparar. Comandos de reprodução vão por `player.play()` etc. */
export type PluginAction = Extract<
  ControlAction,
  { type: 'adBreakStart' } | { type: 'adBreakEnd' }
>;

export interface PluginContext {
  player: Player;
  config: PlayerConfig;
  dispatch(action: PluginAction): void;
  /** Elementos de DOM disponíveis (nulos em testes ou engines sem vídeo HTML). */
  dom: {
    video: HTMLVideoElement | null;
    /** Camada acima do vídeo onde SDKs de anúncio podem desenhar. */
    adContainer: HTMLElement | null;
  };
}

/**
 * Plugin = funcionalidade de fornecedor liga/desliga (ads, analytics...).
 * Regras do produto não são plugins: elas vivem na spec (pasta /spec).
 * Se `name` é uma chave de `config.modules` e o módulo está `false`, o plugin não é registrado.
 */
export interface Plugin {
  name: ModuleName | (string & {});
  /** Retorne uma função de limpeza, chamada no `player.destroy()`. */
  setup(ctx: PluginContext): (() => void) | undefined;
}

export function isPluginEnabled(plugin: Plugin, config: PlayerConfig): boolean {
  const modules = config.modules as Record<string, boolean>;
  return modules[plugin.name] !== false;
}
