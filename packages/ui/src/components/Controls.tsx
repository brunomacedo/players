import type { PlayerSnapshot } from '@players/core';
import { type Context, choose, evaluate, layout, type Strings } from '@players/spec';
import { formatTime } from '../format';
import { ICONS } from '../icons';

interface Props {
  snapshot: PlayerSnapshot;
  ctx: Context;
  strings: Strings;
  focused: string | null;
  onActivate(id: string): void;
  onFocus(id: string): void;
  onSeek(seconds: number): void;
}

/** Desenha os controles seguindo spec/layout.json: uma faixa por linha da grade. */
export function Controls({ snapshot, ctx, strings, focused, onActivate, onFocus, onSeek }: Props) {
  return (
    <div class="pl-controls">
      {layout.rows.map((row) => (
        <div class="pl-controls__row" key={row.join('-')}>
          {row.map((id) => {
            const control = layout.controls[id];
            if (!control || !evaluate(control.visible, ctx)) return null;
            const label = strings[String(choose(control.label, ctx))] ?? id;
            const isFocused = focused === id;
            if (control.kind === 'seekbar') {
              return choose(control.variant, ctx) === 'liveBadge' ? (
                <span key={id} class="pl-live-badge">
                  {strings.live}
                </span>
              ) : (
                <SeekBar
                  key={id}
                  id={id}
                  label={label}
                  snapshot={snapshot}
                  focused={isFocused}
                  onSeek={onSeek}
                  onHover={() => onFocus(id)}
                />
              );
            }
            if (!evaluate(control.enabled, ctx)) return null;
            return (
              <button
                key={id}
                type="button"
                class={`pl-button${isFocused ? ' is-focused' : ''}`}
                data-nav-id={id}
                tabIndex={-1}
                aria-label={label}
                onClick={() => onActivate(id)}
                onMouseEnter={() => onFocus(id)}
              >
                <span aria-hidden="true">{ICONS[String(choose(control.icon, ctx))] ?? ''}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface SeekBarProps {
  id: string;
  label: string;
  snapshot: PlayerSnapshot;
  focused: boolean;
  onSeek(seconds: number): void;
  onHover(): void;
}

function SeekBar({ id, label, snapshot, focused, onSeek, onHover }: SeekBarProps) {
  const { currentTime, duration } = snapshot;
  const progress = duration > 0 && Number.isFinite(duration) ? currentTime / duration : 0;
  const handleClick = (event: MouseEvent) => {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width > 0 && duration > 0)
      onSeek(((event.clientX - rect.left) / rect.width) * duration);
  };
  return (
    <div class="pl-seekbar">
      <span class="pl-time">{formatTime(currentTime)}</span>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: teclado/D-PAD vem das regras da spec. */}
      <div
        class={`pl-seekbar__track${focused ? ' is-focused' : ''}`}
        data-nav-id={id}
        role="slider"
        tabIndex={-1}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={Math.floor(currentTime)}
        onClick={handleClick}
        onMouseEnter={onHover}
      >
        <div class="pl-seekbar__fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <span class="pl-time">{formatTime(duration)}</span>
    </div>
  );
}
