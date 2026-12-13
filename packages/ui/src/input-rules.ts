import type { PlayerConfig } from '@players/config';
import { isActivelyPlaying, type PlayerSnapshot } from '@players/core';
import { type Direction, isMediaKey, type NavKey } from '@players/navigation';
import { type ControlId, canSeek } from './layout';

/** O que a UI deve fazer em resposta a uma tecla. */
export type UiCommand =
  | { type: 'showControls' }
  | { type: 'hideControls' }
  | { type: 'togglePlay' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'seekBy'; seconds: number }
  | { type: 'moveFocus'; direction: Direction }
  | { type: 'exit' };

export interface InputContext {
  key: NavKey;
  snapshot: PlayerSnapshot;
  config: PlayerConfig;
  controlsVisible: boolean;
  focused: string | null;
}

/**
 * TODAS as regras de navegação/entrada do player, em uma função pura.
 * Mesmas regras em web, Tizen, webOS e Android TV.
 */
export function decideInput(ctx: InputContext): UiCommand[] {
  const { key, snapshot, config, controlsVisible, focused } = ctx;
  const step = config.seekStepSeconds;
  const seekable = canSeek(snapshot);
  const show: UiCommand = { type: 'showControls' };

  // Voltar: primeiro esconde os controles (se estiver tocando), depois sai do player.
  if (key === 'back') {
    if (controlsVisible && isActivelyPlaying(snapshot)) return [{ type: 'hideControls' }];
    return [{ type: 'exit' }];
  }

  // Teclas de mídia agem direto, com os controles visíveis ou não.
  if (isMediaKey(key)) {
    switch (key) {
      case 'playPause':
        return [show, { type: 'togglePlay' }];
      case 'play':
        return [show, { type: 'play' }];
      case 'pause':
      case 'stop':
        return [show, { type: 'pause' }];
      case 'fastForward':
        return seekable ? [show, { type: 'seekBy', seconds: step }] : [show];
      case 'rewind':
        return seekable ? [show, { type: 'seekBy', seconds: -step }] : [show];
    }
  }

  // Com os controles escondidos, a primeira tecla só os revela.
  if (!controlsVisible) return [show];

  if (key === 'enter') return [show, ...activate(focused as ControlId | null, step)];

  if (focused === 'seekbar' && seekable && (key === 'left' || key === 'right')) {
    return [show, { type: 'seekBy', seconds: key === 'right' ? step : -step }];
  }

  if (key === 'up' || key === 'down' || key === 'left' || key === 'right') {
    return [show, { type: 'moveFocus', direction: key }];
  }

  return [show];
}

/** O que acontece ao apertar OK (ou clicar) em cada controle. */
export function activate(id: ControlId | null, step: number): UiCommand[] {
  switch (id) {
    case 'playPause':
    case 'seekbar':
      return [{ type: 'togglePlay' }];
    case 'rewind':
      return [{ type: 'seekBy', seconds: -step }];
    case 'forward':
      return [{ type: 'seekBy', seconds: step }];
    default:
      return [];
  }
}
