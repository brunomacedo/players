import type { Theme } from '@players/config';
import { theme } from '@players/spec';

/** "seekbarHeight" -> "--pl-seekbar-height". */
const cssVar = (name: string) => `--pl-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/**
 * Aplica os tokens da spec como variáveis CSS, escalados pela altura do player
 * (spec/theme.json#sizes está em pixels de uma tela 1080p).
 */
export function applyTokens(root: HTMLElement, clientTheme: Theme): void {
  const scale = (root.clientHeight || theme.reference.height) / theme.reference.height;
  for (const [name, value] of Object.entries(theme.sizes)) {
    // Fatores (ex.: focusScale) não são pixels.
    root.style.setProperty(
      cssVar(name),
      name.endsWith('Scale') ? String(value) : `${value * scale}px`,
    );
  }
  for (const [name, value] of Object.entries(theme.durationsMs)) {
    root.style.setProperty(cssVar(`${name}Ms`), `${value}ms`);
  }
  for (const [name, value] of Object.entries(theme.colors)) {
    root.style.setProperty(cssVar(name), value);
  }
  root.style.setProperty('--pl-primary', clientTheme.primaryColor);
  root.style.setProperty('--pl-bg', clientTheme.backgroundColor);
  root.style.setProperty('--pl-text', clientTheme.textColor);
}
