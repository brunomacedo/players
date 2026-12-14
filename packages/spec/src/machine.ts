import { stateMachine } from './data';
import { type Context, evaluate, resolve } from './rules';
import type { Effect, Json, SpecEvent, SpecSnapshot, StateMachineSpec } from './types';

export interface MachineResult {
  snapshot: SpecSnapshot;
  effects: Effect[];
}

/** Snapshot + valores derivados + config + evento: o contexto das condições. */
export function machineContext(
  snapshot: SpecSnapshot,
  config: unknown,
  event?: SpecEvent,
  spec: StateMachineSpec = stateMachine,
): Context {
  const ctx: Context = { ...snapshot, config, event };
  for (const [name, condition] of Object.entries(spec.derived)) {
    ctx[name] = evaluate(condition, ctx);
  }
  return ctx;
}

/**
 * Aplica um evento à máquina de estados da spec. Função pura.
 * Retorna o mesmo objeto `snapshot` se nada mudou.
 */
export function applyEvent(
  snapshot: SpecSnapshot,
  event: SpecEvent,
  config: unknown,
  spec: StateMachineSpec = stateMachine,
): MachineResult {
  const steps = spec.events[event.type] ?? [];
  let next: Record<string, unknown> = { ...snapshot };
  const effects: Effect[] = [];

  for (const step of steps) {
    const ctx = machineContext(next as unknown as SpecSnapshot, config, event, spec);
    if (step.when !== undefined && !evaluate(step.when, ctx)) continue;
    if (step.reset) {
      const kept = Object.fromEntries(step.reset.keep.map((k) => [k, next[k]]));
      next = { ...spec.initial, ...kept };
    }
    if (step.set) next = { ...next, ...step.set };
    if (step.assign) {
      for (const [field, ref] of Object.entries(step.assign)) next[field] = resolve(ref, ctx);
    }
    for (const effect of step.effects ?? []) {
      const resolved = Object.fromEntries(
        Object.entries(effect).map(([k, v]) => [k, resolve(v as Json, ctx)]),
      );
      effects.push(resolved as unknown as Effect);
    }
  }

  const changed = Object.keys(next).some(
    (k) => next[k] !== (snapshot as unknown as Record<string, unknown>)[k],
  );
  return { snapshot: changed ? (next as unknown as SpecSnapshot) : snapshot, effects };
}
