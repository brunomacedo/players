import type { BrAgeRating, Theme } from '@players/config';

/** Tema do cliente -> variáveis CSS. Só cores e logo são personalizáveis. */
export function themeToCssVars(theme: Theme): Record<string, string> {
  return {
    '--pl-primary': theme.primaryColor,
    '--pl-bg': theme.backgroundColor,
    '--pl-text': theme.textColor,
  };
}

/** Cores oficiais do selo da classificação indicativa brasileira (ClassInd). */
export const BR_AGE_RATING_COLORS: Record<BrAgeRating, string> = {
  L: '#0C9447',
  '10': '#0F7DC2',
  '12': '#F8C411',
  '14': '#E67824',
  '16': '#DB2827',
  '18': '#1D1815',
};
