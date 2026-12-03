/**
 * Genera una muestra de una canción sin altavoces: la pinta Chrome en un OfflineAudioContext y sale un WAV.
 * npm run music -- salida.wav [segundos] [combate-desde] [combate-hasta] [tema]
 * Temas: menu, classic, floor1 a floor4, boss, cloud1 a cloud4 (acto 2), cloudboss, win y lose.
 */
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { launch } from './browser/lib';

const [out = 'muestra.wav', seconds = '60', from = '0', to = '0', name = 'floor1'] = process.argv.slice(2);
const bundle = await build({
  stdin: { contents: "export { createPlayer } from './src/ui/music'; export { MUSIC } from './src/themes/sysadmin/music';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'iife', globalName: 'music',
});
const browser = await launch();
const page = await browser.newPage();
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const result = await page.evaluate(`(async () => {
  const rate = 44100, ctx = new OfflineAudioContext(1, rate * ${Number(seconds)}, rate), master = ctx.createGain();
  master.gain.value = 0.6; master.connect(ctx.destination);
  const name = '${name}', M = music.MUSIC, n = /^floor([1-4])$/.exec(name), c = /^cloud([1-4])$/.exec(name);
  const song = n ? M.floors[n[1] - 1] : c ? M.acts[2].floors[c[1] - 1] : name === 'cloudboss' ? M.acts[2].boss : M[name];
  const player = music.createPlayer(ctx, master, song, { loop: name !== 'win' && name !== 'lose' });
  if (${Number(to)} > 0) { player.setCombat(true, ${Number(from)}); player.setCombat(false, ${Number(to)}); }
  player.schedule(${Number(seconds)});
  const data = (await ctx.startRendering()).getChannelData(0), pcm = new Int16Array(data.length);
  let peak = 0;
  for (let i = 0; i < data.length; i++) { peak = Math.max(peak, Math.abs(data[i])); pcm[i] = Math.max(-1, Math.min(1, data[i])) * 32767; }
  const bytes = new Uint8Array(pcm.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { peak, base64: btoa(text) };
})()`) as { peak: number; base64: string };
await browser.close();
const pcm = Buffer.from(result.base64, 'base64'), head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(44100, 24); head.writeUInt32LE(88200, 28);
head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
writeFileSync(out, Buffer.concat([head, pcm]));
console.log(`${out}: ${seconds} s, pico ${result.peak.toFixed(2)}`);
