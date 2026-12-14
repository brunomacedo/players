export interface Strings {
  play: string;
  pause: string;
  rewind: string;
  forward: string;
  seekbar: string;
  live: string;
  ad: string;
  error: string;
  ageRatingFree: string;
  /** `{n}` é trocado pela idade. */
  ageRatingYears: string;
}

/** Textos da UI. Idioma escolhido por `config.locale`; pt-BR é o padrão e o fallback. */
const STRINGS: Record<string, Strings> = {
  'pt-BR': {
    play: 'Reproduzir',
    pause: 'Pausar',
    rewind: 'Voltar',
    forward: 'Avançar',
    seekbar: 'Progresso',
    live: 'AO VIVO',
    ad: 'Publicidade',
    error: 'Não foi possível reproduzir este conteúdo.',
    ageRatingFree: 'Livre',
    ageRatingYears: 'Não recomendado para menores de {n} anos',
  },
  en: {
    play: 'Play',
    pause: 'Pause',
    rewind: 'Rewind',
    forward: 'Forward',
    seekbar: 'Progress',
    live: 'LIVE',
    ad: 'Advertisement',
    error: 'This content could not be played.',
    ageRatingFree: 'General audiences',
    ageRatingYears: 'Not recommended for under {n}',
  },
};

export function getStrings(locale: string): Strings {
  const lang = locale.split('-')[0] ?? '';
  return STRINGS[locale] ?? STRINGS[lang] ?? (STRINGS['pt-BR'] as Strings);
}
