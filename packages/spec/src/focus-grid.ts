import type { Direction } from './types';

/**
 * Grade de foco (spec/README.md#grade-de-foco, spec/conformance/focus.json).
 * Layout de foco declarativo: linhas de ids, de cima para baixo (spec/layout.json#rows).
 * Ex.: [['seekbar'], ['playPause', 'rewind', 'forward']]
 * Como o layout do player é fixo, a navegação é uma grade previsível em todas as plataformas.
 */
export type FocusLayout = readonly (readonly string[])[];

export interface FocusGrid {
  readonly current: string | null;
  focus(id: string): boolean;
  /** Move o foco. Retorna o novo id, ou null se não havia para onde ir. */
  move(direction: Direction): string | null;
  /** Garante que o foco está num item habilitado (chamar após mudar `isEnabled`). */
  ensureValid(): string | null;
}

export interface FocusGridOptions {
  layout: FocusLayout;
  /** Item escondido/desabilitado é pulado (ex.: seekbar durante anúncio). */
  isEnabled?: (id: string) => boolean;
  initial?: string;
}

export function createFocusGrid({
  layout,
  isEnabled = () => true,
  initial,
}: FocusGridOptions): FocusGrid {
  let current: string | null = null;

  const enabledRow = (row: number) => (layout[row] ?? []).filter(isEnabled);
  const positionOf = (id: string) => {
    for (let r = 0; r < layout.length; r++) {
      const c = enabledRow(r).indexOf(id);
      if (c >= 0) return { r, c };
    }
    return null;
  };
  const firstEnabled = () => layout.flat().find(isEnabled) ?? null;

  const grid: FocusGrid = {
    get current() {
      return current;
    },
    focus(id) {
      if (!positionOf(id)) return false;
      current = id;
      return true;
    },
    move(direction) {
      const pos = current ? positionOf(current) : null;
      if (!pos) return grid.ensureValid();
      const row = enabledRow(pos.r);

      if (direction === 'left' || direction === 'right') {
        const next = row[pos.c + (direction === 'right' ? 1 : -1)];
        if (!next) return null;
        current = next;
        return current;
      }

      // Cima/baixo: próxima linha com itens habilitados, mantendo a coluna proporcional.
      const step = direction === 'down' ? 1 : -1;
      for (let r = pos.r + step; r >= 0 && r < layout.length; r += step) {
        const target = enabledRow(r);
        if (target.length === 0) continue;
        // Linha de 1 item (ex.: seekbar) desce para o centro da próxima linha.
        const ratio = row.length > 1 ? pos.c / (row.length - 1) : 0.5;
        const next = target[Math.round(ratio * (target.length - 1))] ?? null;
        current = next;
        return current;
      }
      return null;
    },
    ensureValid() {
      if (current && positionOf(current)) return current;
      current = firstEnabled();
      return current;
    },
  };

  if (initial) grid.focus(initial);
  grid.ensureValid();
  return grid;
}
