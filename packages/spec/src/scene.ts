import { theme as themeSpec } from './data';
import type { ThemeSpec } from './types';
import type { View, ViewControl, ViewOverlay } from './view';

/**
 * Lista de desenho: o que cada SDK pinta, onde e com qual estilo. Função pura.
 *
 * Coordenadas em pixels de referência (altura spec/theme.json#reference.height, 1080).
 * O renderizador multiplica tudo por `alturaDoPlayer / 1080` e só desenha primitivas:
 * nenhuma posição, tamanho ou cor é decidida no SDK. Casos: spec/conformance/scene.json.
 */
export type SceneKind = 'gradient' | 'image' | 'rect' | 'text' | 'button' | 'spinner';

/** Todos os tipos de item. Todo SDK precisa saber desenhar cada um (gate de paridade). */
export const SCENE_KINDS: readonly SceneKind[] = [
  'gradient',
  'image',
  'rect',
  'text',
  'button',
  'spinner',
];

export interface SceneShadow {
  color: string;
  blur: number;
  y: number;
}

export interface SceneItem {
  /** Único na cena; vira data-pl-id (web) e testTag "pl:<id>" (Android). */
  id: string;
  kind: SceneKind;
  x: number;
  y: number;
  /** null = largura do texto + 2 * padX (rótulos); `x` é então o ponto de `anchor`. */
  w: number | null;
  h: number;
  color?: string;
  background?: string;
  radius?: number;
  opacity?: number;
  scale?: number;
  text?: string;
  fontSize?: number;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  anchor?: 'left' | 'center';
  padX?: number;
  shadow?: SceneShadow;
  src?: string;
  icon?: string;
  iconSize?: number;
  track?: string;
  /** rect: só o contorno, com esta espessura, por fora do conteúdo. spinner: espessura do arco. */
  stroke?: number;
  periodMs?: number;
  /** Controle de spec/layout.json acionado no clique/toque. */
  target?: string;
  /** Clique define a posição (barra de progresso). */
  seek?: boolean;
  focused?: boolean;
  label?: string;
}

export interface SceneInput {
  view: View;
  config: unknown;
  /** Largura do player em pixels de referência (larguraReal / escala). Padrão: 1920. */
  width?: number;
}

interface ClientTheme {
  primaryColor?: string;
  textColor?: string;
}

