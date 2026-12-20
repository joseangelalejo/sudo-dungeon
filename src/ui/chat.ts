/** Líneas de la historia: una viñeta con retrato. Corta, saltable y sin pausar nada. */
import type { LineDef, Member } from '../engine/dialogue';
import { sprite } from './art';
import { h } from './dom';

export function bubble(member: Member, line: Pick<LineDef, 'text'>, className: string): HTMLElement {
  const face = sprite(member.portrait), portrait = h('canvas', { width: face.width, height: face.height, className: 'face' });
  portrait.getContext('2d')!.drawImage(face, 0, 0);
  portrait.setAttribute('aria-hidden', 'true');
  const root = h('div', { className: `bubble ${className}` }, portrait,
    h('div', {}, h('b', {}, member.name), h('small', {}, member.role), h('p', {}, line.text)));
  root.setAttribute('role', 'status');
  return root;
}

/** Chat de guardia sobre la pantalla de juego: 3,5 s y se quita al tocarlo. Solo uno a la vez. */
let current: { el: HTMLElement; timer: number } | null = null;
export function clearChat() { if (current) { clearTimeout(current.timer); current.el.remove(); current = null; } }
export function chat(host: HTMLElement, member: Member, line: Pick<LineDef, 'text'>, ms = 3500) {
  clearChat();
  const el = bubble(member, line, 'guardchat');
  el.style.animationDuration = `${ms}ms`;
  el.addEventListener('pointerdown', ev => { ev.stopPropagation(); clearChat(); });
  host.append(el);
  current = { el, timer: window.setTimeout(clearChat, ms) };
}

/** Viñeta de la base: se queda hasta que se cierra. Devuelve su elemento. */
export function vignette(member: Member, line: Pick<LineDef, 'text'>, close: () => void, button: (label: string, onclick: () => void, cls?: string) => HTMLButtonElement): HTMLElement {
  const el = bubble(member, line, 'vignette');
  el.append(button('Vale', close, 'primary'));
  return el;
}
