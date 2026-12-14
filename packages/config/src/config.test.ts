import { describe, expect, it } from 'vitest';
import { ConfigError, parseContentConfig, parsePlayerConfig, resolveFormat } from './index';

describe('parsePlayerConfig', () => {
  it('aplica defaults quando a config é vazia', () => {
    const config = parsePlayerConfig({});
    expect(config.engine).toBe('shaka');
    expect(config.theme.primaryColor).toBe('#E50914');
    expect(config.modules).toEqual({
      controls: true,
      ageRating: true,
      ads: false,
      analytics: false,
    });
  });

  it('mantém valores do cliente e completa o resto', () => {
    const config = parsePlayerConfig({
      theme: { primaryColor: '#00FF00' },
      modules: { ads: true },
    });
    expect(config.theme.primaryColor).toBe('#00FF00');
    expect(config.theme.textColor).toBe('#FFFFFF');
    expect(config.modules.ads).toBe(true);
    expect(config.modules.controls).toBe(true);
  });

  it('rejeita cor inválida com mensagem legível', () => {
    expect(() => parsePlayerConfig({ theme: { primaryColor: 'red' } })).toThrow(ConfigError);
  });

  it('rejeita engine desconhecida', () => {
    expect(() => parsePlayerConfig({ engine: 'videojs' })).toThrow(/engine/);
  });
});

describe('parseContentConfig', () => {
  it('aceita conteúdo mínimo', () => {
    const content = parseContentConfig({ url: 'https://cdn.example.com/a.m3u8' });
    expect(content.metadata).toEqual({});
    expect(content.drm).toBeUndefined();
  });

  it('aplica defaults da classificação indicativa', () => {
    const content = parseContentConfig({
      url: 'https://cdn.example.com/a.mpd',
      ageRating: { rating: '14', descriptors: ['Violência'] },
    });
    expect(content.ageRating).toEqual({
      system: 'BR',
      rating: '14',
      descriptors: ['Violência'],
      displaySeconds: 10,
    });
  });

  it('rejeita classificação fora da tabela brasileira', () => {
    expect(() =>
      parseContentConfig({ url: 'https://cdn.example.com/a.mpd', ageRating: { rating: '13' } }),
    ).toThrow(ConfigError);
  });

  it('rejeita bloco drm vazio', () => {
    expect(() => parseContentConfig({ url: 'https://cdn.example.com/a.mpd', drm: {} })).toThrow(
      /DRM/,
    );
  });

  it('exige certificado no FairPlay', () => {
    expect(() =>
      parseContentConfig({
        url: 'https://cdn.example.com/a.m3u8',
        drm: { fairplay: { licenseUrl: 'https://lic.example.com' } },
      }),
    ).toThrow(ConfigError);
  });
});

describe('resolveFormat', () => {
  it.each([
    ['https://x.com/a.m3u8?token=1', 'hls'],
    ['https://x.com/a.mpd', 'dash'],
    ['https://x.com/a.mp4', 'mp4'],
  ])('%s -> %s', (url, format) => {
    expect(resolveFormat({ url, format: undefined })).toBe(format);
  });

  it('respeita format explícito', () => {
    expect(resolveFormat({ url: 'https://x.com/manifest', format: 'dash' })).toBe('dash');
  });
});