export function buildScene(input: SceneInput, theme: ThemeSpec = themeSpec): SceneItem[] {
  const s = theme.sizes as Record<string, number>;
  const size = (name: string): number => {
    const value = s[name];
    if (value === undefined) throw new Error(`spec/theme.json: tamanho "${name}" não existe`);
    return value;
  };
  const W = input.width ?? theme.reference.width;
  const H = theme.reference.height;
  const client = ((input.config as { theme?: ClientTheme }).theme ?? {}) as ClientTheme;
  const primary = client.primaryColor ?? '#E50914';
  const textColor = client.textColor ?? '#FFFFFF';
  const shadow: SceneShadow = {
    color: theme.colors.textShadow ?? 'rgba(0,0,0,0.8)',
    blur: size('textShadowBlur'),
    y: size('textShadowOffsetY'),
  };
  const items: SceneItem[] = [];

  if (input.view.controls) {
    const h = size('gradientHeight');
    items.push({
      id: 'gradient',
      kind: 'gradient',
      x: 0,
      y: H - h,
      w: W,
      h,
      color: theme.colors.overlayGradientFrom,
    });
  }

  for (const overlay of input.view.overlays) {
    items.push(...overlayItems(overlay));
  }

  if (input.view.controls) items.push(...controlItems(input.view.controls));
  return items;

  function overlayItems(overlay: ViewOverlay): SceneItem[] {
    const edgeX = size('edgeX');
    const edgeY = size('edgeY');
    switch (overlay.id) {
      case 'logo': {
        const w = size('logoMaxWidth');
        return [
          {
            id: 'logo',
            kind: 'image',
            x: W - edgeX - w,
            y: edgeY,
            w,
            h: size('logoMaxHeight'),
            src: overlay.src,
            align: 'right',
            opacity: theme.opacity.logo,
          },
        ];
      }
      case 'ageRating': {
        const badge = size('badgeSize');
        const line = size('lineHeightBody');
        const textX = edgeX + badge + size('buttonGap');
        return [
          {
            id: 'ageRating.badge',
            kind: 'rect',
            x: edgeX,
            y: edgeY,
            w: badge,
            h: badge,
            color: overlay.color,
            radius: size('badgeRadius'),
          },
          {
            id: 'ageRating.rating',
            kind: 'text',
            x: edgeX,
            y: edgeY,
            w: badge,
            h: badge,
            text: overlay.rating,
            fontSize: size('badgeFont'),
            bold: true,
            align: 'center',
            color: theme.colors.badgeText,
            label: overlay.label,
          },
          {
            id: 'ageRating.text',
            kind: 'text',
            x: textX,
            y: edgeY + (badge - line) / 2,
            // Nunca invade a área do logo (canto superior direito).
            w: W - textX - edgeX - size('logoMaxWidth') - size('buttonGap'),
            h: line,
            text: overlay.text,
            fontSize: size('fontBody'),
            align: 'left',
            color: textColor,
            shadow,
          },
        ];
      }
      case 'adLabel':
        return [label('adLabel', overlay.text, edgeX, edgeY, 'left', theme.colors.labelBackground)];
      case 'spinner': {
        const d = size('spinnerSize');
        return [
          {
            id: 'spinner',
            kind: 'spinner',
            x: W / 2 - d / 2,
            y: H / 2 - d / 2,
            w: d,
            h: d,
            color: primary,
            track: theme.colors.spinnerTrack,
            stroke: size('spinnerStroke'),
            periodMs: theme.durationsMs.spinnerTurn,
          },
        ];
      }
      case 'error': {
        const body = size('lineHeightBody');
        const small = size('lineHeightSmall');
        const gap = size('errorCodeGap');
        const total = body + (overlay.code ? gap + small : 0);
        const x = size('errorMarginX');
        const top = H / 2 - total / 2;
        const out: SceneItem[] = [
          {
            id: 'error.text',
            kind: 'text',
            x,
            y: top,
            w: W - 2 * x,
            h: body,
            text: overlay.text,
            fontSize: size('fontBody'),
            align: 'center',
            color: textColor,
            shadow,
          },
        ];
        if (overlay.code) {
          out.push({
            id: 'error.code',
            kind: 'text',
            x,
            y: top + body + gap,
            w: W - 2 * x,
            h: small,
            text: overlay.code,
            fontSize: size('fontSmall'),
            align: 'center',
            color: textColor,
            opacity: theme.opacity.errorCode,
            shadow,
          });
        }
        return out;
      }
    }
  }

  /** Rótulo com fundo (publicidade, ao vivo): largura do texto, altura fixa. */
  function label(
    id: string,
    text: string,
    x: number,
    y: number,
    anchor: 'left' | 'center',
    background: string | undefined,
    bold = false,
  ): SceneItem {
    return {
      id,
      kind: 'text',
      x,
      y,
      w: null,
      h: size('lineHeightSmall') + 2 * size('labelPaddingY'),
      text,
      fontSize: size('fontSmall'),
      bold,
      align: 'center',
      anchor,
      padX: size('labelPaddingX'),
      background,
      radius: size('badgeRadius'),
      color: textColor,
    };
  }

  /** Linhas de spec/layout.json#rows de baixo para cima; linha vazia não ocupa espaço. */
  function controlItems(rows: ViewControl[][]): SceneItem[] {
    const out: SceneItem[][] = [];
    let bottom = H - size('edgeY');
    for (const row of [...rows].reverse()) {
      if (row.length === 0) continue;
      const h = Math.max(...row.map(rowHeight));
      out.unshift(rowItems(row, bottom - h, h));
      bottom -= h + size('seekbarGap');
    }
    return out.flat();
  }

  function rowHeight(control: ViewControl): number {
    if (control.kind === 'button') return size('buttonSize');
    if (control.variant === 'liveBadge') return size('lineHeightSmall') + 2 * size('labelPaddingY');
    return Math.max(
      size('lineHeightBody'),
      size('seekbarFocusedHeight') + 2 * size('seekbarFocusRing'),
    );
  }

  function rowItems(row: ViewControl[], y: number, h: number): SceneItem[] {
    const edgeX = size('edgeX');
    const slot = size('buttonSize') + 2 * size('buttonGap');
    const timeW = size('timeWidth');
    const trackFixed = 2 * timeW;
    const hasTrack = row.some((c) => c.kind === 'seekbar' && c.variant === 'track');
    const hasLabel = row.some((c) => c.kind === 'seekbar' && c.variant === 'liveBadge');
    if (hasLabel && row.length > 1) {
      throw new Error('spec/layout.json: o selo AO VIVO precisa ficar sozinho na linha');
    }
    const buttons = row.filter((c) => c.kind === 'button').length;
    const inner = W - 2 * edgeX;
    const trackW = inner - buttons * slot - trackFixed;
    let x = hasTrack ? edgeX : W / 2 - (buttons * slot) / 2;
    const items: SceneItem[] = [];

    for (const control of row) {
      if (control.kind === 'button') {
        const d = size('buttonSize');
        items.push({
          id: control.id,
          kind: 'button',
          x: x + size('buttonGap'),
          y: y + (h - d) / 2,
          w: d,
          h: d,
          icon: control.icon,
          iconSize: size('iconSize'),
          color: textColor,
          background: control.focused ? primary : theme.colors.buttonIdle,
          scale: control.focused ? size('focusScale') : 1,
          target: control.id,
          focused: control.focused,
          label: control.label,
        });
        x += slot;
      } else if (control.variant === 'liveBadge') {
        items.push(
          label(
            control.id,
            control.text,
            W / 2,
            y + (h - rowHeight(control)) / 2,
            'center',
            primary,
            true,
          ),
        );
      } else {
        const line = size('lineHeightBody');
        const time = (id: string, text: string, tx: number): SceneItem => ({
          id,
          kind: 'text',
          x: tx,
          y: y + (h - line) / 2,
          w: timeW,
          h: line,
          text,
          fontSize: size('fontBody'),
          align: 'center',
          color: textColor,
        });
        const th = control.focused ? size('seekbarFocusedHeight') : size('seekbarHeight');
        const tx = x + timeW;
        const ty = y + (h - th) / 2;
        items.push(time(`${control.id}.current`, control.current, x));
        if (control.focused) {
          const ring = size('seekbarFocusRing');
          items.push({
            id: `${control.id}.ring`,
            kind: 'rect',
            x: tx - ring,
            y: ty - ring,
            w: trackW + 2 * ring,
            h: th + 2 * ring,
            color: textColor,
            stroke: ring,
            radius: th / 2 + ring,
          });
        }
        items.push(
          {
            id: `${control.id}.track`,
            kind: 'rect',
            x: tx,
            y: ty,
            w: trackW,
            h: th,
            color: theme.colors.seekbarTrack,
            radius: th / 2,
            target: control.id,
            seek: true,
            focused: control.focused,
            label: control.label,
          },
          {
            id: `${control.id}.fill`,
            kind: 'rect',
            x: tx,
            y: ty,
            w: trackW * control.progress,
            h: th,
            color: primary,
            radius: th / 2,
          },
          time(`${control.id}.duration`, control.duration, tx + trackW),
        );
        x += trackW + trackFixed;
      }
    }
    return items;
  }
}
