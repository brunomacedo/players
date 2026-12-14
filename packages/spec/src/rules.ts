import type { Condition, Json, ValueSpec } from './types';

/** Contexto plano onde condições e referências são resolvidas. */
export type Context = Record<string, unknown>;

/** Lê um caminho com pontos ("config.modules.ads"). */
export function lookup(ctx: Context, path: string): unknown {
  let current: unknown = ctx;
  for (const part of path.split('.')) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/** "$caminho" vira o valor do contexto; o resto é literal. */
export function resolve(value: Json | undefined, ctx: Context): unknown {
  if (typeof value === 'string' && value.startsWith('$')) return lookup(ctx, value.slice(1));
  return value;
}

/** Valor literal/referência, ou lista `[{ when, value }]` onde vale o primeiro que casar. */
export function choose(spec: ValueSpec | undefined, ctx: Context): unknown {
  if (!Array.isArray(spec)) return resolve(spec, ctx);
  for (const option of spec) {
    const { when, value } = option as { when?: Condition; value: Json };
    if (when === undefined || evaluate(when, ctx)) return resolve(value, ctx);
  }
  return undefined;
}

/** Avalia uma condição da spec. Veja spec/README.md. */
export function evaluate(condition: Condition | undefined, ctx: Context): boolean {
  if (condition === undefined || condition === true) return true;
  if (condition === false) return false;
  for (const [key, expected] of Object.entries(condition)) {
    if (!evaluateEntry(key, expected, ctx)) return false;
  }
  return true;
}

function evaluateEntry(key: string, expected: Json, ctx: Context): boolean {
  if (key === 'all') return (expected as Condition[]).every((c) => evaluate(c, ctx));
  if (key === 'any') return (expected as Condition[]).some((c) => evaluate(c, ctx));
  if (key === 'not') return !evaluate(expected as Condition, ctx);

  const actual = lookup(ctx, key);
  if (expected !== null && typeof expected === 'object' && !Array.isArray(expected)) {
    return Object.entries(expected).every(([op, arg]) => compare(op, actual, arg));
  }
  return equals(actual, expected);
}

function compare(op: string, actual: unknown, arg: Json): boolean {
  switch (op) {
    case 'in':
      return (arg as Json[]).some((v) => equals(actual, v));
    case 'gt':
      return typeof actual === 'number' && actual > (arg as number);
    case 'lt':
      return typeof actual === 'number' && actual < (arg as number);
    case 'exists':
      return (actual !== undefined && actual !== null) === arg;
    default:
      throw new Error(`Operador desconhecido na spec: "${op}"`);
  }
}

/** `undefined` conta como `null`: campo ausente casa com `{ campo: null }`. */
function equals(actual: unknown, expected: Json): boolean {
  return (actual ?? null) === expected;
}
