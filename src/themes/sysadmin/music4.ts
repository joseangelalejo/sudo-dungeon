import type { Song } from '../music';

/**
 * La música del acto 4, «El borde»: oficina vacía por la noche y cacharros «inteligentes» que zumban.
 * Generada de relleno a partir de progresiones sencillas; si Karu compone la del acto, se sustituye este archivo.
 */
type Chord = { tri: string; root: string; fifth: string; lead: [string, string, string]; hi: [string, string, string] };

/** Una parte de cuatro compases: acordes, bajo, melodía y la batería de cada capa. */
function part(chords: [Chord, Chord, Chord, Chord], kind: 'calma' | 'tenso' | 'marcha') {
  const bass = (c: Chord) => kind === 'calma' ? `${c.root} . . . . . . . ${c.root} . . . ${c.fifth} . . .`
    : kind === 'tenso' ? `${c.root} . ${c.root} . ${c.fifth} . ${c.root} . ${c.root} . ${c.root} . ${c.fifth} . . .`
    : `${c.root} . ${c.root} ${c.fifth} . ${c.root} . ${c.fifth} ${c.root} . ${c.root} ${c.fifth} . ${c.root} ${c.fifth} .`;
  const lead = (c: Chord, n: number) => {
    const [a, b, d] = n % 2 ? c.hi : c.lead;
    return kind === 'calma' ? `${a} - - - ${b} - - - ${d} - - - . . . .`
      : kind === 'tenso' ? `${a} . ${b} . ${d} . ${b} . ${a} . . . ${d} . . .`
      : `${d} . ${b} . ${a} . ${b} . ${d} . ${a} . ${b} . . .`;
  };
  const drums = kind === 'calma'
    ? { click: ['x...x...x...x...'], hat: ['..o...o...o...o.'], warKick: ['x.......x.......'], warSnare: ['....x.......x...'], warHat: ['x.o.x.o.x.o.x.o.'] }
    : kind === 'tenso'
      ? { kick: ['x.......x.......'], snare: ['....o.......o...'], hat: ['x.x.x.x.x.x.x.xo'], click: ['..x...x...x...x.'], warKick: ['x..x..x.x.x.....'], warSnare: ['....x.......x..o'], warHat: ['xoxoxoxoxoxoxoxo'], arp: [0, 1, 2, 1] }
      : { kick: ['x..x..x.x..x..x.'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], click: ['x.x.....x.x.....'], warKick: ['x...x...x...x...'], warSnare: ['....x.......x..o'], warHat: ['xxxxxxxxxxxxxxxx'], arp: [0, 1, 2, 3] };
  return { chords: chords.map(c => c.tri), bass: chords.map(bass), lead: chords.map(lead), ...drums };
}

// Acordes por tonalidad: [triada, raíz grave, quinta grave, melodía grave, melodía aguda].
const Em: Chord = { tri: 'E3 G3 B3', root: 'E1', fifth: 'B1', lead: ['B4', 'E5', 'G5'], hi: ['E5', 'G5', 'B5'] };
const C: Chord = { tri: 'C3 E3 G3', root: 'C1', fifth: 'G1', lead: ['G4', 'C5', 'E5'], hi: ['C5', 'E5', 'G5'] };
const D: Chord = { tri: 'D3 F#3 A3', root: 'D1', fifth: 'A1', lead: ['A4', 'D5', 'F#5'], hi: ['D5', 'F#5', 'A5'] };
const B: Chord = { tri: 'B2 D#3 F#3', root: 'B1', fifth: 'F#1', lead: ['F#4', 'B4', 'D#5'], hi: ['B4', 'D#5', 'F#5'] };
const Gm: Chord = { tri: 'G2 Bb2 D3', root: 'G1', fifth: 'D2', lead: ['D5', 'G5', 'Bb5'], hi: ['G4', 'Bb4', 'D5'] };
const Eb: Chord = { tri: 'Eb3 G3 Bb3', root: 'Eb1', fifth: 'Bb1', lead: ['Bb4', 'Eb5', 'G5'], hi: ['G4', 'Bb4', 'Eb5'] };
const F: Chord = { tri: 'F3 A3 C4', root: 'F1', fifth: 'C2', lead: ['C5', 'F5', 'A5'], hi: ['A4', 'C5', 'F5'] };
const Bb: Chord = { tri: 'Bb2 D3 F3', root: 'Bb1', fifth: 'F2', lead: ['F4', 'Bb4', 'D5'], hi: ['D5', 'F5', 'Bb5'] };
const Dm: Chord = { tri: 'D3 F3 A3', root: 'D1', fifth: 'A1', lead: ['A4', 'D5', 'F5'], hi: ['F5', 'A5', 'D6'] };
const A: Chord = { tri: 'A2 C#3 E3', root: 'A1', fifth: 'E2', lead: ['E5', 'A5', 'C#6'], hi: ['A4', 'C#5', 'E5'] };
const Gx: Chord = { tri: 'G3 Bb3 D4', root: 'G1', fifth: 'D2', lead: ['D5', 'G5', 'Bb5'], hi: ['Bb4', 'D5', 'G5'] };
const Csm: Chord = { tri: 'C#3 E3 G#3', root: 'C#2', fifth: 'G#1', lead: ['G#4', 'C#5', 'E5'], hi: ['E5', 'G#5', 'C#6'] };
const Fsm: Chord = { tri: 'F#3 A3 C#4', root: 'F#1', fifth: 'C#2', lead: ['C#5', 'F#5', 'A5'], hi: ['A4', 'C#5', 'F#5'] };
const Gs: Chord = { tri: 'G#3 B3 D#4', root: 'G#1', fifth: 'D#2', lead: ['D#5', 'G#5', 'B5'], hi: ['B4', 'D#5', 'G#5'] };

