import type { PlayerSnapshot } from '@players/core';
import type { FocusLayout } from '@players/navigation';

/** Ids dos controles focáveis. Adicionar um controle = adicionar aqui + no LAYOUT + em `activate`. */
export type ControlId = 'seekbar' | 'rewind' | 'playPause' | 'forward';

/**
 * Layout fixo dos controles, igual em todas as plataformas.
 * Linha 1: barra de progresso. Linha 2: botões.
 */
export const CONTROL_LAYOUT: FocusLayout = [['seekbar'], ['rewind', 'playPause', 'forward']];

export const INITIAL_FOCUS: ControlId = 'playPause';

/** Pode buscar (seek)? Não durante anúncio nem em ao vivo (DVR fica para depois). */
export function canSeek(s: PlayerSnapshot): boolean {
  return !s.adActive && !s.live && s.duration > 0;
}

/** Regra única de quando cada controle está disponível. */
export function isControlEnabled(id: string, s: PlayerSnapshot): boolean {
  switch (id) {
    case 'seekbar':
    case 'rewind':
    case 'forward':
      return canSeek(s);
    case 'playPause':
      return true;
    default:
      return false;
  }
}
