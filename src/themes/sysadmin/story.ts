import type { ThemeStory } from '../../engine/types';

/** Tickets de la guardia. Los premios son commits; las piezas llegan con los personajes (4.2). */
export const story: ThemeStory = {
  tickets: [
    { id: 'INC-0001', title: 'Alguien debe mirar esa alerta', kind: 'story', from: 'Marga',
      text: 'Lleva horas sonando y nadie la ha silenciado. No toques nada, solo baja y llega al piso 2.',
      goal: { type: 'deepest', act: 1, floor: 2 }, reward: 3, done: 'Sigue sonando, pero ahora sabemos desde dónde.' },
    { id: 'INC-0002', title: 'Esto ya lo vimos en 2014', kind: 'story', from: 'Marga', after: 'INC-0001',
      text: 'Hay un servidor que nadie se atreve a apagar. Apágalo. Vence a El Legacy.',
      goal: { type: 'wins', act: 1 }, reward: 8, done: 'Apagado. Qué raro que siga todo encendido.' },
    { id: 'INC-0007', title: 'Mi parche no ha roto nada', kind: 'guard', from: 'Nacho',
      text: 'Para demostrarlo hace falta limpiar un poco: elimina 20 enemigos en un mismo intento.',
      goal: { type: 'run', stat: 'kills', n: 20 }, reward: 5, done: 'Lo ves: no ha roto nada. Casi nada.' },
    { id: 'INC-0020', title: 'Hay una caja con una etiqueta', kind: 'guard', from: 'Don Aurelio',
      text: 'La etiqueta dice «NO ABRIR». Ábrelas todas: 4 cajas en un mismo intento.',
      goal: { type: 'run', stat: 'chests', n: 4 }, reward: 5, done: 'Las etiquetas siempre dicen la verdad. Casi siempre.' },
    { id: 'INC-0030', title: 'Dos servidores, un problema', kind: 'story', from: 'Marga', after: 'INC-0002', act: 2,
      text: 'Alguien ha migrado el Legacy a la nube sin apagarlo. Llega al piso 3 de La nube.',
      goal: { type: 'deepest', act: 2, floor: 3 }, reward: 8, done: 'Dos, efectivamente. Y uno de ellos se está clonando.' },
    { id: 'INC-0012', title: 'El becario tocó producción', kind: 'guard', from: 'Pablo', act: 2,
      text: 'Ha lanzado un pipeline y no sabe cómo pararlo. Supera las 3 etapas de una Pipeline en un mismo intento.',
      goal: { type: 'run', stat: 'stages', n: 3 }, reward: 8, done: 'Build, test y deploy. En ese orden, por una vez.' },
    { id: 'INC-0031', title: 'Autoescalado sin freno', kind: 'story', from: 'Marga', after: 'INC-0030', act: 2,
      text: 'El Orquestador clona la noche cada vez que algo falla. Vence al Orquestador.',
      goal: { type: 'wins', act: 2 }, reward: 15, done: 'Se ha acabado el autoescalado. Hasta aquí llegaba la factura.' },
    { id: 'DIA-1', title: 'Guardia tranquila', kind: 'daily', from: 'Marga',
      text: 'Ticket del día: elimina 10 enemigos en esta bajada.', goal: { type: 'run', stat: 'kills', n: 10 }, reward: 2, done: 'Guardia tranquila. Para lo que es esta.' },
    { id: 'DIA-2', title: 'Inventario de guardia', kind: 'daily', from: 'Don Aurelio',
      text: 'Ticket del día: abre 2 cajas en esta bajada.', goal: { type: 'run', stat: 'chests', n: 2 }, reward: 2, done: 'Inventario hecho. Faltan cosas, como siempre.' },
    { id: 'DIA-3', title: 'Cuatro ojos', kind: 'daily', from: 'Pablo',
      text: 'Ticket del día: elimina 15 enemigos en esta bajada.', goal: { type: 'run', stat: 'kills', n: 15 }, reward: 3, done: 'Revisado. Dos veces. Por si acaso.' },
  ],
};
