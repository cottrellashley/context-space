/**
 * Three tables, which a generator reads.
 *
 * A setting says what a stretch of ground was like for a stretch of time: its weather, its cover and what stood and lived
 * on it. A kind is one of those things: a tree, an animal, a house. A step is what something is made of at one size, and
 * its parts are steps again, down to the last thing that anybody has measured.
 *
 * Lengths are in metres, heat is in degrees Celsius, rain in millimetres, and a year is that of the calendar, with a year 0.
 */
export type Sure = 'measured' | 'modelled' | 'guess';
/** The least and the most that is usual. A generator draws from between them. */
export type Range = readonly [low: number, high: number];

interface Known {
  readonly sure: Sure;
  /** Names in sources.json. */
  readonly sources: readonly string[];
  /** How it was come by, or what is in doubt. For whoever draws it, and for the page. */
  readonly note?: string;
}

/** A piece of the Earth, on today's map. What has drifted since is found by where it is now. */
export type Where =
  | { readonly at: readonly [lon: number, lat: number]; readonly within: number }
  | { readonly box: readonly [west: number, south: number, east: number, north: number] }
  /** By what grows there today, on the map in zones.json. For the last 11,700 years. */
  | { readonly zone: Zone }
  /** By how far it lay from the equator at the time, in degrees, on either side. For older ages, and for the sea. */
  | { readonly belt: readonly [from: number, to: number]; readonly on: 'land' | 'sea' }
  | { readonly everywhere: 'land' | 'sea' };

/** The great kinds of country, after Dinerstein and others (2017). */
export type Zone =
  | 'rainforest'
  | 'dry-forest'
  | 'savanna'
  | 'mixed-forest'
  | 'conifer-forest'
  | 'taiga'
  | 'steppe'
  | 'wet-grass'
  | 'mountain-grass'
  | 'tundra'
  | 'mediterranean'
  | 'desert'
  | 'mangrove'
  | 'ice';
/** Where a kind is at home. Beasts and plants of the same country differ from one of these to the next. */
export type Realm =
  | 'north-america'
  | 'south-america'
  | 'europe-and-north-asia'
  | 'africa'
  | 'madagascar'
  | 'south-asia'
  | 'australia'
  | 'pacific'
  | 'antarctica'
  | Ocean;
export type Ocean = 'atlantic' | 'indian-ocean' | 'pacific-ocean';

/** What the ground is covered with. Each cover has its own mixture of kinds. */
export type Cover =
  | 'forest'
  | 'swamp'
  | 'marsh'
  | 'grass'
  | 'scrub'
  | 'field'
  | 'pasture'
  | 'orchard'
  | 'town'
  | 'road'
  | 'bare'
  | 'beach'
  | 'river'
  | 'sea'
  /** A few huts or tents, and a cluster of houses that is not a town. */
  | 'camp'
  | 'village';

export interface Patch extends Known {
  readonly cover: Cover;
  /** Who claims a spot first. The first that wants it has it, and the last takes what is left. */
  readonly rank: number;
  /** The share of the setting. The shares of one setting add up to 1. */
  readonly share: number;
  /** How wide one piece of it is. */
  readonly across: Range;
  /** Where in the setting it is found. */
  readonly lies: 'any' | 'high' | 'low' | 'water';
  /** What the ground itself is: a step. */
  readonly ground: string;
  readonly holds: readonly Holds[];
  /** How people laid it out, where it was not left to chance. */
  readonly plan?: Streets | Plots;
}
export interface Streets {
  readonly streets: 'grid' | 'grown';
  /** Along the longer side, and along the shorter. */
  readonly block: readonly [long: number, short: number];
  readonly plot: readonly [front: number, deep: number];
  readonly street: number;
  /** Degrees from east to the long streets, against the clock. */
  readonly turn: number;
}
export interface Plots {
  readonly plots: readonly [long: number, short: number];
  readonly edge: 'fence' | 'hedge' | 'wall' | 'none';
}

export interface Holds {
  /** A kind. */
  readonly kind: string;
  /** How many there are on a square kilometre of this cover. */
  readonly many: Range;
  /** The only realms where it is found. Left out where it is everywhere in this setting. */
  readonly in?: readonly Realm[];
  /** The only half of the Earth where it is found. */
  readonly half?: 'north' | 'south';
  /** For a living: the only regions of ways.json where it is found, or those where it is not. */
  readonly only?: readonly string[];
  readonly not?: readonly string[];
  /** The years in which it is found there, where they are not those of the setting. */
  readonly from?: number;
  readonly to?: number;
}

export interface Setting extends Known {
  readonly id: string;
  readonly name: string;
  readonly where: Where;
  readonly from: number;
  readonly to: number;
  /** How many years it took until all of it was like this. Left out where that is not known to be quick. */
  readonly comes?: number;
  /** The date this was written for. The further from it, the less it is worth. */
  readonly best: number;
  readonly climate: Known & {
    /** The mean of each month, from January. */
    readonly heat: readonly number[];
    readonly rain: readonly number[];
    /** Parts in a million. */
    readonly co2: number;
    /** Hours from one noon to the next. */
    readonly day: number;
  };
  /** Metres of the sea above today's. */
  readonly sea: number;
  /** Where the ground was on the globe. Left out where it has not moved to speak of. */
  readonly lay?: Known & { readonly at: readonly [lon: number, lat: number] };
  /** How far the ground goes up and down, over how many metres. */
  readonly relief: Known & { readonly height: Range; readonly over: number };
  readonly patches: readonly Patch[];
  /** What is known to have been at a spot. It comes before anything by chance. */
  readonly lines?: readonly Line[];
  readonly areas?: readonly Area[];
  readonly say: string;
}

