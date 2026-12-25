import type { EffectKind, PatchKind } from './gear';
import type { StationId } from './base';
import type { UpgradeKind } from './meta';
export interface Pos { x: number; y: number }
export type ClassId = string;
export type SkillKind = 'strike' | 'shield' | 'pierce' | 'reveal' | 'rewind' | 'nova';
export interface SkillDef { id: string; name: string; desc: string; cost: number; kind: SkillKind; power: number }
/**
 * Un arma define el ataque básico: forma, ritmo y daño. Distancias en casillas y tiempos en segundos.
 * `power` multiplica el ataque; `knock` es el empujón y `stun` lo que aturde.
 */
export type WeaponDef = {
  id: string; name: string; desc: string; /** Sprite del arma en la mano. */ held: string;
  power: number; cooldown: number; knock: number; stun: number;
} & (
  /** Media luna que barre por delante. */
  | { kind: 'sweep'; reach: number; time: number }
  /** Estocada larga y estrecha. `width` es medio grosor. */
  | { kind: 'thrust'; reach: number; width: number; time: number }
  /** Golpe pesado: tras `windup` cae delante y estalla en un círculo. Corta los ataques enemigos. */
  | { kind: 'slam'; offset: number; radius: number; windup: number; time: number }
  /** Disparo. Con varios `pellets` se abren en abanico; `armor` es la parte de la defensa que resta a cada uno. */
  | { kind: 'shot'; speed: number; range: number; pellets: number; spread: number; armor: number; size: number }
);
export type WeaponKind = WeaponDef['kind'];

export interface ClassDef {
  id: ClassId; name: string; desc: string; sprite: string;
  hp: number; cpu: number; atk: number; def: number; range: number;
  /** Casillas por segundo. */
  speed: number;
  skills: [SkillDef, SkillDef];
  /** La primera es la de serie (y la de las partidas guardadas sin arma elegida). */
  weapons: [WeaponDef, ...WeaponDef[]];
}
/**
 * Ataque cuerpo a cuerpo de un enemigo. Primero avisa (`windup`), después golpea y luego descansa (`recover`).
 * bite: círculo delante. slam: círculo a su alrededor. lunge: embestida en línea recta.
 */
