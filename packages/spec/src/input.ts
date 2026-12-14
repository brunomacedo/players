import { inputSpec, layout } from './data';
import { machineContext } from './machine';
import { type Context, evaluate, resolve } from './rules';
import type { InputSpec, Json, LayoutSpec, NavKey, SpecSnapshot, UiCommand } from './types';

export interface InputContext {
  key: NavKey;
  snapshot: SpecSnapshot;
  config: unknown;
  controlsVisible: boolean;
  focused: string | null;
}

/** Contexto das regras de UI (entrada, layout): snapshot, derivados, config e estado da UI. */
export function uiContext(input: Omit<InputContext, 'key'> & { key?: NavKey }): Context {
  return {
    ...machineContext(input.snapshot, input.config),
    key: input.key,
    controlsVisible: input.controlsVisible,
    focused: input.focused,
  };
}

/** Primeira regra de spec/input.json que casa, com `activateFocused` expandido. Função pura. */
export function decideInput(
  input: InputContext,
  spec: InputSpec = inputSpec,
  layoutSpec: LayoutSpec = layout,
): UiCommand[] {
  const ctx = uiContext(input);
  const rule = spec.rules.find((r) => evaluate(r.when, ctx));
  if (!rule) return [];
  return rule.do.flatMap((command) => {
    if (command.type === 'activateFocused') {
      const control = input.focused ? layoutSpec.controls[input.focused] : undefined;
      return control ? control.activate.map((c) => resolveCommand(c, ctx)) : [];
    }
    return [resolveCommand(command, ctx)];
  });
}

/** Comandos do OK/clique num controle específico. */
export function activateControl(
  id: string,
  ctx: Context,
  layoutSpec: LayoutSpec = layout,
): UiCommand[] {
  return (layoutSpec.controls[id]?.activate ?? []).map((c) => resolveCommand(c, ctx));
}

function resolveCommand(command: Record<string, Json>, ctx: Context): UiCommand {
  return Object.fromEntries(
    Object.entries(command).map(([k, v]) => [k, resolve(v, ctx)]),
  ) as unknown as UiCommand;
}
