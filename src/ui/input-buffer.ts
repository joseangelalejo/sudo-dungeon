/** Estado de teclas, botones y punteros, sin DOM. */
import type { Input, Pos } from '../engine/types';
import { ARROWS, arrowAim, stickMove } from './input-rules';

/**
 * Las pulsaciones muy cortas se recuerdan hasta que un tick de la simulación las usa: `read` solo mira
 * y `consume` las olvida. En pantallas de más de 60 Hz hay fotogramas sin tick, y ahí no se puede perder nada.
 */
export class InputBuffer {
  private held = new Set<string>();
  private tapped = new Set<string>();
  /** Flechas pulsadas, en orden: dos de distinto eje dan una diagonal. */
  private arrows: string[] = [];
  /** Joystick táctil, ya con zona muerta. */
  private stick: Pos | null = null;
  /** Puntero que mantiene pulsado el tablero. */
  private pointer: number | null = null;
  private click = false;
  private dodge = false;
  /** Mando: palanca izquierda (mover) y derecha (apuntar y atacar), ya con zona muerta. */
  private padMove: Pos | null = null;
  private padAim: Pos | null = null;

  reset() { this.held.clear(); this.tapped.clear(); this.arrows = []; this.stick = null; this.pointer = null; this.click = false; this.dodge = false; this.padMove = null; this.padAim = null; }
  setPad(move: Pos | null, aim: Pos | null) { this.padMove = move; this.padAim = aim; }
  press(k: string) {
    this.held.add(k); this.tapped.add(k);
    if (ARROWS[k]) this.arrows = [...this.arrows.filter(a => a !== k), k];
  }
  release(k: string) { this.held.delete(k); this.arrows = this.arrows.filter(a => a !== k); }
  pressDodge() { this.dodge = true; }
  /** x, y entre -1 y 1; null al soltar. */
  setStick(x: number | null, y = 0) { this.stick = x === null ? null : stickMove(x, y); }
  boardDown(pointer: number) { this.pointer = pointer; this.click = true; }
  /** Solo suelta el tablero el mismo dedo o botón que lo pulsó. */
  pointerUp(pointer: number) { if (this.pointer === pointer) this.pointer = null; }

  /** Dirección de ataque pedida: flechas o, si no, `board` (hacia donde está el puntero) mientras se pulsa. */
  aim(board: () => Pos | null): Pos | null {
    return arrowAim(this.arrows) ?? arrowAim([...this.tapped].filter(k => ARROWS[k])) ?? this.padAim ?? (this.pointer !== null || this.click ? board() : null);
  }
  read(board: () => Pos | null): Input {
    const down = (k: string) => (this.held.has(k) || this.tapped.has(k) ? 1 : 0);
    const keys = { x: down('d') - down('a'), y: down('s') - down('w') };
    const move = keys.x || keys.y ? keys : this.stick ?? this.padMove ?? keys;
    return { mx: move.x, my: move.y, aim: this.aim(board), attack: !!down(' '), dodge: this.dodge };
  }
  /** Se llama después de cada tick: las pulsaciones cortas ya se han usado. */
  consume() { this.tapped.clear(); this.click = false; this.dodge = false; }
}
