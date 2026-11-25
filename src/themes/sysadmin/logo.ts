/** El rótulo del juego: letras de neón viejo que la infección está empezando a comerse. */
import { disc, line, makeCanvas, noise } from '../../ui/pixel';

export function logo(sprite: (name: string) => HTMLCanvasElement): HTMLCanvasElement {
  const W = 240, H = 52, c = makeCanvas(W, H);
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'sudo Dungeon');
  const paint = () => {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, W, H);
    // Texto a un píxel por punto y con bordes duros
    const mask = makeCanvas(W, H), m = mask.getContext('2d')!;
    m.font = "700 32px 'Pixelify Sans', monospace"; m.textAlign = 'center'; m.textBaseline = 'middle';
    m.fillStyle = '#fff'; m.fillText('sudo Dungeon', W / 2, 24);
    const data = m.getImageData(0, 0, W, H).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4 + 3] > 120;
    const dot = (x: number, y: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) for (let d = 1; d <= 4; d++) dot(x, y + d, d === 4 ? '#12090a' : '#8f2a24');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (on(x, y)) dot(x, y, !on(x, y - 1) ? '#fff6e2' : y < 22 ? '#ffd86b' : y < 28 ? '#ffb347' : '#f7822d');
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) dot(x, y, '#12090a');
    }
    // El hongo trepa por la esquina derecha
    for (let i = 0; i < 26; i++) {
      const x = W - 5 - noise(i, 1) ** 1.8 * 34, y = 40 - noise(i, 2) * 13 * (1 - (W - x) / 60);
      disc(g, x, y, 1.5 + noise(i, 3) * 3, i % 3 ? '#8c2468' : '#c93a86', 0.8);
      if (i % 3 === 0) line(g, x, y, x - 4 - noise(i, 4) * 12, y - 8 + noise(i, 5) * 16, '#c93a86');
      if (i % 4 === 0) dot(Math.round(x), Math.round(y) - 1, '#ffbede');
    }
    g.drawImage(sprite('bug'), 0, 33);
  };
  paint();
  void document.fonts?.load("700 32px 'Pixelify Sans'").then(paint);
  return c;
}
