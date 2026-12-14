import type { PlayerSnapshot } from '@players/core';
import { isActivelyPlaying } from '@players/core';
import type { ControlId } from '../layout';
import type { Strings } from '../strings';
import { SeekBar } from './SeekBar';

interface Props {
  snapshot: PlayerSnapshot;
  strings: Strings;
  focused: string | null;
  isEnabled(id: ControlId): boolean;
  onActivate(id: ControlId): void;
  onFocus(id: ControlId): void;
  onSeek(seconds: number): void;
}

/** Barra de controles. A ordem visual segue `CONTROL_LAYOUT` (layout.ts). */
export function Controls(props: Props) {
  const { snapshot, strings, focused, isEnabled, onActivate, onFocus, onSeek } = props;
  const playing = isActivelyPlaying(snapshot);

  const button = (id: ControlId, label: string, icon: string) =>
    isEnabled(id) ? (
      <button
        type="button"
        class={`pl-button${focused === id ? ' is-focused' : ''}`}
        data-nav-id={id}
        tabIndex={-1}
        aria-label={label}
        onClick={() => onActivate(id)}
        onMouseEnter={() => onFocus(id)}
      >
        <span aria-hidden="true">{icon}</span>
      </button>
    ) : null;

  return (
    <div class="pl-controls">
      {!snapshot.adActive && (
        <SeekBar
          snapshot={snapshot}
          strings={strings}
          focused={focused === 'seekbar'}
          onSeek={onSeek}
          onHover={() => onFocus('seekbar')}
        />
      )}
      <div class="pl-controls__buttons">
        {button('rewind', strings.rewind, '↺')}
        {button('playPause', playing ? strings.pause : strings.play, playing ? '❚❚' : '▶')}
        {button('forward', strings.forward, '↻')}
      </div>
    </div>
  );
}
