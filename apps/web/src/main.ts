import '@players/renderer-web/styles.css';
import { createPlayer, type PlayerConfigInput, VERSION } from '@players/player';
import { consoleSink, createAnalyticsPlugin } from '@players/plugin-analytics';
import { DEMO_CONTENT } from './demo-content';

/**
 * App de demonstração. Parâmetros de URL:
 *   ?engine=shaka|hlsjs  &content=vod-dash|vod-hls|live-hls  &src=<url própria>
 */
const params = new URLSearchParams(location.search);

const config: PlayerConfigInput = {
  engine: (params.get('engine') as PlayerConfigInput['engine']) ?? 'shaka',
  theme: { primaryColor: '#E50914' },
  modules: { analytics: params.has('debug') },
};

async function main(): Promise<void> {
  const container = document.getElementById('player');
  if (!container) throw new Error('#player não encontrado');

  console.info(`[players] v${VERSION}`);
  const { player } = await createPlayer(container, {
    config,
    plugins: [createAnalyticsPlugin(consoleSink)],
  });

  const src = params.get('src');
  const demo = DEMO_CONTENT[params.get('content') ?? 'vod-dash'] ?? DEMO_CONTENT['vod-dash'];
  await player.load(src ? { url: src } : (demo ?? { url: '' }));
}

// Sem top-level await: TVs antigas (Chromium 63) não suportam.
void main();
