import '@players/ui/styles.css';
import {
  type ContentConfigInput,
  createPlayer,
  type PlayerConfigInput,
  type PlayerInstance,
  VERSION,
} from '@players/player';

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

const state = { engine: 'shaka' as Engine, color: '#E50914', rating: '12' as Rating };
let instance: PlayerInstance | null = null;

function render(): void {
  const status = document.getElementById('status');
  if (status && instance) {
    const { state: playback } = instance.player.getSnapshot();
    status.textContent = `v${VERSION} · engine: ${instance.player.engineName} · ${playback}`;
    document.body.dataset.state = playback;
    document.body.dataset.engine = instance.player.engineName;
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-engine]')) {
    b.setAttribute('aria-pressed', String(b.dataset.engine === state.engine));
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
  await instance.player.load({
    url: new URL('fixtures/sample.mp4', location.href).href,
    format: 'mp4',
    title: 'Preview',
    ageRating: RATINGS[state.rating],
  });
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
bind('[data-rating]', (b) => {
  state.rating = (b.dataset.rating as Rating) ?? state.rating;
  void start(true);
});

void start(false);
