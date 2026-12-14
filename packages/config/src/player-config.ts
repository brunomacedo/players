import { z } from 'zod';

// Espelho em zod de spec/config.schema.json (a fonte). A paridade é testada em
// packages/player/src/conformance.test.ts.

/**
 * Engines de reprodução (spec/config.schema.json). No SDK web cada uma é um pacote
 * `@players/engine-*`; `media3` é a engine nativa do SDK Android.
 */
export const EngineNameSchema = z.enum(['shaka', 'hlsjs', 'bitmovin', 'avplay', 'media3']);
export type EngineName = z.infer<typeof EngineNameSchema>;

const HexColor = z.string().regex(/^#([0-9a-fA-F]{6})$/, 'Use cor hexadecimal no formato #RRGGBB');

/**
 * Personalização permitida ao cliente: apenas cores e logo.
 * O layout é fixo de propósito, para a navegação D-PAD ser igual em todas as plataformas.
 */
export const ThemeSchema = z.object({
  primaryColor: HexColor.default('#E50914'),
  backgroundColor: HexColor.default('#000000'),
  textColor: HexColor.default('#FFFFFF'),
  logoUrl: z.url().optional(),
});
export type Theme = z.infer<typeof ThemeSchema>;

/**
 * Módulos liga/desliga. Cada chave corresponde a um plugin com o mesmo `name`.
 * Um plugin cujo módulo está `false` não é registrado.
 */
export const ModulesSchema = z.object({
  controls: z.boolean().default(true),
  ageRating: z.boolean().default(true),
  ads: z.boolean().default(false),
  analytics: z.boolean().default(false),
});
export type Modules = z.infer<typeof ModulesSchema>;
export type ModuleName = keyof Modules;

export const PlayerConfigSchema = z.object({
  /** Versão do formato desta config. Mude apenas com migração documentada. */
  schemaVersion: z.literal(1).default(1),
  engine: EngineNameSchema.default('shaka'),
  /** Opções repassadas cruas à engine (ex.: chave de licença do Bitmovin). */
  engineOptions: z.record(z.string(), z.unknown()).default({}),
  theme: ThemeSchema.prefault({}),
  modules: ModulesSchema.prefault({}),
  locale: z.string().default('pt-BR'),
  autoplay: z.boolean().default(true),
  /** Segundos sem interação até esconder os controles durante a reprodução. */
  controlsHideAfterSeconds: z.number().int().min(1).max(60).default(5),
  /** Passo de avanço/retrocesso (setas no seekbar, botões e teclas de mídia). */
  seekStepSeconds: z.number().int().min(1).max(120).default(10),
});

/** Config já validada e com defaults aplicados. Use em todo o código interno. */
export type PlayerConfig = z.infer<typeof PlayerConfigSchema>;
/** Config como o cliente escreve (campos com default são opcionais). */
export type PlayerConfigInput = z.input<typeof PlayerConfigSchema>;
