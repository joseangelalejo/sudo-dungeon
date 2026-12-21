/**
 * Acto 4, «El borde». Se desbloquea al vencer a El APT; `VITE_ACT4=0` lo apaga.
 * Diseño en el proyecto (claude/diseno_acto4.md). Parte 1: pisos, ambientes y enemigos. El jefe, El Firmware, es
 * por ahora un jefe corriente; su combate propio y la barra de Calor llegan en las partes siguientes.
 */
import type { ActDef } from '../../engine/types';

export const ACT4: ActDef = {
  id: 4, bossId: 'firmware', eventFoes: { script: 'router', usb: 'termostato', secret: 'camara' },
  name: 'El borde', enter: '▶ Salir al borde de la red', locked: 'El acto 4 se abre al vencer a El APT.',
  startPatches: 2, bossShards: 24,
  winReport: r => `Cae El Firmware. En su pantalla queda una última línea:\n\n  versión instalada: 0.0.1 · actualizaciones pendientes: todas · propietario: desconocido\n\n  clase:    ${r.className}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}\n\nEn el tejado, todas las antenas giran a la vez hacia el mismo punto. Nadie las ha movido.`,
  floors: [
    { id: 'cctv', name: 'Sala de cámaras',
      line: 'Cuarenta cámaras, cuarenta monitores. Todas te enfocan a ti.',
      again: 'Las cámaras siguen apuntando.', note: 'Grabación guardada 30 días (no se ha mirado ninguna)',
      forks: [[['stash', 'coffee']], [['stash', 'event']], [['coffee', 'event']]],
      signature: { id: 'camara', count: 3 }, pool: ['bug', 'spyware', 'camara', 'router', 'worm'], elites: [0, 1], shop: false, shards: 0 },
    { id: 'impresoras', name: 'Planta de impresoras',
      line: 'Hay una impresora por persona y todas imprimen algo que nadie ha pedido.',
      again: 'Las impresoras siguen imprimiendo.', note: 'Quedan 0 hojas. Imprimiendo.',
      forks: [
        [['stash', 'coffee'], ['shop', 'event']], [['event', 'incident'], ['shop', 'coffee']],
        [['shop', 'event'], ['stash', 'incident']], [['stash', 'coffee'], ['shop', 'incident']],
      ],
      signature: { id: 'impresora', count: 2 }, pool: ['bug', 'camara', 'impresora', 'router', 'tape', 'waf'], elites: [1, 1], shop: true, shards: 4 },
    { id: 'domotica', name: 'Armario de domótica',
      line: 'Termostatos, bombillas y enchufes inteligentes. Ninguno recuerda quién lo instaló.',
      again: 'Las bombillas parpadean sin que nadie las toque.', note: 'Contraseña de fábrica: admin',
      forks: [
        [['stash', 'incident'], ['shop', 'coffee']], [['event', 'coffee'], ['shop', 'incident']],
        [['stash', 'event'], ['shop', 'coffee']], [['incident', 'event'], ['shop', 'stash']],
      ],
      signature: { id: 'termostato', count: 3 }, pool: ['camara', 'impresora', 'termostato', 'router', 'miner', 'leak', 'echo'], elites: [1, 2], shop: true, shards: 5, lanes: { count: 2, flip: 0 } },
    { id: 'antenas', name: 'Tejado de antenas',
      line: 'Viento, antenas y una luz roja que parpadea al ritmo de tu pulso.',
      again: 'Las antenas siguen girando hacia ti.', note: 'Prohibido subir al tejado',
      forks: [[['shop', 'coffee']], [['shop', 'event']], [['shop', 'incident']], [['shop', 'stash']]],
      signature: { id: 'router', count: 2 }, pool: ['camara', 'impresora', 'termostato', 'router', 'waf', 'echo', 'dependency'], elites: [1, 2], shop: true, shards: 6, finalRoom: { w: 12, h: 9 } },
  ],
};
