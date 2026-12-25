/**
 * Acto 5, «Shadow IT». Se desbloquea al vencer a El Firmware; `VITE_ACT5=0` lo apaga.
 * Diseño en el proyecto (claude/diseno_acto5.md). Parte 1: pisos, ambientes y enemigos. El jefe, El Cuñado, es
 * por ahora un jefe corriente; la Cobertura y su combate propio llegan en las partes siguientes.
 */
import type { ActDef } from '../../engine/types';

export const ACT5: ActDef = {
  id: 5, bossId: 'cunado', eventFoes: { script: 'aspirador', usb: 'tablet', secret: 'altavoz' },
  name: 'Shadow IT', enter: '▶ Ir a la casa de las antenas', locked: 'El acto 5 se abre al vencer a El Firmware.',
  startPatches: 2, bossShards: 28,
  winReport: r => `Cae El Cuñado. Antes de irse, deja un consejo:\n\n  «has probado a apagarlo y encenderlo?»\n\n  clase:    ${r.className}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}\n\nEn el trastero, un NAS sigue haciendo una copia de algo. Lleva fecha de las 3:00.`,
  floors: [
    { id: 'salon', name: 'Salón con WiFi',
      line: 'La contraseña del WiFi está en un imán de la nevera. Desde 2014.',
      again: 'La tele sigue pidiendo actualizarse.', note: 'WiFi: MOVISTAR_PLUS_DEF_FINAL_2',
      forks: [[['stash', 'coffee']], [['stash', 'event']], [['coffee', 'event']]],
      signature: { id: 'repetidor', count: 3 }, pool: ['bug', 'camara', 'repetidor', 'router', 'aspirador'], elites: [0, 1], shop: false, shards: 0 },
    { id: 'teletrabajo', name: 'Cuarto del teletrabajo',
      line: 'El portátil de la empresa comparte enchufe con una freidora de aire.',
      again: 'La reunión sigue abierta con el micro encendido.', note: 'Estoy en llamada (no lo está)',
      forks: [
        [['stash', 'coffee'], ['shop', 'event']], [['event', 'incident'], ['shop', 'coffee']],
        [['shop', 'event'], ['stash', 'incident']], [['stash', 'coffee'], ['shop', 'incident']],
      ],
      signature: { id: 'altavoz', count: 3 }, pool: ['camara', 'repetidor', 'altavoz', 'tablet', 'impresora', 'phishing'], elites: [1, 1], shop: true, shards: 5 },
    { id: 'trastero', name: 'Trastero con NAS',
      line: 'Entre la bici estática y los adornos de Navidad hay un servidor. Nadie sabe de quién.',
      again: 'El NAS sigue haciendo ruido de avión.', note: 'FOTOS BODA (no tocar)',
      forks: [
        [['stash', 'incident'], ['shop', 'coffee']], [['event', 'coffee'], ['shop', 'incident']],
        [['stash', 'event'], ['shop', 'coffee']], [['incident', 'event'], ['shop', 'stash']],
      ],
      signature: { id: 'aspirador', count: 3 }, pool: ['repetidor', 'altavoz', 'aspirador', 'tablet', 'tape', 'miner', 'leak'], elites: [1, 2], shop: true, shards: 6, lanes: { count: 2, flip: 0 } },
    { id: 'cuadro', name: 'Cuadro eléctrico',
      line: 'Regletas enchufadas a regletas. Alguien ha dicho «yo de esto entiendo».',
      again: 'Las regletas siguen en cascada.', note: 'No tocar, que ya lo toco yo',
      forks: [[['shop', 'coffee']], [['shop', 'event']], [['shop', 'incident']], [['shop', 'stash']]],
      signature: { id: 'tablet', count: 2 }, pool: ['repetidor', 'altavoz', 'aspirador', 'tablet', 'router', 'waf', 'echo'], elites: [1, 2], shop: true, shards: 7, finalRoom: { w: 12, h: 9 } },
  ],
};
