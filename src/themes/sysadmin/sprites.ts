/**
 * Pixel art original. Cada letra es un color de la paleta; "." es transparente.
 * El contorno oscuro se añade al dibujar. Las figuras simétricas se escriben por la mitad.
 */
export const palette: Record<string, string> = {
  k: '#1c1114', w: '#fff3da', a: '#b5ab98', A: '#655d55', s: '#edb48b', S: '#b97656', n: '#8a5230', N: '#54301f',
  b: '#4796a0', B: '#25545f', r: '#e4533f', R: '#8f2a24', o: '#f7922d', O: '#a9561b', y: '#fbd34a', Y: '#b88c1c',
  g: '#9ad94f', G: '#4e8f2e', p: '#8c6aa8', P: '#4b3563', m: '#f2599f', M: '#9c2866', c: '#86f3e6', C: '#2f9e9a',
};
const row = (r: string) => r.padEnd(16, '.');
const full = (rows: string[]) => rows.map(row);
const mirror = (half: string[]) => half.map(r => r + [...r].reverse().join(''));

/** El núcleo del Orquestador, redondo, de 20×20. Las marcas del anillo giran un poco entre fotogramas. */
function orchCore(frame: number): string[] {
  const N = 20, c = (N - 1) / 2, rows: string[] = [];
  for (let y = 0; y < N; y++) {
    let r = '';
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d > 9.6) { r += '.'; continue; }
      if (d > 8.2) { r += x + y < 17 ? 'b' : 'B'; continue; }
      if (d > 5.2) {
        const a = (Math.atan2(y - c, x - c) + Math.PI * 2) % (Math.PI / 4), tick = d > 6.0 && d < 7.4 && (a < 0.2 || a > Math.PI / 4 - 0.2) && frame === 0;
        r += tick ? 'c' : x + y > 22 ? 'A' : 'a';
        continue;
      }
      r += d > 4.2 ? 'C' : 'k';
    }
    rows.push(r);
  }
  return rows;
}

/** Fotogramas de una persona: quieto y dos pasos. */
function walker(top: string[], leg: string, boot: string): string[][] {
  const t = mirror(top);
  const stand = mirror([`....${leg}${leg}..`, `....${leg}${leg}..`, `...${boot}${boot}${boot}..`]);
  const left = full([`....${leg}${leg}....${leg}${leg}`, `...${boot}${boot}${boot}....${leg}${leg}`, `..........${boot}${boot}${boot}`]);
  const right = left.map(r => [...r].reverse().join(''));
  return [[...t, ...stand], [...t, ...left], [...t, ...right]];
}

/**
 * El Legacy es demasiado grande para escribirlo letra a letra: se monta con rectángulos de la paleta.
 * `screen` es lo que muestra su monitor y `power`, lo que sigue encendido mientras se apaga.
 */
const LEGACY_W = 40, LEGACY_H = 44;
function legacy(screen: 'run' | 'hang' | 'off', power: { fans: boolean; leds: boolean }, tick: number): string[] {
  const px = Array.from({ length: LEGACY_H }, () => Array<string>(LEGACY_W).fill('.'));
  const box = (x: number, y: number, w: number, h: number, c: string) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px[j][i] = c; };
  // Armario: frente beige amarillento, canto en sombra y rejillas.
  box(3, 18, 34, 23, 'a'); box(3, 18, 34, 1, 'w'); box(3, 19, 2, 22, 'w'); box(33, 19, 4, 22, 'A'); box(3, 40, 34, 1, 'A');
  box(6, 41, 6, 3, 'k'); box(28, 41, 6, 3, 'k');
  for (const y of [38, 39]) for (let x = 15; x < 25; x += 2) box(x, y, 1, 1, 'A');
  // Bandeja de CD y su botón.
  box(9, 20, 18, 4, 'A'); box(10, 21, 16, 2, 'k'); box(11, 21, 14, 1, 'A'); box(28, 21, 3, 2, 'k'); box(29, 21, 1, 1, power.leds ? 'g' : 'A');
  // Fila de luces.
  for (let i = 0; i < 7; i++) {
    const on = power.leds && (screen === 'hang' ? tick === 0 : (i + tick) % 3 !== 0);
    box(7 + i * 4, 26, 2, 2, on ? (i === 5 ? 'r' : i % 3 ? 'g' : 'y') : 'A');
  }
  // Dos ventiladores: las aspas cambian de sitio si giran.
  for (const cx of [10, 26]) {
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= 19) px[33 + j][cx + i] = 'k';
    const turn = power.fans ? tick : 0;
    for (let k = -3; k <= 3; k++) { if (!k) continue; if (turn) { px[33 + k][cx + k] = 'A'; px[33 - k][cx + k] = 'A'; } else { px[33][cx + k] = 'A'; px[33 + k][cx] = 'A'; } }
    box(cx, 33, 1, 1, 'w');
  }
  // Impresora matricial al hombro, con su papel continuo.
  box(0, 12, 9, 6, 'A'); box(0, 12, 9, 1, 'a'); box(1, 15, 7, 1, 'k');
  box(2, 5, 5, 7, 'w'); for (let y = 6; y < 12; y += 2) box(3, y, 3, 1, 'a');
  box(1, 5, 1, 7, 'a'); box(7, 5, 1, 7, 'a');
  // Cables que salen del otro hombro.
  for (const [x, c, drop] of [[32, 'r', 14], [34, 'y', 13], [36, 'b', 15]] as const) { box(x, 12, 1, 7, c); box(x + 1, 11, 2, 1, c); box(x + 3, 12, 1, drop, c); }
  // Monitor de tubo.
  box(10, 0, 21, 16, 'a'); box(10, 0, 21, 1, 'w'); box(29, 1, 2, 15, 'A'); box(16, 16, 9, 2, 'A'); box(13, 2, 15, 11, 'k');
  if (screen === 'hang') {
    box(14, 3, 13, 9, 'b'); box(18, 4, 5, 2, 'w');
    for (const [y, w] of [[7, 11], [9, 8], [10, 10]]) box(15, y, w, 1, 'w');
  } else if (screen === 'run') {
    for (let i = 0; i < 4; i++) box(15, 3 + i * 2, [7, 10, 5, 8][(i + tick) % 4], 1, 'G');
    // Una cara de pocos amigos hecha de texto.
    box(16, 4, 3, 2, 'g'); box(22, 4, 3, 2, 'g'); box(17, 5, 1, 1, 'k'); box(23, 5, 1, 1, 'k'); box(16, 3, 2, 1, 'g'); box(23, 3, 2, 1, 'g');
    if (!tick) box(15, 11, 2, 1, 'g');
  } else box(15, 3, 2, 1, 'A');
  box(25, 14, 2, 1, power.leds ? 'o' : 'A');
  // Una pegatina que alguien le puso hace años.
  box(17, 29, 3, 8, 'y'); box(18, 30, 1, 4, 'k'); box(18, 35, 1, 1, 'k');
  return px.map(r => r.join(''));
}

