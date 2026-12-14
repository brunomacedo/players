import type { PlayerConfig } from '@players/config';
import type { Player } from '@players/core';
import { createFocusGrid, type FocusGrid, type NavKey } from '@players/navigation';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { activate, decideInput, type UiCommand } from '../input-rules';
import { CONTROL_LAYOUT, type ControlId, INITIAL_FOCUS, isControlEnabled } from '../layout';
import { getStrings } from '../strings';
import { useSnapshot } from '../use-snapshot';
import { AgeRatingBadge } from './AgeRatingBadge';
import { Controls } from './Controls';

export interface PlayerViewProps {
  player: Player;
  config: PlayerConfig;
  /** A UI registra aqui seu tratador de teclas; quem monta decide de onde vêm os eventos. */
  bindKeys(handler: (key: NavKey) => void): () => void;
  onExit(): void;
}

/** Camadas sobre o vídeo: logo, classificação, carregando, erro, anúncio e controles. */
export function PlayerView({ player, config, bindKeys, onExit }: PlayerViewProps) {
  const snapshot = useSnapshot(player);
  const strings = getStrings(config.locale);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [focused, setFocused] = useState<string | null>(INITIAL_FOCUS);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const grid: FocusGrid = useMemo(
    () =>
      createFocusGrid({
        layout: CONTROL_LAYOUT,
        initial: INITIAL_FOCUS,
        isEnabled: (id) => isControlEnabled(id, snapshotRef.current),
      }),
    [],
  );

  // Se o controle focado sumiu (ex.: começou um anúncio), move o foco para um válido.
  useEffect(() => {
    setFocused(grid.ensureValid());
  });

  const scheduleHide = () => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      const s = snapshotRef.current;
      if (s.state === 'playing') setControlsVisible(false);
    }, config.controlsHideAfterSeconds * 1000);
  };

  const run = (commands: UiCommand[]) => {
    for (const command of commands) {
      switch (command.type) {
        case 'showControls':
          setControlsVisible(true);
          scheduleHide();
          break;
        case 'hideControls':
          clearTimeout(hideTimer.current);
          setControlsVisible(false);
          break;
        case 'togglePlay':
          void player.togglePlay();
          break;
        case 'play':
          void player.play();
          break;
        case 'pause':
          player.pause();
          break;
        case 'seekBy':
          player.seekBy(command.seconds);
          break;
        case 'moveFocus':
          grid.move(command.direction);
          setFocused(grid.current);
          break;
        case 'exit':
          onExit();
          break;
      }
    }
  };

  const runRef = useRef(run);
  runRef.current = run;
  const visibleRef = useRef(controlsVisible);
  visibleRef.current = controlsVisible;

  useEffect(
    () =>
      bindKeys((key) =>
        runRef.current(
          decideInput({
            key,
            snapshot: snapshotRef.current,
            config,
            controlsVisible: visibleRef.current,
            focused: grid.current,
          }),
        ),
      ),
    [bindKeys, config, grid],
  );

  // Controles sempre visíveis quando não está tocando (pausado, fim, erro...).
  useEffect(() => {
    if (snapshot.state !== 'playing') setControlsVisible(true);
    else scheduleHide();
  }, [snapshot.state]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const showControls = config.modules.controls && controlsVisible && snapshot.state !== 'error';
  const onFocus = (id: ControlId) => {
    if (grid.focus(id)) setFocused(id);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: mouse só revela os controles; teclado/D-PAD é tratado globalmente em mount.tsx.
    <div
      class={`pl-overlay${showControls ? ' pl-overlay--controls' : ''}`}
      onMouseMove={() => run([{ type: 'showControls' }])}
    >
      {config.theme.logoUrl && <img class="pl-logo" src={config.theme.logoUrl} alt="" />}

      {snapshot.ageRatingVisible && snapshot.content?.ageRating && (
        <AgeRatingBadge rating={snapshot.content.ageRating} strings={strings} />
      )}

      {snapshot.adActive && <div class="pl-ad-label">{strings.ad}</div>}

      {(snapshot.state === 'loading' || snapshot.state === 'buffering') && (
        <div class="pl-spinner" role="progressbar" />
      )}

      {snapshot.state === 'error' && (
        <div class="pl-error" role="alert">
          {strings.error}
          {snapshot.error && <small class="pl-error__code">{snapshot.error.code}</small>}
        </div>
      )}

      {showControls && (
        <Controls
          snapshot={snapshot}
          strings={strings}
          focused={focused}
          isEnabled={(id) => isControlEnabled(id, snapshot)}
          onActivate={(id) => {
            onFocus(id);
            run([{ type: 'showControls' }, ...activate(id, config.seekStepSeconds)]);
          }}
          onFocus={onFocus}
          onSeek={(seconds) => player.seek(seconds)}
        />
      )}
    </div>
  );
}
