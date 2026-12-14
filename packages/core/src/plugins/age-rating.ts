import type { Plugin } from '../plugin';

/**
 * Regra: exibir a classificação indicativa quando o conteúdo começa a tocar
 * (depois de um eventual pre-roll), por `ageRating.displaySeconds`.
 * Ligado/desligado por `config.modules.ageRating`.
 */
export const ageRatingPlugin: Plugin = {
  name: 'ageRating',
  setup({ player, dispatch }) {
    let shownForCurrentLoad = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
    };

    const offAction = player.on('action', ({ action, snapshot }) => {
      if (action.type === 'load') {
        shownForCurrentLoad = false;
        clear();
        return;
      }
      const shouldShow =
        action.type === 'playing' &&
        !shownForCurrentLoad &&
        !snapshot.adActive &&
        snapshot.content?.ageRating;
      if (!shouldShow) return;

      shownForCurrentLoad = true;
      dispatch({ type: 'ageRatingShow' });
      timer = setTimeout(
        () => dispatch({ type: 'ageRatingHide' }),
        (snapshot.content?.ageRating?.displaySeconds ?? 0) * 1000,
      );
    });

    return () => {
      clear();
      offAction();
    };
  },
};
