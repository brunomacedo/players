import type { PlayerSnapshot } from '@players/core';
import { formatTime } from '../format';
import type { Strings } from '../strings';

interface Props {
  snapshot: PlayerSnapshot;
  strings: Strings;
  focused: boolean;
  onSeek(seconds: number): void;
  onHover(): void;
}

export function SeekBar({ snapshot, strings, focused, onSeek, onHover }: Props) {
  const { currentTime, duration, live } = snapshot;
  const progress = duration > 0 && Number.isFinite(duration) ? currentTime / duration : 0;

  const handleClick = (event: MouseEvent) => {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && duration > 0)
      onSeek(((event.clientX - rect.left) / rect.width) * duration);
  };

  if (live) {
    return (
      <div class="pl-seekbar pl-seekbar--live">
        <span class="pl-live-badge">{strings.live}</span>
      </div>
    );
  }

  return (
    <div class="pl-seekbar">
      <span class="pl-time">{formatTime(currentTime)}</span>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: teclado/D-PAD é tratado globalmente (input-rules.ts). */}
      <div
        class={`pl-seekbar__track${focused ? ' is-focused' : ''}`}
        data-nav-id="seekbar"
        role="slider"
        tabIndex={-1}
        aria-label={strings.seekbar}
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
