import type { PlayerConfig } from '@players/config';
import type { Player } from '@players/core';
import { createFocusGrid, type FocusGrid, type NavKey } from '@players/navigation';
import {
  activateControl,
  type Context,
  choose,
  decideInput,
  evaluate,
  getStrings,
  layout,
  type UiCommand,
  uiContext,
} from '@players/spec';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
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

/**
 * Desenha o player a partir da spec: overlays, controles e visibilidade (spec/layout.json)
 * e entrada D-PAD (spec/input.json). Este componente só executa comandos.
 */
export function PlayerView({ player, config, bindKeys, onExit }: PlayerViewProps) {
  const snapshot = useSnapshot(player);
  const strings = getStrings(config.locale);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [focused, setFocused] = useState<string | null>(layout.initialFocus);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Estado mais recente para os callbacks de tecla e timers.
  const live = useRef({ snapshot, controlsVisible });
  live.current = { snapshot, controlsVisible };
  const focusedRef = useRef<string | null>(layout.initialFocus);
  const ctxNow = (): Context =>
    uiContext({
      snapshot: live.current.snapshot,
      config,
      controlsVisible: live.current.controlsVisible,
      focused: focusedRef.current,
    });

  const grid: FocusGrid = useMemo(
    () =>
      createFocusGrid({
        layout: layout.rows,
        initial: layout.initialFocus,
        isEnabled: (id) => {
          const control = layout.controls[id];
          const ctx = ctxNow();
          return Boolean(
            control && evaluate(control.visible, ctx) && evaluate(control.enabled, ctx),
          );
        },
      }),
    [],
  );

  // Se o controle focado ficou indisponível (ex.: começou um anúncio), move o foco.
  useEffect(() => {
    setFocused(grid.ensureValid());
  });
  focusedRef.current = grid.current;

  const scheduleHide = () => {
    clearTimeout(hideTimer.current);
    const seconds = Number(choose(layout.controlsVisibility.autoHideAfterSeconds, ctxNow()));
    hideTimer.current = setTimeout(() => {
      if (!evaluate(layout.controlsVisibility.forceVisibleWhen, ctxNow()))
        setControlsVisible(false);
    }, seconds * 1000);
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
          player.seekBy(command.steps * config.seekStepSeconds);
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

  useEffect(
    () =>
      bindKeys((key) =>
        runRef.current(
          decideInput({
            key,
            snapshot: live.current.snapshot,
            config,
            controlsVisible: live.current.controlsVisible,
            focused: grid.current,
          }),
        ),
      ),
    [bindKeys, config, grid],
  );

  const ctx = uiContext({ snapshot, config, controlsVisible, focused });
  const forceVisible = evaluate(layout.controlsVisibility.forceVisibleWhen, ctx);

  // Controles sempre visíveis quando a spec manda (ex.: pausado); senão, auto-esconder.
  useEffect(() => {
    if (forceVisible) setControlsVisible(true);
    else scheduleHide();
  }, [forceVisible]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const showControls = controlsVisible && !evaluate(layout.controlsVisibility.hiddenWhen, ctx);
  const visibleOverlays = new Set(
    layout.overlays.filter((o) => evaluate(o.visible, ctx)).map((o) => o.id),
  );
  const onFocus = (id: string) => {
    if (grid.focus(id)) setFocused(id);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: mouse/toque só revelam os controles; D-PAD vem de mount.tsx.
    <div
      class={`pl-overlay${showControls ? ' pl-overlay--controls' : ''}`}
      onMouseMove={() => run([{ type: 'showControls' }])}
      onClick={(event) => {
        // Toque/clique na área livre (fora dos controles) revela os controles.
        if (event.target === event.currentTarget) run([{ type: 'showControls' }]);
      }}
    >
      {visibleOverlays.has('logo') && <img class="pl-logo" src={config.theme.logoUrl} alt="" />}
      {visibleOverlays.has('ageRating') && snapshot.content?.ageRating && (
        <AgeRatingBadge rating={snapshot.content.ageRating} strings={strings} />
      )}
      {visibleOverlays.has('adLabel') && <div class="pl-ad-label">{strings.ad}</div>}
      {visibleOverlays.has('spinner') && <div class="pl-spinner" role="progressbar" />}
      {visibleOverlays.has('error') && (
        <div class="pl-error" role="alert">
          {strings.error}
          {snapshot.errorCode && <small class="pl-error__code">{snapshot.errorCode}</small>}
        </div>
      )}

      {showControls && (
        <Controls
          snapshot={snapshot}
          ctx={ctx}
          strings={strings}
          focused={focused}
          onActivate={(id) => {
            onFocus(id);
            run([{ type: 'showControls' }, ...activateControl(id, ctx)]);
          }}
          onFocus={onFocus}
          onSeek={(seconds) => player.seek(seconds)}
        />
      )}
    </div>
  );
}
