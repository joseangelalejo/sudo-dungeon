/**
 * Acto 2, «La nube». En construcción: solo se ve al compilar con `VITE_ACT2=1`.
 * De momento usa los enemigos, las salas, el jefe, el dibujo y la música del acto 1; faltan los suyos.
 */
import type { ActDef } from '../../engine/types';

export const ACT2: ActDef = {
  id: 2, bossId: 'legacy', eventFoes: { script: 'zombie', usb: 'trojan' },
  name: 'La nube', enter: '▶ Seguir la petición', locked: 'El acto 2 se abre al vencer a El Legacy.',
  startPatches: 2, bossShards: 15,
  winReport: r => `Cae el panel. Su último registro dice:\n\n  estado deseado: repetir 03:00 · réplicas: ∞ · aplicado por: ▒▒▒\n\n  clase:    ${r.className}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}\n\nLos discos de abajo empiezan a cifrarse.`,
  floors: [
    { id: 'dmz', name: 'La DMZ',
      line: 'La petición salió del edificio por una regla que nadie recuerda haber abierto.',
      again: 'La regla que nadie recuerda sigue abierta.', note: 'Temporal. No borrar (2017)',
      forks: [[['stash', 'coffee']], [['stash', 'event']], [['coffee', 'event']]],
      signature: { id: 'zombie', count: 3 }, pool: ['bug', 'bug', 'worm', 'trojan'], elites: [0, 1], shop: false, shards: 0 },
    { id: 'containers', name: 'Granja de contenedores',
      line: 'Hay cientos de contenedores en marcha y ninguno tiene dueño.',
      again: 'Siguen en marcha y siguen sin dueño.', note: 'En mi máquina funciona',
      forks: [
        [['stash', 'coffee'], ['shop', 'incident']], [['event', 'incident'], ['shop', 'coffee']],
        [['shop', 'event'], ['stash', 'incident']], [['stash', 'coffee'], ['shop', 'event']],
      ],
      signature: { id: 'tape', count: 3 }, pool: ['bug', 'worm', 'trojan', 'spyware'], elites: [1, 1], shop: true, shards: 3 },
    { id: 'replica', name: 'Región de respaldo',
      line: 'Todo es una copia de tu oficina, con la hora parada en las 3:00.',
      again: 'La copia de tu oficina sigue a las 3:00.', note: 'Réplica al día. No preguntes de qué día',
      forks: [
        [['stash', 'incident'], ['shop', 'coffee']], [['event', 'coffee'], ['shop', 'incident']],
        [['stash', 'event'], ['shop', 'coffee']], [['incident', 'event'], ['shop', 'stash']],
      ],
      signature: { id: 'leak', count: 3 }, pool: ['spyware', 'miner', 'zombie'], elites: [1, 2], shop: true, shards: 4 },
    { id: 'control', name: 'Plano de control',
      line: 'Un panel dice que todo está bien. Nada lo está.',
      again: 'El panel sigue en verde.', note: 'Si está en verde, no mires',
      forks: [[['shop', 'coffee']], [['shop', 'event']], [['shop', 'incident']], [['shop', 'stash']]],
      signature: { id: 'dependency', count: 4 }, pool: ['miner', 'tape', 'leak'], elites: [1, 2], shop: true, shards: 5, finalRoom: { w: 12, h: 9 } },
  ],
};
