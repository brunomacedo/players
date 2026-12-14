import { icons, type SceneItem, theme } from '@players/spec';
import type { CSSProperties, JSX } from 'preact';

export interface SceneProps {
  items: SceneItem[];
  /** Pixels reais por pixel de referência (altura do player / 1080). */
  scale: number;
  onActivate?(id: string): void;
  onFocus?(id: string): void;
  /** Fração 0..1 da barra de progresso clicada. */
  onSeek?(fraction: number): void;
}

/**
 * Desenha a lista de desenho (packages/spec/src/scene.ts) com posições absolutas.
 * Nenhuma posição, tamanho ou cor é decidida aqui: tudo vem da spec.
 */
export function Scene(props: SceneProps) {
  return <>{props.items.map((item) => renderItem(item, props))}</>;
}

const px = (value: number, scale: number) => `${value * scale}px`;

function box(item: SceneItem, s: number): CSSProperties {
  const style: CSSProperties = {
    left: px(item.x, s),
    top: px(item.y, s),
    height: px(item.h, s),
  };
  if (item.w !== null) style.width = px(item.w, s);
  if (item.opacity !== undefined) style.opacity = item.opacity;
  return style;
}

/** Atributos comuns: o e2e de paridade acha cada item por data-pl-id. */
const base = (item: SceneItem, extra = '') => ({
  key: item.id,
  'data-pl-id': item.id,
  class: `pl-item pl-${item.kind}${extra}`,
});

function renderItem(item: SceneItem, props: SceneProps): JSX.Element {
  const s = props.scale;
  const style = box(item, s);
  switch (item.kind) {
    case 'gradient':
      return (
        <div
          {...base(item)}
          style={{
            ...style,
            background: `linear-gradient(to bottom, rgba(0,0,0,0), ${item.color})`,
          }}
        />
      );
    case 'image':
      return (
        <img
          {...base(item)}
          src={item.src}
          alt=""
          style={{ ...style, objectPosition: `${item.align ?? 'center'} center` }}
        />
      );
    case 'rect':
      return rect(item, style, props);
    case 'text':
      return text(item, style, s);
    case 'button':
      return button(item, style, props);
    case 'spinner':
      return (
        <div
          {...base(item)}
          role="progressbar"
          style={{
            ...style,
            border: `${px(item.stroke ?? 0, s)} solid ${item.track}`,
            borderTopColor: item.color,
            animationDuration: `${item.periodMs}ms`,
          }}
        />
      );
  }
}

function rect(item: SceneItem, style: CSSProperties, props: SceneProps) {
  const s = props.scale;
  const look: CSSProperties = { ...style, borderRadius: px(item.radius ?? 0, s) };
  if (item.stroke !== undefined) look.border = `${px(item.stroke, s)} solid ${item.color}`;
  else look.background = item.color;
  if (!item.target) return <div {...base(item)} style={look} />;
  const target = item.target;
  const onClick = (event: MouseEvent) => {
    const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (item.seek && r.width > 0) props.onSeek?.((event.clientX - r.left) / r.width);
    else props.onActivate?.(target);
  };
  return (
    <button
      {...base(item, item.focused ? ' is-focused' : '')}
      type="button"
      data-nav-id={target}
      tabIndex={-1}
      aria-label={item.label}
      style={look}
      onClick={onClick}
      onMouseEnter={() => props.onFocus?.(target)}
    />
  );
}

function text(item: SceneItem, style: CSSProperties, s: number) {
  const look: CSSProperties = {
    ...style,
    fontSize: px(item.fontSize ?? 0, s),
    lineHeight: px(item.h, s),
    fontWeight: item.bold ? 700 : 400,
    textAlign: item.align ?? 'left',
    color: item.color,
  };
  if (item.background) look.background = item.background;
  if (item.radius !== undefined) look.borderRadius = px(item.radius, s);
  if (item.padX !== undefined) look.padding = `0 ${px(item.padX, s)}`;
  if (item.anchor === 'center') look.transform = 'translateX(-50%)';
  if (item.shadow) {
    look.textShadow = `0 ${px(item.shadow.y, s)} ${px(item.shadow.blur, s)} ${item.shadow.color}`;
  }
  if (item.label) {
    return (
      <div {...base(item)} style={look} role="note" aria-label={item.label}>
        {item.text}
      </div>
    );
  }
  return (
    <div {...base(item)} style={look}>
      {item.text}
    </div>
  );
}

function button(item: SceneItem, style: CSSProperties, props: SceneProps) {
  const s = props.scale;
  const target = item.target ?? item.id;
  const icon = px(item.iconSize ?? 0, s);
  const view = icons.viewBox;
  return (
    <button
      {...base(item, item.focused ? ' is-focused' : '')}
      type="button"
      data-nav-id={target}
      tabIndex={-1}
      aria-label={item.label}
      style={{
        ...style,
        background: item.background,
        color: item.color,
        transform: `scale(${item.scale ?? 1})`,
        transitionDuration: `${theme.durationsMs.focus}ms`,
      }}
      onClick={() => props.onActivate?.(target)}
      onMouseEnter={() => props.onFocus?.(target)}
    >
      <svg width={icon} height={icon} viewBox={`0 0 ${view} ${view}`} aria-hidden="true">
        <path d={icons.paths[item.icon ?? ''] ?? ''} fill="currentColor" />
      </svg>
    </button>
  );
}
