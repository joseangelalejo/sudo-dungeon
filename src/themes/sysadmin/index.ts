import { MELEE_REACH, SWING_TIME, shotRadius } from '../../engine/hitbox';
import type { Theme, WeaponDef } from '../../engine/types';

/** La media luna de siempre: la comparten las armas de serie de las dos clases cuerpo a cuerpo. */
const sweep = { kind: 'sweep', reach: MELEE_REACH, time: SWING_TIME, power: 1, cooldown: 0.45, knock: 5, stun: 0.08 } as const;

const WEAPONS: Record<'sysadmin' | 'pentester' | 'devops', [WeaponDef, WeaponDef]> = {
  sysadmin: [
    { id: 'board', name: 'Teclado de acero', desc: 'Barrido rápido y ancho.', held: 'held_sysadmin', ...sweep },
    { id: 'rj45', name: 'Látigo RJ45', desc: 'Estocada larga y estrecha que atraviesa la fila.', held: 'held_rj45',
      kind: 'thrust', reach: 2.35, width: 0.2, time: 0.28, power: 1.15, cooldown: 0.55, knock: 4, stun: 0.1 },
  ],
  devops: [
    { id: 'wrench', name: 'Llave inglesa', desc: 'Barrido rápido y ancho.', held: 'held_devops', ...sweep },
    { id: 'hammer', name: 'Martillo de build', desc: 'Lento y demoledor. Estalla y corta ataques.', held: 'held_hammer',
      kind: 'slam', offset: 1.05, radius: 1.15, windup: 0.22, time: 0.16, power: 1.6, cooldown: 0.82, knock: 9, stun: 0.22 },
  ],
  pentester: [
    { id: 'injector', name: 'Inyector', desc: 'Disparo certero de largo alcance.', held: 'held_pentester',
      kind: 'shot', speed: 11, range: 4, pellets: 1, spread: 0, armor: 1, size: shotRadius(false), power: 1, cooldown: 0.42, knock: 5, stun: 0.08 },
    { id: 'flood', name: 'Ping flood', desc: 'Ráfaga en abanico. Brutal de cerca.', held: 'held_flood',
      kind: 'shot', speed: 10, range: 2.8, pellets: 4, spread: 0.6, armor: 0.5, size: 2.6 / 16, power: 0.5, cooldown: 0.72, knock: 4, stun: 0.06 },
  ],
};
export const sysadmin: Theme = {
  id: 'sysadmin', title: 'sudo Dungeon', floors: 5, bossId: 'ransomware', minionId: 'bug',
  words: { hp: 'Integridad', energy: 'CPU', hazard: 'La infección', stairs: 'el puerto al siguiente nivel' },
  text: {
    start: 'Conexión establecida. Limpia el servidor.',
    stairsFound: 'Has encontrado el puerto al siguiente nivel. Ya puedes bajar.',
    noStairs: 'Aquí no hay el puerto al siguiente nivel.',
    lastFloor: 'Último nivel. Algo está cifrando los discos…',
    floorDown: n => `Bajas al piso ${n}.`,
    killed: name => `${name} eliminado.`,
    levelUp: n => `¡Subes a nivel ${n}!`,
    summons: name => `${name} lanza un proceso hijo.`,
    picked: name => `Recoges ${name}.`,
    used: name => `Usas ${name}.`,
    cast: name => `Ejecutas ${name}.`,
    equipped: (name, power, kind) => `Equipas ${name} (+${power} ${kind === 'armor' ? 'defensa' : 'ataque'}).`,
    notBetter: name => `${name}: lo que llevas es igual o mejor.`,
    inventoryFull: 'Inventario lleno.',
    maxed: 'Ya estás al máximo.',
    noEnergy: 'No tienes suficiente CPU.',
    noTargetReach: 'No hay objetivos a tu alcance.',
    noTargetNear: 'No hay objetivos cerca.',
    nothingToClean: 'No hay nada que limpiar cerca.',
    hurtBy: (source, damage) => `${source} te hace ${damage} de daño.`,
  },
  ui: {
    tagline: 'Un servidor infectado. Cinco niveles. Sin backups de tu vida.',
    helpNote: 'Los enemigos avisan antes de golpear: sal de la zona roja o esquiva. La infección morada hace daño y se propaga. Ojo con los backups sospechosos.',
    levelUpShout: '¡Subes de nivel!', evadeShout: '¡Esquivado!', interruptShout: '¡Cortado!',
    deathReport: r => `KERNEL PANIC - not syncing: ${r.className.toLowerCase()} terminated\n\n  causa:    ${r.cause}\n  piso:     ${r.floor}\n  nivel:    ${r.level}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}\n  seed:     0x${(r.seed >>> 0).toString(16)}\n\n---[ end Kernel panic ]---`,
    winReport: r => `[  OK  ] Ransomware eliminado\n[  OK  ] Discos descifrados\n[  OK  ] Sistema restaurado\n\n  clase:    ${r.className}\n  uptime:   ${r.seconds} s\n  bichos eliminados: ${r.kills}`,
  },
  classes: [
    { id: 'sysadmin', name: 'SysAdmin', sprite: 'sysadmin', desc: 'Aguanta golpes. Cuerpo a cuerpo.',
      hp: 40, cpu: 10, atk: 7, def: 2, range: 1, speed: 4.6, skills: [
        { id: 'kill', name: 'kill -9', desc: 'Golpe brutal a un enemigo cercano.', cost: 4, kind: 'strike', power: 2.2 },
        { id: 'firewall', name: 'Firewall', desc: '+4 de defensa durante 5 segundos.', cost: 4, kind: 'shield', power: 4 }], weapons: WEAPONS.sysadmin },
    { id: 'pentester', name: 'Pentester', sprite: 'pentester', desc: 'Ataca a distancia. Frágil.',
      hp: 30, cpu: 12, atk: 6, def: 1, range: 4, speed: 5.2, skills: [
        { id: 'exploit', name: 'Exploit', desc: 'Disparo potente que ignora la defensa.', cost: 5, kind: 'pierce', power: 1.8 },
        { id: 'nmap', name: 'nmap', desc: 'Revela el piso y limpia la infección cercana.', cost: 4, kind: 'reveal', power: 3 }], weapons: WEAPONS.pentester },
    { id: 'devops', name: 'DevOps', sprite: 'devops', desc: 'Equilibrado. Se cura y daña en área.',
      hp: 38, cpu: 14, atk: 7, def: 2, range: 1, speed: 4.9, skills: [
        { id: 'purge', name: 'docker prune', desc: 'Daña a todos los enemigos cercanos.', cost: 5, kind: 'nova', power: 1.6 },
        { id: 'rollback', name: 'rollback', desc: 'Recupera el 40 % de integridad.', cost: 6, kind: 'heal', power: 0.4 }], weapons: WEAPONS.devops },
  ],
  enemies: [
    { id: 'bug', name: 'Bug', sprite: 'bug', behaviour: 'chase', hp: 9, atk: 8, def: 0, xp: 4, minFloor: 1, speed: 3.25,
      melee: { kind: 'bite', offset: 0.55, radius: 0.5, windup: 0.34, recover: 0.56 } },
    { id: 'worm', name: 'Gusano', sprite: 'worm', behaviour: 'spreader', hp: 12, atk: 7, def: 0, xp: 6, minFloor: 1, speed: 2.2,
      melee: { kind: 'bite', offset: 0.55, radius: 0.55, windup: 0.48, recover: 0.64 } },
    { id: 'trojan', name: 'Troyano', sprite: 'trojan', behaviour: 'ambush', disguise: 'backup', hp: 15, atk: 10, def: 1, xp: 9, minFloor: 2, speed: 4,
      melee: { kind: 'lunge', reach: 2.6, speed: 8.5, time: 0.34, windup: 0.42, recover: 0.8 } },
    { id: 'spyware', name: 'Spyware', sprite: 'spyware', behaviour: 'shooter', hp: 11, atk: 8, def: 0, xp: 8, minFloor: 2, speed: 2,
      melee: { kind: 'bite', offset: 0.5, radius: 0.45, windup: 0.4, recover: 0.8 },
      shot: { windup: 0.55, recover: 1, range: 6, speed: 6 } },
    { id: 'miner', name: 'Cryptominer', sprite: 'miner', behaviour: 'drainer', hp: 20, atk: 9, def: 2, xp: 11, minFloor: 3, speed: 2.5,
      melee: { kind: 'slam', radius: 1.25, windup: 0.65, recover: 0.88 } },
    { id: 'ransomware', name: 'Ransomware', sprite: 'ransomware', behaviour: 'boss', hp: 240, atk: 14, def: 3, xp: 60, minFloor: 5, speed: 1.6,
      melee: { kind: 'slam', radius: 1.7, windup: 0.6, recover: 0.92 } },
  ],
  items: [
    { id: 'backup', name: 'Backup', sprite: 'backup', kind: 'heal', power: 16, minFloor: 1 },
    { id: 'coffee', name: 'Café', sprite: 'coffee', kind: 'energy', power: 8, minFloor: 1 },
    { id: 'antivirus', name: 'Antivirus', sprite: 'antivirus', kind: 'cleanse', power: 4, minFloor: 1 },
    { id: 'vpn', name: 'Capucha VPN', sprite: 'armor', kind: 'armor', power: 1, minFloor: 1 },
    { id: 'hardened', name: 'Kernel blindado', sprite: 'armor', kind: 'armor', power: 2, minFloor: 2 },
    { id: 'zerotrust', name: 'Armadura Zero Trust', sprite: 'armor', kind: 'armor', power: 3, minFloor: 4 },
    { id: 'script', name: 'Script afilado', sprite: 'weapon', kind: 'weapon', power: 2, minFloor: 1 },
    { id: 'keyboard', name: 'Teclado mecánico', sprite: 'weapon', kind: 'weapon', power: 3, minFloor: 2 },
    { id: 'rootkey', name: 'Llave root', sprite: 'weapon', kind: 'weapon', power: 5, minFloor: 4 },
  ],
};
