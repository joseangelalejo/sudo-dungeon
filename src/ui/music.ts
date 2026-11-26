/**
 * Toca las canciones de la ambientación con WebAudio. Sirve igual en directo y sobre un
 * OfflineAudioContext (así se genera la muestra y se comprueban los niveles sin altavoces).
 */
import type { Part, Song } from '../themes/active';

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** «A4» es 69, como en MIDI. */
export function midi(name: string): number {
  const m = /^([A-G])(#|b?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Nota no válida: ${name}`);
  return 12 * (Number(m[3]) + 1) + SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

export const STEPS = 16;
export interface Note { note: number; steps: number }
/** Una línea de notas, convertida en lo que empieza en cada paso. */
export function readLine(line: string): (Note | undefined)[] {
  const tokens = line.split(/\s+/).filter(t => t && t !== '|');
  if (tokens.length !== STEPS) throw new Error(`Un compás son ${STEPS} pasos y aquí hay ${tokens.length}: ${line}`);
  const out: (Note | undefined)[] = new Array(STEPS);
  let last: Note | undefined;
  tokens.forEach((t, i) => {
    if (t === '-') { if (last) last.steps++; return; }
    last = t === '.' ? undefined : { note: midi(t), steps: 1 };
    out[i] = last;
  });
  return out;
}

interface Bar {
  chord: number[]; arp?: number[];
  notes: Partial<Record<'bass' | 'lead' | 'warBass', (Note | undefined)[]>>;
  hits: Partial<Record<'kick' | 'snare' | 'hat' | 'click' | 'warKick' | 'warSnare' | 'warHat', string>>;
}
/** La canción entera, compás a compás. Falla si algo está mal escrito. */
export function bars(song: Song): Bar[] {
  return song.order.flatMap(name => {
    const part: Part | undefined = song.parts[name];
    if (!part) throw new Error(`No existe la parte «${name}»`);
    return part.chords.map((chord, i) => {
      const bar: Bar = { chord: chord.split(/\s+/).map(midi), arp: part.arp, notes: {}, hits: {} };
      for (const k of ['bass', 'lead', 'warBass'] as const) if (part[k]) bar.notes[k] = readLine(part[k]![i % part[k]!.length]);
      for (const k of ['kick', 'snare', 'hat', 'click', 'warKick', 'warSnare', 'warHat'] as const) {
        const line = part[k]?.[i % part[k]!.length].replace(/[\s|]/g, '');
        if (line === undefined) continue;
        if (line.length !== STEPS) throw new Error(`Percusión de ${line.length} pasos en «${name}»: ${line}`);
        bar.hits[k] = line;
      }
      return bar;
    });
  });
}
export const stepSeconds = (song: Song) => 60 / song.bpm / 4;
export const songSeconds = (song: Song) => bars(song).length * STEPS * stepSeconds(song);

export function createPlayer(ctx: BaseAudioContext, out: AudioNode, song: Song, { loop = true } = {}) {
  const all = bars(song), base = stepSeconds(song);
  const tone = { lead: 'square' as OscillatorType, leadVol: 0.062, leadCut: 2600, bass: 'triangle' as OscillatorType, bassVol: 1, pad: 1, echo: 1, wow: 0, ...song.tone };
  let step = base;
  const main = ctx.createGain(), calm = ctx.createGain(), war = ctx.createGain();
  calm.connect(main); war.connect(main); main.connect(out);
  war.gain.value = 0;
  // Eco de la melodía, a corchea con puntillo.
  const echo = ctx.createDelay(1), feedback = ctx.createGain(), dull = ctx.createBiquadFilter(), wet = ctx.createGain();
  echo.delayTime.value = step * 3; feedback.gain.value = 0.34; dull.type = 'lowpass'; dull.frequency.value = 1700; wet.gain.value = 0.3 * tone.echo;
  echo.connect(dull); dull.connect(feedback).connect(echo); dull.connect(wet).connect(main);

  let noise: AudioBuffer | null = null;
  const hiss = () => {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    // Ruido con semilla fija: la muestra sale igual cada vez.
    let seed = 1;
    for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 2147483647) * 2 - 1; }
    return noise;
  };

  function voice(type: OscillatorType, freq: number, at: number, dur: number, vol: number, to: AudioNode,
    { attack = 0.008, release = 0.05, hold = 0.7, cut = 0, detune = 0, vibrato = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = at + Math.max(dur, attack + 0.02);
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.linearRampToValueAtTime(vol * hold, end); g.gain.linearRampToValueAtTime(0, end + release);
    let head: AudioNode = o;
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; head = o.connect(f); }
    head.connect(g).connect(to);
    if (vibrato && dur > 0.35) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 5.5; depth.gain.setValueAtTime(0, at); depth.gain.linearRampToValueAtTime(vibrato, at + 0.35);
      lfo.connect(depth).connect(o.detune); lfo.start(at); lfo.stop(end + release);
    }
    o.start(at); o.stop(end + release + 0.02);
  }
  function burst(at: number, dur: number, freq: number, vol: number, type: BiquadFilterType, to: AudioNode, q = 1) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = hiss(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(f).connect(g).connect(to);
    // El trozo de ruido depende del instante, para que dos golpes seguidos no suenen calcados.
    src.start(at, (at * 7.31) % 0.5); src.stop(at + dur);
  }
  function thump(at: number, from: number, to: number, dur: number, vol: number, bus: AudioNode) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.7);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    o.connect(g).connect(bus); o.start(at); o.stop(at + dur);
  }
  const loud = (c: string | undefined) => (c === 'x' ? 1 : c === 'o' ? 0.45 : 0);
  const kick = (at: number, v: number, bus: AudioNode) => v && thump(at, 140, 44, 0.16, 0.42 * v, bus);
  const snare = (at: number, v: number, bus: AudioNode) => { if (v) { burst(at, 0.13, 1900, 0.2 * v, 'bandpass', bus, 0.8); thump(at, 230, 150, 0.08, 0.12 * v, bus); } };
  const hat = (at: number, v: number, bus: AudioNode) => v && burst(at, 0.035, 7600, 0.085 * v, 'highpass', bus);

  function play(index: number, at: number) {
    const bar = all[Math.floor(index / STEPS) % all.length], i = index % STEPS;
    // Colchón: el acorde entero, suave, una vez por compás.
    if (i === 0) for (const n of bar.chord) for (const detune of [-7, 7])
      voice('sawtooth', hz(n), at, step * 15, 0.0125 * tone.pad, calm, { attack: 0.25, release: 0.3, hold: 0.8, cut: 850, detune, vibrato: tone.wow });
    const b = bar.notes.bass?.[i];
    if (b) {
      const dur = step * (b.steps - 0.15);
      voice(tone.bass, hz(b.note), at, dur, 0.24 * tone.bassVol, calm, { hold: 0.55, cut: tone.bass === 'sawtooth' ? 500 : 0 });
      // Un filo de onda cuadrada para que el bajo se oiga también en un móvil.
      voice('square', hz(b.note + 12), at, dur, 0.035, calm, { hold: 0.3, cut: 700 });
    }
    const w = bar.notes.warBass?.[i];
    if (w) voice('sawtooth', hz(w.note + 12), at, step * (w.steps - 0.2), 0.085, war, { hold: 0.4, cut: 600 });
    const l = bar.notes.lead?.[i];
    if (l) {
      const dur = step * (l.steps - 0.1);
      for (const to of [calm, echo]) voice(tone.lead, hz(l.note), at, dur, tone.leadVol, to, { attack: 0.012, hold: 0.6, cut: tone.leadCut, vibrato: 11 });
    }
    kick(at, loud(bar.hits.kick?.[i]), calm); snare(at, loud(bar.hits.snare?.[i]), calm); hat(at, loud(bar.hits.hat?.[i]), calm);
    kick(at, loud(bar.hits.warKick?.[i]), war); snare(at, loud(bar.hits.warSnare?.[i]), war); hat(at, loud(bar.hits.warHat?.[i]), war);
    const c = loud(bar.hits.click?.[i]);
    if (c) burst(at, 0.016, 3400, 0.13 * c, 'bandpass', calm, 6);
    // Arpegio de combate, en semicorcheas, una octava por encima del acorde.
    if (bar.arp) {
      const k = bar.arp[i % bar.arp.length], n = bar.chord[k % bar.chord.length] + 12 * (1 + Math.floor(k / bar.chord.length));
      voice('square', hz(n), at, step * 0.55, 0.026, war, { hold: 0.2, cut: 3200 });
    }
  }

  let next = 0, nextAt: number | null = null;
  return {
    /** Deja programado todo lo que empieza antes de `until` (en el reloj del contexto). */
    schedule(until: number) {
      if (nextAt === null || nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
      while (nextAt < until && (loop || next < all.length * STEPS)) { play(next++, nextAt); nextAt += step; }
    },
    /** Acelera el paso sin cambiar de tema (última fase del jefe, último piso de la clásica). */
    setSpeed(faster: number) {
      if (step === base / faster) return;
      step = base / faster; echo.delayTime.setTargetAtTime(step * 3, ctx.currentTime, 0.1);
    },
    /** Entra o sale la capa de combate: rápido al entrar y despacio al salir. */
    setCombat(on: boolean, at = ctx.currentTime) { war.gain.setTargetAtTime(on ? 1 : 0, at, on ? 0.12 : 0.9); },
    stop(fade = 0.4) {
      main.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
      setTimeout(() => { for (const node of [main, echo, dull, feedback, wet]) node.disconnect(); }, fade * 1000 + 200);
    },
  };
}
