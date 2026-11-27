/** Todo el audio se sintetiza con WebAudio: sin archivos ni licencias de terceros. */
import type { GameEvent } from '../engine/types';
import type { Song } from '../themes/active';
import { createPlayer } from './music';
let ctx: AudioContext | null = null, master: GainNode, effects: GainNode, backing: GainNode, timer: number | undefined;
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* sin almacenamiento */ } };
let muted = read('sd-muted') === '1';
export type Channel = 'music' | 'sfx';
/** Volumen elegido, de 0 a 1. 1 es la mezcla de fábrica. */
const level = (channel: Channel) => { const v = Number(read(`sd-vol-${channel}`) ?? 1); return v >= 0 && v <= 1 ? v : 1; };
const volume: Record<Channel, number> = { music: level('music'), sfx: level('sfx') };
/** La música de fábrica queda por debajo de los efectos: los avisos de ataque tienen que oírse siempre. */
const MUSIC_MIX = 0.45;

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.2, at = 0, slideTo?: number) {
  if (!ctx) return;
  const t = at || ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(effects); o.start(t); o.stop(t + dur);
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

type Player = ReturnType<typeof createPlayer>;
let playing: { song: Song; player: Player } | null = null;
let wanted: { song: Song; speed: number; loop: boolean; at: number } | null = null;
let combat = false;
/** Pone en marcha lo que se haya pedido. Antes del primer gesto del usuario solo queda apuntado. */
function sync() {
  if (!ctx || !wanted) return;
  if (playing?.song !== wanted.song) {
    if (ctx.currentTime < wanted.at) return;
    const player = createPlayer(ctx, backing, wanted.song, { loop: wanted.loop });
    if (combat) player.setCombat(true);
    playing = { song: wanted.song, player };
  }
  playing.player.setSpeed(wanted.speed);
  playing.player.schedule(ctx.currentTime + 0.3);
}
function silence() { playing?.player.stop(0.6); playing = null; }
/** Cambia de tema; si ya está sonando, sigue por donde iba. `speed` lo acelera (última fase del jefe). */
export function setSong(song: Song, speed = 1) {
  if (playing && playing.song !== song) silence();
  if (wanted?.song !== song) combat = false;
  wanted = { song, speed, loop: true, at: 0 };
  sync();
}
/** Un remate que suena una sola vez, dejando antes sitio al sonido de lo que acaba de pasar. */
export function jingle(song: Song, delay: number) {
  silence(); combat = false;
  wanted = { song, speed: 1, loop: false, at: (ctx?.currentTime ?? 0) + delay };
}
/** La capa de combate del tema que suena. */
export function setCombat(on: boolean) {
  if (on === combat) return;
  combat = on; playing?.player.setCombat(on);
}

let hiss: AudioBuffer | null = null;
/** Ruido filtrado: golpes, latigazos y soplidos. */
function noiseHit(dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass', slideTo?: number, at = 0) {
  if (!ctx) return;
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = at || ctx.currentTime, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; filter.type = type; filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(freq, t);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(effects); src.start(t, Math.random() * 0.5); src.stop(t + dur);
}
/** Los navegadores solo dejan sonar tras un gesto del usuario. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
    effects = ctx.createGain(); effects.gain.value = volume.sfx; effects.connect(master);
    backing = ctx.createGain(); backing.gain.value = MUSIC_MIX * volume.music; backing.connect(master);
    timer ??= window.setInterval(sync, 100);
    sync();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  keep('sd-muted', muted ? '1' : '0');
  if (ctx) master.gain.value = muted ? 0 : 0.6;
}
export const getVolume = (channel: Channel) => volume[channel];
export function setVolume(channel: Channel, value: number) {
  volume[channel] = Math.max(0, Math.min(1, value));
  keep(`sd-vol-${channel}`, String(volume[channel]));
  if (ctx) (channel === 'music' ? backing : effects).gain.value = (channel === 'music' ? MUSIC_MIX : 1) * volume[channel];
}
const arp = (notes: number[], gap: number, type: OscillatorType = 'square') =>
  ctx && notes.forEach((n, i) => tone(hz(n), gap * 1.8, type, 0.18, ctx!.currentTime + i * gap));
/** Cada suceso tiene su propio sonido, para distinguirlos sin mirar. */
const SOUNDS: Record<GameEvent, () => void> = {
  shoot: () => tone(780, 0.07, 'square', 0.07, 0, 320),
  spread: () => { noiseHit(0.1, 2600, 0.22, 'bandpass', 900); tone(520, 0.09, 'square', 0.1, 0, 180); },
  swing: () => { noiseHit(0.1, 900, 0.16, 'bandpass', 2400); tone(320, 0.06, 'triangle', 0.07, 0, 140); },
  whip: () => { noiseHit(0.13, 600, 0.26, 'bandpass', 5200); tone(1500, 0.05, 'square', 0.05, ctx!.currentTime + 0.08, 700); },
  heavy: () => noiseHit(0.2, 260, 0.38, 'lowpass', 900),
  blast: () => { noiseHit(0.26, 700, 0.42, 'lowpass', 90); tone(120, 0.24, 'sine', 0.4, 0, 38); },
  hit: () => { noiseHit(0.05, 1800, 0.22); tone(240, 0.09, 'square', 0.15, 0, 90); },
  kill: () => { noiseHit(0.16, 1200, 0.2, 'bandpass', 200); tone(500, 0.18, 'square', 0.14, 0, 60); },
  hurt: () => { noiseHit(0.14, 500, 0.3, 'lowpass'); tone(160, 0.2, 'sawtooth', 0.24, 0, 50); },
  dodge: () => noiseHit(0.17, 1400, 0.2, 'bandpass', 380),
  evade: () => arp([88, 95], 0.045, 'sine'),
  // Aviso de ataque enemigo: dos pitidos agudos y cortos.
  warn: () => { const t = ctx!.currentTime; tone(1180, 0.035, 'square', 0.11, t); tone(1180, 0.035, 'square', 0.11, t + 0.065); },
  bite: () => { noiseHit(0.07, 3200, 0.14, 'highpass'); tone(190, 0.06, 'square', 0.1, 0, 110); },
  quake: () => { noiseHit(0.3, 300, 0.32, 'lowpass', 70); tone(80, 0.28, 'triangle', 0.3, 0, 32); },
  lunge: () => { noiseHit(0.22, 300, 0.2, 'bandpass', 1500); tone(110, 0.2, 'sawtooth', 0.1, 0, 260); },
  pickup: () => arp([76, 83], 0.06),
  use: () => arp([64, 71, 76], 0.07, 'triangle'),
  skill: () => tone(200, 0.25, 'sawtooth', 0.16, 0, 900),
  stairs: () => arp([60, 55, 52, 48], 0.1),
  levelup: () => arp([60, 64, 67, 72], 0.08),
  win: () => arp([60, 64, 67, 72, 67, 72, 76, 79], 0.13),
  death: () => { tone(300, 0.9, 'sawtooth', 0.3, 0, 30); arp([57, 56, 55, 45], 0.22); },
  deny: () => tone(90, 0.08, 'square', 0.12),
  // Descarga que salta: chasquido eléctrico.
  chain: () => { noiseHit(0.1, 5200, 0.2, 'highpass'); tone(1600, 0.09, 'sawtooth', 0.08, 0, 420); },
  burst: () => { noiseHit(0.22, 900, 0.34, 'lowpass', 140); tone(190, 0.2, 'triangle', 0.24, 0, 55); },
  chest: () => { noiseHit(0.09, 700, 0.22, 'bandpass', 1500); arp([67, 74, 79, 86], 0.055); },
  equip: () => { noiseHit(0.05, 2400, 0.2); arp([57, 69], 0.05, 'triangle'); },
  patch: () => arp([64, 68, 71, 76, 80, 83], 0.05, 'triangle'),
  buy: () => arp([83, 88, 91], 0.05),
  sell: () => arp([88, 83, 76], 0.05),
  // Disparo que se quema en el cortafuegos, y alguien que se tuesta en él.
  block: () => { noiseHit(0.12, 3800, 0.2, 'bandpass', 900); tone(620, 0.07, 'triangle', 0.12, 0, 240); },
  burn: () => noiseHit(0.16, 2200, 0.16, 'bandpass', 600),
  // Cinta rebobinando: notas que suben deprisa.
  // Élite que aparece: tres notas graves y tensas.
  elite: () => arp([45, 46, 52], 0.11, 'sawtooth'),
  // Golpe contra el escudo (metálico) y escudo que se rompe (cristal).
  guard: () => { tone(1320, 0.06, 'triangle', 0.14, 0, 990); noiseHit(0.05, 4200, 0.12, 'highpass'); },
  shatter: () => { noiseHit(0.3, 6000, 0.26, 'highpass', 1800); arp([93, 88, 81], 0.04, 'triangle'); },
  split: () => { tone(220, 0.14, 'sine', 0.26, 0, 660); tone(180, 0.16, 'sine', 0.2, ctx!.currentTime + 0.08, 540); },
  rewind: () => { arp([52, 59, 64, 71, 76], 0.035, 'sawtooth'); noiseHit(0.22, 500, 0.12, 'bandpass', 4200); },
  // Acto 1: algo que se desploma, y que vuelve a levantarse.
  down: () => { noiseHit(0.2, 420, 0.24, 'lowpass', 100); tone(220, 0.3, 'triangle', 0.14, 0, 70); },
  revive: () => { tone(70, 0.4, 'sawtooth', 0.18, 0, 240); arp([40, 43, 46], 0.08, 'triangle'); },
  // Carrete que sale girando y que golpea el suelo.
  lob: () => { noiseHit(0.26, 500, 0.18, 'bandpass', 2600); tone(300, 0.22, 'triangle', 0.08, 0, 620); },
  land: () => { noiseHit(0.18, 1100, 0.3, 'lowpass', 120); tone(150, 0.12, 'square', 0.12, 0, 60); },
  grow: () => { tone(130, 0.26, 'sine', 0.28, 0, 390); tone(196, 0.2, 'sine', 0.14, ctx!.currentTime + 0.08, 520); },
  // Descarga del cable y cable que se suelta.
  zap: () => { noiseHit(0.22, 6200, 0.18, 'highpass'); tone(92, 0.26, 'sawtooth', 0.14, 0, 110); },
  unlink: () => { noiseHit(0.08, 3000, 0.22, 'bandpass', 700); tone(880, 0.16, 'square', 0.09, 0, 1760); },
  // El jefe del acto: cambio de fase, con un pitido de placa base.
  phase: () => { const t = ctx!.currentTime; tone(988, 0.12, 'square', 0.16, t); tone(988, 0.12, 'square', 0.16, t + 0.2); tone(740, 0.4, 'square', 0.16, t + 0.4); noiseHit(0.7, 200, 0.2, 'lowpass', 1400); },
  // Bandeja que sale disparada.
  tray: () => { tone(160, 0.2, 'sawtooth', 0.16, 0, 620); noiseHit(0.24, 900, 0.24, 'bandpass', 3400); },
  // Impresora matricial: una ristra de agujazos.
  print: () => { const t = ctx!.currentTime; for (let i = 0; i < 7; i++) tone(i % 2 ? 1750 : 2100, 0.022, 'square', 0.07, t + i * 0.028); },
  lash: () => { noiseHit(0.18, 500, 0.34, 'bandpass', 6000); tone(110, 0.18, 'square', 0.16, 0, 55); },
  // Corriente que se prepara bajo el suelo, y que salta.
  strips: () => { tone(55, 0.85, 'sawtooth', 0.13, 0, 220); noiseHit(0.8, 3000, 0.06, 'highpass'); },
  surge: () => { noiseHit(0.3, 5200, 0.26, 'highpass'); tone(100, 0.36, 'sawtooth', 0.2, 0, 96); },
  // Ranuras que se abren para soltar procesos.
  slots: () => { noiseHit(0.1, 1500, 0.2); arp([48, 43, 36], 0.09, 'triangle'); },
  hang: () => { tone(220, 0.7, 'square', 0.12, 0, 218); arp([52, 46, 40], 0.14, 'triangle'); },
  ring: () => { tone(900, 0.5, 'sine', 0.22, 0, 120); noiseHit(0.5, 2400, 0.14, 'bandpass', 300); },
  // Persiana de rack: las láminas bajan traqueteando y rematan con un golpe y el pestillo.
  seal: () => { const t = ctx!.currentTime; for (let i = 0; i < 8; i++) noiseHit(0.035, 2600 - i * 220, 0.16, 'bandpass', undefined, t + i * 0.05); tone(95, 0.22, 'square', 0.22, t + 0.42, 45); noiseHit(0.2, 420, 0.34, 'lowpass', 90, t + 0.42); tone(1250, 0.04, 'square', 0.12, t + 0.62); },
  // El busca de guardia: dos pitidos que se alternan, tres veces.
  incident: () => { const t = ctx!.currentTime + 0.45; for (let i = 0; i < 6; i++) tone(i % 2 ? 740 : 988, 0.09, 'square', 0.1, t + i * 0.11); },
  // La persiana sube y suena el aviso de resuelto.
  resolved: () => { const t = ctx!.currentTime; for (let i = 0; i < 6; i++) noiseHit(0.03, 1100 + i * 260, 0.13, 'bandpass', undefined, t + i * 0.05); arp([67, 71, 74, 79], 0.08, 'triangle'); },
  // Café cayendo en la taza.
  rest: () => { noiseHit(0.55, 700, 0.17, 'bandpass', 2400); tone(330, 0.3, 'sine', 0.12, ctx!.currentTime + 0.55, 660); },
  // Tecleo rápido y la señal de que ha salido bien…
  hack: () => { const t = ctx!.currentTime; for (let i = 0; i < 7; i++) noiseHit(0.018, 3200 - (i % 3) * 500, 0.12, 'bandpass', undefined, t + i * 0.055); tone(660, 0.1, 'square', 0.09, t + 0.46); tone(990, 0.16, 'square', 0.09, t + 0.56); },
  // …o de que no.
  hackbad: () => { const t = ctx!.currentTime; for (let i = 0; i < 7; i++) noiseHit(0.018, 3200 - (i % 3) * 500, 0.12, 'bandpass', undefined, t + i * 0.055); tone(220, 0.18, 'sawtooth', 0.14, t + 0.46, 180); tone(147, 0.34, 'sawtooth', 0.14, t + 0.66, 90); },
  // Se apaga por partes: ventiladores que paran y un último clic.
  shutdown: () => { const t = ctx!.currentTime; noiseHit(1.6, 900, 0.3, 'lowpass', 60); tone(240, 1.6, 'sawtooth', 0.16, t, 28); tone(1400, 0.05, 'square', 0.14, t + 1.75); },
};
const lastPlayed = new Map<GameEvent, number>();
export function sfx(e: GameEvent) {
  if (!ctx) return;
  // Varios iguales a la vez solo hacen ruido: uno cada 50 ms como mucho.
  const now = ctx.currentTime;
  if (now - (lastPlayed.get(e) ?? -1) < 0.05) return;
  lastPlayed.set(e, now);
  SOUNDS[e]();
}
/** Pruebas: permite pintar un sonido en un contexto sin altavoces y comprobar que suena. */
export function renderSound(offline: OfflineAudioContext, e: GameEvent) {
  const saved = { ctx, effects, hiss };
  ctx = offline as unknown as AudioContext; effects = ctx.createGain(); effects.connect(ctx.destination); hiss = null;
  SOUNDS[e]();
  ({ ctx, effects, hiss } = saved);
}
export const EVENTS = Object.keys(SOUNDS) as GameEvent[];
