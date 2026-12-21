/**
 * Acto 3, «El SOC». Se desbloquea al vencer a El Orquestador; `VITE_ACT3=0` lo apaga.
 * Diseño en el proyecto (claude/diseno_acto3.md). Parte 1: pisos, ambientes y enemigos. El jefe, El APT, es
 * por ahora un jefe corriente; su combate propio y la barra de Alerta llegan en las partes siguientes.
 */
import type { ActDef } from '../../engine/types';

export const ACT3: ActDef = {
  id: 3, bossId: 'apt', eventFoes: { script: 'phishing', usb: 'lateral', secret: 'exfil' },
  name: 'El SOC', enter: '▶ Entrar al centro de operaciones', locked: 'El acto 3 se abre al vencer a El Orquestador.',
  startPatches: 2, bossShards: 20,
  winReport: r => `Cae El APT. En su pantalla queda una última línea:\n\n  siguiente objetivo: ▒▒▒▒▒ · acceso conservado: sí · alerta abierta por: nadie\n\n  clase:    ${r.className}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}\n\nEn la pared, todas las alertas pasan a verde. Alguien las ha cerrado sin mirarlas.`,
  floors: [
    { id: 'monitores', name: 'Pared de monitores',
      line: 'Cien pantallas muestran alertas. Nadie las mira desde hace meses.',
      again: 'Las pantallas siguen con sus alertas.', note: 'Alerta 14.203: ya se mirará',
      forks: [[['stash', 'coffee']], [['stash', 'event']], [['coffee', 'event']]],
      signature: { id: 'phishing', count: 3 }, pool: ['bug', 'spyware', 'phishing', 'bot', 'falso'], elites: [0, 1], shop: false, shards: 0 },
    { id: 'bandeja', name: 'Bandeja de incidentes',
      line: 'Mesas con tickets hasta el techo. Todos dicen «en curso».',
      again: 'Los tickets siguen en curso.', note: 'Cerrar sin resolver (política interna)',
      forks: [
        [['stash', 'coffee'], ['shop', 'event']], [['event', 'incident'], ['shop', 'coffee']],
        [['shop', 'event'], ['stash', 'incident']], [['stash', 'coffee'], ['shop', 'incident']],
      ],
      signature: { id: 'lateral', count: 2 }, pool: ['bug', 'phishing', 'lateral', 'exfil', 'tape', 'waf'], elites: [1, 1], shop: true, shards: 4 },
    { id: 'forense', name: 'Sala de forense',
      line: 'Máquinas desmontadas en bolsas numeradas. Una de las cajas no debería estar aquí.',
      again: 'Las bolsas siguen numeradas. Una caja sigue sobrando.', note: 'No tocar las pruebas',
      forks: [
        [['stash', 'incident'], ['shop', 'coffee']], [['event', 'coffee'], ['shop', 'incident']],
        [['stash', 'event'], ['shop', 'coffee']], [['incident', 'event'], ['shop', 'stash']],
      ],
      signature: { id: 'falso', count: 3 }, pool: ['phishing', 'lateral', 'exfil', 'falso', 'miner', 'leak', 'echo'], elites: [1, 2], shop: true, shards: 5, lanes: { count: 2, flip: 0 } },
    { id: 'guerra', name: 'Sala de guerra',
      line: 'Un mapa enorme con puntos rojos. Uno de ellos eres tú.',
      again: 'El mapa sigue señalándote.', note: 'Todos los equipos, a la sala de guerra',
      forks: [[['shop', 'coffee']], [['shop', 'event']], [['shop', 'incident']], [['shop', 'stash']]],
      signature: { id: 'exfil', count: 2 }, pool: ['lateral', 'phishing', 'falso', 'exfil', 'waf', 'echo', 'dependency'], elites: [1, 2], shop: true, shards: 6, finalRoom: { w: 12, h: 9 } },
  ],
};
