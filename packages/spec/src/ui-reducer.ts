import { layout as layoutData } from './data';
import { createFocusGrid } from './focus-grid';
import { activateControl, decideInput, uiContext } from './input';
import { type Context, choose, evaluate } from './rules';
import type { Direction, LayoutSpec, NavKey, SpecSnapshot, UiCommand } from './types';

/**
 * Estado da UI do player (controles e foco). Igual em todos os SDKs: o renderizador só guarda
 * este objeto, executa os efeitos e desenha. Veja spec/README.md#estado-da-ui.
 */
export interface UiReducerState {
  controlsVisible: boolean;
  focused: string | null;
  /** Último valor de `layout.controlsVisibility.forceVisibleWhen` (para detectar a transição). */
  forceVisible: boolean;
}

/**
 * O que acontece na UI. `activate` = OK/clique num controle; `focus` = ponteiro sobre um controle;
 * `reveal` = mouse/toque na área livre; `seekTo` = clique no seekbar; `sync` = o snapshot mudou.
 */
export type UiEvent =
  | { type: 'key'; key: NavKey }
  | { type: 'activate'; id: string }
  | { type: 'focus'; id: string }
  | { type: 'reveal' }
  | { type: 'seekTo'; fraction: number }
  | { type: 'timer'; timer: 'hideControls' }
  | { type: 'sync' };

/** O que o SDK executa: timers da UI e comandos do player (em segundos). */
export type UiEffect =
  | { type: 'startTimer'; timer: 'hideControls'; seconds: number }
  | { type: 'cancelTimer'; timer: 'hideControls' }
  | { type: 'togglePlay' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'exit' }
  | { type: 'seekBy'; seconds: number }
  | { type: 'seek'; seconds: number };

export interface UiInput {
  snapshot: SpecSnapshot;
  config: unknown;
}

export interface UiResult {
  state: UiReducerState;
  effects: UiEffect[];
}

const HIDE = 'hideControls';

/** Estado inicial: controles visíveis, foco em `layout.initialFocus` e timer de esconder. */
export function initUi(input: UiInput, layout: LayoutSpec = layoutData): UiResult {
  const start: UiReducerState = {
    controlsVisible: true,
    focused: layout.initialFocus,
    forceVisible: false,
  };
  const ctx = contextOf(start, input);
  const forceVisible = evaluate(layout.controlsVisibility.forceVisibleWhen, ctx);
  const state = { ...start, forceVisible, focused: validFocus(start.focused, ctx, layout) };
  return { state, effects: forceVisible ? [] : [hideTimer(ctx, layout)] };
}

/** Função pura: estado + evento -> novo estado + efeitos. Casos em spec/conformance/ui-reducer.json. */
export function reduceUi(
  state: UiReducerState,
  event: UiEvent,
  input: UiInput,
  layout: LayoutSpec = layoutData,
): UiResult {
  let next = { ...state };
  const effects: UiEffect[] = [];
  const ctx = () => contextOf(next, input);

  const run = (commands: UiCommand[]) => {
    for (const command of commands) {
      switch (command.type) {
        case 'showControls':
          next.controlsVisible = true;
          if (!evaluate(layout.controlsVisibility.forceVisibleWhen, ctx()))
            effects.push(hideTimer(ctx(), layout));
          break;
        case 'hideControls':
          next.controlsVisible = false;
          effects.push({ type: 'cancelTimer', timer: HIDE });
          break;
        case 'moveFocus':
          next.focused = moveFocus(next.focused, command.direction, ctx(), layout);
          break;
        case 'seekBy':
          effects.push({ type: 'seekBy', seconds: command.steps * seekStep(input.config) });
          break;
        default:
          effects.push({ type: command.type });
      }
    }
  };

  switch (event.type) {
    case 'key':
      run(decideInput({ ...input, key: event.key, ...next }, undefined, layout));
      break;
    case 'activate': {
      const enabled = isEnabled(event.id, ctx(), layout);
      if (enabled) next.focused = event.id;
      run([{ type: 'showControls' }, ...(enabled ? activateControl(event.id, ctx(), layout) : [])]);
      break;
    }
    case 'focus':
      if (isEnabled(event.id, ctx(), layout)) next.focused = event.id;
      break;
    case 'reveal':
      run([{ type: 'showControls' }]);
      break;
    case 'seekTo':
      run([{ type: 'showControls' }]);
      if (input.snapshot.duration > 0)
        effects.push({ type: 'seek', seconds: event.fraction * input.snapshot.duration });
      break;
    case 'timer':
      if (!evaluate(layout.controlsVisibility.forceVisibleWhen, ctx()))
        next.controlsVisible = false;
      break;
    case 'sync':
      break;
  }

  // Depois de todo evento: foco num controle habilitado e transição de "sempre visível".
  next = { ...next, focused: validFocus(next.focused, ctx(), layout) };
  const forceVisible = evaluate(layout.controlsVisibility.forceVisibleWhen, ctx());
  if (forceVisible && !next.forceVisible) {
    next.controlsVisible = true;
    effects.push({ type: 'cancelTimer', timer: HIDE });
  } else if (!forceVisible && next.forceVisible) {
    effects.push(hideTimer(ctx(), layout));
  }
  next.forceVisible = forceVisible;
  return { state: next, effects };
}

function contextOf(state: UiReducerState, input: UiInput): Context {
  return uiContext({ ...input, controlsVisible: state.controlsVisible, focused: state.focused });
}

function isEnabled(id: string, ctx: Context, layout: LayoutSpec): boolean {
  const control = layout.controls[id];
  return Boolean(control && evaluate(control.visible, ctx) && evaluate(control.enabled, ctx));
}

function gridAt(focused: string | null, ctx: Context, layout: LayoutSpec) {
  return createFocusGrid({
    layout: layout.rows,
    initial: focused ?? undefined,
    isEnabled: (id) => isEnabled(id, ctx, layout),
  });
}

function validFocus(focused: string | null, ctx: Context, layout: LayoutSpec): string | null {
  return gridAt(focused, ctx, layout).current;
}

function moveFocus(
  focused: string | null,
  direction: Direction,
  ctx: Context,
  layout: LayoutSpec,
): string | null {
  const grid = gridAt(focused, ctx, layout);
  grid.move(direction);
  return grid.current;
}

function hideTimer(ctx: Context, layout: LayoutSpec): UiEffect {
  const seconds = Number(choose(layout.controlsVisibility.autoHideAfterSeconds, ctx));
  return { type: 'startTimer', timer: HIDE, seconds };
}

function seekStep(config: unknown): number {
  return Number((config as { seekStepSeconds?: unknown }).seekStepSeconds);
}
