import { PAD_GLYPH } from './pad-rules';
import { sprite } from './art';

type Child = Node | string | null | false;
/** Solo textContent: nada que venga del usuario o del guardado se interpreta como HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]) {
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  Object.assign(el as HTMLElement, props);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}
/** Una tecla; con mando conectado se ve el botón que hace lo mismo (CSS con `body.pad`). */
export function kbd(label: string) {
  const el = document.createElement('kbd');
  el.textContent = label;
  if (PAD_GLYPH[label]) el.setAttribute('data-pad', PAD_GLYPH[label]);
  return el;
}
export const icon = (name: string, size = 18, centred = false) => {
  const c = h('canvas', { width: size, height: size, className: 'icon' });
  const g = c.getContext('2d')!, img = sprite(name);
  g.imageSmoothingEnabled = false;
  g.drawImage(img, Math.floor((size - img.width) / 2), centred ? Math.floor((size - img.height) / 2) : size - img.height);
  return c;
};
