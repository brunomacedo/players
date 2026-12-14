import '@players/renderer-web/styles.css';
import {
  type ContentConfigInput,
  createPlayer,
  type PlayerConfigInput,
  type PlayerInstance,
  VERSION,
} from '@players/player';
import { DEMO_CONTENT } from './demo-content';

/**
 * Página de preview (preview.html): o player com um vídeo local e controles para
 * trocar engine, cor e classificação. Também é a página usada pelo teste e2e.
 */
type Engine = NonNullable<PlayerConfigInput['engine']>;
type Rating = 'L' | '12' | '16';

const RATINGS: Record<Rating, NonNullable<ContentConfigInput['ageRating']>> = {
  L: { rating: 'L' },
  '12': { rating: '12', descriptors: ['Violência', 'Linguagem imprópria'] },
  '16': { rating: '16', descriptors: ['Drogas', 'Violência extrema'] },
};

/** Conteúdos do preview. Os locais vêm de spec/fixtures (mesma mídia do contrato de engine). */
const local = (path: string) => new URL(`fixtures/${path}`, location.href).href;
const CONTENTS: Record<string, () => ContentConfigInput> = {
  mp4: () => ({ url: local('sample.mp4'), format: 'mp4', title: 'MP4 local' }),
  hls: () => ({ url: local('hls/master.m3u8'), format: 'hls', title: 'HLS local' }),
  clearkey: () => ({
    url: local('clearkey/manifest.mpd'),
    format: 'dash',
    title: 'DASH + ClearKey local',
    drm: {
      clearkey: {
        keys: { '8a5f3ab0e1d24c55a1b2c3d4e5f60718': '1f2e3d4c5b6a79880a1b2c3d4e5f6071' },
      },
    },
  }),
  widevine: () => DEMO_CONTENT['drm-widevine'] as ContentConfigInput,
  playready: () => DEMO_CONTENT['drm-playready'] as ContentConfigInput,
};

const state = {
  engine: 'shaka' as Engine,
  color: '#E50914',
  rating: '12' as Rating,
  content: 'mp4',
};
let instance: PlayerInstance | null = null;

function render(): void {
  const status = document.getElementById('status');
  if (status && instance) {
    const { state: playback, errorCode } = instance.player.getSnapshot();
    const detail = errorCode ? ` (${errorCode})` : '';
    status.textContent = `v${VERSION} · engine: ${instance.player.engineName} · ${playback}${detail}`;
    document.body.dataset.state = playback;
    document.body.dataset.engine = instance.player.engineName;
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-engine]')) {
    b.setAttribute('aria-pressed', String(b.dataset.engine === state.engine));
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-content]')) {
    b.setAttribute('aria-pressed', String(b.dataset.content === state.content));
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-rating]')) {
    b.setAttribute('aria-pressed', String(b.dataset.rating === state.rating));
  }
}

async function start(autoplay: boolean): Promise<void> {
  const container = document.getElementById('player');
  if (!container) return;
  await instance?.destroy();
  instance = await createPlayer(container, {
    config: { engine: state.engine, theme: { primaryColor: state.color }, autoplay },
    platform: 'web',
  });
  instance.player.subscribe(render);
  render();
  const content = (CONTENTS[state.content] ?? CONTENTS.mp4) as () => ContentConfigInput;
  await instance.player.load({ ...content(), ageRating: RATINGS[state.rating] });
}

function bind(selector: string, onClick: (b: HTMLButtonElement) => void): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>(selector)) {
    b.addEventListener('click', () => onClick(b));
  }
}

bind('[data-key]', (b) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: b.dataset.key ?? '' }));
});
bind('[data-engine]', (b) => {
  state.engine = (b.dataset.engine as Engine) ?? state.engine;
  void start(true);
});
bind('[data-color]', (b) => {
  state.color = b.dataset.color ?? state.color;
  void start(true);
});
bind('[data-content]', (b) => {
  state.content = b.dataset.content ?? state.content;
  void start(true);
});
bind('[data-rating]', (b) => {
  state.rating = (b.dataset.rating as Rating) ?? state.rating;
  void start(true);
});

void start(false);
