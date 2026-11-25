/** Todo el audio se sintetiza con WebAudio: sin archivos ni licencias de terceros. */
import type { GameEvent } from '../engine/types';
let ctx: AudioContext | null = null, master: GainNode, timer: number | undefined, step = 0, nextAt = 0, tense = false;
let muted = (() => { try { return localStorage.getItem('sd-muted') === '1'; } catch { return false; } })();

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.2, at = 0, slideTo?: number) {
  if (!ctx) return;
  const t = at || ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const BASS = [45, 45, 57, 45, 48, 48, 60, 48, 41, 41, 53, 41, 43, 43, 55, 43];
const LEAD = [69, 0, 72, 0, 76, 0, 72, 0, 0, 74, 0, 72, 0, 69, 0, 0, 65, 0, 69, 0, 72, 0, 69, 0, 67, 0, 71, 0, 74, 0, 76, 0];

function schedule() {
  if (!ctx) return;
  const beat = tense ? 0.13 : 0.18;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.3) {
    tone(hz(BASS[step % BASS.length]), beat * 0.9, 'triangle', 0.16, nextAt);
    const n = LEAD[step % LEAD.length];
    if (n) tone(hz(n - (tense ? 1 : 0)), beat * 1.4, 'square', 0.035, nextAt);
    nextAt += beat; step++;
  }
}
/** Los navegadores solo dejan sonar tras un gesto del usuario. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
    timer ??= window.setInterval(schedule, 100);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('sd-muted', muted ? '1' : '0'); } catch { /* sin almacenamiento */ }
  if (ctx) master.gain.value = muted ? 0 : 0.6;
}
export const setTense = (v: boolean) => { tense = v; };
const arp = (notes: number[], gap: number, type: OscillatorType = 'square') =>
  ctx && notes.forEach((n, i) => tone(hz(n), gap * 1.8, type, 0.18, ctx!.currentTime + i * gap));
export function sfx(e: GameEvent) {
  if (e === 'shoot') tone(780, 0.07, 'square', 0.07, 0, 320);
  else if (e === 'swing') tone(320, 0.06, 'triangle', 0.1, 0, 140);
  else if (e === 'hit') tone(240, 0.09, 'square', 0.2, 0, 90);
  else if (e === 'hurt') tone(160, 0.18, 'sawtooth', 0.22, 0, 50);
  else if (e === 'kill') tone(500, 0.16, 'square', 0.15, 0, 60);
  else if (e === 'pickup') arp([76, 83], 0.06);
  else if (e === 'use') arp([64, 71, 76], 0.07, 'triangle');
  else if (e === 'skill') tone(200, 0.25, 'sawtooth', 0.16, 0, 900);
  else if (e === 'stairs') arp([60, 55, 52, 48], 0.1);
  else if (e === 'levelup') arp([60, 64, 67, 72], 0.08);
  else if (e === 'win') arp([60, 64, 67, 72, 67, 72, 76, 79], 0.13);
  else if (e === 'death') { tone(300, 0.9, 'sawtooth', 0.3, 0, 30); arp([57, 56, 55, 45], 0.22); }
  else if (e === 'deny') tone(90, 0.08, 'square', 0.12);
}
