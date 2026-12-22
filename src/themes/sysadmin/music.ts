import type { Song, Soundtrack } from '../music';
import { CLOUD } from './music2';
import { SOC } from './music3';
import { BORDE } from './music4';

/**
 * Piso 1, «Cableado»: seco y mecánico, con relés que chasquean. En la menor, con el motivo del tema
 * anterior (la, do, mi... re, do, la) convertido en una melodía con principio y final.
 */
const WIRING: Song = {
  bpm: 112,
  order: ['entrada', 'tema', 'tema2', 'sombra', 'puente'],
  parts: {
    // Solo el sótano: relés, bajo con huecos y el motivo asomando.
    entrada: {
      chords: ['A3 C4 E4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4'],
      bass: ['A1 . . . . . A2 . A1 . . . E2 . . .', 'A1 . . . . . A2 . A1 . . . G2 . . .', 'F1 . . . . . F2 . F1 . . . C2 . . .', 'G1 . . . . . G2 . G1 . . . D2 . E2 .'],
      lead: ['. . . . . . . . . . . . . . . .', '. . . . . . . . A4 . . C5 . . E5 -', '. . . . . . . . . . . . . . . .', '. . . . . . . . D5 . . C5 . . B4 -'],
      click: ['x...x...x...x..o'], hat: ['..o...o...o...o.'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    // El tema: pregunta y respuesta de cuatro compases.
    tema: {
      chords: ['A3 C4 E4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'A3 C4 E4', 'A3 C4 E4', 'F3 A3 C4', 'E3 G#3 B3'],
      bass: ['A1 . A1 A2 . . A1 . E2 . A1 . . G2 . .', 'A1 . A1 A2 . . A1 . C2 . D2 . E2 . G2 .', 'F1 . F1 F2 . . F1 . C2 . F1 . . A1 . .', 'G1 . G1 G2 . . G1 . D2 . G1 . B1 . D2 .',
        'A1 . A1 A2 . . A1 . E2 . A1 . . G2 . .', 'A1 . A1 A2 . . A1 . C2 . D2 . E2 . G2 .', 'F1 . F1 F2 . . F1 . C2 . F1 . . A1 . .', 'E1 . E1 E2 . . E1 . B1 . E1 . G#1 . B1 .'],
      lead: ['A4 - . C5 . . E5 - - - . D5 . C5 . .', 'A4 - - - . . . . . . . . E4 . G4 .', 'A4 - . C5 . . F5 - - - . E5 . C5 . .', 'D5 - - - - - . . B4 - . G4 . . . .',
        'A4 - . C5 . . E5 - - - . G5 . E5 . .', 'A5 - - - . G5 . . E5 - - . . . . .', 'F5 - . E5 . . C5 - - - . A4 . C5 . .', 'B4 - - - - - - - G#4 - - - . . . .'],
      click: ['x.......x.......'], kick: ['x.........x.....'], snare: ['....o.......o...'], hat: ['..x...x...x...xo'],
      warKick: ['x.....x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'],
      arp: [0, 1, 2, 3, 2, 1],
    },
    // El tema otra vez, más lleno: la melodía se mueve más y el final empuja hacia la parte oscura.
    tema2: {
      chords: ['A3 C4 E4', 'C4 E4 G4', 'F3 A3 C4', 'G3 B3 D4', 'A3 C4 E4', 'C4 E4 G4', 'D4 F4 A4', 'E3 G#3 B3'],
      bass: ['A1 . A2 A1 . A2 A1 . E2 . A1 . G2 . A2 .', 'C2 . C3 C2 . C3 C2 . G2 . C2 . E2 . G2 .', 'F1 . F2 F1 . F2 F1 . C2 . F1 . A1 . C2 .', 'G1 . G2 G1 . G2 G1 . D2 . G1 . B1 . D2 .',
        'A1 . A2 A1 . A2 A1 . E2 . A1 . G2 . A2 .', 'C2 . C3 C2 . C3 C2 . G2 . C2 . E2 . G2 .', 'D2 . D3 D2 . D3 D2 . A2 . D2 . F2 . A2 .', 'E1 . E2 E1 . E2 E1 . B1 . E2 . D2 . B1 .'],
      lead: ['E5 - . A5 . . E5 . D5 . C5 - . D5 E5 -', 'G5 - - - . E5 . . C5 - - . . . D5 .', 'C5 - . F5 . . C5 . A4 . C5 - . E5 F5 -', 'D5 - - - . B4 . . G4 - - . B4 . D5 .',
        'E5 - . A5 . . C6 . B5 . A5 - . G5 E5 -', 'G5 - - - . C6 . . G5 - - . E5 . . .', 'F5 - . E5 . D5 . . A5 - . F5 . D5 . .', 'E5 - - - - - . . G#5 - - - B5 - . .'],
      click: ['x...o...x...o...'], kick: ['x.......x.x.....'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.xo'],
      warKick: ['x..x..x.x.x..x..'], warSnare: ['....x..o.o..x.oo'], warHat: ['xoxoxoxoxoxoxoxo'],
      arp: [0, 2, 1, 3, 2, 3],
    },
    // Parte oscura: notas largas sobre un bajo que insiste.
    sombra: {
      chords: ['D3 F3 A3', 'D3 F3 A3', 'A3 C4 E4', 'A3 C4 E4', 'Bb3 D4 F4', 'Bb3 D4 F4', 'E3 G#3 B3', 'E3 G#3 D4'],
      bass: ['D2 . . D2 . . D2 . D2 . . D2 . . F2 .', 'D2 . . D2 . . D2 . D2 . . D2 . . C2 .', 'A1 . . A1 . . A1 . A1 . . A1 . . C2 .', 'A1 . . A1 . . A1 . A1 . . A1 . . B1 .',
        'Bb1 . . Bb1 . . Bb1 . Bb1 . . Bb1 . . D2 .', 'Bb1 . . Bb1 . . Bb1 . Bb1 . . Bb1 . . F2 .', 'E1 . . E1 . . E1 . E1 . . E1 . . G#1 .', 'E1 . . E1 . . E1 . E2 . D2 . B1 . G#1 .'],
      lead: ['D5 - - - - - - - F5 - - - E5 - D5 -', 'A4 - - - - - - - - - . . . . . .', 'C5 - - - - - - - E5 - - - D5 - C5 -', 'E4 - - - - - - - - - . . . . . .',
        'D5 - - - - - - - F5 - - - G5 - F5 -', 'Bb5 - - - - - - - A5 - - - F5 - . .', 'E5 - - - - - - - D5 - - - C5 - B4 -', 'G#4 - - - - - - - - - - - . . . .'],
      click: ['x.....x.....x...'], kick: ['x...............'], hat: ['....o.......o...'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x...'], warHat: ['..x...x...x...x.'],
      warBass: ['. . D1 . . . D1 . . . D1 . . . D1 .', '. . D1 . . . D1 . . . D1 . . . D1 .', '. . A0 . . . A0 . . . A0 . . . A0 .', '. . A0 . . . A0 . . . A0 . . . A0 .'],
      arp: [0, 1, 2, 1],
    },
    // Puente: se vacía y toma carrerilla para volver al principio.
    puente: {
      chords: ['F3 A3 C4', 'G3 B3 D4', 'A3 C4 E4', 'E3 G#3 B3'],
      bass: ['F1 - - - - - - - F2 . . . C2 . . .', 'G1 - - - - - - - G2 . . . D2 . . .', 'A1 - - - - - - - A2 . . . E2 . . .', 'E1 . E1 . E1 . E1 . E2 E2 E2 E2 B1 . G#1 .'],
      lead: ['. . C5 . . . A4 . . . . . . . . .', '. . D5 . . . B4 . . . . . . . . .', '. . E5 . . . C5 . . . A4 . . . . .', 'B4 . . . E5 . . . G#5 - - - . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x.x.x.x.xxxxxxxx'], hat: ['..o...o...o...o.'],
      snare: ['................', '................', '................', '........o.o.oxxx'],
      warKick: ['x.......x.......', 'x.......x.......', 'x...x...x...x...', 'x.x.x.x.xxxx....'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

/** Menú y base, «Guardia de noche»: la oficina en calma, café y ventiladores. En do mayor, sin prisa. */
const MENU: Song = {
  bpm: 84,
  order: ['a', 'b', 'a2', 'b'],
  tone: { lead: 'triangle', leadVol: 0.11, leadCut: 2200, bassVol: 0.8, pad: 1.4, echo: 1.2 },
  parts: {
    a: {
      chords: ['C4 E4 G4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4'],
      bass: ['C2 - - - . . G2 . C2 - - - . . . .', 'A1 - - - . . E2 . A1 - - - . . . .', 'F1 - - - . . C2 . F1 - - - . . . .', 'G1 - - - . . D2 . G1 - - - . . B1 .'],
      lead: ['. . . . E5 - - . G5 - . . . . . .', '. . . . C5 - - . E5 - . . . . . .', '. . . . A4 - - . C5 - . . F5 - . .', 'D5 - - - - - . . . . . . . . . .'],
      hat: ['....o.......o...'],
    },
    a2: {
      chords: ['C4 E4 G4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4'],
      bass: ['C2 - - - . . G2 . C2 - - - . . E2 .', 'A1 - - - . . E2 . A1 - - - . . C2 .', 'F1 - - - . . C2 . F1 - - - . . A1 .', 'G1 - - - . . D2 . G1 - . . B1 . D2 .'],
      lead: ['G5 - . . E5 - . . C5 - - - . . D5 .', 'E5 - - - - - . . . . . . A4 - C5 -', 'F5 - . . C5 - . . A4 - - - . . C5 .', 'B4 - - - D5 - - - . . . . . . . .'],
      kick: ['x.........o.....'], hat: ['....o.......o.o.'], click: ['....o.......o...'],
    },
    b: {
      chords: ['F3 A3 C4', 'E3 G3 B3', 'D3 F3 A3', 'G3 B3 D4'],
      bass: ['F1 - - - - - - - C2 - - - . . . .', 'E1 - - - - - - - B1 - - - . . . .', 'D2 - - - - - - - A1 - - - . . . .', 'G1 - - - - - - - D2 - - - G1 - B1 -'],
      lead: ['A4 - - - - - C5 - E5 - - - - - . .', 'G4 - - - - - B4 - D5 - - - - - . .', 'F4 - - - - - A4 - C5 - - - D5 - . .', 'B4 - - - - - - - - - . . . . . .'],
      hat: ['....o.......o...'],
    },
  },
};

/** Partida clásica: el tema de siempre (la, do, mi, do), ahora con respuesta y percusión. */
const CLASSIC: Song = {
  bpm: 100,
  order: ['a', 'b', 'a', 'c'],
  tone: { leadVol: 0.055 },
  parts: {
    a: {
      chords: ['A3 C4 E4', 'C4 E4 G4', 'F3 A3 C4', 'G3 B3 D4'],
      bass: ['A1 . A1 . A2 . A1 . A1 . A1 . A2 . A1 .', 'C2 . C2 . C3 . C2 . C2 . C2 . C3 . C2 .', 'F1 . F1 . F2 . F1 . F1 . F1 . F2 . F1 .', 'G1 . G1 . G2 . G1 . G1 . G1 . G2 . G1 .'],
      lead: ['A4 - . . C5 - . . E5 - . . C5 - . .', '. . D5 - . . C5 - . . A4 - . . . .', 'F4 - . . A4 - . . C5 - . . A4 - . .', 'G4 - . . B4 - . . D5 - . . E5 - . .'],
      kick: ['x.......x.......'], hat: ['..o...o...o...o.'], click: ['....o.......o...'],
      warKick: ['....x.x.....x.x.'], warSnare: ['....x.......x...'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 3, 2, 1],
    },
    b: {
      chords: ['F3 A3 C4', 'G3 B3 D4', 'E3 G3 B3', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'E3 G#3 B3', 'E3 G#3 D4'],
      bass: ['F1 . . F1 . . F2 . F1 . . F1 . . C2 .', 'G1 . . G1 . . G2 . G1 . . G1 . . D2 .', 'E1 . . E1 . . E2 . E1 . . E1 . . B1 .', 'A1 . . A1 . . A2 . A1 . . A1 . . E2 .',
        'F1 . . F1 . . F2 . F1 . . F1 . . C2 .', 'G1 . . G1 . . G2 . G1 . . G1 . . D2 .', 'E1 . . E1 . . E2 . E1 . . E1 . . B1 .', 'E1 . E1 . E2 . E1 . E2 . D2 . B1 . G#1 .'],
      lead: ['C5 - - - A4 - - . C5 - - - F5 - - .', 'D5 - - - B4 - - . D5 - - - G5 - - .', 'E5 - - - B4 - - . G4 - - - B4 - - .', 'C5 - - - - - . . A4 - - . E5 - . .',
        'F5 - - - E5 - - . C5 - - - A4 - - .', 'G5 - - - F5 - - . D5 - - - B4 - - .', 'E5 - - - - - - - D5 - - - C5 - - -', 'B4 - - - - - - - G#4 - - - . . . .'],
      kick: ['x.........x.....'], snare: ['....o.......o...'], hat: ['..x...x...x...x.'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 2, 1, 3],
    },
    c: {
      chords: ['A3 C4 E4', 'C4 E4 G4', 'F3 A3 C4', 'E3 G#3 B3'],
      bass: ['A1 . A1 . A2 . A1 . A1 . A1 . A2 . G2 .', 'C2 . C2 . C3 . C2 . C2 . C2 . C3 . B2 .', 'F1 . F1 . F2 . F1 . F1 . F1 . F2 . F1 .', 'E1 . E1 . E2 . E1 . E1 . E2 . B1 . G#1 .'],
      lead: ['A5 - . . E5 - . . C5 - . . E5 - . .', 'G5 - . . E5 - . . C5 - . . D5 - . .', 'F5 - . . C5 - . . A4 - . . C5 - . .', 'E5 - - - - - - - G#4 - B4 - E5 - . .'],
      kick: ['x.......x.......'], snare: ['....x.......x...'], hat: ['x.o.x.o.x.o.x.o.'],
      warKick: ['....x.x.....x.x.'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 3, 2, 1],
    },
  },
};

/** Piso 2, «Cintas»: lento y hondo. La melodía baja como un carrete y el colchón cabecea. En fa menor. */
const TAPES: Song = {
  bpm: 86,
  order: ['carrete', 'archivo', 'carrete', 'rebobinado'],
  tone: { lead: 'triangle', leadVol: 0.1, leadCut: 1900, bass: 'sine', bassVol: 1.15, pad: 1.5, echo: 1.4, wow: 14 },
  parts: {
    carrete: {
      chords: ['F3 Ab3 C4', 'Eb3 G3 Bb3', 'Db3 F3 Ab3', 'C3 E3 G3'],
      bass: ['F1 - - - . . F1 . C2 - - - . . . .', 'Eb1 - - - . . Eb1 . Bb1 - - - . . . .', 'Db1 - - - . . Db1 . Ab1 - - - . . . .', 'C1 - - - . . C1 . G1 - - - E1 - . .'],
      lead: ['C5 - - - Ab4 - - - G4 - - - F4 - - -', 'Bb4 - - - G4 - - - F4 - - - Eb4 - - -', 'Ab4 - - - F4 - - - Eb4 - - - Db4 - - -', 'G4 - - - - - - - E4 - - - . . . .'],
      click: ['x.......x.......'], hat: ['....o.......o...'],
      warKick: ['x.....x.x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'], arp: [0, 1, 2, 1],
    },
    archivo: {
      chords: ['F3 Ab3 C4', 'F3 Ab3 C4', 'Bb2 Db3 F3', 'Bb2 Db3 F3', 'Db3 F3 Ab3', 'Eb3 G3 Bb3', 'C3 E3 G3', 'C3 E3 Bb3'],
      bass: ['F1 . . F1 - - . . F2 - . . C2 - . .', 'F1 . . F1 - - . . F2 - . . Eb2 - . .', 'Bb1 . . Bb1 - - . . Bb2 - . . F2 - . .', 'Bb1 . . Bb1 - - . . Bb2 - . . Db2 - . .',
        'Db2 . . Db2 - - . . Db3 - . . Ab2 - . .', 'Eb2 . . Eb2 - - . . Eb3 - . . Bb2 - . .', 'C2 . . C2 - - . . C3 - . . G2 - . .', 'C2 . . C2 - - . . C2 . E2 . G2 . Bb2 .'],
      lead: ['. . F5 - . . C5 - . . Ab4 - . . . .', '. . Ab5 - . . F5 - . . C5 - . . . .', '. . Db5 - . . Bb4 - . . F4 - . . . .', '. . F5 - . . Db5 - . . Bb4 - . . . .',
        'Ab5 - - - - - F5 - Db5 - - - - - . .', 'Bb5 - - - - - G5 - Eb5 - - - - - . .', 'G5 - - - E5 - - - C5 - - - Bb4 - - -', 'E5 - - - - - - - - - . . . . . .'],
      kick: ['x.........x.....'], snare: ['........o.......'], hat: ['..o...o...o...o.'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['x.x.x.x.x.x.x.xo'], arp: [0, 2, 3, 2],
    },
    rebobinado: {
      chords: ['Db3 F3 Ab3', 'Db3 F3 Ab3', 'C3 E3 G3', 'C3 E3 G3'],
      bass: ['Db1 - - - - - - - - - - - . . . .', 'Db1 - - - - - - - Ab1 - - - . . . .', 'C1 - - - - - - - - - - - . . . .', 'C2 . C2 . C2 . C2 . C2 C2 C2 C2 E2 . G2 .'],
      lead: ['. . . . . . . . F4 - Ab4 - Db5 - F5 -', 'Ab5 - - - - - - - . . . . . . . .', '. . . . . . . . E4 - G4 - C5 - E5 -', 'G5 - - - - - - - . . . . . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x..x..x..x..x..x', 'x.x.x.x.xxxxxxxx'],
      warKick: ['x.......x.......'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

/** Piso 3, «Sin refrigeración»: rápido y agobiante, con el semitono de fa sobre mi y una alarma al fondo. */
const COOLING: Song = {
  bpm: 126,
  order: ['calor', 'alarma', 'calor', 'throttling'],
  tone: { leadVol: 0.058, leadCut: 2100, bass: 'sawtooth', bassVol: 0.55, pad: 0.8, echo: 0.8 },
  parts: {
    calor: {
      chords: ['E3 G3 B3', 'E3 G3 B3', 'F3 A3 C4', 'E3 G3 B3', 'E3 G3 B3', 'E3 G3 B3', 'F3 A3 C4', 'G3 Bb3 D4'],
      bass: ['E2 E2 . E2 E3 . E2 . E2 E2 . E2 E3 . E2 .', 'E2 E2 . E2 E3 . E2 . E2 E2 . E2 G2 . F2 .', 'F2 F2 . F2 F3 . F2 . F2 F2 . F2 F3 . F2 .', 'E2 E2 . E2 E3 . E2 . E2 E2 . E2 D2 . F2 .',
        'E2 E2 . E2 E3 . E2 . E2 E2 . E2 E3 . E2 .', 'E2 E2 . E2 E3 . E2 . E2 E2 . E2 G2 . F2 .', 'F2 F2 . F2 F3 . F2 . F2 F2 . F2 F3 . F2 .', 'G2 G2 . G2 G3 . G2 . G2 G2 . G2 F2 . D2 .'],
      lead: ['E5 - - . . . . . F5 - E5 - . . . .', '. . . . . . . . B4 - . . D5 - E5 -', 'F5 - - . . . . . G5 - F5 - . . . .', 'E5 - - - - - . . . . . . . . . .',
        'E5 - - . . . . . F5 - E5 - . . . .', '. . . . . . . . G5 - . . F5 - E5 -', 'A5 - - . . . . . G5 - F5 - . . . .', 'D5 - - - - - - - Bb4 - - - . . . .'],
      kick: ['x.......x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x...x...x...x...'],
      warKick: ['....x.x...x.x...'], warSnare: ['....x.......x.oo'], warHat: ['.x.x.x.x.x.x.x.x'], arp: [0, 1, 2, 1],
    },
    // Dos pitidos que se repiten, como una sonda de temperatura.
    alarma: {
      chords: ['C3 E3 G3', 'C3 E3 G3', 'D3 F3 A3', 'D3 F3 A3'],
      bass: ['C2 . C2 . C2 . C2 . C2 . C2 . C2 . G2 .', 'C2 . C2 . C2 . C2 . C2 . C2 . E2 . G2 .', 'D2 . D2 . D2 . D2 . D2 . D2 . D2 . A2 .', 'D2 . D2 . D2 . D2 . D2 . F2 . A2 . B2 .'],
      lead: ['C6 . . . G5 . . . C6 . . . G5 . . .', 'C6 . . . G5 . . . E5 - - - . . . .', 'D6 . . . A5 . . . D6 . . . A5 . . .', 'D6 . . . A5 . . . F5 - - - . . . .'],
      kick: ['x...x...x...x...'], hat: ['..x...x...x...x.'],
      warKick: ['..x...x...x...x.'], warSnare: ['....x.......x...'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 2, 1, 3],
    },
    throttling: {
      chords: ['E3 G3 B3', 'F3 A3 C4', 'G3 B3 D4', 'F3 A3 C4', 'E3 G3 B3', 'F3 A3 C4', 'B2 D#3 F#3', 'B2 D#3 A3'],
      bass: ['E2 - - - . . . . E2 - - - . . . .', 'F2 - - - . . . . F2 - - - . . . .', 'G2 - - - . . . . G2 - - - . . . .', 'F2 - - - . . . . F2 - - - . . . .',
        'E2 . . E2 . . E2 . . E2 . . E2 . E2 .', 'F2 . . F2 . . F2 . . F2 . . F2 . F2 .', 'B1 . B1 . B1 . B1 . B1 . B1 . B1 . B1 .', 'B1 B1 B1 B1 B1 B1 B1 B1 B2 . A2 . F#2 . D#2 .'],
      lead: ['B4 - - - - - - - E5 - - - - - - -', 'C5 - - - - - - - F5 - - - - - - -', 'D5 - - - - - - - G5 - - - - - - -', 'C5 - - - - - - - A5 - - - - - - -',
        'G5 - - - E5 - - - B4 - - - E5 - - -', 'A5 - - - F5 - - - C5 - - - F5 - - -', 'F#5 - - - D#5 - - - B4 - - - . . . .', 'D#5 . F#5 . A5 . B5 . D#6 - - - . . . .'],
      click: ['x.....x.....x...'], kick: ['x.......x.......'],
      snare: ['................', '................', '................', '................', '....x.......x...', '....x.......x...', '....x.......x.x.', 'x...x...x.x.xxxx'],
      warKick: ['x...x...x...x...'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 3],
    },
  },
};

/** Piso 4, «Sin inventariar»: casi vacío, con intervalos que no resuelven y golpes sueltos de una máquina vieja. */
const UNLISTED: Song = {
  bpm: 92,
  order: ['vacio', 'latido', 'vacio', 'eco'],
  tone: { lead: 'sine', leadVol: 0.13, leadCut: 3000, bassVol: 0.95, pad: 1.1, echo: 2, wow: 6 },
  parts: {
    vacio: {
      chords: ['D3 A3 Eb4', 'D3 A3 Eb4', 'Db3 Ab3 D4', 'Db3 Ab3 G4'],
      bass: ['D2 - - - - - . . . . . . . . . .', '. . . . . . . . Ab1 - - - . . . .', 'Db2 - - - - - . . . . . . . . . .', '. . . . . . . . G1 - - - . . C#2 .'],
      lead: ['D5 - - . . . Ab5 - - - . . . . . .', '. . . . . . . . . . . . . . . .', 'C#5 - - . . . G5 - - - . . . . . .', '. . . . . . . . . . . . D4 - - .'],
      click: ['x...............', '..........o.....', 'x.......o.......', '.............o.o'],
      warKick: ['x.....x.........'], warSnare: ['............x...'], warHat: ['..o...o...o...o.'], arp: [0, 2, 1, 3],
    },
    latido: {
      chords: ['D3 F3 A3', 'D3 F3 Ab3', 'Bb2 D3 F3', 'Bb2 D3 E3', 'D3 F3 A3', 'D3 F3 Ab3', 'Eb3 G3 Bb3', 'A2 C#3 Eb3'],
      bass: ['D1 . D1 . . . . . D1 . D1 . . . . .', 'D1 . D1 . . . . . D1 . D1 . . . F1 .', 'Bb0 . Bb0 . . . . . Bb0 . Bb0 . . . . .', 'Bb0 . Bb0 . . . . . Bb0 . Bb0 . . . C1 .',
        'D1 . D1 . . . . . D1 . D1 . . . . .', 'D1 . D1 . . . . . D1 . D1 . . . F1 .', 'Eb1 . Eb1 . . . . . Eb1 . Eb1 . . . . .', 'A0 . A0 . . . . . A0 . A0 . C#1 . Eb1 .'],
      lead: ['A4 - - - D5 - - - F5 - - - - - . .', 'Ab5 - - - - - - - . . . . . . . .', 'F5 - - - D5 - - - Bb4 - - - - - . .', 'E5 - - - - - - - . . . . . . . .',
        'A5 - - - F5 - - - D5 - - - - - . .', 'Ab4 - - - D5 - - - Ab5 - - - - - . .', 'G5 - - - - - Eb5 - Bb4 - - - - - . .', 'C#5 - - - - - - - Eb5 - - - - - - -'],
      kick: ['x.o.......o.....'], hat: ['........o.......'], click: ['............o...'],
      warKick: ['x.o.....x.o.....'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.oo'], arp: [0, 1, 2, 1, 3, 1],
    },
    eco: {
      chords: ['G3 Bb3 Db4', 'G3 Bb3 Db4', 'A2 C#3 G3', 'A2 C#3 G3'],
      bass: ['G1 - - - - - - - - - - - - - - -', 'G1 - - - - - - - Db2 - - - - - - -', 'A1 - - - - - - - - - - - - - - -', 'A1 - - - - - - - . . . . C#2 . . .'],
      lead: ['Db6 - . . . . . . . . . . . . . .', '. . . . G5 - . . . . . . . . . .', '. . . . . . . . C#6 - . . . . . .', '. . . . . . . . . . . . . . . .'],
      click: ['................', 'x...............', '........x.......', '............xoxo'],
      warKick: ['x...............'], warHat: ['....o.......o...'],
    },
  },
};

/** El Legacy: en la frigio, insistente. Desde la segunda fase entra la capa de combate y en la última se acelera. */
const BOSS: Song = {
  bpm: 138,
  order: ['arranque', 'proceso', 'arranque', 'panico', 'proceso'],
  tone: { leadVol: 0.055, leadCut: 2400, bass: 'sawtooth', bassVol: 0.45, pad: 1, echo: 0.7 },
  parts: {
    arranque: {
      chords: ['A3 C4 E4', 'A3 C4 E4', 'Bb3 D4 F4', 'A3 C4 E4'],
      bass: ['A1 A1 A2 A1 A1 A2 A1 A1 A1 A1 A2 A1 Bb1 Bb2 Bb1 Bb2', 'A1 A1 A2 A1 A1 A2 A1 A1 A1 A1 A2 A1 C2 C3 B1 B2', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb1 Bb2 Bb1 D2 D3 C2 C3', 'A1 A1 A2 A1 A1 A2 A1 A1 C2 C3 Bb1 Bb2 G1 G2 G#1 G#2'],
      lead: ['A4 . A4 Bb4 . A4 . . E5 - Eb5 - C5 Bb4 A4 .', 'A4 . A4 Bb4 . A4 . . A5 - G#5 - F5 E5 Eb5 .', 'Bb4 . Bb4 C5 . Bb4 . . F5 - E5 - D5 C5 Bb4 .', 'A4 - - - E5 - - - A5 - - - G#5 - - -'],
      kick: ['x...x...x...x...'], snare: ['....x.......x...'], hat: ['..x...x...x...x.'], click: ['x.x.....x.x.....'],
      warKick: ['..x...x...x...x.'], warSnare: ['.......o.o.....o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 3, 2, 1],
    },
    proceso: {
      chords: ['F3 A3 C4', 'F3 A3 C4', 'G3 B3 D4', 'G3 B3 D4', 'F3 A3 C4', 'F3 A3 C4', 'E3 G#3 B3', 'E3 G#3 D4'],
      bass: ['F1 . F1 F2 . F1 . F2 F1 . F1 F2 . F1 C2 .', 'F1 . F1 F2 . F1 . F2 F1 . F1 F2 . A1 C2 .', 'G1 . G1 G2 . G1 . G2 G1 . G1 G2 . G1 D2 .', 'G1 . G1 G2 . G1 . G2 G1 . G1 G2 . B1 D2 .',
        'F1 . F1 F2 . F1 . F2 F1 . F1 F2 . F1 C2 .', 'F1 . F1 F2 . F1 . F2 F1 . F1 F2 . A1 C2 .', 'E1 . E1 E2 . E1 . E2 E1 . E1 E2 . E1 B1 .', 'E1 E1 E2 E1 E1 E2 E1 E1 E2 . D2 . B1 . G#1 .'],
      lead: ['C5 - - - F5 - - - A5 - - - G5 - F5 -', 'C6 - - - - - - - A5 - - - F5 - . .', 'D5 - - - G5 - - - B5 - - - A5 - G5 -', 'D6 - - - - - - - B5 - - - G5 - . .',
        'A5 - - - C6 - - - A5 - - - F5 - A5 -', 'C6 - - - A5 - - - F5 - - - C5 - . .', 'B5 - - - G#5 - - - E5 - - - G#5 - B5 -', 'D6 - - - - - - - - - - - . . . .'],
      kick: ['x.....x.x.....x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'],
      warKick: ['...x....x..x....'], warHat: ['.x.x.x.x.x.x.x.x'], arp: [0, 2, 1, 3],
    },
    panico: {
      chords: ['A3 C4 Eb4', 'Ab3 B3 D4', 'G3 Bb3 Db4', 'E3 G#3 D4'],
      bass: ['A1 . . A1 . . A1 . A1 . . A1 . . A1 .', 'Ab1 . . Ab1 . . Ab1 . Ab1 . . Ab1 . . Ab1 .', 'G1 . . G1 . . G1 . G1 . . G1 . . G1 .', 'E1 E1 E1 E1 E1 E1 E1 E1 E2 E2 E2 E2 E2 E2 E2 E2'],
      lead: ['A5 . Eb5 . A5 . Eb5 . C6 . A5 . Eb5 . C5 .', 'Ab5 . D5 . Ab5 . D5 . B5 . Ab5 . D5 . B4 .', 'G5 . Db5 . G5 . Db5 . Bb5 . G5 . Db5 . Bb4 .', 'E5 - G#5 - B5 - D6 - E6 - - - . . . .'],
      kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...', '....x.......x...', '....x.......x...', 'x.x.x.x.xxxxxxxx'],
      warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3],
    },
  },
};

/** Remate de victoria: el motivo en mayor, y se queda arriba. */
const WIN: Song = {
  bpm: 112,
  order: ['fin'],
  tone: { leadVol: 0.09, leadCut: 3200, pad: 1.8 },
  parts: {
    fin: {
      chords: ['F3 A3 C4', 'G3 B3 D4', 'C4 E4 G4'],
      bass: ['F1 - - - F2 - - - F1 - - - F2 - - -', 'G1 - - - G2 - - - G1 - B1 - D2 - G2 -', 'C2 - - - - - - - - - - - - - . .'],
      lead: ['A4 - C5 - F5 - - - C5 - F5 - A5 - - -', 'B4 - D5 - G5 - - - D5 - G5 - B5 - - -', 'C6 - - - - - G5 - C6 - - - - - - -'],
      kick: ['x.......x.......', 'x.......x...x.x.', 'x...............'], snare: ['....x.......x...', '....x.......xxxx', '................'], hat: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', '................'],
    },
  },
};

/** Remate de caída: tres escalones hacia abajo y se apaga. */
const LOSE: Song = {
  bpm: 76,
  order: ['fin'],
  tone: { lead: 'triangle', leadVol: 0.11, leadCut: 1500, bass: 'sine', pad: 1.6, wow: 18 },
  parts: {
    fin: {
      chords: ['D3 F3 A3', 'A2 C3 E3'],
      bass: ['D2 - - - - - - - F1 - - - - - - -', 'A1 - - - - - - - - - - - - - . .'],
      lead: ['F5 - - - E5 - - - D5 - - - C5 - - -', 'A4 - - - - - - - - - - - - - . .'],
      click: ['x.......o.......', 'o...............'],
    },
  },
};

export const MUSIC: Soundtrack = { menu: MENU, classic: CLASSIC, floors: [WIRING, TAPES, COOLING, UNLISTED], boss: BOSS, acts: { 2: CLOUD, 3: SOC, 4: BORDE }, win: WIN, lose: LOSE };
