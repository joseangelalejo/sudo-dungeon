import type { LineDef, Member } from '../../engine/dialogue';
import type { ThemeStory } from '../../engine/types';

/** El reparto de la guardia. Los nombres son provisionales. */
const cast: Record<string, Member> = {
  marga: { id: 'marga', name: 'Marga', role: 'Sysadmin', portrait: 'face_marga' },
  nacho: { id: 'nacho', name: 'Nacho', role: 'Desarrollo', portrait: 'face_nacho' },
  pablo: { id: 'pablo', name: 'Pablo', role: 'Becario', portrait: 'face_pablo' },
  aurelio: { id: 'aurelio', name: 'Don Aurelio', role: 'Archivo', portrait: 'face_aurelio' },
  alerta: { id: 'alerta', name: 'La alerta', role: 'Monitorización', portrait: 'face_alerta' },
};

/** Líneas cortas y saltables. Humor seco y un poco de misterio: la guardia no acaba nunca y nadie sabe por qué. */
const lines: LineDef[] = [
  // Viñetas al entrar en la base, una vez cada una.
  { id: 'a-marga-1', on: 'arrive', who: 'marga', text: 'Buenas. Soy Marga, sysadmin. Hay una alerta sonando desde antes de que yo llegara. Mira el tablero de tu mesa.' },
  { id: 'a-nacho-1', on: 'arrive', who: 'nacho', after: 'INC-0001', text: 'Dicen que mi parche rompió algo. Yo digo que ya estaba roto. Es distinto.' },
  { id: 'a-aurelio-1', on: 'arrive', who: 'aurelio', nights: 2, text: 'En el almacén hay cajas más viejas que tú. No las toques. Bueno, tócalas, pero con cuidado.' },
  { id: 'a-marga-2', on: 'arrive', who: 'marga', after: 'INC-0002', text: 'El Legacy está apagado, dices. Pues el monitor sigue marcando que funciona. Algo no me cuadra.' },
  { id: 'a-pablo-1', on: 'arrive', who: 'pablo', open: 2, text: 'Hola, soy Pablo, el becario. Me han dado acceso a todo. A TODO. Qué responsabilidad.' },
  { id: 'a-alerta-1', on: 'arrive', who: 'alerta', nights: 4, text: 'ALERTA: la guardia no ha terminado. Esta alerta tampoco.' },
  { id: 'a-aurelio-3', on: 'arrive', who: 'aurelio', after: 'INC-0003', text: 'Las copias de seguridad llevan fecha de las 3:00. Todas. Una por noche, desde hace años. Nadie las ha restaurado nunca.' },
  { id: 'a-aurelio-2', on: 'arrive', who: 'aurelio', after: 'INC-0030', text: 'Dos Legacy. Ya vi algo parecido una vez, con un fax. No acabó bien.' },
  { id: 'a-marga-3', on: 'arrive', who: 'marga', after: 'INC-0032', text: 'He mirado el tráfico de la nube. Las peticiones salen de una cuenta. Debe de ser un error: es la tuya.' },
  // La revelación, tras vencer al Orquestador: se cuentan una a una, a cada entrada en la base.
  { id: 'r-alerta-1', on: 'arrive', who: 'alerta', after: 'INC-0031', open: 2, text: 'CAUSA RAÍZ IDENTIFICADA. Incidente INC-0000: «apagar el Legacy». Estado: abierto desde la primera guardia.' },
  { id: 'r-marga-1', on: 'arrive', who: 'marga', after: 'INC-0031', open: 2, text: 'Autor del INC-0000: tu usuario. Lo abriste la primera noche. Nunca lo cerraste, así que la guardia nunca terminó.' },
  { id: 'r-nacho-1', on: 'arrive', who: 'nacho', after: 'INC-0031', open: 2, text: 'O sea, que todo esto era una sesión sin cerrar. Qué cosas. Mi parche no tiene la culpa, por cierto.' },
  { id: 'r-pablo-1', on: 'arrive', who: 'pablo', after: 'INC-0031', open: 2, text: 'Yo ya decía que el autoescalado se disparaba solo cuando alguien volvía a entrar. Pero nadie escucha al becario.' },
  { id: 'r-marga-2', on: 'arrive', who: 'marga', after: 'INC-0031', open: 2, text: 'Ya sabes lo que toca: ciérralo en el tablero de tu mesa. Si quieres, claro.' },
  { id: 'z-alerta-1', on: 'arrive', who: 'alerta', after: 'INC-0000', text: 'INC-0000 cerrado. Fin de la guardia. Próxima guardia: mañana, a las 3:00.' },
  { id: 'z-aurelio-1', on: 'arrive', who: 'aurelio', after: 'INC-0000', text: '¿Café? Siempre hay otra guardia. Pero esta vez la has elegido tú.' },
  // Chat de guardia al entrar en un piso, una vez cada uno.
  { id: 'f-marga-1-2', on: 'floor', who: 'marga', act: 1, floor: 2, text: 'Vas bien. Si ves algo con ventiladores grandes, no lo mires fijamente.' },
  { id: 'f-aurelio-1-3', on: 'floor', who: 'aurelio', act: 1, floor: 3, text: 'Las cajas de ese piso llevan etiqueta. Léela antes de abrir.' },
  { id: 'f-nacho-1-4', on: 'floor', who: 'nacho', act: 1, floor: 4, text: 'Por cierto, lo del parche... da igual. Tú sigue.' },
  { id: 'f-marga-2-1', on: 'floor', who: 'marga', act: 2, floor: 1, text: 'Esto es la nube. Antes era un armario; ahora se llama «infraestructura».' },
  { id: 'f-pablo-2-2', on: 'floor', who: 'pablo', act: 2, floor: 2, text: '¡Hola! Estoy en la terminal de CI. Creo. ¿Cómo se sale de vim?' },
  { id: 'f-alerta-2-3', on: 'floor', who: 'alerta', act: 2, floor: 3, text: 'ALERTA: autoescalado activo. Se han creado 4 instancias de ti.' },
  // Las 3:00, tras un KERNEL PANIC. Rotan.
  { id: 'w-alerta', on: 'wake', who: 'alerta', text: '03:00. KERNEL PANIC. Reiniciando guardia.' },
  { id: 'w-marga', on: 'wake', who: 'marga', text: 'Son las 3:00. Otra vez las 3:00. ¿Has dormido algo?' },
  { id: 'w-nacho', on: 'wake', who: 'nacho', text: 'Yo no he tocado nada. Esta vez de verdad.' },
  { id: 'w-aurelio', on: 'wake', who: 'aurelio', text: 'Café. El café arregla casi todo. Casi.' },
  { id: 'w-pablo', on: 'wake', who: 'pablo', open: 2, text: '¿Eso era normal? Creo que me he quedado dormido encima del teclado.' },
];

