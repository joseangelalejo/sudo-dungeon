/**
 * Acto 2, «La nube». En construcción: solo se ve al compilar con `VITE_ACT2=1`.
 * Ya tiene sus enemigos, los carriles de tráfico y sus cuatro ambientes; el jefe (El Legacy, provisional) y la música propia llegan en la parte 3.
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
      signature: { id: 'bot', count: 3 }, pool: ['bug', 'worm', 'trojan', 'spyware', 'bot'], elites: [0, 1], shop: false, shards: 0 },
    { id: 'containers', name: 'Granja de contenedores',
      line: 'Hay cientos de contenedores en marcha y ninguno tiene dueño.',
      again: 'Siguen en marcha y siguen sin dueño.', note: 'En mi máquina funciona',
      forks: [
        [['stash', 'coffee'], ['shop', 'incident']], [['event', 'incident'], ['shop', 'coffee']],
        [['shop', 'event'], ['stash', 'incident']], [['stash', 'coffee'], ['shop', 'event']],
      ],
      signature: { id: 'waf', count: 2 }, pool: ['bug', 'spyware', 'bot', 'trojan', 'tape'], elites: [1, 1], shop: true, shards: 3, lanes: { count: 2, flip: 0 } },
    { id: 'replica', name: 'Región de respaldo',
      line: 'Todo es una copia de tu oficina, con la hora parada en las 3:00.',
      again: 'La copia de tu oficina sigue a las 3:00.', note: 'Réplica al día. No preguntes de qué día',
      forks: [
        [['stash', 'incident'], ['shop', 'coffee']], [['event', 'coffee'], ['shop', 'incident']],
        [['stash', 'event'], ['shop', 'coffee']], [['incident', 'event'], ['shop', 'stash']],
      ],
      signature: { id: 'echo', count: 2 }, pool: ['spyware', 'miner', 'zombie', 'waf', 'bot', 'leak'], elites: [1, 2], shop: true, shards: 4, lanes: { count: 3, flip: 0 } },
    { id: 'control', name: 'Plano de control',
      line: 'Un panel dice que todo está bien. Nada lo está.',
      again: 'El panel sigue en verde.', note: 'Si está en verde, no mires',
      forks: [[['shop', 'coffee']], [['shop', 'event']], [['shop', 'incident']], [['shop', 'stash']]],
      signature: { id: 'scaler', count: 2 }, pool: ['miner', 'tape', 'leak', 'waf', 'echo', 'dependency', 'bot'], elites: [1, 2], shop: true, shards: 5, finalRoom: { w: 12, h: 9 }, lanes: { count: 3, flip: 6 } },
  ],
};
