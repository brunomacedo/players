import type { ContentConfigInput } from '@players/player';

/** Streams públicos de teste. Não usar em produção. */
export const DEMO_CONTENT: Record<string, ContentConfigInput> = {
  'vod-dash': {
    url: 'https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd',
    title: 'Angel One (DASH)',
    ageRating: { rating: '12', descriptors: ['Violência', 'Linguagem imprópria'] },
  },
  'vod-hls': {
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    title: 'Big Buck Bunny (HLS)',
    ageRating: { rating: 'L' },
  },
  // DRM: streams de demonstração do Shaka Player e da Microsoft (precisam de CDM de verdade).
  'drm-widevine': {
    url: 'https://storage.googleapis.com/shaka-demo-assets/angel-one-widevine/dash.mpd',
    title: 'Angel One (DASH + Widevine)',
    drm: { widevine: { licenseUrl: 'https://proxy.uat.widevine.com/proxy' } },
  },
  'drm-playready': {
    url: 'https://test.playready.microsoft.com/media/profficialsite/tearsofsteel_4k.ism/manifest.mpd',
    title: 'Tears of Steel (DASH + PlayReady)',
    drm: {
      playready: {
        licenseUrl:
          'https://test.playready.microsoft.com/service/rightsmanager.asmx?cfg=(persist:false,sl:150)',
      },
    },
  },
  'live-hls': {
    url: 'https://demo.unified-streaming.com/k8s/live/scte35.isml/.m3u8',
    title: 'Ao vivo (HLS)',
    live: true,
  },
};