/** Tickets de la guardia. Los premios son commits; las piezas raras quedan para más adelante. */
export const story: ThemeStory = {
  cast, lines,
  tickets: [
    { id: 'INC-0001', title: 'Alguien debe mirar esa alerta', kind: 'story', from: 'Marga',
      text: 'Lleva horas sonando y nadie la ha silenciado. No toques nada, solo baja y llega al piso 2.',
      goal: { type: 'deepest', act: 1, floor: 2 }, reward: 3, done: 'Sigue sonando, pero ahora sabemos desde dónde.' },
    { id: 'INC-0002', title: 'Esto ya lo vimos en 2014', kind: 'story', from: 'Marga', after: 'INC-0001',
      text: 'Hay un servidor que nadie se atreve a apagar. Apágalo. Vence a El Legacy.',
      goal: { type: 'wins', act: 1 }, reward: 8, done: 'Apagado. Qué raro que siga todo encendido.' },
    { id: 'INC-0003', title: 'Las copias de seguridad', kind: 'story', from: 'Don Aurelio', after: 'INC-0001',
      text: 'Quiero ver una copia de seguridad con mis propios ojos. Baja hasta el archivo de cintas, piso 3.',
      goal: { type: 'deepest', act: 1, floor: 3 }, reward: 4, done: 'Todas con fecha de las 3:00. Qué puntualidad.' },
    { id: 'INC-0007', title: 'Mi parche no ha roto nada', kind: 'guard', from: 'Nacho',
      text: 'Para demostrarlo hace falta limpiar un poco: elimina 20 enemigos en un mismo intento.',
      goal: { type: 'run', stat: 'kills', n: 20 }, reward: 5, done: 'Lo ves: no ha roto nada. Casi nada.' },
    { id: 'INC-0020', title: 'Hay una caja con una etiqueta', kind: 'guard', from: 'Don Aurelio',
      text: 'La etiqueta dice «NO ABRIR». Ábrelas todas: 4 cajas en un mismo intento.',
      goal: { type: 'run', stat: 'chests', n: 4 }, reward: 5, done: 'Las etiquetas siempre dicen la verdad. Casi siempre.' },
    { id: 'INC-0030', title: 'Dos servidores, un problema', kind: 'story', from: 'Marga', after: 'INC-0002', act: 2,
      text: 'Alguien ha migrado el Legacy a la nube sin apagarlo. Llega al piso 3 de La nube.',
      goal: { type: 'deepest', act: 2, floor: 3 }, reward: 8, done: 'Dos, efectivamente. Y uno de ellos se está clonando.' },
    { id: 'INC-0032', title: 'Ese tráfico no es mío', kind: 'story', from: 'Marga', after: 'INC-0030', act: 2,
      text: 'Hay peticiones saliendo hacia fuera que nadie reconoce. Sigue el rastro hasta el piso 4 de La nube.',
      goal: { type: 'deepest', act: 2, floor: 4 }, reward: 10, done: 'El rastro sale de una cuenta. Ya te contaré de quién.' },
    { id: 'INC-0012', title: 'El becario tocó producción', kind: 'guard', from: 'Pablo', act: 2,
      text: 'Ha lanzado un pipeline y no sabe cómo pararlo. Supera las 3 etapas de una Pipeline en un mismo intento.',
      goal: { type: 'run', stat: 'stages', n: 3 }, reward: 8, done: 'Build, test y deploy. En ese orden, por una vez.' },
    { id: 'INC-0031', title: 'Autoescalado sin freno', kind: 'story', from: 'Marga', after: 'INC-0030', act: 2,
      text: 'El Orquestador clona la noche cada vez que algo falla. Vence al Orquestador.',
      goal: { type: 'wins', act: 2 }, reward: 15, done: 'Se ha acabado el autoescalado. Hasta aquí llegaba la factura.' },
    { id: 'INC-0000', title: 'Apagar el Legacy', kind: 'story', from: 'La alerta', after: 'INC-0031', act: 2,
      text: 'Abierto en la primera guardia. Estado: sin cerrar. Cuando lo aceptes, queda cerrado.',
      goal: { type: 'wins', act: 2 }, reward: 20, done: 'Cerrado. Quien lo abrió, por fin lo ha cerrado.' },
    { id: 'DIA-1', title: 'Guardia tranquila', kind: 'daily', from: 'Marga',
      text: 'Ticket del día: elimina 10 enemigos en esta bajada.', goal: { type: 'run', stat: 'kills', n: 10 }, reward: 2, done: 'Guardia tranquila. Para lo que es esta.' },
    { id: 'DIA-2', title: 'Inventario de guardia', kind: 'daily', from: 'Don Aurelio',
      text: 'Ticket del día: abre 2 cajas en esta bajada.', goal: { type: 'run', stat: 'chests', n: 2 }, reward: 2, done: 'Inventario hecho. Faltan cosas, como siempre.' },
    { id: 'DIA-3', title: 'Cuatro ojos', kind: 'daily', from: 'Pablo',
      text: 'Ticket del día: elimina 15 enemigos en esta bajada.', goal: { type: 'run', stat: 'kills', n: 15 }, reward: 3, done: 'Revisado. Dos veces. Por si acaso.' },
  ],
};
