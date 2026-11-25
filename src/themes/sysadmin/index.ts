import type { Theme } from '../../engine/types';
export const sysadmin: Theme = {
  title: 'sudo Dungeon', floors: 5, bossId: 'ransomware', minionId: 'bug',
  words: { hp: 'Integridad', energy: 'CPU', hazard: 'La infección', stairs: 'el puerto al siguiente nivel' },
  classes: [
    { id: 'sysadmin', name: 'SysAdmin', sprite: 'sysadmin', desc: 'Aguanta golpes. Cuerpo a cuerpo.',
      hp: 40, cpu: 10, atk: 7, def: 2, range: 1, skills: [
        { id: 'kill', name: 'kill -9', desc: 'Golpe brutal a un enemigo cercano.', cost: 4, kind: 'strike', power: 2.2 },
        { id: 'firewall', name: 'Firewall', desc: '+4 de defensa durante 5 segundos.', cost: 4, kind: 'shield', power: 4 }] },
    { id: 'pentester', name: 'Pentester', sprite: 'pentester', desc: 'Ataca a distancia. Frágil.',
      hp: 30, cpu: 12, atk: 6, def: 1, range: 4, skills: [
        { id: 'exploit', name: 'Exploit', desc: 'Disparo potente que ignora la defensa.', cost: 5, kind: 'pierce', power: 1.8 },
        { id: 'nmap', name: 'nmap', desc: 'Revela el piso y limpia la infección cercana.', cost: 4, kind: 'reveal', power: 3 }] },
    { id: 'devops', name: 'DevOps', sprite: 'devops', desc: 'Equilibrado. Se cura y daña en área.',
      hp: 38, cpu: 14, atk: 7, def: 2, range: 1, skills: [
        { id: 'purge', name: 'docker prune', desc: 'Daña a todos los enemigos cercanos.', cost: 5, kind: 'nova', power: 1.6 },
        { id: 'rollback', name: 'rollback', desc: 'Recupera el 40 % de integridad.', cost: 6, kind: 'heal', power: 0.4 }] },
  ],
  enemies: [
    { id: 'bug', name: 'Bug', sprite: 'bug', behaviour: 'chase', hp: 9, atk: 5, def: 0, xp: 4, minFloor: 1, speed: 3.1 },
    { id: 'worm', name: 'Gusano', sprite: 'worm', behaviour: 'spreader', hp: 12, atk: 4, def: 0, xp: 6, minFloor: 1, speed: 2.1 },
    { id: 'trojan', name: 'Troyano', sprite: 'trojan', behaviour: 'ambush', hp: 15, atk: 7, def: 1, xp: 9, minFloor: 2, speed: 3.8 },
    { id: 'spyware', name: 'Spyware', sprite: 'spyware', behaviour: 'shooter', hp: 11, atk: 5, def: 0, xp: 8, minFloor: 2, speed: 1.9 },
    { id: 'miner', name: 'Cryptominer', sprite: 'miner', behaviour: 'drainer', hp: 20, atk: 6, def: 2, xp: 11, minFloor: 3, speed: 2.4 },
    { id: 'ransomware', name: 'Ransomware', sprite: 'ransomware', behaviour: 'boss', hp: 240, atk: 11, def: 3, xp: 60, minFloor: 5, speed: 1.5 },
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
