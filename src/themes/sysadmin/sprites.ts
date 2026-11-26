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

/** Fotogramas de una persona: quieto y dos pasos. */
function walker(top: string[], leg: string, boot: string): string[][] {
  const t = mirror(top);
  const stand = mirror([`....${leg}${leg}..`, `....${leg}${leg}..`, `...${boot}${boot}${boot}..`]);
  const left = full([`....${leg}${leg}....${leg}${leg}`, `...${boot}${boot}${boot}....${leg}${leg}`, `..........${boot}${boot}${boot}`]);
  const right = left.map(r => [...r].reverse().join(''));
  return [[...t, ...stand], [...t, ...left], [...t, ...right]];
}

export const sprites: Record<string, string[][]> = {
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
