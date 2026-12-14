import type { AgeRating } from '@players/config';
import { ageRatings, format, type Strings } from '@players/spec';

interface Props {
  rating: AgeRating;
  strings: Strings;
}

/** Selo de classificação indicativa + descritores (cores e rótulos: spec/age-ratings.json). */
export function AgeRatingBadge({ rating, strings }: Props) {
  const entry = ageRatings[rating.system]?.[rating.rating];
  const label = entry ? format(strings[entry.label] ?? '', { age: entry.age ?? '' }) : '';
  return (
    <div class="pl-age-rating" role="note" aria-label={label}>
      <span class="pl-age-rating__badge" style={{ backgroundColor: entry?.color }}>
        {rating.rating}
      </span>
      {rating.descriptors.length > 0 && (
        <span class="pl-age-rating__descriptors">{rating.descriptors.join(', ')}</span>
      )}
    </div>
  );
}
