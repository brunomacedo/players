import type { PlayerConfig } from '@players/config';
import type { Player } from '@players/core';
import type { NavKey } from '@players/navigation';
import {
  buildScene,
  buildView,
  initUi,
  reduceUi,
  theme,
  type UiEffect,
  type UiEvent,
  type UiReducerState,
} from '@players/spec';
import { useEffect, useRef, useState } from 'preact/hooks';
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
 * Renderizador web do player. Estado de controles e foco vem de reduceUi (spec/README.md#estado-da-ui),
 * o que aparece de buildView e onde e como de buildScene. Este componente só guarda o estado,
 * executa os efeitos (timer e comandos do player) e desenha a cena.
 */
export function PlayerView({ player, config, bindKeys, onExit }: PlayerViewProps) {
  const snapshot = useSnapshot(player);
  const size = useSize();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ snapshot, ui: null as UiReducerState | null });
  latest.current.snapshot = snapshot;
  const [init] = useState(() => initUi({ snapshot, config }));
  const [ui, setUi] = useState<UiReducerState>(init.state);
  latest.current.ui = ui;

  function execute(effects: UiEffect[]) {
    for (const effect of effects) {
      switch (effect.type) {
        case 'startTimer':
          clearTimeout(timer.current);
          timer.current = setTimeout(
            () => dispatch({ type: 'timer', timer: effect.timer }),
            effect.seconds * 1000,
          );
          break;
        case 'cancelTimer':
          clearTimeout(timer.current);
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
          player.seekBy(effect.seconds);
          break;
        case 'seek':
          player.seek(effect.seconds);
          break;
        case 'exit':
          onExit();
          break;
      }
    }
  }

  function dispatch(event: UiEvent) {
    const current = latest.current;
    if (!current.ui) return;
    const result = reduceUi(current.ui, event, { snapshot: current.snapshot, config });
    current.ui = result.state;
    setUi(result.state);
    execute(result.effects);
  }

  // O snapshot mudou: a spec decide se os controles ficam fixos e se o foco ainda é válido.
  useEffect(() => execute(init.effects), []);
  useEffect(() => dispatch({ type: 'sync' }), [snapshot]);
  useEffect(() => bindKeys((key) => dispatch({ type: 'key', key })), [bindKeys]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const view = buildView({
    snapshot,
    config,
    controlsVisible: ui.controlsVisible,
    focused: ui.focused,
  });
  const scale = size.height / theme.reference.height;
  const items = scale > 0 ? buildScene({ view, config, width: size.width / scale }) : [];

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: mouse/toque só revelam os controles; D-PAD vem de mount.tsx.
    <div
      ref={size.ref}
      class={`pl-overlay${view.controls ? ' pl-overlay--controls' : ''}`}
      onMouseMove={() => dispatch({ type: 'reveal' })}
      onClick={(event) => {
        // Toque/clique na área livre (fora dos controles) revela os controles.
        if (event.target === event.currentTarget) dispatch({ type: 'reveal' });
      }}
    >
      <Scene
        items={items}
        scale={scale}
        onActivate={(id) => dispatch({ type: 'activate', id })}
        onFocus={(id) => dispatch({ type: 'focus', id })}
        onSeek={(fraction) => dispatch({ type: 'seekTo', fraction })}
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
