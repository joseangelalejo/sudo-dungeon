import { storyOf } from '../../engine/story';
import type { AchievementDef } from '../../engine/achievements';

const wins = (c: Parameters<AchievementDef['done']>[0], act: number) => c.profile.acts?.[act]?.wins ?? 0;
const upgrades = (c: Parameters<AchievementDef['done']>[0]) => Object.values(c.profile.upgrades ?? {}).reduce((a: number, n) => a + (Number(n) || 0), 0);
const tickets = (c: Parameters<AchievementDef['done']>[0]) => storyOf(c.profile).done.length;

/** Los ids son los nombres de los logros en Steamworks: no se cambian. */
export const achievements: AchievementDef[] = [
  { id: 'primera_guardia', name: 'Turno de noche', desc: 'Empieza tu primera partida.', done: c => c.meta.runs >= 1 },
  { id: 'piso_3', name: 'Bajando al sótano', desc: 'Llega al piso 3.', done: c => c.meta.bestFloor >= 3 },
  { id: 'piso_5', name: 'Hasta el fondo del rack', desc: 'Llega al piso 5.', done: c => c.meta.bestFloor >= 5 },
  { id: 'primera_victoria', name: 'Sin pagar el rescate', desc: 'Vence al Ransomware por primera vez.', done: c => c.meta.wins >= 1 },
  { id: 'kills_100', name: 'Limpieza de logs', desc: 'Elimina 100 bichos.', done: c => c.meta.kills >= 100 },
  { id: 'kills_1000', name: 'Recolector de basura', desc: 'Elimina 1.000 bichos.', done: c => c.meta.kills >= 1000 },
  { id: 'partidas_10', name: 'Fijo discontinuo', desc: 'Juega 10 partidas.', done: c => c.meta.runs >= 10 },
  { id: 'partidas_50', name: 'Ya no tienes vida social', desc: 'Juega 50 partidas.', done: c => c.meta.runs >= 50 },
  { id: 'mejoras_5', name: 'Presupuesto aprobado', desc: 'Compra 5 mejoras de la base.', done: c => upgrades(c) >= 5 },
  { id: 'nube', name: 'Subida a la nube', desc: 'Entra en el acto 2.', act2: true, done: c => c.profile.acts?.[2] !== undefined },
  { id: 'nube_victoria', name: 'Orquestación completada', desc: 'Termina el acto 2.', act2: true, done: c => wins(c, 2) >= 1 },
  { id: 'soc', name: 'Turno en el SOC', desc: 'Entra en el acto 3.', act3: true, done: c => c.profile.acts?.[3] !== undefined },
  { id: 'borde', name: 'Fuera de la red', desc: 'Entra en el acto 4.', act4: true, done: c => c.profile.acts?.[4] !== undefined },
  { id: 'borde_victoria', name: 'Actualización cancelada', desc: 'Termina el acto 4 venciendo a El Firmware.', act4: true, done: c => wins(c, 4) >= 1 },
  { id: 'soc_victoria', name: 'Amenaza persistente, ya no', desc: 'Termina el acto 3 venciendo al APT.', act3: true, done: c => wins(c, 3) >= 1 },
  { id: 'oleada_10', name: 'Guardia de fin de semana', desc: 'Supera 10 oleadas en la Guardia 24/7.', done: c => (c.profile.waves?.best ?? 0) >= 10 },
  { id: 'oleada_25', name: 'Uptime del 99,99 %', desc: 'Supera 25 oleadas en la Guardia 24/7.', done: c => (c.profile.waves?.best ?? 0) >= 25 },
  { id: 'tickets_5', name: 'Bandeja casi a cero', desc: 'Resuelve 5 tickets.', story: true, done: c => tickets(c) >= 5 },
  { id: 'tickets_10', name: 'Cerrado por resuelto', desc: 'Resuelve 10 tickets.', story: true, done: c => tickets(c) >= 10 },
  { id: 'inc_0000', name: 'El Legacy no se apaga solo', desc: 'Resuelve el INC-0000.', secret: true, story: true, act2: true, done: c => storyOf(c.profile).done.includes('INC-0000') },
];
