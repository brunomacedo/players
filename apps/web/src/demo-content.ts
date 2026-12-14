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
  'live-hls': {
    url: 'https://demo.unified-streaming.com/k8s/live/scte35.isml/.m3u8',
    title: 'Ao vivo (HLS)',
    live: true,
  },
};
