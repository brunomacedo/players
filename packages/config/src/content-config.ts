import { z } from 'zod';

const Headers = z.record(z.string(), z.string()).default({});

const LicenseServer = z.object({
  licenseUrl: z.url(),
  headers: Headers,
});

const Hex32 = z.string().regex(/^[0-9a-f]{32}$/);

/**
 * DRM é opcional. Informe os sistemas que o conteúdo usa; o SDK escolhe um por aparelho
 * (spec/engine.json#drm.preference). `clearkey` serve para testes.
 */
export const DrmSchema = z
  .object({
    widevine: LicenseServer.optional(),
    playready: LicenseServer.optional(),
    fairplay: LicenseServer.extend({ certificateUrl: z.url() }).optional(),
    clearkey: z
      .object({
        /** KID -> chave, em hexadecimal minúsculo. */
        keys: z.record(Hex32, Hex32).refine((keys) => Object.keys(keys).length > 0, {
          message: 'Informe ao menos uma chave.',
        }),
      })
      .optional(),
  })
  .refine((drm) => drm.widevine || drm.playready || drm.fairplay || drm.clearkey, {
    message: 'Informe ao menos um sistema de DRM, ou remova o bloco drm.',
  });
export type Drm = z.infer<typeof DrmSchema>;

/** Classificação indicativa brasileira (ClassInd). */
export const BrAgeRatingSchema = z.enum(['L', '10', '12', '14', '16', '18']);
export type BrAgeRating = z.infer<typeof BrAgeRatingSchema>;

/**
 * Classificação indicativa + descritores de conteúdo.
 * Hoje só o sistema brasileiro; outros países entram como novos valores de `system`.
 */
export const AgeRatingSchema = z.object({
  system: z.literal('BR').default('BR'),
  rating: BrAgeRatingSchema,
  /** Texto livre, já no idioma de exibição. Ex.: ["Violência", "Drogas lícitas"]. */
  descriptors: z.array(z.string().min(1)).default([]),
  /** Por quanto tempo o selo fica na tela ao iniciar a reprodução. */
  displaySeconds: z.number().int().min(1).max(60).default(10),
});
export type AgeRating = z.infer<typeof AgeRatingSchema>;

export const ContentFormatSchema = z.enum(['hls', 'dash', 'mp4']);
export type ContentFormat = z.infer<typeof ContentFormatSchema>;

/** O que tocar. Uma config de conteúdo por `player.load()`. */
export const ContentConfigSchema = z.object({
  url: z.url(),
  /** Se omitido, é deduzido pela extensão da URL. */
  format: ContentFormatSchema.optional(),
  title: z.string().optional(),
  /** Ao vivo ou VOD. Se omitido, a engine detecta. */
  live: z.boolean().optional(),
  startTime: z.number().min(0).optional(),
  drm: DrmSchema.optional(),
  ageRating: AgeRatingSchema.optional(),
  /**
   * Dados de anúncios repassados sem interpretação ao plugin de ads ativo
   * (ex.: { tagUrl: "https://..." } para VAST/VMAP). O core não conhece fornecedores.
   */
  ads: z.record(z.string(), z.unknown()).optional(),
  /** Metadados livres repassados aos plugins (ex.: analytics). */
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export type ContentConfig = z.infer<typeof ContentConfigSchema>;
export type ContentConfigInput = z.input<typeof ContentConfigSchema>;

/** Deduz o formato pela extensão quando `format` não foi informado. */
export function resolveFormat(content: Pick<ContentConfig, 'url' | 'format'>): ContentFormat {
  if (content.format) return content.format;
  const path = new URL(content.url).pathname.toLowerCase();
  if (path.endsWith('.m3u8')) return 'hls';
  if (path.endsWith('.mpd')) return 'dash';
  return 'mp4';
}
