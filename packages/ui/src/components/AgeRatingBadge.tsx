import type { AgeRating } from '@players/config';
import type { Strings } from '../strings';
import { BR_AGE_RATING_COLORS } from '../theme';

interface Props {
  rating: AgeRating;
  strings: Strings;
}

/** Selo de classificação indicativa + descritores de conteúdo (canto superior esquerdo). */
export function AgeRatingBadge({ rating, strings }: Props) {
  const label =
    rating.rating === 'L'
      ? strings.ageRatingFree
      : strings.ageRatingYears.replace('{n}', rating.rating);
  return (
    <div class="pl-age-rating" role="note" aria-label={label}>
      <span
        class="pl-age-rating__badge"
        style={{ backgroundColor: BR_AGE_RATING_COLORS[rating.rating] }}
      >
        {rating.rating}
      </span>
      {rating.descriptors.length > 0 && (
        <span class="pl-age-rating__descriptors">{rating.descriptors.join(', ')}</span>
      )}
    </div>
  );
}