export interface Line extends Known {
  readonly id: string;
  readonly name: string;
  readonly cover: Cover;
  readonly wide: number;
  readonly along: readonly (readonly [lon: number, lat: number])[];
}
export interface Area extends Known {
  readonly id: string;
  readonly name: string;
  readonly cover: Cover;
  /** Rings, the outer one first. */
  readonly rings: readonly (readonly (readonly [lon: number, lat: number])[])[];
}

/** The ways of living that archaeologists were asked about, region by region. */
export type Way = 'foraging' | 'herding' | 'shifting' | 'farming' | 'cities';
/**
 * How people lived by one of those ways, in some regions for some time. It is laid over the wild country. How much of the
 * land it takes comes from peopled.ts and the map in ways.json.
 */
export interface Living extends Known {
  readonly id: string;
  readonly name: string;
  readonly way: Way;
  /** Names of regions in ways.json. */
  readonly regions: readonly string[];
  readonly from: number;
  readonly to: number;
  /** The land that they made their own. The shares are of that land, and add up to 1. */
  readonly patches: readonly Patch[];
  /** What they brought to country that stayed wild, by its cover. The numbers are for where this way of living was the main one. */
  readonly adds?: readonly { readonly to: readonly Cover[]; readonly holds: readonly Holds[] }[];
  readonly say: string;
}

export type Shape =
  | 'broadleaf'
  | 'conifer'
  | 'palm'
  | 'tree-fern'
  | 'shrub'
  | 'fern'
  | 'grass'
  | 'herb'
  | 'reed'
  | 'four-legs'
  | 'two-legs'
  | 'bird'
  | 'fish'
  | 'snake'
  | 'frog'
  | 'turtle'
  | 'crocodile'
  | 'insect'
  | 'paddles'
  | 'shell'
  | 'coiled-shell'
  | 'lobster'
  | 'coral'
  | 'mat'
  | 'cactus'
  | 'tent'
  | 'person'
  | 'house'
  | 'fence'
  | 'boat'
  | 'cart';

/**
 * What something that was built looks like from outside, simply enough to be drawn. A house or tent has all but `on` and `like`.
 * A boat or cart has only `like`. All of it is ours, read from `look`, and a guess where that says nothing.
 */
export interface Form {
  /** `long` is clearly longer than it is deep, and `court` stands round a yard of its own. */
  readonly plan?: 'round' | 'square' | 'long' | 'court';
  /** `stepped` goes up in terraces, and a `barrel` is an arch all along. */
  readonly roof?: 'gable' | 'hip' | 'flat' | 'cone' | 'dome' | 'barrel' | 'stepped' | 'none';
  /** How far up the walls go, as a share of the whole height with what it stands on. 0 where the roof reaches the ground. */
  readonly walls?: number;
  readonly floors?: number;
  /** What it stands on, or `sunk` where its floor is dug into the ground. */
  readonly on?: 'stilts' | 'mound' | 'sunk';
  /** Which of the colours of the kind the walls and the roof have, counted from 0. */
  readonly colours?: { readonly wall: number; readonly roof: number };
  /** A name for what no plan and roof can tell, such as a mosque or a ship. */
  readonly like?: string;
}

export interface Kind extends Known {
  readonly id: string;
  readonly name: string;
  /** The name that science gives it. */
  readonly latin?: string;
  readonly shape: Shape;
  /** How high a grown one stands: most are above the first, and most are below the second. */
  readonly high: Range;
  /** How long it is, or how wide its crown or its front is. The same holds. */
  readonly wide: Range;
  /** How many years one lasts. */
  readonly life: Range;
  /** The years until it has its full size. Nothing for what is built. */
  readonly grows: number;
  /** Metres in a second at an easy pace. Left out for what stays where it is. */
  readonly moves?: number;
  /** Colours as #rrggbb, the most of it first. */
  readonly colours: readonly string[];
  /** Whether the colours are known, or only likely. */
  readonly coloursSure: Sure;
  /** How many keep together. */
  readonly together?: Range;
  /** The months in which it is to be seen, or in leaf. Left out where that is all of them. */
  readonly months?: readonly number[];
  readonly awake?: 'day' | 'night' | 'dusk' | 'any';
  readonly doing?: readonly (
    | 'stands'
    | 'grazes'
    | 'walks'
    | 'runs'
    | 'flies'
    | 'swims'
    | 'hides'
    | 'hunts'
    | 'works'
  )[];
  /** What it is made of where the reader goes into it: the outside first. Each is a step. */
  readonly made: readonly string[];
  /** For a house, tent, boat or cart. */
  readonly form?: Form;
  /** What to look for, for whoever draws it. */
  readonly look: string;
  readonly say: string;
}

export interface Step extends Known {
  readonly id: string;
  readonly name: string;
  readonly level:
    | 'thing'
    | 'tissue'
    | 'cell'
    | 'inside'
    | 'molecule'
    | 'atom'
    | 'nucleus'
    | 'particle'
    | 'unknown';
  /** How wide one is. A point that nobody has seen the size of has the least width that was tested. */
  readonly across: Range;
  /** Whether that is the size of it, or only the most that it could be. */
  readonly size?: 'at-most' | 'cloud';
  readonly parts: readonly Part[];
  readonly colours?: readonly string[];
  readonly look: string;
  readonly say: string;
}
export interface Part {
  /** A step. */
  readonly of: string;
  /** How many of them there are in one of these. */
  readonly many: Range;
  readonly lie:
    | 'layer'
    | 'packed'
    | 'grid'
    | 'chain'
    | 'helix'
    | 'ring'
    | 'middle'
    | 'scattered'
    | 'cloud'
    | 'around';
  /** The one that a reader comes to who goes straight in. There is one in each step that has parts. */
  readonly way?: true;
}
