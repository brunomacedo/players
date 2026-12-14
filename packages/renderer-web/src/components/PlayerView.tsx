import type { PlayerConfig } from '@players/config';
import type { Player } from '@players/core';
import { createFocusGrid, type FocusGrid, type NavKey } from '@players/navigation';
import {
  activateControl,
  buildScene,
  buildView,
  type Context,
  choose,
  decideInput,
  evaluate,
  layout,
  theme,
  type UiCommand,
  uiContext,
} from '@players/spec';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSnapshot } from '../use-snapshot';
import { Scene } from './Scene';

export interface PlayerViewProps {
  player: Player;
  config: PlayerConfig;
  /** A UI registra aqui seu tratador de teclas; quem monta decide de onde vêm os eventos. */
  bindKeys(handler: (key: NavKey) => void): () => void;
  onExit(): void;
}

/**
 * Player a partir da spec: o que aparece vem de buildView (spec/layout.json), onde e como vem
 * de buildScene (spec/theme.json) e as teclas de decideInput (spec/input.json).
 * Este componente só guarda estado de UI, executa comandos e desenha a cena.
 */
export function PlayerView({ player, config, bindKeys, onExit }: PlayerViewProps) {
  const snapshot = useSnapshot(player);
  const size = useSize();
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

  const onFocus = (id: string) => {
    if (grid.focus(id)) setFocused(id);
  };
  const view = buildView({ snapshot, config, controlsVisible, focused });
  const scale = size.height / theme.reference.height;
  const items = scale > 0 ? buildScene({ view, config, width: size.width / scale }) : [];

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: mouse/toque só revelam os controles; D-PAD vem de mount.tsx.
    <div
      ref={size.ref}
      class={`pl-overlay${view.controls ? ' pl-overlay--controls' : ''}`}
      onMouseMove={() => run([{ type: 'showControls' }])}
      onClick={(event) => {
        // Toque/clique na área livre (fora dos controles) revela os controles.
        if (event.target === event.currentTarget) run([{ type: 'showControls' }]);
      }}
    >
      <Scene
        items={items}
        scale={scale}
        onActivate={(id) => {
          onFocus(id);
          run([{ type: 'showControls' }, ...activateControl(id, ctx)]);
        }}
        onFocus={onFocus}
        onSeek={(fraction) => {
          run([{ type: 'showControls' }]);
          if (snapshot.duration > 0) player.seek(fraction * snapshot.duration);
        }}
      />
    </div>
  );
}

/** Tamanho do player em pixels reais; recalcula ao redimensionar (sem ResizeObserver: Tizen 5). */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (el) setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return { ref, ...size };
}
