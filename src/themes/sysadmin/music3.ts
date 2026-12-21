import type { Song } from '../music';

/**
 * La música del acto 3, «El SOC»: turno de noche. Pulsos de alerta, bajos secos y pocas notas largas.
 * Es una pieza generada de relleno; si Karu compone la del acto, se sustituye este archivo.
 */

/** Piso 1, «Pared de monitores»: cien pantallas y un pitido que nadie atiende. En la menor. */
const MONITORES: Song = {
  bpm: 100,
  order: ['guardia', 'alerta', 'guardia', 'alerta'],
  tone: { lead: 'triangle', leadVol: 0.09, leadCut: 2200, bassVol: 0.9, pad: 1, echo: 1.1 },
  parts: {
    guardia: {
      chords: ['A2 C3 E3', 'A2 C3 E3', 'F2 A2 C3', 'E2 G#2 B2'],
      bass: ['A1 . . . A1 . . . A1 . . . E2 . . .', 'A1 . . . A1 . . . A1 . . . E2 . . .', 'F1 . . . F1 . . . F1 . . . C2 . . .', 'E1 . . . E1 . . . E1 . . . B1 . . .'],
      lead: ['E5 - - - . . . . A5 - - - . . . .', 'C5 - - - E5 - - - . . . . . . . .', 'A4 - - - C5 - - - F5 - - - . . . .', 'G#4 - - - B4 - - - E5 - - - . . . .'],
      click: ['x...x...x...x...'], hat: ['....o.......o...'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    // El pitido de alerta: dos notas iguales que se repiten y suben de tono.
    alerta: {
      chords: ['A2 C3 E3', 'A2 C3 E3', 'D3 F3 A3', 'E3 G#3 B3'],
      bass: ['A1 . A1 A2 . A1 . A1 A1 . A1 A2 . A1 E2 .', 'A1 . A1 A2 . A1 . A1 A1 . A1 A2 . A1 E2 .', 'D2 . D2 D3 . D2 . D2 D2 . D2 D3 . D2 A1 .', 'E2 . E2 E3 . E2 . E2 E2 . E2 E3 . E2 B1 .'],
      lead: ['E5 . E5 . . . . . E5 . E5 . . . . .', 'E5 . E5 . . . . . A5 . A5 . . . . .', 'F5 . F5 . . . . . F5 . F5 . . . . .', 'G#5 . G#5 . . . . . B5 . B5 . . . . .'],
      kick: ['x.......x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.xo'], click: ['..x...x...x...x.'],
      warKick: ['x..x..x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 1],
    },
  },
};

/** Piso 2, «Bandeja de incidentes»: tickets que se apilan. En mi menor, con un bajo que no para. */
const BANDEJA: Song = {
  bpm: 112,
  order: ['cola', 'urgente', 'cola', 'urgente', 'cola', 'urgente'],
  tone: { leadVol: 0.07, leadCut: 2400, bass: 'square', bassVol: 0.45, pad: 0.9, echo: 0.8 },
  parts: {
    cola: {
      chords: ['E3 G3 B3', 'E3 G3 B3', 'C3 E3 G3', 'D3 F#3 A3'],
      bass: ['E1 . E1 . E2 . E1 . E1 . E1 . E2 . D2 .', 'E1 . E1 . E2 . E1 . E1 . E1 . E2 . D2 .', 'C1 . C1 . C2 . C1 . C1 . C1 . C2 . B1 .', 'D1 . D1 . D2 . D1 . D1 . D1 . D2 . F#2 .'],
      lead: ['B4 . . E5 . . G5 . . . E5 . . . . .', 'B4 . . E5 . . G5 . . . B5 . . G5 . .', 'G4 . . C5 . . E5 . . . C5 . . . . .', 'A4 . . D5 . . F#5 . . . A5 . . F#5 . .'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    urgente: {
      chords: ['E3 G3 B3', 'E3 G3 B3', 'C3 E3 G3', 'B2 D#3 F#3'],
      bass: ['E1 . E1 E2 . E1 . E2 E1 . E1 E2 . E1 B1 .', 'E1 . E1 E2 . E1 . E2 E1 . E1 E2 . E1 B1 .', 'C1 . C1 C2 . C1 . C2 C1 . C1 C2 . C1 G1 .', 'B1 . B1 B2 . B1 . B2 B1 . B1 B2 . F#2 B1 .'],
      lead: ['G5 . E5 . B4 . E5 . G5 . . . B5 . . .', 'G5 . E5 . B4 . E5 . G5 . B5 . E6 . . .', 'E5 . C5 . G4 . C5 . E5 . . . G5 . . .', 'D#5 . F#5 . B5 . F#5 . D#5 . . . . . . .'],
      kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x.x.....x.x.....'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 2, 1, 3],
    },
  },
};

/** Piso 3, «Sala de forense»: poco ruido y mucho cuidado. En re menor, con silencios largos. */
const FORENSE: Song = {
  bpm: 92,
  order: ['evidencia', 'cadena', 'evidencia', 'cadena'],
  tone: { lead: 'triangle', leadVol: 0.1, leadCut: 2000, bassVol: 0.8, pad: 1.3, echo: 1.6 },
  parts: {
    evidencia: {
      chords: ['D3 F3 A3', 'Bb2 D3 F3', 'G2 Bb2 D3', 'A2 C#3 E3'],
      bass: ['D2 - - - - - - - . . . . A1 . . .', 'Bb1 - - - - - - - . . . . F2 . . .', 'G1 - - - - - - - . . . . D2 . . .', 'A1 - - - - - - - . . . . E2 . . .'],
      lead: ['F5 - - - - - - - A5 - - - . . . .', 'D5 - - - - - - - F5 - - - . . . .', 'Bb4 - - - - - - - D5 - - - . . . .', 'C#5 - - - E5 - - - A5 - - - . . . .'],
      click: ['x...............'], hat: ['........o.......'],
      warKick: ['x.......x.......'], warSnare: ['........x.......'], warHat: ['x...x...x...x...'],
    },
    cadena: {
      chords: ['D3 F3 A3', 'D3 F3 A3', 'Bb2 D3 F3', 'A2 C#3 E3'],
      bass: ['D2 . . D2 . . D2 . D2 . . A1 . . D2 .', 'D2 . . D2 . . D2 . D2 . . A1 . . D2 .', 'Bb1 . . Bb1 . . Bb1 . Bb1 . . F1 . . Bb1 .', 'A1 . . A1 . . A1 . A1 . . E2 . . A1 .'],
      lead: ['A4 . . D5 . . F5 . . . . . A5 . . .', 'A4 . . D5 . . F5 . . . . . D6 . . .', 'F4 . . Bb4 . . D5 . . . . . F5 . . .', 'E4 . . A4 . . C#5 . . . . . E5 . . .'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'], arp: [0, 1, 2, 1],
    },
  },
};

/** Piso 4, «Sala de guerra»: todos a la vez. En do menor y más deprisa. */
const GUERRA: Song = {
  bpm: 124,
  order: ['mapa', 'contraataque', 'mapa', 'contraataque', 'mapa', 'contraataque'],
  tone: { leadVol: 0.07, leadCut: 2500, bass: 'square', bassVol: 0.5, pad: 0.9, echo: 0.9 },
  parts: {
    mapa: {
      chords: ['C3 Eb3 G3', 'C3 Eb3 G3', 'Ab2 C3 Eb3', 'G2 B2 D3'],
      bass: ['C2 . C2 . C3 . C2 . C2 . C2 . C3 . G2 .', 'C2 . C2 . C3 . C2 . C2 . C2 . C3 . G2 .', 'Ab1 . Ab1 . Ab2 . Ab1 . Ab1 . Ab1 . Ab2 . Eb2 .', 'G1 . G1 . G2 . G1 . G1 . G1 . G2 . D2 .'],
      lead: ['G4 . . C5 . . Eb5 . . . G5 . . . . .', 'G4 . . C5 . . Eb5 . . . C6 . . G5 . .', 'Eb5 . . Ab4 . . C5 . . . Eb5 . . . . .', 'D5 . . G4 . . B4 . . . D5 . . G5 . .'],
      click: ['x...x...x...x...'], hat: ['..o...o...o...o.'],
      warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
    contraataque: {
      chords: ['C3 Eb3 G3', 'C3 Eb3 G3', 'F3 Ab3 C4', 'G3 B3 D4'],
      bass: ['C2 . C2 C3 . C2 . C3 C2 . C2 C3 . C2 G2 .', 'C2 . C2 C3 . C2 . C3 C2 . C2 C3 . C2 G2 .', 'F2 . F2 F3 . F2 . F3 F2 . F2 F3 . F2 C3 .', 'G2 . G2 G3 . G2 . G3 G2 . G2 G3 . D3 G2 .'],
      lead: ['C6 . G5 . Eb5 . G5 . C6 . . . G5 . . .', 'C6 . G5 . Eb5 . G5 . C6 . Eb6 . G6 . . .', 'F5 . Ab5 . C6 . Ab5 . F5 . . . C5 . . .', 'G5 . B5 . D6 . B5 . G5 . . . D6 . . .'],
      kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x.x.....x.x.....'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3],
    },
  },
};

/** El APT: paciente, sigiloso y de pronto en todas partes. En fa sostenido menor. */
const APT: Song = {
  bpm: 138,
  order: ['intrusion', 'persistencia', 'intrusion', 'baliza', 'persistencia', 'baliza'],
  tone: { leadVol: 0.08, leadCut: 2600, bass: 'square', bassVol: 0.55, pad: 1, echo: 1.1 },
  parts: {
    intrusion: {
      chords: ['F#3 A3 C#4', 'F#3 A3 C#4', 'D3 F#3 A3', 'C#3 E#3 G#3'],
      bass: ['F#1 . F#1 F#2 . F#1 . F#2 F#1 . F#1 F#2 . F#1 C#2 .', 'F#1 . F#1 F#2 . F#1 . F#2 F#1 . F#1 F#2 . F#1 C#2 .', 'D1 . D1 D2 . D1 . D2 D1 . D1 D2 . D1 A1 .', 'C#2 . C#2 C#3 . C#2 . C#3 C#2 . C#2 C#3 . G#2 C#2 .'],
      lead: ['C#6 . A5 . F#5 . A5 . C#6 . . . A5 . . .', 'C#6 . A5 . F#5 . A5 . C#6 . E6 . F#6 . . .', 'A5 . F#5 . D5 . F#5 . A5 . . . D6 . . .', 'G#5 . E#5 . C#5 . E#5 . G#5 . . . . . . .'],
      kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x.x.....x.x.....'],
      warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3],
    },
    // Persistencia: vuelve cuando creías que había caído.
    persistencia: {
      chords: ['F#3 A3 C#4', 'G#3 B3 D#4', 'A3 C#4 E4', 'C#4 E#4 G#4'],
      bass: ['F#1 . F#1 F#1 F#2 . F#1 F#1 . F#1 F#2 F#1 . F#1 F#2 .', 'G#1 . G#1 G#1 G#2 . G#1 G#1 . G#1 G#2 G#1 . G#1 G#2 .', 'A1 . A1 A1 A2 . A1 A1 . A1 A2 A1 . A1 A2 .', 'C#2 . C#2 C#2 C#3 . C#2 C#2 . C#2 C#3 C#2 . G#2 C#3 .'],
      lead: ['F#6 . C#6 . A5 . C#6 . F#6 . . . E6 . . .', 'G#6 . D#6 . B5 . D#6 . G#6 . . . F#6 . . .', 'A6 . E6 . C#6 . E6 . A6 . . . G#6 . . .', 'G#6 . E#6 . C#6 . E#6 . G#6 . . . . . . .'],
      kick: ['x.x.x.x.x.x.x.x.'], snare: ['....x.......x.xx'], hat: ['xxxxxxxxxxxxxxxx'], click: ['x.x.x.x.xxxxxxxx'],
      warKick: ['x.x.x.x.x.x.x.x.'], warSnare: ['....x.......x.xx'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [3, 2, 1, 0],
    },
    // Balizas: un latido de radio que se corta.
    baliza: {
      chords: ['F#3 A3 C#4', 'D3 F#3 A3', 'A2 C#3 E3', 'C#3 E#3 G#3'],
      bass: ['F#1 - - - - - - - F#1 . . . . . . .', 'D1 - - - - - - - D1 . . . . . . .', 'A1 - - - - - - - A1 . . . . . . .', 'C#2 . C#2 . C#2 . C#2 . C#2 C#2 C#2 C#2 G#2 . C#2 .'],
      lead: ['C#6 - - - . . . . C#6 - - - . . . .', 'A5 - - - . . . . A5 - - - . . . .', 'E5 - - - . . . . E5 - - - . . . .', 'G#5 - E#5 - C#5 - . . . . . . . . . .'],
      click: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x.x.x.x.xxxxxxxx'],
      warKick: ['x.......x.......'], warHat: ['x.o.x.o.x.o.x.o.'],
    },
  },
};

export const SOC = { floors: [MONITORES, BANDEJA, FORENSE, GUERRA], boss: APT };
