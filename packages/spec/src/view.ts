import { ageRatings, format, getStrings, layout } from './data';
import { formatTime } from './format';
import { uiContext } from './input';
import { type Context, choose, evaluate } from './rules';
import type { SpecSnapshot } from './types';

/**
 * O que a tela mostra, calculado só da spec (layout, textos, classificação). Função pura.
 * Os renderizadores (Preact no web, Compose no Android) só desenham esta lista, por isso
 * os dois mostram exatamente o mesmo. Casos: spec/conformance/ui.json.
 */
export type ViewOverlay =
  | { id: 'logo'; src: string }
  | { id: 'ageRating'; rating: string; color: string; text: string; label: string }
  | { id: 'adLabel'; text: string }
  | { id: 'spinner' }
  | { id: 'error'; text: string; code: string | null };

export type ViewControl =
  | {
      id: string;
      kind: 'seekbar';
      variant: 'track';
      label: string;
      focused: boolean;
      progress: number;
      current: string;
      duration: string;
    }
  | { id: string; kind: 'seekbar'; variant: 'liveBadge'; text: string }
  | { id: string; kind: 'button'; icon: string; label: string; focused: boolean };

export interface View {
  overlays: ViewOverlay[];
  /** null = controles escondidos. Uma lista por linha de spec/layout.json#rows. */
  controls: ViewControl[][] | null;
}

export interface ViewInput {
  snapshot: SpecSnapshot & { content?: unknown };
  config: unknown;
  controlsVisible: boolean;
  /** Controle focado, já validado pela grade de foco. */
  focused: string | null;
}

interface ContentLike {
  ageRating?: { system?: string; rating: string; descriptors?: string[] };
}

export function buildView(input: ViewInput): View {
  const ctx = uiContext(input);
  const config = input.config as { locale?: string; theme?: { logoUrl?: string } };
  const strings = getStrings(config.locale ?? 'pt-BR');
  const content = (input.snapshot.content ?? null) as ContentLike | null;

  const overlays: ViewOverlay[] = [];
  for (const overlay of layout.overlays) {
    if (!evaluate(overlay.visible, ctx)) continue;
    switch (overlay.id) {
      case 'logo':
        overlays.push({ id: 'logo', src: config.theme?.logoUrl ?? '' });
        break;
      case 'ageRating': {
        const rating = content?.ageRating;
        if (!rating) break;
        const entry = ageRatings[rating.system ?? 'BR']?.[rating.rating];
        const label = entry ? format(strings[entry.label] ?? '', { age: entry.age ?? '' }) : '';
        const descriptors = (rating.descriptors ?? []).join(overlay.descriptorsSeparator ?? ', ');
        const fallback = overlay.textWhenNoDescriptors === 'label' ? label : '';
        overlays.push({
          id: 'ageRating',
          rating: rating.rating,
          color: entry?.color ?? '',
          text: descriptors || fallback,
          label,
        });
        break;
      }
      case 'adLabel':
        overlays.push({ id: 'adLabel', text: strings.ad ?? '' });
        break;
      case 'spinner':
        overlays.push({ id: 'spinner' });
        break;
      case 'error':
        overlays.push({ id: 'error', text: strings.error ?? '', code: input.snapshot.errorCode });
        break;
    }
  }

  const showControls =
    input.controlsVisible && !evaluate(layout.controlsVisibility.hiddenWhen, ctx);
  return { overlays, controls: showControls ? buildControls(input, ctx, strings) : null };
}

function buildControls(
  input: ViewInput,
  ctx: Context,
  strings: Record<string, string>,
): ViewControl[][] {
  const { currentTime, duration } = input.snapshot;
  return layout.rows.map((row) =>
    row.flatMap((id): ViewControl[] => {
      const control = layout.controls[id];
      if (!control || !evaluate(control.visible, ctx)) return [];
      const label = strings[String(choose(control.label, ctx))] ?? id;
      const focused = input.focused === id;
      if (control.kind === 'seekbar') {
        if (choose(control.variant, ctx) === 'liveBadge') {
          return [{ id, kind: 'seekbar', variant: 'liveBadge', text: strings.live ?? '' }];
        }
        const progress =
          duration > 0 && Number.isFinite(duration)
            ? Math.min(1, Math.max(0, currentTime / duration))
            : 0;
        return [
          {
            id,
            kind: 'seekbar',
            variant: 'track',
            label,
            focused,
            progress,
            current: formatTime(currentTime),
            duration: formatTime(duration),
          },
        ];
      }
      if (!evaluate(control.enabled, ctx)) return [];
      return [{ id, kind: 'button', icon: String(choose(control.icon, ctx)), label, focused }];
    }),
  );
}
