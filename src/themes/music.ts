/**
 * Cómo se escribe una canción. Son datos de la ambientación; los toca src/ui/music.ts.
 *
 * Cada compás son 16 pasos. Las notas se escriben separadas por espacios («A2», «C#4», «Bb3»):
 * «.» es silencio y «-» alarga la nota anterior. La percusión es una letra por paso: «x» golpea,
 * «o» golpea flojo y «.» calla. Las barras «|» y los espacios de la percusión solo separan a la vista.
 */
export interface Part {
  /** Un acorde por compás, de grave a agudo: «A3 C4 E4». Lo usan el colchón y el arpegio. */
  chords: string[];
  /** Una línea por compás. Si hay menos líneas que compases, se repiten. */
  bass?: string[]; lead?: string[];
  kick?: string[]; snare?: string[]; hat?: string[];
  /** Chasquido seco de relé. */
  click?: string[];
  /** Percusión y bajo que solo suenan en combate. */
  warKick?: string[]; warSnare?: string[]; warHat?: string[]; warBass?: string[];
  /** Orden en que el arpegio de combate recorre el acorde (posiciones desde 0; la última sube de octava). */
  arp?: number[];
}
export interface Song {
  /** Negras por minuto. */
  bpm: number;
  parts: Record<string, Part>;
  /** Orden de las partes. Al acabar vuelve a empezar, salvo en los remates. */
  order: string[];
  /** Timbres de este tema. Lo que no se diga suena como en el piso 1. */
  tone?: {
    lead?: OscillatorType; leadVol?: number; leadCut?: number; bass?: OscillatorType; bassVol?: number;
    /** Cuánto suena el colchón y cuánto el eco, respecto a lo normal (1). */
    pad?: number; echo?: number;
    /** Vaivén del colchón, en centésimas de semitono, como una cinta gastada. */
    wow?: number;
  };
}
export interface Soundtrack {
  /** Menú y base. */
  menu: Song;
  /** Partida clásica. */
  classic: Song;
  /** Un tema por piso del acto, en orden. */
  floors: Song[];
  boss: Song;
  /** Los temas propios de cada acto (por su número), si no son los del acto 1. */
  acts?: Record<number, { floors: Song[]; boss: Song }>;
  /** Remates de una vez al terminar el intento. */
  win: Song; lose: Song;
}
