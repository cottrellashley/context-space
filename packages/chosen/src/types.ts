export type Type = 'universe' | 'galaxy' | 'system' | 'star' | 'black-hole' | 'planet' | 'moon' | 'small';
export type Sure = 'measured' | 'modelled' | 'guess';
/** What a stage looks like, in one word. */
export type Looks =
  | 'gas-cloud'
  | 'disc'
  | 'star'
  | 'giant-star'
  | 'burst'
  | 'white-dwarf'
  | 'neutron-star'
  | 'black-hole'
  | 'molten'
  | 'rock'
  | 'ocean'
  | 'ice'
  | 'cloud'
  | 'gas-bands'
  | 'fog'
  | 'galaxy';

/** A date is in years before 2026, and the future is negative. */
export type Ago = number;

/** What is known of an amount at a date. A value of null says that it has none from there on. */
export type Key = readonly [at: Ago, value: number | null, sure: Sure, sources: readonly string[]];
export interface Amount {
  /** How to fill in between two keys: by even steps, or by even shares. */
  readonly between: 'linear' | 'log';
  /** Oldest first. */
  readonly keys: readonly Key[];
}
export type AmountName =
  /** Metres from side to side. */
  | 'across'
  /** The surface, or the tops of the clouds. */
  | 'kelvin'
  /** Times the light of the Sun today. */
  | 'light'
  /** Kilograms. */
  | 'mass'
  /** Metres across the gas that it has thrown off. */
  | 'cloud';

export interface Stage {
  readonly id: string;
  readonly name: string;
  /** When it starts. It lasts until the next one. */
  readonly at: Ago;
  readonly looks: Looks;
  readonly say: string;
  /** What is seen and how it moves, for whoever draws it. */
  readonly look: string;
  /** A few sentences for a reader who stops here. */
  readonly read: string;
  /** How many seconds it deserves on the screen. */
  readonly watch: number;
  readonly sure: Sure;
  readonly sources: readonly string[];
  /** Where the sources disagree. */
  readonly dispute?: string;
}

/** What to hold the view on, before a thing exists. */
export interface Before {
  readonly from: Ago;
  readonly to: Ago;
  /** The id of another thing. */
  readonly show: string;
  /** The width of view in which a change can be seen, in metres. */
  readonly across: number;
  readonly say: string;
}

/** When there were first such things, for one that stands for its kind. */
export interface Since {
  readonly at: Ago;
  readonly sure: Sure;
  readonly sources: readonly string[];
  /** How the date was come by. */
  readonly note: string;
}

export interface Thing {
  readonly id: string;
  readonly name: string;
  readonly type: Type;
  /** What sort of its type it is. */
  readonly kind: string;
  /** The real one through which the kind is told. */
  readonly real?: string;
  readonly say: string;
  readonly within?: string;
  readonly began: Ago;
  /** The earliest and the latest that sources allow. */
  readonly between: readonly [Ago, Ago];
  /** What is one of a kind, such as the Earth, has none: its own dates say it. */
  readonly since?: Since;
  readonly ends?: Ago;
  readonly before: readonly Before[];
  readonly amounts: Readonly<Partial<Record<AmountName, Amount>>> & { readonly across: Amount };
  /** For what does not shine by its own heat. */
  readonly colours?: readonly (readonly [at: Ago, hex: string])[];
  readonly stages: readonly Stage[];
}

export interface Source {
  readonly cite: string;
  readonly url: string;
}