/** Retratos del reparto: 12 de ancho centrados en las 16 columnas. Se escriben por la mitad izquierda y se espejan. */
const face = (rows: string[]) => [mirror(rows).map(r => `..${r}..`)];

/** Cambia colores de un sprite ya hecho: el APT es el mismo armario del Legacy, oscurecido y con la pantalla en rojo. */
const recolor = (rows: string[], map: Record<string, string>) => rows.map(r => [...r].map(ch => map[ch] ?? ch).join(''));
const FIRMWARE_COLORS = { a: 'c', w: 'b', A: 'k', g: 'y', G: 'o', y: 'r', b: 'g' };
const APT_COLORS = { a: 'P', w: 'p', A: 'k', g: 'r', G: 'R', y: 'o', b: 'c' };

export const sprites: Record<string, string[][]> = {
  // Pelo castaño corto, auriculares y sudadera azul.
  face_marga: face(['..NNNN', '.NNNNN', 'NNNNNN', 'NNssss', 'BsskkS', 'Bssssw', 'BsssSS', '.sssmm', '..ssss', '.bbbbb', 'bbbbbb', 'bbbbBB']),
  // Pelo naranja revuelto y capucha morada.
  face_nacho: face(['.oOoOO', 'OOoOOO', 'oOOOOO', 'oOssss', 'pssbbb', 'pssbbk', 'pssssS', '.ssSmm', '..ssss', '.pppPP', 'pppppp', 'ppPPPP']),
  // Pelo negro, ojos grandes y la acreditación colgando.
  face_pablo: face(['..kkkk', '.kkkkk', 'kkkkkk', 'kkssss', 'ksswwk', 'ksswkk', 'ksssss', '.sssmm', '..ssss', '.ooooo', 'oooooo', 'ooyyww']),
  // Pelo blanco, gafas y chaqueta marrón.
  face_aurelio: face(['..aaaa', '.aaaaa', 'aaaaaa', 'aassss', 'asyyyy', 'asywky', 'assssS', '.sssaa', '..ssss', '.nnnnn', 'nnnnnn', 'nnnNNN']),
  // Una luz de sirena: cúpula roja con el foco amarillo.
  face_alerta: face(['..kkkk', '.kkrrr', 'kkrrrr', 'krrrry', 'krryyy', 'krryyw', 'krrryy', 'krrrrr', 'kkRRRR', 'AAAAAA', 'AaaaAA', '.AAAAA']),
  legacy: [0, 1].map(t => legacy('run', { fans: true, leds: true }, t)),
  legacy_hang: [0, 1].map(t => legacy('hang', { fans: true, leds: true }, t)),
  apt: [0, 1].map(t => recolor(legacy('run', { fans: true, leds: true }, t), APT_COLORS)),
  apt_hang: [0, 1].map(t => recolor(legacy('hang', { fans: true, leds: true }, t), APT_COLORS)),
  // El Firmware: el mismo armario, en verde placa base y con las luces en ámbar.
  firmware: [0, 1].map(t => recolor(legacy('run', { fans: true, leds: true }, t), FIRMWARE_COLORS)),
  firmware_hang: [0, 1].map(t => recolor(legacy('hang', { fans: true, leds: true }, t), FIRMWARE_COLORS)),
  // Baliza C2: una antena sobre una caja, con el piloto rojo parpadeando.
  baliza: [
    mirror(['........', '.......r', '.......k', '......kk', '.......k', '.......k', '...kkkkk', '..kPPPPP', '..kPcccP', '..kPPPPP', '..kAAAAA']),
    mirror(['........', '......rr', '.......k', '......kk', '.......k', '.......k', '...kkkkk', '..kPPPPP', '..kPcccP', '..kPPPPP', '..kAAAAA']),
  ],
  // Se apaga por partes: primero los ventiladores, luego las luces y al final el monitor.
  legacy_off: [legacy('run', { fans: false, leds: true }, 0), legacy('run', { fans: false, leds: false }, 0), legacy('off', { fans: false, leds: false }, 0)],
  // Barba, gafas, cascos y sudadera.
  sysadmin: walker(['........', '.....nnn', '....nnnn', '...Annss', '..AAkkkk', '..AAkwks', '...AsNNN', '....nnnn', '..BBbnnn', '.BBbbbnw', '.sBbbbbw', '.sBbbbyy', '...BBBBB'], 'A', 'N'),
  // Capucha, ojos encendidos y bufanda.
  pentester: walker(['......pp', '....pppp', '...ppPPP', '...pPkkk', '..ppkkkk', '..ppkcck', '..pPkkkk', '...pPkkk', '..PPmmmm', '.pPPPmmm', '.pPpPPPm', '.sPpPPPP', '..ppPPPk'], 'A', 'k'),
  // Casco de obra, chaleco reflectante y cinturón de herramientas.
  devops: walker(['........', '.....yyy', '....yyyw', '...yyyyw', '..YYYYYY', '...nssss', '...sskws', '...Sssss', '....SSkk', '..bboobb', '.bboowob', '.sboyyyy', '...nnNny'], 'B', 'N'),

  bug: [
    mirror(['........', '..k.....', '...k....', '....k...', '.....kkk', '.k..rrrr', '..krrwkr', '...rrrrk', 'kkkrmmrk', '...rrrrk', '..krrRrk', '.k.RrrRk', 'k...RRRk', '.....RRR', '........', '........']),
    mirror(['........', '.k......', '..k.....', '....k...', '.....kkk', '....rrrr', 'kkkrrwkr', '...rrrrk', '..krmmrk', '.k.rrrrk', 'k..rrRrk', '..kRrrRk', '.k..RRRk', '.....RRR', '........', '........']),
  ],
  worm: [
    full(['', '', '', '', '', '..........gggg', '.........gggggg', '.........gwkgwk', '.........ggggggg', '..........Gwrrw', '...gg..gg..gggg', '..gggg.gggggg', '.ggGgggGgGgg', '.GggGGggGGG', '..GG..GG']),
    full(['', '', '', '', '', '', '..........gggg', '.....gg..gggggg', '....gggg.gwkgwk', '...ggGgg.ggggggg', '...gG..ggGwrrw', '..gg....gggggg', '.ggG....GGGG', '.GGG']),
  ],
  // El caballo de madera, con ruedas y algo dentro que mira.
  trojan: [
    full(['', '.........n..n', '.........nnnn', '........Nnnnnnn', '........Nnnrknnn', '........Nnnnnnnn', '.......Nnnn..NNn', '..N....Nnnn', '..NNnnnnnnnn', '..NnnNnnnnNn', '..nnnNkkkNnn', '..nnnNrkrNnn', '..NNNNNNNNNN', '.yyyyyyyyyyyyyy', '..AkA.....AkA', '..AAA.....AAA']),
    full(['', '', '.........n..n', '.........nnnn', '........Nnnnnnn', '........Nnnrknnn', '.......Nnnnnnnnn', '.N.....Nnnn..NNn', '..NNnnnnnnnn', '..NnnNnnnnNn', '..nnnNkkkNnn', '..nnnNkrkNnn', '..NNNNNNNNNN', '.yyyyyyyyyyyyyy', '..kAk.....kAk', '..AAA.....AAA']),
  ],
  // Un ojo que flota.
  spyware: [
    mirror(['........', '........', '.....ppp', '...ppwww', '..pwwwww', '.pwwwwcc', '.pwwwcCk', '.pwwwcCk', '..pwwwcc', '..Pppwww', '....PPpp', '....P..P', '...P...P', '...P..P.', '........', '........']),
    mirror(['........', '.....ppp', '...ppwww', '..pwwwww', '.pwwwwww', '.pwwwwcc', '.pwwwcCk', '..pwwcCk', '..Pppwcc', '....PPpp', '....P..P', '....P..P', '....P..P', '...P...P', '........', '........']),
  ],
  // Una gráfica minando: dos ventiladores y patas.
  miner: [
    mirror(['........', '........', '...y....', '..yy.yyy', '.AAAAAAA', '.AakkkaA', '.Akk.kkA', '.AkkyykA', '.AkkyykA', '.AakkkaA', '.AAAAAAA', '.GGGGGGG', '..y.y.yy', '..Y....Y', '.YY...YY', '........']).map(r => r.replace(/\.kk\.kk/g, '.kkakkk')),
    mirror(['........', '........', '..y.....', '..yy.yyy', '.AAAAAAA', '.AakkkaA', '.AkkakkA', '.AkayyaA', '.AkkyykA', '.AakakaA', '.AAAAAAA', '.GGGGGGG', '..y.y.yy', '...Y..Y.', '..YY..YY', '........']),
  ],
  // El jefe: un candado con hambre. Mide 24 x 22.
  ransomware: [0, 1].map(f => mirror([
    '........yyyy', '......yyYYYY', '.....yYY....', '.....yY.....', '.....yY.....', '....ryYrrrrr', '..rrrrrrrrrr', '.rrrrrrrrrrr', '.rrkkkkrrrrr', '.rrrykkkrrrr', '.rrryykkrrrr', 'rrrrrrrrrrrr',
    ...(f ? ['rrRkkkkkkkkk', 'rrRkwkkwkkww', 'rrRkkkkkkkkk', 'rrRkkkkkmmmm', 'rrRkkwkkwmmm', 'rrRRkkkkkkkk'] : ['rrrrrrrrrrrr', 'rrRkkkkkkkkk', 'rrRkwkkwkkww', 'rrRkkwkkwmmm', 'rrRRkkkkkkkk', 'rrrrrRRRRRRR']),
    '.RRRRRRRRRRR', '.RRyRRRRRRRR', '..RRRRRRRRRR', '...kk...kk..',
  ])),

  // Enemigos del acto 1.
  // Proceso zombi: cabeza ladeada, un ojo en cruz y los brazos por delante.
  zombie: [
    full(['', '....GGGGG', '...GgggggG', '...GgkgkggG', '...Ggkggwk G', '...Ggkgkgg G', '....GggrrG', '.....GGGG', '...AAaaAAgggg', '..AAaaaaAGGggg', '..A.AaaaA', '....AaAAA', '....GG.GG', '....G...G', '...GG...GG', '...kk...kk']),
    full(['', '', '....GGGGG', '...GgggggG', '...GgkgkggG', '...Ggkggwk G', '...Ggkgkgg G', '....GggrrG', '.....GGGG', '...AAaaAAGGggg', '..AAaaaaAgggg', '..A.AaaaA', '....AaAAA', '.....GGG', '....GG.GG', '...kk...kk']),
  ].map(f => f.map(r => r.replace(/ /g, '.'))),
  // Lo que queda al caer: un montón que aún se mueve.
  remains: [
    full(['', '', '', '', '', '', '', '', '', '......gg', '....GgggG.kk', '...GgkgkgGGg', '..AaGggggGaAG', '.GGAaaGGaaaAgg', 'GggGAAAAAAGGgg']),
    full(['', '', '', '', '', '', '', '', '.......g', '......gg.g', '....GgggG.kk', '...GggkgkGGg', '..AaGggggGaAGg', '.GGAaaGGaaaAg', 'GggGAAAAAAGGgg']),
  ],
  // Un carrete de cinta con ojos y la cinta suelta arrastrando.
  tape: [
    mirror(['........', '.....AAA', '...AAaaa', '..AaaAaa', '..AaAkAa', '.AaaaAan', '.Aawkaan', '.Aakkaan', '.AaaaAan', '..AaAkAa', '..AaaAaa', '...AAaaa', '.....AAA', '..nn....', '.n..nnnn', 'nn......']),
    mirror(['........', '.....AAA', '...AAaaa', '..AaAAaa', '..AaakAa', '.AaaaAan', '.Aawkaan', '.Aakkaan', '.AaaaAan', '..AaakAa', '..AaAAaa', '...AAaaa', '.....AAA', '...nn...', '..n..nnn', '..nn....']),
  ],
  // El carrete que lanza.
  reel: [mirror(['..AAA', '.Aaaa', 'Aaknn', 'Aankk', 'Aankk', 'Aaknn', '.Aaaa', '..AAA']).map(r => '...' + r + '...')],
  // Fuga de memoria: una masa que gotea alrededor de un chip.
  leak: [
    mirror(['........', '........', '......cc', '....cccc', '...cCCCC', '..cCwwCC', '..cCwkCC', '.cCCCCCy', '.cCCkkkk', '.cCCkyky', 'cCCCkkkk', 'cCCCCCCC', 'cCCCCCCC', '.cCCcCCc', '..cc.cc.', '...c....']),
    mirror(['........', '........', '........', '.....ccc', '...ccCCC', '..cCwwCC', '..cCwkCC', '..cCCCCy', '.cCCkkkk', '.cCCkyky', '.cCCkkkk', 'cCCCCCCC', 'cCCCCCCC', 'cCCCcCCC', '.cc.cc.c', 'c.....c.']),
  ],
  // Un nodo: caja de paquete con antena, un ojo y la toma del cable.
  dependency: [
    mirror(['.......y', '.......k', '.......k', '..OOOOOO', '.OoooooO', '.OoooooO', '.Oookkkk', '.Ookkwww', '.Ookkwkk', '.Oookkkk', '.OooooOO', '.OyyoooO', '.OOOOOOO', '..kk....', '..kk....', '.kkk....']),
    mirror(['.......w', '.......k', '.......k', '..OOOOOO', '.OoooooO', '.OoooooO', '.Oookkkk', '.Ookkwww', '.Ookkkww', '.Oookkkk', '.OooooOO', '.OooyyoO', '.OOOOOOO', '...kk...', '..kk....', '..kkk...']),
  ],


  // Enemigos del acto 2.
  // Bot de botnet: un dron con visor rojo y antena.
  bot: [
    mirror(['........', '........', '.......y', '.......k', '..AAAAAA', '.AaaaaaA', '.AakkkkA', '.AakrrkA', '.AakkkkA', '.AaaaaaA', '..AAAAAA', '..c.cc.c', '.c..c..c']),
    mirror(['........', '........', '.......w', '.......k', '..AAAAAA', '.AaaaaaA', '.AakkkkA', '.AakrrkA', '.AakkkkA', '.AaaaaaA', '..AAAAAA', '..c.cc.c', '..c.c..c']),
  ],
  // WAF: un muro de ladrillo con llamas encima y un visor.
  waf: [
    mirror(['....o..o', '...oooOo', '.rrrrrrr', '.rRrRrRr', '.rrrrrrr', '.rrkkkkk', '.rrkyyyk', '.rrkkkkk', '.rRrrRrr', '.rrrrrrr', '.rRrRrRr', '.rrrrrrr', '..RRRRRR', '..kk..kk']),
    mirror(['.....o.o', '...oOooo', '.rrrrrrr', '.rRrRrRr', '.rrrrrrr', '.rrkkkkk', '.rrkyyyk', '.rrkkkkk', '.rRrrRrr', '.rrrrrrr', '.rRrRrRr', '.rrrrrrr', '..RRRRRR', '..kk..kk']),
  ],
  // Réplica con retardo: una silueta cian con ojos negros y una franja que se desplaza.
  echo: ((m: string[]) => [m, m.map((r, i) => (i >= 5 && i <= 7 ? '.' + r.slice(0, 15) : r))])(
    mirror(['........', '.....ccc', '....cccc', '....ckcc', '....cccc', '.....mmm', '...CCCCC', '..CCcCCC', '..C.CCCC', '..C.CCCC', '...CCCCC', '...CC.CC', '...mm.mm']),
  ),
  // Autoescalador: un armario con su flecha de «más» y la pantalla de carga.
  scaler: [
    mirror(['.......g', '......gg', '.....ggg', '......gg', '..wwwwww', '..wbbbbb', '..wbkkkk', '..wbkgkk', '..wbkkkk', '..wbbbbb', '..wwwwww', '..wbbBBB', '..BBBBBB', '..kk..kk']),
    mirror(['.......g', '......gg', '.....ggg', '......gg', '..wwwwww', '..wbbbbb', '..wbkkkk', '..wbkkgk', '..wbkkkk', '..wbbbbb', '..wwwwww', '..wbbBBB', '..BBBBBB', '..kk..kk']),
  ],
  // El Orquestador: un núcleo redondo con el LED en el centro (la interfaz lo pinta: fijo en el auténtico, parpadeando en las copias).
  orch: [0, 1].map(orchCore),
  // Cámara IP: una cúpula con la lente cian y un piloto rojo.
  camara: [
    mirror(['........', '.....AAA', '...AAaaa', '..Aaaaaa', '.AaakkkA', '.Aakcccc', '.Aakccck', '.Aaakkkk', '..Aaaaaa', '...AAaaa', '.......r', '.....AAA', '......AA', '.....AAA']),
    mirror(['........', '.....AAA', '...AAaaa', '..Aaaaaa', '.AaakkkA', '.Aakcccc', '.Aakccck', '.Aaakkkk', '..Aaaaaa', '...AAaaa', '.......R', '.....AAA', '......AA', '.....AAA']),
  ],
  // Impresora en red: bandeja, hoja saliendo y un botón.
  impresora: [
    mirror(['........', '....wwww', '....wkkw', '....wwww', '..AAAAAA', '.Aaaaaaa', '.Aaaaayy', '.Aaaaaaa', '.AAAAAAA', '.Awwwwww', '..AAAAAA', '..A.....']),
    mirror(['........', '....wwww', '....wwww', '....wkkw', '..AAAAAA', '.Aaaaaaa', '.AaaaaRR', '.Aaaaaaa', '.AAAAAAA', '.Awwwwww', '..AAAAAA', '..A.....']),
  ],
  // Termostato listo: un disco azul con su pantalla de temperatura.
  termostato: [
    mirror(['........', '....BBBB', '..BBbbbb', '.Bbbbbbb', '.Bbwwwww', 'Bbbwkkkk', 'Bbbwkorr', 'Bbbwkkkk', '.Bbwwwww', '.Bbbbbbb', '..BBbbbb', '....BBBB', '....A..A']),
    mirror(['........', '....BBBB', '..BBbbbb', '.Bbbbbbb', '.Bbwwwww', 'Bbbwkkkk', 'Bbbwkroo', 'Bbbwkkkk', '.Bbwwwww', '.Bbbbbbb', '..BBbbbb', '....BBBB', '....A..A']),
  ],
  // Router sin parchear: una caja con dos antenas y luces que se turnan.
  router: [
    mirror(['........', '.y......', '.A......', '.A......', '.A..AAAA', '..AAaaaa', '.Aaaaaaa', '.Aagrgrg', '.Aaaaaaa', '.AAAAAAA', '..A....A']),
    mirror(['........', '.y......', '.A......', '.A......', '.A..AAAA', '..AAaaaa', '.Aaaaaaa', '.Aargrgr', '.Aaaaaaa', '.AAAAAAA', '..A....A']),
  ],
  // Repetidor WiFi: una cajita blanca con dos antenas y ondas cian.
  repetidor: [
    mirror(['........', '.c......', 'c..A....', '.c.A....', '...A....', '...A.www', '..wwwwww', '..wwwwww', '..wwkwww', '..waaaaa', '..aacaca', '..aaaaaa', '....AA..']),
    mirror(['........', '........', '.c.A....', 'c..A....', '.c.A....', '...A.www', '..wwwwww', '..wwwwww', '..wwkwww', '..waaaaa', '..aaacac', '..aaaaaa', '....AA..']),
  ],
  // Altavoz listo: un cilindro de tela con el aro de luz encima.
  altavoz: [
    mirror(['........', '....cccc', '..cccccc', '..CCCCCC', '..PPPPPP', '.PpPpPpP', '.PPpwwPp', '.PpPwkPP', '.PPpPpPp', '.PpPpPpP', '.PPpPpPp', '..PPPPPP', '...kkkkk']),
    mirror(['........', '....CCCC', '..CCcccc', '..CCCCCC', '..PPPPPP', '.PPpPpPp', '.PpPwwpP', '.PPpwkPp', '.PpPpPpP', '.PPpPpPp', '.PpPpPpP', '..PPPPPP', '...kkkkk']),
  ],
  // Robot aspirador: un disco bajo con parachoques y cepillos.
  aspirador: [
    mirror(['........', '........', '........', '........', '.....AAA', '...AAaaa', '..Aaaagg', '.Aaaaaaa', '.Aarraaa', '.AAAAAAA', '..kkkkkk', 'yy.k....', 'y.......']),
    mirror(['........', '........', '........', '........', '.....AAA', '...AAaaa', '..AaaaGG', '.Aaaaaaa', '.Aaarraa', '.AAAAAAA', '..kkkkkk', '.y.k....', '.yy.....']),
  ],
  // Tablet del niño: funda gorda de colores y un anuncio en pantalla.
  tablet: [
    mirror(['........', '..oooooo', '.ooooooo', '.ookkkkk', '.ookmmmm', '.ookmwwm', '.ookyyyy', '.ookywky', '.ookgggg', '.ookkkkk', '.ooooooo', '..oooooo', '....O...']),
    mirror(['........', '..oooooo', '.ooooooo', '.ookkkkk', '.ookyyyy', '.ookywwy', '.ookgggg', '.ookgwkg', '.ookmmmm', '.ookkkkk', '.ooooooo', '..oooooo', '.....O..']),
  ],
  // El Cuñado: bigote, polo con el cuello subido y un cable de red en cada mano.
  cunado: [
    mirror(['....nnnn', '...nnnnn', '..nnssss', '..nsssss', '..sskkss', '..sswkss', '..ssssss', '...sNNNN', '..bbwsss', '.bbbwwbb', 'ss.bbbbC', 'ss.bbbbb', 'y..NNNNy', '.y.BBB.B', '...BB..B', '..kkk..k']),
    mirror(['........', '....nnnn', '...nnnnn', '..nnssss', '..nsssss', '..sskkss', '..sswkss', '..ssssss', '...sNNNN', '.bbbwwbb', 'ss.bbbbC', 'ss.bbbbb', '.y.NNNNy', 'y..BBB.B', '...BB..B', '..kkk..k']),
  ],
  // Phishing: un sobre con la solapa roja y un anzuelo colgando.
  phishing: [
    mirror(['........', '........', '.aaaaaaa', '.aRwwwww', '.awRwwww', '.awwRwww', '.awwwRww', '.awwwwRR', '.awwwwww', '.aaaaaaa', '.......y', '.......y', '......yy', '.......y']),
    mirror(['........', '........', '........', '.aaaaaaa', '.aRwwwww', '.awRwwww', '.awwRwww', '.awwwRww', '.awwwwRR', '.awwwwww', '.aaaaaaa', '.......y', '......yy', '.......y']),
  ],
  // Movimiento lateral: una figura encapuchada con dos ojos cian.
  lateral: [
    mirror(['........', '....pppp', '...pppPP', '..pppPPP', '..ppkkkk', '..ppkcck', '..ppkkkk', '..pppppp', '..PpppPP', '..PPpPPP', '...PPPPP', '....P..P']),
    mirror(['........', '........', '....pppp', '...pppPP', '..pppPPP', '..ppkkkk', '..ppkcck', '..ppkkkk', '..pppppp', '..PpppPP', '...PPPPP', '...PP..P']),
  ],
  // Exfiltrador: un saco verde con una moneda y patitas.
  exfil: [
    mirror(['........', '.....kkk', '......gg', '....gggg', '...ggggg', '..gggyyy', '..ggyYYy', '..gggyyy', '..ggggGg', '...GGGGG', '....G..G']),
    mirror(['........', '........', '.....kkk', '......gg', '....gggg', '...ggggg', '..gggyyy', '..ggyYYy', '..gggyyy', '...GGGGG', '...GG..G']),
  ],
  // Falso positivo: un triángulo de aviso amarillo con su exclamación.
  falso: [
    mirror(['........', '.......y', '......yy', '.....yyy', '....yyyy', '...yyykk', '...yyykk', '..yyyyyk', '..yyyykk', '.yyyyyyy', 'YYYYYYYY']),
    mirror(['........', '........', '.......y', '......yy', '.....yyy', '....yyyy', '...yyykk', '...yyykk', '..yyyyyk', '..yyyykk', '.YYYYYYY']),
  ],
  // Pod: una cápsula naranja con su ojo.
  pod: [
    mirror(['........', '........', '..OOOOOO', '.OoooooO', '.Ookwkkk', '.OokkkkO', '.OoooooO', '.OyyyyyO', '..OOOOOO', '..k....k']),
    mirror(['........', '........', '........', '..OOOOOO', '.OoooooO', '.Ookwkkk', '.OokkkkO', '.OoooooO', '.OyyyyyO', '..OOOOOO']),
  ],

  // Objetos
  backup: [full(['', '', '..bbbbbbbbbbb', '..bbaaaaaakbbb', '..bbaaaakaabbb', '..bbaaaakaabbb', '..bbaaaaaaabbb', '..bbbbbbbbbbbb', '..bwwwwwwwwwwb', '..bwrrrrrrrrwb', '..bwwwwwwwwwwb', '..bwaaaaaaaawb', '..bwwwwwwwwwwb', '..BBBBBBBBBBBB'])],
  coffee: [
    full(['', '.....a...a', '......a...a', '.....a...a', '', '...wwwwwwwww', '...wNNNNNNNwww', '...wwwwwwwww.w', '...wwwrrrwww.w', '...wwrrrrrwwww', '...wwwrrrwww', '...awwwwwwwa', '....aaaaaaa']),
    full(['', '......a...a', '.....a...a', '......a...a', '', '...wwwwwwwww', '...wNNNNNNNwww', '...wwwwwwwww.w', '...wwwrrrwww.w', '...wwrrrrrwwww', '...wwwrrrwww', '...awwwwwwwa', '....aaaaaaa']),
  ],
  antivirus: [mirror(['........', '..cccccc', '..cCCCCC', '..cCCCww', '..cCCCww', '..cCwwww', '..cCwwww', '..cCCCww', '...cCCww', '...cCCCC', '....cCCC', '.....cCC', '......cc', '........', '........', '........'])],
  armor: [mirror(['........', '........', '..aaa...', '.aaaaa..', '.aAaaaaa', '.AAaaawa', '..Aaaawa', '..Aaoooo', '..Aaaawa', '..AaAAaa', '..AAaaaa', '...AAAAA', '........', '........', '........', '........'])],
  weapon: [full(['', '..........aaa', '.........aa..a', '.........a...a', '.........aa.aa', '........aaaaa', '.......aaa', '......aaa', '.....aaa', '....oOo', '...oOo', '..oOo', '.oOo', '.OO'])],

  // Módulo: un chip con sus patillas.
  module: [mirror(['........', '........', '....y.y.', '....y.y.', '..yAAAAA', '...AkkkP', '..yAkpPP', '...AkPcc', '..yAkPcw', '...AkpPP', '..yAkkkP', '....AAAA', '....y.y.', '....y.y.', '........', '........'])],
  // Caja de repuestos: cerrada, y abierta con la tapa levantada.
  chest: [mirror(['........', '........', '........', '..NNNNNN', '.NnnnnnA', '.NnnnnnA', '.NNNNNNA', '.AAAAAAy', '.NnnnnAk', '.NnnnnAy', '.NnnnnnA', '.NnnnnnA', '.NNNNNNA', '..kk....'])],
  chest_open: [mirror(['..NNNNNN', '.NnnnnnA', '.NNNNNNA', '..kkkkkk', '..kkkkkk', '........', '.AAAAAAA', '.Akkkkkk', '.NAAAAAA', '.NnnnnAk', '.NnnnnnA', '.NnnnnnA', '.NNNNNNA', '..kk....'])],
  // Máquina expendedora: escaparate con latas, ranura y cajón.
  vending: [0, 1].map(f => full([
    '.rrrrrrrrrrrrrr', f ? '.rwrrwwrrwwrrwr' : '.rwwrrwwrrwwrwr', '.rkkkkkkkkkkRRr',
    '.rkbbkyykggkRaR', '.rkbbkyykggkRaR', '.rAAAAAAAAAARRr', '.rkmmkcckookRkR', f ? '.rkmmkcckookRyR' : '.rkmmkcckookRgR', '.rAAAAAAAAAARRr',
    '.rkyykmmkbbkRkR', '.rAAAAAAAAAARRr', '.rrrrrrrrrrrrRr', '.rrkkkkkkkkrrRr', '.rrkAAAAAAkrrRr', '.RRRRRRRRRRRRRR', '..kk........kk',
  ])),

  // Cafetera de oficina: dos fotogramas humeando y uno apagada, para cuando ya has descansado.
  coffeemachine: [
    ['......a..a......', '.....a..a.......', '......a..a......'],
    ['.....a..a.......', '......a..a......', '.....a..a.......'],
    ['', '', ''],
  ].map((steam, f) => full([...steam,
    '..AAAAAAAAAAAA..', f < 2 ? '..AaaaaaaaaroA..' : '..AaaaaaaaaAAA..', '..AAAAAAAAAAAA..', '..AakkkkkkkkaA..', '..Aakk.AA.kkaA..',
    '..Aakkwwwwkkka..', '..AakwnnnnwwkA..', '..AakwnnnnwkwA..', '..Aakwwwwwwwka..', '..Aakkwwwwkkka..', '..AaaaaaaaaaaA..', '..AAAAAAAAAAAA..', '...kk......kk...',
  ])),

  // Terminal sin bloquear: monitor con el cursor parpadeando sobre su teclado, y bloqueada cuando ya la has usado.
  terminal: [0, 1, 2].map(f => full([
    '', '.aaaaaaaaaaaaaa', '.aAAAAAAAAAAAAa', '.aAkkkkkkkkkkAa',
    f < 2 ? '.aAkgkkkkkkkkAa' : '.aAkkkkaakkkkAa', f < 2 ? '.aAkkgkkkkkkkAa' : '.aAkkkakkakkkAa',
    f < 2 ? `.aAkgk${f ? 'kk' : 'gg'}kkkkkAa` : '.aAkkkaaaakkkAa', f < 2 ? '.aAkkkkkkkkkkAa' : '.aAkkkaaaakkkAa',
    '.aAkkkkkkkkkkAa', '.aAAAAAAAAAAAAa', '.aaaaaaaaaaaaaa', '......AAAA', '....AAAAAAAA',
    '..aaaaaaaaaaaa', '..akakakakakaa', '..AAAAAAAAAAAA',
  ])),

  // Lo que cada clase lleva en la mano, apuntando a la derecha.
  held_sysadmin: [['..aaaaaaaaaa', 'NNawawawawaa', 'NNaaaaaaaaaa', '..awawwwwawa', '..aaaaaaaaaa', '..AAAAAAAAAA']],
  held_devops: [['.........aaa.', '........aaA..', '.oOoOaaaaa...', '.oOoOaaaaa...', '........aaA..', '.........aaa.']],
  // Latiguillo enrollado con su conector.
  held_rj45: [['....bbb.....', '..bb...bb...', 'NNb.....bcc.', 'NNb.....bcyy', '..bb...bbcc.', '....bbb.....']],
  // Mazo de mango largo con cabeza de acero.
  held_hammer: [['.........aaaa', '.........awaa', 'nnnnnnnnnaaoo', 'NNNNNNNNNaaoo', '.........aaaA', '.........AAAA']],
  // Cuatro bocas de red en una empuñadura.
  held_flood: [['.......mm', '.AAAAAAkk', '.AmAmAAmm', '.AAAAAAkk', '..NAA..mm', '..NN.....']],
  held_pentester: [['........c', '.......a.', '..AAAAAaa', '.AAcAAAkk', '..NAAA...', '..NN.....']],
};