export type EnemyAttack = { windup: number; recover: number } & (
  | { kind: 'bite'; offset: number; radius: number }
  | { kind: 'slam'; radius: number }
  | { kind: 'lunge'; reach: number; speed: number; time: number }
);
export type Behaviour = 'chase' | 'spreader' | 'ambush' | 'shooter' | 'lobber' | 'drainer' | 'boss';
export interface EnemyDef {
  id: string; name: string; sprite: string; behaviour: Behaviour;
  hp: number; atk: number; def: number; xp: number; minFloor: number; speed: number;
  /** Emboscadores: sprite con el que se disfrazan mientras no despiertan. */
  disguise?: string;
  melee: EnemyAttack;
  /** Tiradores: aviso previo, espera entre disparos y alcance. */
  shot?: { windup: number; recover: number; range: number; speed: number };
  /** Solo sale en los actos: nunca en la partida clásica. */
  actOnly?: boolean;
  /** Lanza por arriba a donde estás: tarda `flight` en caer y hiere solo ese círculo. */
  lob?: { windup: number; recover: number; range: number; flight: number; radius: number };
  /** Al caer deja restos (con la parte `remains` de su vida) y, si nadie los remata en `after` s, se levanta una vez con `hp`. */
  revive?: { after: number; hp: number; remains: number };
  /** Cada `every` s despierto crece un tamaño, hasta `stages` más: suma `hp` (parte de la inicial), `atk` y `size` al cuerpo y al golpe. */
  grow?: { every: number; stages: number; hp: number; atk: number; size: number };
  /** Al herirte te quita `steal` créditos (más el piso) y, si `flee`, huye con ellos esos segundos: matarlo los devuelve; si escapa, se pierden. */
  thief?: { steal: number; flee?: number };
  /** Acto 4: al herirte (cuerpo a cuerpo o con lo que lanza) te sube el Calor esta cantidad. */
  heats?: number;
  /** Acto 4: al empezar a apuntarte da la alarma: despierta a los dormidos en este radio (casillas). */
  alarm?: number;
  /** Acto 5: no ataca; lleva consigo una zona de Cobertura de este radio y guarda las distancias. */
  signal?: { radius: number };
  /** Acto 5: su golpe te aparta estas casillas. */
  push?: number;
  /** Acto 5: su embestida rebota una vez en la pared. */
  bounce?: boolean;
  /** Acto 5: lo que dispara son anuncios. */
  ads?: boolean;
  /** Jefe por fases: no se mueve hasta la última y no usa la ráfaga del jefe de siempre. */
  legacy?: LegacyDef;
  /** Jefe con balizas C2: mientras queden `count` o menos sin cortar se cura `heal` (parte de su vida) por segundo y baliza, y si cae con alguna viva se levanta una vez con `revive` de su vida. */
  beacons?: { count: number; heal: number; revive: number };
  /** Es una baliza de un jefe: no ataca, y cortarla le quita curación y resurrección. */
  beacon?: boolean;
  /** El otro jefe por fases: un núcleo que salta entre nodos. Comparte con `legacy` la parte de fases (`BossBase`). */
  orch?: OrchDef;
  /** No actúa por su cuenta: lo gobierna otro (las copias del Orquestador). */
  inert?: boolean;
  /** Radios propios de choque y de golpe, si no son los de un enemigo normal. */
  size?: { body: number; hurt: number };
  /** Va en pareja, unida por un cable que alterna reposo, aviso y descarga. Si cae uno, el otro se acelera `haste`. */
  link?: { rest: number; warn: number; live: number; width: number; haste: number };
  /** Sale en grupos de `pack`. Si `need` o más están a menos de `gather` unos de otros, tras `warn` s sueltan una descarga conjunta de radio `radius`; `rest` es lo que callan después (y antes de la primera). */
  botnet?: { pack: number; need: number; gather: number; warn: number; radius: number; rest: number };
  /** Escudo frontal: cubre `arc` (medio ángulo, en radianes) hacia donde mira, gira `turn` rad/s hacia ti y se baja `drop` s tras atacar. */
  shield?: { arc: number; turn: number; drop: number };
  /** Repite tu camino: toma los últimos `trail` s, avisa `delay` s y lo recorre a `speed` casillas/s (hiere a `width` de su centro); luego descansa `rest`. Solo lo intenta desde `range`. */
  echo?: { trail: number; delay: number; speed: number; width: number; rest: number; range: number };
  /** No ataca: cada `every` s crea un `pod` (hasta `max` vivos) tras avisar `warn` s dónde saldrá. */
  scaler?: { every: number; warn: number; max: number; pod: string };
}
/** Lo que tienen en común los jefes por fases. */
export interface BossBase {
  /** Parte de la vida en la que empiezan la segunda y la tercera fase, y el nombre de las tres. */
  at: [number, number]; names: [string, string, string];
  /** Radio del cuerpo para chocar y para recibir golpes. */
  body: number; hurt: number;
  /** Al cambiar de fase es intocable este rato. */
  shift: number;
  /** Descanso entre ataques en cada fase. */
  rest: [number, number, number];
}
/** Cifras de El Orquestador. Los tiempos van en segundos y las distancias en casillas. */
export interface OrchDef extends BossBase {
  /** Despliegue: caen `count` cápsulas de radio `radius` tras avisar `warn` s; cada una deja un pod (hasta `max` vivos). */
  deploy: { warn: number; radius: number; count: number; max: number; pod: string };
  /** Balanceador: un haz de `length` y ancho `width` gira media vuelta en `sweep` s, tras avisar `warn` s. */
  beam: { warn: number; sweep: number; length: number; width: number };
  /** Reubicación: salta a otro nodo y golpea un círculo de `radius` al caer, tras avisar `warn` s. */
  jump: { warn: number; radius: number };
  /** Autoescalado: cada `every` ataques se triplica (copias con la parte `hp` de su vida) tras avisar `warn` s. */
  split: { every: number; warn: number; hp: number; copy: string };
  /** Reconciliando: parado `time` s y recibe `bonus` más. */
  sync: { time: number; bonus: number };
  /** Nodo drenado: `rounds` tandas; cada cuarto marcado se riza `warn` s y hiere `live` s. Nunca `max` a la vez. */
  quarters: { warn: number; live: number; rounds: number; max: number };
  /** Reinicio en bucle: `waves` ondas (cuenta atrás `count` s, velocidad `speed`, grosor `width`, hueco `gap`, alcance `reach`) y se apaga `off[n]` s con el bonus de `sync`. */
  loop: { waves: number; count: number; speed: number; width: number; gap: number; reach: number; off: number[] };
}
export type OrchKind = 'deploy' | 'beam' | 'jump' | 'split' | 'sync' | 'quarters' | 'loop' | 'off';
/** Un haz en curso: quién lo emite (el núcleo o una copia), su ángulo inicial, el sentido del giro y si ya ha herido. */
export interface OrchBeam { uid: number; a0: number; dir: 1 | -1; hit?: boolean }
export interface OrchMove {
  kind: OrchKind; age: number; hit?: boolean;
  /** Despliegue: dónde caen las cápsulas. Reubicación: el nodo de destino. Autoescalado: los tres nodos. */
  spots?: Pos[]; to?: number; nodes?: number[];
  /** Balanceador: los haces. */
  beams?: OrchBeam[];
  /** Nodo drenado: la tanda por la que va y los cuartos de esa tanda. Reinicio: la onda por la que va y hacia dónde queda el hueco. */
  round?: number; rooms?: number[]; angle?: number;
  /** Apagado: cuánto dura. */
  time?: number;
}
export interface OrchState {
  /** En qué nodo está (-1: aún en el centro). */
  node: number; rest: number; move: OrchMove | null;
  /** Dónde va la rotación, cuántos ataques lleva desde que se triplicó, si hay copias y cuántos reinicios lleva. */
  next: number; count: number; split: boolean; loops: number;
}
/** Cifras del jefe por fases. Los tiempos van en segundos y las distancias en casillas. */
export interface LegacyDef {
  /** Parte de la vida en la que empiezan la segunda y la tercera fase, y el nombre de las tres. */
  at: [number, number]; names: [string, string, string];
  /** Radio del cuerpo para chocar y para recibir golpes. */
  body: number; hurt: number;
  /** Al cambiar de fase es intocable este rato. */
  shift: number;
  /** Descanso entre ataques en cada fase, y lo que se arrastra por segundo en la última. */
  rest: [number, number, number]; crawl: number;
  tray: { aim: number; lock: number; out: number; hold: number; back: number; length: number; width: number };
  print: { warn: number; bursts: number; count: number; spread: number; speed: number; range: number };
  whip: { windup: number; radius: number; near: number };
  strips: { warn: number; live: number; width: number; period: number };
  summon: { open: number; max: number; id: string };
  hang: { every: number; time: number; bonus: number };
  ring: { charge: number; speed: number; width: number; gap: number; reach: number };
  /** El Firmware: blindado (`armor` = parte del golpe que pasa) hasta que sus golpes llenan su Calor; entonces se cuelga. `per` = parte de su vida que hay que quitarle para llenarlo. */
  overheat?: { armor: number; per: number };
}
export type LegacyMoveKind = 'tray' | 'print' | 'whip' | 'strips' | 'summon' | 'hang' | 'ring';
export interface LegacyMove {
  kind: LegacyMoveKind; age: number; dx: number; dy: number; hit?: boolean;
  /** Bandeja: hasta dónde llega. Impresora: ráfaga por la que va. */
  length?: number; burst?: number;
  /** Franjas: hacia dónde corren y dónde empieza la primera. Anillo: hacia dónde queda el hueco. */
  axis?: 'x' | 'y'; offset?: number; angle?: number;
}
export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface LegacyState {
  /** El Firmware: su Calor (0 a 100). */
  heat?: number;
  phase: 1 | 2 | 3; shift: number; rest: number; move: LegacyMove | null;
  /** Por dónde va la rotación de ataques, el último y cuántos lleva desde que se colgó. */
  next: number; last?: LegacyMoveKind; count: number;
  /** La sala que ocupa: por ahí van las franjas del suelo. */
  area: Rect;
}
/** Un piso de un acto: quién sale en él y qué tiene. */
export interface ActFloor {
  id: string; name: string;
  /** Lo que descubres al entrar, su versión corta si ya habías llegado, y la nota pegada que lo acompaña. */
  line: string; again: string; note: string;
  /** El enemigo que presenta el piso, con cuántos salen seguro; el resto sale de `pool`. */
  signature: { id: string; count: number }; pool: string[];
  /** Mínimo y máximo de élites, si hay máquina expendedora y la moneda permanente que da llegar. */
  elites: [number, number]; shop: boolean; shards: number;
  /**
   * Repartos posibles de las bifurcaciones del piso; cada intento toca uno. Un reparto dice, por bifurcación,
   * las dos salas entre las que se elige, siempre distintas. Todos tienen las mismas bifurcaciones.
   */
  forks?: RoomKind[][][];
  /** El último piso reserva una sala final de al menos este tamaño. */
  finalRoom?: { w: number; h: number };
  /** Carriles de tráfico: cuántos y cada cuántos segundos cambian de sentido (0, nunca). */
  lanes?: { count: number; flip: number };
}
export interface ActDef {
  id: number; bossId: string; floors: ActFloor[];
  /** Cómo se le llama en la base y qué dice el botón de bajar (si no es el de la ambientación). */
  name: string; enter?: string;
  /** Qué falta para abrirlo; se enseña mientras está cerrado. */
  locked?: string;
  /** Parches que se eligen nada más entrar, porque el intento empieza en el nivel 1. */
  startPatches?: number;
  /** Moneda permanente que da el jefe, si no es la de siempre, e informe al vencerlo. */
  bossShards?: number;
  winReport?: (data: RunReport) => string;
  /** Quién sale cuando una terminal sale mal. */
  eventFoes: { script: string; usb: string; secret?: string };
}
/** Modificador de un enemigo de élite. Las reglas dependen de `id`; nombre y texto son de la ambientación. */
export type EliteKind = 'replica' | 'cipher' | 'turbo' | 'root' | 'persist';
export interface EliteDef { id: EliteKind; name: string; desc: string }
export type ItemKind = 'heal' | 'energy' | 'cleanse' | 'armor' | 'weapon';
export interface ItemDef { id: string; name: string; sprite: string; kind: ItemKind; power: number; minFloor: number }
/** Textos del motor que dependen de la ambientación. */
export type Slot = 'weapon' | 'armor' | 'module';
/** 0 común, 1 raro, 2 épico. */
export type Rarity = 0 | 1 | 2;
/**
 * Una pieza de equipo. `base` es el id del arma de la clase, de la armadura o, en un módulo, de su efecto.
 * `bonus` es el ataque que suma un arma.
 */
