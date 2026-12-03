import type { Song } from '../music';

/** La música del acto 2, «La nube»: más abierta y más fría que la del sótano, con eco y bajos de servidor. */

/** Piso 1, «La DMZ»: un perímetro vigilado. En re menor, con silencios y un pulso de tráfico que va y viene. */
const DMZ: Song = {
  bpm: 108,
  order: ['perimetro', 'trafico', 'perimetro', 'filtrado'],
  tone: { lead: 'triangle', leadVol: 0.1, leadCut: 2400, bassVol: 1, pad: 1.2, echo: 1.5 },
  parts: {
    perimetro: {
      chords: ['D3 F3 A3', 'D3 F3 A3', 'Bb2 D3 F3', 'A2 C#3 E3'],
      bass: ['D2 . . . D2 . . . D2 . . . A1 . . .', 'D2 . . . D2 . . . D2 . . . F2 . . .', 'Bb1 . . . Bb1 . . . Bb1 . . . F2 . . .', 'A1 . . . A1 . . . A1 . . . C#2 . E2 .'],
      lead: ['A4 - - - . . . . D5 - - - . . . .', 'F5 - - - E5 - - - D5 - - - . . . .', 'D5 - - - . . . . Bb4 - - - . . . .', 'C#5 - - - E5 - - - A5 - - - . . . .'],
      click: ['x.......x.......'], hat: ['....o.......o...'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    trafico: {
      chords: ['D3 F3 A3', 'D3 F3 A3', 'C3 E3 G3', 'C3 E3 G3', 'Bb2 D3 F3', 'Bb2 D3 F3', 'A2 C#3 E3', 'A2 C#3 G3'],
      bass: ['D2 . D2 D3 . D2 . D2 D2 . D2 D3 . D2 F2 .', 'D2 . D2 D3 . D2 . D2 D2 . D2 D3 . D2 F2 .', 'C2 . C2 C3 . C2 . C2 C2 . C2 C3 . C2 E2 .', 'C2 . C2 C3 . C2 . C2 C2 . C2 C3 . C2 E2 .',
        'Bb1 . Bb1 Bb2 . Bb1 . Bb1 Bb1 . Bb1 Bb2 . Bb1 D2 .', 'Bb1 . Bb1 Bb2 . Bb1 . Bb1 Bb1 . Bb1 Bb2 . Bb1 D2 .', 'A1 . A1 A2 . A1 . A1 A1 . A1 A2 . A1 C#2 .', 'A1 . A1 A2 . A1 . A1 E2 . E2 . G2 . A2 .'],
      lead: ['D5 - . F5 . . A5 - - - . G5 . F5 . .', 'E5 - - - . . . . A4 - . C5 . D5 . .', 'E5 - . G5 . . C6 - - - . Bb5 . G5 . .', 'A5 - - - . . . . E5 - - - . . . .',
        'D5 - . F5 . . Bb5 - - - . A5 . F5 . .', 'F5 - - - . . . . D5 - - - . . . .', 'C#5 - . E5 . . A5 - - - . G5 . E5 . .', 'A5 - - - - - - - . . . . E5 . G5 .'],
      kick: ['x.......x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.xo'], click: ['..x...x...x...x.'],
      warKick: ['x..x..x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 1],
    },
    // Un filtro que se cierra: notas largas y un bajo que se queda esperando.
    filtrado: {
      chords: ['G3 Bb3 D4', 'G3 Bb3 D4', 'A3 C#4 E4', 'A3 C#4 G4'],
      bass: ['G1 - - - - - - - G2 . . . D2 . . .', 'G1 - - - - - - - G2 . . . Bb1 . . .', 'A1 - - - - - - - A2 . . . E2 . . .', 'A1 . A1 . A1 . A1 . A1 A1 A1 A1 E2 . G2 .'],
      lead: ['Bb4 - - - D5 - - - G5 - - - F5 - E5 -', 'D5 - - - Bb4 - - - G4 - - - . . . .', 'E5 - - - A5 - - - C#6 - - - B5 - A5 -', 'G5 - - - E5 - - - C#5 - - - . . . .'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x...'], warHat: ['..x...x...x...x.'], arp: [0, 1, 2, 1],
    },
  },
};

/** Piso 2, «Granja de contenedores»: piezas que se apilan y rebotan. En sol menor, con un bajo que bota. */
const CONTAINERS: Song = {
  bpm: 120,
  order: ['pila', 'ciclo', 'pila', 'desborde'],
  tone: { leadVol: 0.06, leadCut: 2300, bass: 'square', bassVol: 0.5, pad: 0.9, echo: 0.9 },
  parts: {
    pila: {
      chords: ['G3 Bb3 D4', 'G3 Bb3 D4', 'Eb3 G3 Bb3', 'F3 A3 C4'],
      bass: ['G1 . G1 . G2 . G1 . G1 . G1 . G2 . F2 .', 'G1 . G1 . G2 . G1 . G1 . G1 . G2 . D2 .', 'Eb1 . Eb1 . Eb2 . Eb1 . Eb1 . Eb1 . Eb2 . D2 .', 'F1 . F1 . F2 . F1 . F1 . F1 . F2 . C2 .'],
      lead: ['G4 . . Bb4 . . D5 . . . Bb4 . . . . .', 'G4 . . Bb4 . . D5 . . . F5 . . D5 . .', 'Eb5 . . Bb4 . . G4 . . . Bb4 . . . . .', 'F5 . . C5 . . A4 . . . C5 . . F5 . .'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    ciclo: {
      chords: ['G3 Bb3 D4', 'G3 Bb3 D4', 'C4 Eb4 G4', 'C4 Eb4 G4', 'Eb3 G3 Bb3', 'F3 A3 C4', 'G3 Bb3 D4', 'D3 F#3 A3'],
      bass: ['G1 . G1 . G2 . G1 . G1 . G1 . G2 . F2 .', 'G1 . G1 . G2 . G1 . G1 . G1 . G2 . D2 .', 'C2 . C2 . C3 . C2 . C2 . C2 . C3 . Bb1 .', 'C2 . C2 . C3 . C2 . C2 . C2 . C3 . Bb1 .',
        'Eb1 . Eb1 . Eb2 . Eb1 . Eb1 . Eb1 . Eb2 . D2 .', 'F1 . F1 . F2 . F1 . F1 . F1 . F2 . C2 .', 'G1 . G1 . G2 . G1 . G1 . G1 . G2 . D2 .', 'D2 . D2 . D3 . D2 . D2 . F#2 . A2 . D3 .'],
      lead: ['D5 . G5 . Bb5 . G5 . D5 . G5 . F5 . D5 .', 'Bb4 . D5 . G5 . D5 . Bb4 . . . . . . .', 'Eb5 . G5 . C6 . G5 . Eb5 . G5 . F5 . Eb5 .', 'C5 . Eb5 . G5 . Eb5 . C5 . . . . . . .',
        'Bb4 . Eb5 . G5 . Eb5 . Bb4 . Eb5 . D5 . Bb4 .', 'A4 . C5 . F5 . C5 . A4 . C5 . F5 . A5 .', 'G5 . D5 . Bb4 . D5 . G5 . . . D5 . . .', 'F#5 . A5 . D6 . A5 . F#5 . . . . . . .'],
      kick: ['x.......x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.xo'], click: ['..x...x...x...x.'],
      warKick: ['x..x..x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 2, 1, 3],
    },
    // Se desborda: el bajo corre y la melodía sube de golpe.
    desborde: {
      chords: ['Eb3 G3 Bb3', 'F3 A3 C4', 'G3 Bb3 D4', 'D3 F#3 A3'],
      bass: ['Eb1 Eb1 Eb2 Eb1 Eb1 Eb2 Eb1 Eb1 Eb1 Eb1 Eb2 Eb1 Bb1 Bb2 Bb1 Bb2', 'F1 F1 F2 F1 F1 F2 F1 F1 F1 F1 F2 F1 C2 C3 C2 C3', 'G1 G1 G2 G1 G1 G2 G1 G1 G1 G1 G2 G1 D2 D3 D2 D3', 'D2 D2 D3 D2 D2 D3 D2 D2 D2 D2 D3 D2 A2 A2 F#2 F#2'],
      lead: ['Bb5 - - G5 - - Eb5 - - - G5 - - Bb5 - -', 'C6 - - A5 - - F5 - - - A5 - - C6 - -', 'D6 - - Bb5 - - G5 - - - Bb5 - - D6 - -', 'A5 - - F#5 - - D5 - - - F#5 - - A5 - E5'],
      kick: ['x...x...x...x...'], snare: ['....x.......x...', '....x.......x...', '....x.......x...', 'x.x.x.x.xxxxxxxx'], hat: ['x.x.x.x.x.x.x.x.'],
      warKick: ['x.x.x.x.x.x.x.x.'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3],
    },
  },
};

/** Piso 3, «Región de respaldo»: lo mismo, pero lejos y con retraso. En la menor, con cada frase repitiéndose más baja, como un eco. */
const REPLICA: Song = {
  bpm: 96,
  order: ['espejo', 'copia', 'espejo', 'divergencia'],
  tone: { lead: 'sine', leadVol: 0.13, leadCut: 3000, bassVol: 0.9, pad: 1.3, echo: 2.3, wow: 8 },
  parts: {
    espejo: {
      chords: ['A3 C4 E4', 'A3 C4 E4', 'F3 A3 C4', 'E3 G#3 B3'],
      bass: ['A1 - - - - - - - E2 - - - . . . .', 'A1 - - - - - - - E2 - - - . . . .', 'F1 - - - - - - - C2 - - - . . . .', 'E1 - - - - - - - B1 - - - . . . .'],
      lead: ['E5 - C5 - . . . . E4 - C4 - . . . .', 'A5 - E5 - . . . . A4 - E4 - . . . .', 'F5 - C5 - . . . . F4 - C4 - . . . .', 'B4 - G#4 - . . . . B3 - G#3 - . . . .'],
      click: ['x.......o.......'], hat: ['....o.......o...'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    copia: {
      chords: ['A3 C4 E4', 'G3 B3 D4', 'F3 A3 C4', 'E3 G#3 B3', 'A3 C4 E4', 'G3 B3 D4', 'F3 A3 C4', 'E3 G#3 D4'],
      bass: ['A1 . . A1 . . A2 . A1 . . A1 . E2 . .', 'G1 . . G1 . . G2 . G1 . . G1 . D2 . .', 'F1 . . F1 . . F2 . F1 . . F1 . C2 . .', 'E1 . . E1 . . E2 . E1 . . E1 . B1 . .',
        'A1 . . A1 . . A2 . A1 . . A1 . E2 . .', 'G1 . . G1 . . G2 . G1 . . G1 . D2 . .', 'F1 . . F1 . . F2 . F1 . . F1 . C2 . .', 'E1 . . E1 . . E2 . E1 . E2 . G#1 . B1 .'],
      lead: ['C5 - E5 - A5 - - - . . . . E5 . . .', 'D5 - B4 - G5 - - - . . . . D5 . . .', 'C5 - A4 - F5 - - - . . . . C5 . . .', 'B4 - G#4 - E5 - - - . . . . . . . .',
        'E5 - A5 - C6 - - - . . . . A5 . . .', 'D5 - G5 - B5 - - - . . . . G5 . . .', 'C5 - F5 - A5 - - - . . . . F5 . . .', 'B5 - - - G#5 - - - E5 - - - . . . .'],
      kick: ['x.........x.....'], snare: ['........o.......'], hat: ['..o...o...o...o.'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['x.x.x.x.x.x.x.xo'], arp: [0, 2, 1, 3],
    },
    // Las dos copias ya no coinciden: un semitono de diferencia.
    divergencia: {
      chords: ['D3 F3 A3', 'D3 F3 Ab3', 'E3 G#3 B3', 'E3 G#3 D4'],
      bass: ['D1 - - - - - - - D2 - - - . . . .', 'D1 - - - - - - - Ab1 - - - . . . .', 'E1 - - - - - - - E2 - - - . . . .', 'E1 - - - E1 . E1 . E1 . G#1 . B1 . . .'],
      lead: ['A5 - - - . . . . F5 - - - . . . .', 'Ab5 - - - . . . . F5 - - - . . . .', 'G#5 - - - . . . . E5 - - - . . . .', 'D6 - - - B5 - - - G#5 - - - . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x.x.x.x.xxxxxxxx'],
      warKick: ['x.......x.......'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

/** Piso 4, «Plano de control»: grande y solemne, como una sala de máquinas. En mi menor, con la tensión creciendo hacia el umbral del jefe. */
const CONTROL: Song = {
  bpm: 112,
  order: ['consola', 'cluster', 'consola', 'umbral'],
  tone: { leadVol: 0.058, leadCut: 2500, bass: 'sawtooth', bassVol: 0.5, pad: 1.2, echo: 1.1 },
  parts: {
    consola: {
      chords: ['E3 G3 B3', 'E3 G3 B3', 'C3 E3 G3', 'D3 F#3 A3'],
      bass: ['E1 - - - E1 . E2 . E1 - - - B1 . . .', 'E1 - - - E1 . E2 . E1 - - - G2 . B1 .', 'C2 - - - C2 . C3 . C2 - - - G1 . . .', 'D2 - - - D2 . D3 . D2 - - - A1 . . .'],
      lead: ['B4 - - - E5 - - - G5 - - - F#5 - E5 -', 'B4 - - - E5 - - - B5 - - - A5 - G5 -', 'C5 - - - E5 - - - G5 - - - E5 - C5 -', 'D5 - - - F#5 - - - A5 - - - F#5 - D5 -'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'], kick: ['x.......x.......'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'], arp: [0, 1, 2, 1],
    },
    cluster: {
      chords: ['E3 G3 B3', 'F#3 A3 C4', 'G3 B3 D4', 'A3 C4 E4', 'E3 G3 B3', 'F#3 A3 C4', 'B2 D#3 F#3', 'B2 D#3 A3'],
      bass: ['E1 . E1 E2 . E1 . E2 E1 . E1 E2 . E1 B1 .', 'F#1 . F#1 F#2 . F#1 . F#2 F#1 . F#1 F#2 . F#1 C#2 .', 'G1 . G1 G2 . G1 . G2 G1 . G1 G2 . G1 D2 .', 'A1 . A1 A2 . A1 . A2 A1 . A1 A2 . A1 E2 .',
        'E1 . E1 E2 . E1 . E2 E1 . E1 E2 . E1 B1 .', 'F#1 . F#1 F#2 . F#1 . F#2 F#1 . F#1 F#2 . F#1 C#2 .', 'B1 . B1 B2 . B1 . B2 B1 . B1 B2 . B1 F#2 .', 'B1 B1 B2 B1 B1 B2 B1 B1 B2 . A2 . F#2 . D#2 .'],
      lead: ['G5 - - - B5 - - - E6 - - - D6 - B5 -', 'A5 - - - C6 - - - F#6 - - - E6 - C6 -', 'B5 - - - D6 - - - G6 - - - F#6 - D6 -', 'C6 - - - E6 - - - A6 - - - G6 - E6 -',
        'E6 - - - B5 - - - G5 - - - B5 - E6 -', 'F#6 - - - C6 - - - A5 - - - C6 - F#6 -', 'D#6 - - - B5 - - - F#5 - - - B5 - D#6 -', 'F#6 - - - D#6 - - - B5 - - - . . . .'],
      kick: ['x.....x.x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.xo'], click: ['..x...x...x...x.'],
      warKick: ['x..x..x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 2, 1, 3],
    },
    // El umbral: todo se detiene y solo queda lo que va a venir.
    umbral: {
      chords: ['C3 E3 G3', 'D3 F#3 A3', 'B2 D#3 F#3', 'B2 D#3 A3'],
      bass: ['C2 - - - - - - - - - - - . . . .', 'D2 - - - - - - - - - - - . . . .', 'B1 - - - - - - - - - - - . . . .', 'B1 . B1 . B1 . B1 . B1 B1 B1 B1 B2 . A2 .'],
      lead: ['G5 - - - E5 - - - C5 - - - . . . .', 'A5 - - - F#5 - - - D5 - - - . . . .', 'F#5 - - - D#5 - - - B4 - - - . . . .', 'A5 - - - F#5 - D#5 - B4 - - - . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x..x..x..x..x..x', 'x.x.x.x.xxxxxxxx'],
      snare: ['................', '................', '................', '........o.o.oxxx'],
      warKick: ['x.......x.......'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

/** El Orquestador: en do sostenido menor, con un bucle que insiste (como el suyo) y una parada para reconciliar. */
const ORCHESTRATOR: Song = {
  bpm: 144,
  order: ['despliegue', 'bucle', 'despliegue', 'reconcilia', 'bucle'],
  tone: { leadVol: 0.056, leadCut: 2500, bass: 'sawtooth', bassVol: 0.46, pad: 1, echo: 0.8 },
  parts: {
    despliegue: {
      chords: ['C#3 E3 G#3', 'C#3 E3 G#3', 'A2 C#3 E3', 'B2 D#3 F#3'],
      bass: ['C#2 C#2 . C#2 C#3 . C#2 . C#2 C#2 . C#2 C#3 . C#2 G#1', 'C#2 C#2 . C#2 C#3 . C#2 . E2 E2 . E2 E3 . E2 G#2', 'A1 A1 . A1 A2 . A1 . A1 A1 . A1 A2 . A1 E2', 'B1 B1 . B1 B2 . B1 . B1 B1 . B1 B2 . B1 F#2'],
      lead: ['C#5 . . E5 . . G#5 . . . . . F#5 . E5 .', 'C#5 . . E5 . . G#5 . . B5 . . A5 . G#5 .', 'A4 . . C#5 . . E5 . . . . . D5 . C#5 .', 'B4 . . D#5 . . F#5 . . . . . G#5 . A#5 .'],
      kick: ['x...x...x...x...'], snare: ['....x.......x...'], hat: ['..x...x...x...x.'], click: ['x.x.....x.x.....'],
      warKick: ['..x...x...x...x.'], warSnare: ['.......o.o.....o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 3, 2, 1],
    },
    // El bucle: cada frase se dice dos veces igual, como un contenedor que se reinicia.
    bucle: {
      chords: ['A2 C#3 E3', 'A2 C#3 E3', 'B2 D#3 F#3', 'B2 D#3 F#3', 'C#3 E3 G#3', 'C#3 E3 G#3', 'F#2 A2 C#3', 'G#2 B2 D#3'],
      bass: ['A1 . A1 A2 . A1 . A2 A1 . A1 A2 . A1 E2 .', 'A1 . A1 A2 . A1 . A2 A1 . A1 A2 . A1 E2 .', 'B1 . B1 B2 . B1 . B2 B1 . B1 B2 . B1 F#2 .', 'B1 . B1 B2 . B1 . B2 B1 . B1 B2 . B1 F#2 .',
        'C#2 . C#2 C#3 . C#2 . C#3 C#2 . C#2 C#3 . C#2 G#2 .', 'C#2 . C#2 C#3 . C#2 . C#3 C#2 . C#2 C#3 . C#2 G#2 .', 'F#1 . F#1 F#2 . F#1 . F#2 F#1 . F#1 F#2 . F#1 C#2 .', 'G#1 . G#1 G#2 . G#1 . G#2 G#1 . G#1 G#2 . D#2 G#1 .'],
      lead: ['E5 . E5 . C#5 . E5 . A5 . . . E5 . . .', 'E5 . E5 . C#5 . E5 . A5 . . . E5 . . .', 'F#5 . F#5 . D#5 . F#5 . B5 . . . F#5 . . .', 'F#5 . F#5 . D#5 . F#5 . B5 . . . F#5 . . .',
        'G#5 . G#5 . E5 . G#5 . C#6 . . . G#5 . . .', 'G#5 . G#5 . E5 . G#5 . C#6 . . . G#5 . . .', 'A5 . A5 . F#5 . A5 . C#6 . . . A5 . . .', 'B5 . B5 . G#5 . B5 . D#6 . . . B5 . . .'],
      kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x.x.....x.x.....'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3],
    },
    // Reconciliando: se vacía la sala y el motivo queda suspendido.
    reconcilia: {
      chords: ['F#3 A3 C#4', 'G#3 B3 D#4', 'A3 C#4 E4', 'G#3 C4 D#4'],
      bass: ['F#1 - - - - - - - - - - - . . . .', 'G#1 - - - - - - - - - - - . . . .', 'A1 - - - - - - - - - - - . . . .', 'G#1 . G#1 . G#1 . G#1 . G#2 G#2 G#2 G#2 D#2 . C2 .'],
      lead: ['C#6 - - - A5 - - - F#5 - - - . . . .', 'D#6 - - - B5 - - - G#5 - - - . . . .', 'E6 - - - C#6 - - - A5 - - - . . . .', 'D#6 - C6 - G#5 - - - D#5 - - - . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x..x..x..x..x..x', 'x.x.x.x.xxxxxxxx'],
      snare: ['................', '................', '................', '........o.o.oxxx'],
      warKick: ['x.......x.......'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

export const CLOUD = { floors: [DMZ, CONTAINERS, REPLICA, CONTROL], boss: ORCHESTRATOR };
