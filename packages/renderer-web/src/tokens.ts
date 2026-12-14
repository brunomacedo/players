import type { Theme } from '@players/config';

/**
 * Cores do cliente como variáveis CSS do container (fundo e texto fora da cena).
 * Posições, tamanhos e cores da UI vêm da lista de desenho (buildScene), não de CSS.
 */
export function applyTokens(root: HTMLElement, clientTheme: Theme): void {
  root.style.setProperty('--pl-primary', clientTheme.primaryColor);
  root.style.setProperty('--pl-bg', clientTheme.backgroundColor);
  root.style.setProperty('--pl-text', clientTheme.textColor);
}