export interface Gear {
  uid: number; slot: Slot; base: string; rarity: Rarity; bonus: number; effect?: string;
  /** Copia sacada del almacén: no se vende ni se rescata, porque el original sigue guardado. */
  kept?: boolean;
}
export interface Equipment { weapon: Gear; armor: Gear | null; modules: (Gear | null)[] }
/** Efecto de una pieza. Las reglas dependen de `kind`; nombre y texto (raro y épico) son de la ambientación. */
export interface EffectDef { id: string; kind: EffectKind; slot: Slot; name: string; desc: [string, string] }
/** Mejora de un solo intento. */
export interface PatchDef { id: string; kind: PatchKind; name: string; desc: string; max: number; requires?: string }
/** Salas entre las que se elige en una bifurcación: armario con dos cajas, máquina expendedora, incidente, café o terminal. */
export type RoomKind = 'stash' | 'shop' | 'incident' | 'coffee' | 'event' | 'pipeline';
/** Lo que puede haber en una terminal sin bloquear. Las reglas dependen de `id`; los textos son de la ambientación. */
export type EventKind = 'script' | 'backup' | 'port' | 'disk' | 'usb' | 'pipeline' | 'migration' | 'secret' | 'rmrf' | 'playbook' | 'ventilador';
/** Las cifras de un suceso, para anunciarlas antes de elegir. `risk` es la probabilidad de que salga mal. */
export interface EventTerms {
  risk: number; coins: number; heal: number; cost: number; lose: number; shards: number;
  /** Pipeline: la oleada que toca (1 a 3). Migración: la pieza que se cambiaría. Parche: el que se perdería. */
  stage: number; piece: string; patch: string;
}
export interface EventDef {
  id: EventKind; name: string; line: string;
  /** Solo sale en este acto. Sin él, en todos. */
  act?: number;
  gain: (t: EventTerms) => string; loss: (t: EventTerms) => string;
  /** Lo que se cuenta después, según haya salido. */
  won: (t: EventTerms) => string; lost?: string;
}
/** Una de las salas de una bifurcación y las casillas de pasillo donde se cierra: la de entrada y la de salida. */
/** `done`: el incidente ya está cerrado, en la sala del café ya has elegido o la terminal ya está usada. */
/** `event`: lo que hay en la terminal de una sala de evento. */
export interface Door {
  kind: RoomKind; room: { x: number; y: number; w: number; h: number }; gates: number[]; done?: boolean; event?: EventKind;
  /** Pipeline: oleadas superadas y si hay una en marcha (la sala está cerrada). */
  wave?: number; running?: boolean;
}
/** `chosen` es la sala en la que has entrado: las demás quedan cerradas. */
/** `locked`: la sala en la que has entrado también está cerrada, hasta que acabes con lo que hay dentro. */
export interface Fork { options: Door[]; chosen?: number; seen?: boolean; locked?: boolean }
/** Las puertas de un piso. Si `floor` no es el piso en el que estás, no cuentan. */
export interface Routes { floor: number; forks: Fork[] }
export interface ShopEntry { price: number; item?: string; gear?: Gear; sold?: boolean }
export interface Shop extends Pos { stock: ShopEntry[] }
/** `rare`: la pieza que sale es rara o mejor. */
export interface Chest extends Pos { open: boolean; rare?: boolean }
export interface Loot extends Pos { gear: Gear }
/** Estallido que crece desde un punto y hiere al llegar a cada cuerpo. */
export interface Pulse extends Pos { age: number; time: number; radius: number; damage: number; kind: 'burst' | 'thorns'; hits: number[] }
/** Historia de la campaña: sus tickets. */
export interface ThemeStory { tickets: import('./story').TicketDef[]; cast: Record<string, import('./dialogue').Member>; lines: import('./dialogue').LineDef[] }
export interface ThemeText {
  start: string; stairsFound: string; noStairs: string; lastFloor: string; floorDown: (floor: number) => string;
  killed: (name: string) => string; levelUp: (level: number) => string; summons: (name: string) => string;
  picked: (name: string) => string; used: (name: string) => string; cast: (name: string) => string;
  inventoryFull: string; maxed: string; noEnergy: string; noTargetReach: string; noTargetNear: string; nothingToClean: string;
  hurtBy: (source: string, damage: number) => string;
  bagFull: string; wears: (name: string) => string; stored: (name: string) => string;
  chest: (coins: number) => string; patched: (name: string) => string;
  bought: (name: string, price: number) => string; sold: (name: string, price: number) => string;
  noCoins: string; noShop: string; shopFound: string; scanned: string;
  noSellCopy: string;
  floorNamed: (floor: number, name: string) => string;
  forkSeen: string; sealed: (name: string) => string;
  pipelineSeen: string;
  incidentOpen: string; incidentClosed: string; coffeeSeen: string; noCoffee: string;
  coffeeDrunk: (healed: number) => string; docsRead: string;
  eventSeen: string; noTerminal: string;
  eliteSeen: (name: string, desc: string) => string; eliteDown: (name: string, shards: number) => string; copyName: (name: string) => string;
}
export interface RunReport { className: string; floor: number; level: number; seconds: number; kills: number; cause: string; seed: number }
/** Textos de la base y del progreso permanente. */
export interface ThemeBase {
  title: string;
  /** Lo que se lee al llegar a la base, según qué noche de guardia es y cómo acabó la anterior. */
  arrive: (night: number, last: 'first' | 'dead' | 'won' | 'idle') => string;
  stations: Record<StationId, { name: string; hint: string }>;
  upgrades: Record<UpgradeKind, { name: string; desc: string }>;
  campaign: string; campaignHint: string; classic: string; classicHint: string; backToBase: string; toRescue: string;
  enter: string; rescueTitle: (won: boolean) => string; rescueHint: (picks: number) => string;
  keeps: string; loses: string;
}
/** Textos de la interfaz propios de la ambientación. */
export interface ThemeUi {
  base: ThemeBase;
  tagline: string; helpNote: string; levelUpShout: string; evadeShout: string; interruptShout: string; shatterShout: string;
  deathReport: (r: RunReport) => string; winReport: (r: RunReport) => string;
  /** El final del acto, y lo que grita el jefe al soltar procesos y al colgarse. */
  actWinReport: (r: RunReport) => string; legacySlots: string; legacyHang: string; orchSplit: string; orchSync: string; orchOff: string; orchDown: string;
  rarities: [string, string, string]; slots: Record<Slot, string>;
  coins: string; shards: string; shop: string; shopGreeting: string;
  patchTitle: string; patchHint: string;
  /** Cómo se anuncia cada sala en su cartel. */
  rooms: Record<RoomKind, string>;
  /** Los gritos al abrirse y cerrarse un incidente, y las dos cosas que se pueden hacer en la sala del café. */
  incidentShout: string; resolvedShout: string;
  /** Acto 3: el grito y el aviso del Escalado. */
  escalateShout?: string; escalateLog?: string;
  /** Pipeline: el grito al lanzar cada oleada y al superarla (build, test, deploy). */
  pipelineShout: [string, string, string]; pipelineDone: [string, string, string];
  /** La ventana de la terminal. `idle`: motivos por los que un suceso no se puede aceptar ahora. */
  terminal: { title: string; hint: string; gain: string; loss: string; accept: string; leave: string; leaveHint: string; full: string; nothingNew: string; noPatches: string; launch: string; keep: string; stage: (n: number) => string; good: string; bad: string };
  coffee: { title: string; hint: string; drink: string; drinkHint: (heal: number) => string; read: string; readHint: string; full: string; nothingNew: string };
}
/** Textos del modo oleadas. */
export interface ThemeWaves {
  name: string; hint: string; button: string;
  start: (n: number) => string; startLog: (n: number) => string; bossShout: string; bossLog: (n: number) => string;
  cleared: (n: number) => string; restHint: (seconds: number) => string; bar: (n: number, left: number) => string;
  best: (n: number) => string; report: (n: number, kills: number, best: number, record: boolean) => string;
}
export interface Theme {
  id: string; text: ThemeText; ui: ThemeUi;
  title: string; floors: number; bossId: string; minionId: string;
  /** Pisos del acto de la campaña. `floors` sigue siendo la partida clásica. */
  acts?: ActDef[];
  /** Tickets de la campaña; sin ellos no hay misiones. */
  story?: ThemeStory;
  /** Logros de la ambientación. */
  achievements?: import('./achievements').AchievementDef[];
  /** Guardia 24/7. Sin esto no hay modo oleadas. */
  waves?: ThemeWaves;
  classes: ClassDef[]; enemies: EnemyDef[]; items: ItemDef[]; elites: EliteDef[];
  effects: EffectDef[]; patches: PatchDef[];
  events: EventDef[];
  words: { hp: string; energy: string; hazard: string; stairs: string };
}
/** Posiciones en casillas, con decimales. El centro de la casilla (3,4) es (3.5,4.5). */
export interface Enemy extends Pos {
  uid: number; def: string; hp: number; maxHp: number; awake: boolean;
  cooldown: number; special: number; stun: number; flash: number; kx: number; ky: number;
  /** Ataque en curso. Opcional: las partidas guardadas antes no lo tienen. */
  act?: EnemyAct | null;
  /** Espera hasta que las llamas del cortafuegos puedan volver a quemarlo. */
  burn?: number;
  /** Élites: modificador, escudo que queda y cuánto falta para volver a manchar el suelo. */
  elite?: EliteKind; guard?: number; trail?: number;
  /** Copia nacida de un Replicado. Mientras `born` es positivo está saliendo y no se le puede tocar. */
  copy?: boolean; born?: number;
  /** Restos: segundos que faltan para que se levante. `risen`: ya se ha levantado una vez. */
  down?: number; risen?: boolean;
  /** Ladrón: créditos que lleva robados y segundos que le quedan de huida. */
  loot?: number; flee?: number; alarmed?: boolean;
  /** Jefe con balizas: ya ha avisado de que las cortaste todas. */
  cut?: boolean;
  /** Cuánto ha crecido y cuánto lleva acumulado para el siguiente tamaño. */
  size?: number; growth?: number;
  /** Pareja: uid del otro. `wire` es el reloj del cable (lo lleva el de uid menor) y `zapped` evita repetir la descarga. */
  link?: number; wire?: number; zapped?: boolean;
  /** Se ha quedado sin pareja y va acelerado. */
  solo?: boolean;
  /** Forma parte de un incidente abierto: la sala no se reabre mientras quede alguno. */
  incident?: boolean;
  /** Estado del jefe por fases. `heir`: invocado por él; no da premio. */
  boss?: LegacyState; heir?: boolean;
  /** Estado de El Orquestador (además de `boss`, que lleva fase y sala). */
  orch?: OrchState;
  /** Descarga de grupo: segundos acumulados (negativo mientras descansa). */
  charge?: number;
  /** Escudo: hacia dónde mira (radianes), segundos que lo tiene bajado y si estaba atacando el tick anterior. */
  face?: number; lower?: number; acting?: boolean;
  /** Réplica con retardo: su recorrido en curso. */
  echo?: EchoRun;
  /** Autoescalador: dónde va a salir el siguiente pod y cuánto lleva avisando; `owner` en un pod, quién lo creó. */
  build?: { at: Pos; age: number }; owner?: number;
}
/** El recorrido de una Réplica: `phase` aviso o carrera, `i` el tramo por el que va y `hit` si ya ha herido. */
export interface EchoRun { phase: 'warn' | 'run'; age: number; path: Pos[]; i: number; hit?: boolean }
/** Una franja del suelo que arrastra: casillas de (x0, y0) a (x1, y1) incluidas. `sign` es el sentido y `flip` los segundos que tarda en invertirse (0, nunca). */
export interface Lane { x0: number; y0: number; x1: number; y1: number; axis: 'x' | 'y'; sign: 1 | -1; flip: number }
export interface EnemyAct { kind: 'melee' | 'shot' | 'lob'; phase: 'wind' | 'strike'; age: number; dx: number; dy: number; hit?: boolean; bounced?: boolean }
/** Acto 5: zona fija de Cobertura. `off`: segundos que le quedan apagada; `pressed`: estabas encima de su regleta. */
export interface Zone { x: number; y: number; r: number; strip: Pos; off: number; pressed?: boolean }
export interface Projectile extends Pos {
  uid: number; vx: number; vy: number; ttl: number; damage: number;
  friendly: boolean; pierce: boolean; source: string; hits: number[];
  /** Cómo se dibuja un disparo enemigo que no es el de siempre. */
  look?: 'paper' | 'ad';
  /** Opcionales (según el arma): radio de impacto, empujón, aturdimiento y parte de la defensa que resta. */
  r?: number; knock?: number; stun?: number; armor?: number;
}
/** Algo lanzado por arriba: va de (x, y) a (tx, ty) y hiere allí al caer, sin que lo paren las llamas. */
export interface Lob extends Pos { tx: number; ty: number; age: number; time: number; r: number; damage: number; source: string; heat?: number }
/** Golpe cuerpo a cuerpo en curso. `at` es donde ha caído un golpe pesado. */
export interface Swing { angle: number; side: 1 | -1; age: number; hits: number[]; at?: Pos | null }
/** Esquiva en curso (o la última, ya terminada). `saved` indica que ya ha evitado algo. */
export interface Dash {
  x: number; y: number; age: number; saved?: boolean;
  /** Desde dónde salió y a quién ha herido ya (esquivas que hacen daño). */
  from?: Pos; hits?: number[];
}
export interface Moment extends Pos { hp: number }
/** Algo que un escaneo ha localizado. `sprite` es el de un objeto suelto (o el disfraz de un emboscador). */
export type Mark = Pos & { kind: 'item' | 'gear' | 'chest' | 'shop' | 'stairs'; sprite?: string; gear?: Gear };
/** Onda de área en curso. */
export interface Wave extends Pos { age: number; damage: number; hits: number[] }
export interface Input { mx: number; my: number; aim: Pos | null; attack: boolean; /** Se ha pulsado esquivar. */ dodge?: boolean }
export interface GroundItem extends Pos { def: string }
export interface Player extends Pos {
  cls: ClassId; hp: number; maxHp: number; cpu: number; maxCpu: number; atk: number; def: number;
  level: number; xp: number; shield: number; shieldTurns: number;
  armor: string | null; weapon: string | null; inventory: string[];
  dirX: number; dirY: number; attackCd: number; skillCd: number; invuln: number; hazardCd: number;
  /** Opcional: las partidas guardadas antes no lo tienen. */
  swing?: Swing | null;
  /** Por dónde has pasado y con cuánta integridad, para poder rebobinar. */
  history?: Moment[];
  /** Arma elegida al empezar el intento. */
  arm?: string;
  dash?: Dash | null; dashCd?: number; dashBuffer?: number;
  /**
   * Equipo, mochila y parches. Opcionales: las partidas anteriores no los tienen y al cargarlas se crean.
   * `arm`, `weapon` y `armor` se mantienen al día para que una versión anterior pueda seguir la partida.
   */
  gear?: Equipment; bag?: Gear[]; patches?: string[];
  /** Segundos que quedan pegando más fuerte, y si el siguiente ataque salta a más enemigos. */
  boost?: number; relay?: boolean;
  /** El ataque en curso aún puede soltar su descarga: a cuántos. */
  arc?: number;
}
export type GameEvent = 'shoot' | 'swing' | 'hit' | 'hurt' | 'kill' | 'pickup' | 'use' | 'skill' | 'stairs' | 'levelup' | 'death' | 'win' | 'deny' | 'block' | 'burn' | 'rewind'
  | 'whip' | 'heavy' | 'blast' | 'spread' | 'dodge' | 'evade' | 'warn' | 'bite' | 'quake' | 'lunge'
  | 'chain' | 'burst' | 'chest' | 'equip' | 'patch' | 'buy' | 'sell' | 'elite' | 'guard' | 'shatter' | 'split'
  | 'down' | 'revive' | 'lob' | 'land' | 'grow' | 'zap' | 'unlink'
  | 'phase' | 'tray' | 'print' | 'lash' | 'strips' | 'surge' | 'slots' | 'hang' | 'ring' | 'shutdown' | 'seal'
  | 'incident' | 'resolved' | 'rest' | 'hack' | 'hackbad';
