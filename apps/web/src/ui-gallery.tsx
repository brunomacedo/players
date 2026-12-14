/**
 * Galeria de paridade: desenha cada caso de spec/conformance/ui.json com o renderizador web.
 * - Sem parâmetros: todos os casos, um embaixo do outro (para olhar no celular).
 * - ?case=N&w=960&h=540: só o caso N num quadro de tamanho fixo (e2e/ui.e2e.mjs tira o print
 *   e confere cada item contra a lista de desenho; o Android faz o mesmo no emulador).
 */
import { parsePlayerConfig } from '@players/config';
import { Scene } from '@players/renderer-web';
import { buildScene, buildView, type SpecSnapshot, stateMachine, theme } from '@players/spec';
import '@players/renderer-web/styles.css';
import { render } from 'preact';
import sceneJson from '../../../spec/conformance/scene.json';
import uiJson from '../../../spec/conformance/ui.json';

interface UiCase {
  name: string;
  config?: unknown;
  snapshot?: Partial<SpecSnapshot>;
  content?: unknown;
  controlsVisible: boolean;
  focused: string | null;
}

const cases = (uiJson as unknown as { cases: UiCase[] }).cases;
/** Fundo neutro (scene.json#galleryBackground) para o degradê e as sombras aparecerem. */
const background = (sceneJson as unknown as { galleryBackground: string }).galleryBackground;

function sceneOf(c: UiCase, width: number, height: number) {
  const config = parsePlayerConfig(c.config ?? {});
  const view = buildView({
    snapshot: { ...stateMachine.initial, ...c.snapshot, content: c.content ?? null },
    config,
    controlsVisible: c.controlsVisible,
    focused: c.focused,
  });
  const scale = height / theme.reference.height;
  return { scale, items: buildScene({ view, config, width: width / scale }) };
}

function Frame({ c, width, height }: { c: UiCase; width: number; height: number }) {
  const { scale, items } = sceneOf(c, width, height);
  return (
    <div class="pl-root" style={{ width: `${width}px`, height: `${height}px`, background }}>
      <Scene items={items} scale={scale} />
    </div>
  );
}

const params = new URLSearchParams(location.search);
const root = document.getElementById('gallery') as HTMLElement;
const single = params.get('case');

if (single !== null) {
  document.body.classList.add('single');
  const c = cases[Number(single)];
  if (!c) throw new Error(`Caso inexistente: ${single}`);
  render(
    <Frame c={c} width={Number(params.get('w') ?? 960)} height={Number(params.get('h') ?? 540)} />,
    root,
  );
} else {
  const width = Math.min(root.clientWidth || 960, 1216);
  const height = Math.round((width * 9) / 16);
  render(
    cases.map((c) => (
      <figure key={c.name}>
        <Frame c={c} width={width} height={height} />
        <figcaption>{c.name}</figcaption>
      </figure>
    )),
    root,
  );
}

// O e2e espera as fontes da spec carregarem antes de medir e tirar o print.
void Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 20px Roboto`))).then(
  () => {
    document.body.dataset.state = 'ready';
  },
);
Object.assign(window, {
  __ui: {
    cases: cases.map((c) => c.name),
    /** Lista de desenho esperada do caso (o e2e compara com o DOM). */
    buildSceneForCase: (index: number, width: number, height: number) =>
      sceneOf(cases[index] as UiCase, width, height).items,
  },
});