/** Piso 1, «Sala de cámaras»: monitores verdosos y un zumbido. En mi menor, con notas largas. */
const CAMARAS: Song = {
  bpm: 96,
  order: ['vigilia', 'barrido', 'vigilia', 'barrido'],
  tone: { lead: 'triangle', leadVol: 0.09, leadCut: 2100, bassVol: 0.85, pad: 1.1, echo: 1.3 },
  parts: { vigilia: part([Em, Em, C, D], 'calma'), barrido: part([Em, C, D, B], 'tenso') },
};

/** Piso 2, «Planta de impresoras»: mecánica, con atascos. En sol menor. */
const IMPRESORAS: Song = {
  bpm: 114,
  order: ['cola', 'atasco', 'cola', 'atasco', 'cola', 'atasco'],
  tone: { leadVol: 0.07, leadCut: 2400, bass: 'square', bassVol: 0.45, pad: 0.9, echo: 0.8 },
  parts: { cola: part([Gm, Gm, Eb, F], 'calma'), atasco: part([Gm, Eb, F, Gm], 'marcha') },
};

/** Piso 3, «Armario de domótica»: luces que se encienden solas. En fa mayor con un giro menor. */
const DOMOTICA: Song = {
  bpm: 104,
  order: ['hogar', 'rutina', 'hogar', 'rutina', 'hogar', 'rutina'],
  tone: { lead: 'triangle', leadVol: 0.09, leadCut: 2300, bassVol: 0.8, pad: 1.2, echo: 1.2 },
  parts: { hogar: part([F, F, Bb, C], 'calma'), rutina: part([F, Dm, Bb, C], 'tenso') },
};

/** Piso 4, «Tejado de antenas»: viento y señal. En re menor, más deprisa. */
const ANTENAS: Song = {
  bpm: 126,
  order: ['senal', 'ruido', 'senal', 'ruido', 'senal', 'ruido'],
  tone: { leadVol: 0.07, leadCut: 2500, bass: 'square', bassVol: 0.5, pad: 0.9, echo: 0.9 },
  parts: { senal: part([Dm, Dm, Gx, A], 'tenso'), ruido: part([Dm, Gx, A, Dm], 'marcha') },
};

/** El Firmware: se actualiza a sí mismo mientras lo peleas. En do sostenido menor. */
const FIRMWARE: Song = {
  bpm: 140,
  order: ['arranque', 'sobrecarga', 'arranque', 'actualizacion', 'sobrecarga', 'actualizacion'],
  tone: { leadVol: 0.08, leadCut: 2600, bass: 'square', bassVol: 0.55, pad: 1, echo: 1.1 },
  parts: {
    arranque: part([Csm, Csm, A, Gs], 'marcha'),
    sobrecarga: part([Csm, Fsm, Gs, Csm], 'tenso'),
    actualizacion: part([Fsm, Gs, Csm, Gs], 'marcha'),
  },
};

export const BORDE = { floors: [CAMARAS, IMPRESORAS, DOMOTICA, ANTENAS], boss: FIRMWARE };