export interface GameState {
  version: 2; seed: number; rng: number; floor: number; ticks: number; kills: number; nextUid: number;
  w: number; h: number; tiles: number[]; seen: number[]; hazard: number[];
  stairs: Pos | null; player: Player; enemies: Enemy[]; items: GroundItem[]; projectiles: Projectile[];
  /** Opcional: las partidas guardadas antes no lo tienen. */
  wave?: Wave | null;
  /** Acto al que pertenece el intento (sin esto, los cinco pisos de siempre) y lo que está cayendo. */
  act?: number; lobs?: Lob[]; lanes?: Lane[];
  /** Acto 3: la barra de Alerta (0 a 100). */
  alert?: number;
  /** Acto 5: zonas de Cobertura fijas, la CPU que se va acumulando y el empujón en curso. */
  zones?: Zone[]; signal?: number; shove?: { x: number; y: number; t: number };
  /** Acto 4: la barra de Calor (0 a 100) y los segundos que quedan de throttling. */
  heat?: number; throttle?: number;
  /** Bifurcaciones del piso y qué has elegido en cada una. */
  routes?: Routes;
  /** Monedas del intento y moneda permanente ganada en él (`banked`: la parte ya sumada al perfil). */
  coins?: number; shards?: number; banked?: number;
  /** Cuentas del intento para los tickets de la historia: cajas abiertas y etapas de Pipeline superadas. */
  tally?: { chests: number; stages: number };
  chests?: Chest[]; loot?: Loot[]; shop?: Shop | null; pulses?: Pulse[];
  /** Intento de campaña (sin esto, es una partida clásica) y piezas de más que podrás rescatar al acabar. */
  mode?: 'campaign' | 'waves'; rescueBonus?: number;
  /** Guardia 24/7: el director de oleadas (ver waves.ts). */
  arena?: import('./waves').Arena;
  /** El intento ya ha dejado su rescate pendiente. */
  settled?: boolean;
  /** Piso para el que se crearon las cajas y la tienda. */
  built?: number;
  /** Parches entre los que hay que elegir; mientras tanto la partida no avanza. */
  offer?: string[] | null;
  /** Elecciones de parche que quedan después de la que está abierta. */
  picks?: number;
  /** Piso escaneado: mientras estés en él, se marca lo que queda por recoger. */
  scanned?: number;
  /** Élites de más que esperan en el piso siguiente, y los sucesos que ya han salido en este intento. */
  extraElites?: number; events?: EventKind[];
  log: string[]; status: 'playing' | 'dead' | 'won'; cause: string;
}
