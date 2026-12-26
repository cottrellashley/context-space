/**
 * What there is to learn, and what leans on what. Everything in `content/` is one of the things described here, and
 * `content/README.md` says how to add one.
 *
 * The same few words are used throughout. `name` is what a thing is called and `say` is what it is, in a sentence or two.
 * A list called `order` says only in what order things come: what belongs somewhere says so itself, and what an `order`
 * does not name comes after the rest.
 */

/**
 * The name of a file in `content/` without its ending, or of a folder there. A thing is found by it, and it is part of
 * addresses, so once it is out it does not change.
 */
export type Id = string;

/** Which world a thing belongs to: what there is, what minds make, or mathematics. It decides the ink. */
export type World = 'matter' | 'mind' | 'maths';

/** A place on a sheet, counted from its top left corner. */
export type Spot = readonly [x: number, y: number];

/** Other things of the same kind, each with a few words that say why. They are shown in the order they are written in. */
export type Reasons = Readonly<Record<Id, string>>;

export interface Link {
  readonly name: string;
  readonly url: string;
}

// ------------------------------------------------------------------------------------------------- fields and plates

/** One of the fields that people divide knowledge into. In `fields/<id>.json`. */
export interface Field {
  readonly id: Id;
  /** As a heading: "Logic and reason". */
  readonly name: string;
  /** Where there is less room, as on the chart: "Logic". Left out, it is the name. */
  readonly short?: string;
  readonly world: World;
  /** One short sentence: "How people live together." */
  readonly say: string;
  /** Words of `say` that lead to a page inside this one, and the name of that page. */
  readonly door?: readonly [words: string, page: string];

  /** Where it lies on the axis of size: "from a grain of rock to a planet". */
  readonly scale: string;
  /** Where it lies on the axis of complexity: "simple parts, acting together". */
  readonly complexity: string;
  /** How long there has been any of it: "for 4.6 billion years". */
  readonly time: string;
  /** The same as a number of ages back from today, for the drawing. 1.5 is half way from the second age to the third. */
  readonly since: number;

  /** The drawing that stands for the whole field. */
  readonly hero: string;
  /** The drawings on its page, from the smallest thing to the largest. Each has some of its plates under it. */
  readonly figures: readonly Figure[];
  /** Its plates, in the order in which they build on each other. */
  readonly order: readonly Id[];

  /** What it is divided into plates by: "by the laws". */
  readonly cut: string;
  /** Why it is divided that way. */
  readonly why: string;
  /** Where somebody else divides it like that. */
  readonly link?: Link;
  /** A remark above it in the list of plates. */
  readonly note?: string;
  /** Two or three sources that anybody can start with. */
  readonly start: readonly Id[];
}

/** A drawing on the page of a field, with some of its plates under it. */
export interface Figure {
  /** The name of the drawing. A plate names it to stand under it. */
  readonly draw: string;
  /** What the ruler of sizes says below it. Left out for what has no size. */
  readonly mark?: string;
  /** How tall it is, on a phone and on a desk. */
  readonly height: readonly [phone: number, desk: number];
  /** On a phone, whether it is in the left column or the right one. */
  readonly column: 0 | 1;
  /** On a phone, how many drawings are above it in that column. */
  readonly row: number;
  /** On a desk, how high up it stands: 0 for the simplest and 1 for the most complex. */
  readonly up: number;
  /** The plates under it, from the most complex to the simplest. */
  readonly order: readonly Id[];
}

/** A subject that is smaller than a degree and larger than a module. In `plates/<id>.json`. */
export interface Plate {
  readonly id: Id;
  readonly name: string;
  readonly field: Id;
  /** The drawing it stands under, which is one of the figures of its field. */
  readonly under: string;
  /** Left out, it is the world of its field. */
  readonly world?: World;
  /** Where "you are here" is marked when the plate is open: a point of the front page. */
  readonly at: string;
  readonly modules: readonly Module[];
  /** The plates to study first, each with what it is needed for. */
  readonly needs: Reasons;
  /** The plates that take it deeper, each with what they add. */
  readonly deeper: Reasons;
  /** The textbooks a course would most likely use, by their authors. Left out where none has been found. */
  readonly books?: string;
  /** What to study it from, free of charge. */
  readonly shelf: readonly OnShelf[];
}

/** One part of a plate, as large as a course that runs for a term. */
export interface Module {
  readonly name: string;
  /** What is in it, as a list in a sentence. Left out where the name says it all. */
  readonly holds?: string;
  /** Where its ideas can be read already: a map, or one part of a map as `geometry--top`. */
  readonly map?: string;
}

export interface OnShelf {
  readonly source: Id;
  /** The part of it that this plate needs. Left out, it is all of it. */
  readonly part?: string;
}

/** A free course, book or article that a plate can be studied from. In `sources/<id>.json`. */
export interface Source {
  readonly id: Id;
  readonly title: string;
  readonly by: string;
  /** The university or the publisher, where it helps to know. */
  readonly where?: string;
  /** What sort of thing it is: "course, with videos". */
  readonly kind: string;
  readonly url: string;
  /** Its licence lets anybody pass it on. */
  readonly open?: true;
}

// --------------------------------------------------------------------------------------------------- ideas and maps

/** One idea, which is one page to read. In `ideas/<id>/idea.json`, with its lesson beside it in `lesson.html`. */
export interface Idea {
  readonly id: Id;
  readonly name: string;
  readonly say: string;
  /** The part of a map that it belongs to. That settles the map as well. */
  readonly part: Id;
  /** The ideas it leans on. An arrow comes to it from each of them that is on the same map. */
  readonly needs: readonly Id[];
  /** Ideas on other maps that make use of it. Nobody has to read it before them. */
  readonly usedIn?: readonly Id[];
  /** Other words that somebody may look for it by, with commas between them. */
  readonly keywords: string;
  /** Where it is on its map. */
  readonly place: Place;
  /** What its lesson will go through. It is shown until there is a lesson. */
  readonly plan?: readonly string[];
  /** Chapters and lectures of the books that treat it. */
  readonly books?: readonly Citation[];
  /** Passages of the texts in the library that treat it. */
  readonly reading?: readonly Reading[];
  /** The lesson, as HTML. It is not in `idea.json`: it is the file beside it, and an idea may not have one yet. */
  readonly lesson?: string;
}

/** Where the disc of an idea is on its map, and where its name is beside the disc. */
export interface Place {
  readonly at: Spot;
  /** Its name, cut into the lines it is set in. */
  readonly lines: readonly string[];
  /** The side of the disc that the name is on. Left out, it is below. */
  readonly side?: 'above' | 'left' | 'right';
  /** How far the name is moved from there, to keep clear of an arrow. */
  readonly nudge?: readonly [right: number, down: number];
  /**
   * An arrow that has to go round something, by the idea it comes from. The four numbers are its two handles: how far the
   * first is from where the arrow starts, and the second from where it ends.
   */
  readonly bends?: Readonly<Record<Id, readonly [number, number, number, number]>>;
}

export interface Citation {
  readonly book: Id;
  /** The number of the chapter or the lecture. */
  readonly chapter: number;
  readonly why?: string;
}

export interface Reading {
  readonly text: Id;
  /** The chapter or the section, as it is said in a list: "§1.2 Path Integral in One-Particle Quantum Mechanics". */
  readonly where: string;
  /** The page of the file, which need not be the number printed on it. */
  readonly page: number;
  /** What is to be found there. */
  readonly why: string;
}

/** A sheet of ideas with arrows between them, for one module of a plate or a few. In `maps/<id>.json`. */
export interface IdeaMap {
  readonly id: Id;
  readonly name: string;
  /** Where there is less room. */
  readonly short: string;
  readonly say: string;
  /** Where in the world its ideas are at work, in words. `10^-15` is set as a power. */
  readonly where: string;
  /** Names that it had before. Their addresses go on working. */
  readonly was?: readonly Id[];
  /** The width and height of the sheet. Left out for a map that is laid out and not drawn yet. */
  readonly size?: readonly [width: number, height: number];
  readonly parts: readonly Part[];
  /** The maps that this one leans on. */
  readonly leans: readonly Id[];
  /** What its sources treat and it does not hold yet. */
  readonly coming: readonly Coming[];
}

/** A part of a map, with some of its ideas. An idea names the part it is in, so no two parts of any maps share a name. */
export interface Part {
  readonly id: Id;
  readonly name: string;
  readonly say: string;
  /** Where its name begins on the sheet. */
  readonly at: Spot;
  /** Its ideas in the order to read them in. */
  readonly order: readonly Id[];
}

export interface Coming {
  readonly name: string;
  /** The texts and books that treat it, each with the sections. */
  readonly from: Reasons;
}

/** A way through the ideas, across the maps. In `routes/<id>.json`. */
export interface Route {
  readonly id: Id;
  readonly name: string;
  readonly say: string;
  readonly ideas: readonly Id[];
}

// ----------------------------------------------------------------------------------------------- the library and books

/** A set of notes or a book that the lessons are written from and point in to. In `library/<id>.json`. */
export interface Text {
  readonly id: Id;
  readonly title: string;
  readonly by: readonly string[];
  /** What it is called in a line of text: "Tong, QFT". */
  readonly short: string;
  readonly year: number;
  readonly pages: number;
  /** The page about it. */
  readonly url: string;
  /** The file itself, where that has an address of its own. */
  readonly pdf?: string;
  readonly arxiv?: string;
  /** For a text that comes as several files. Pages are counted through all of them as if they were one. */
  readonly files?: readonly TextFile[];
  /** Where to begin, what everything is built on, and what goes further. */
  readonly level: 'first' | 'core' | 'deep';
  /** How it goes about its subject, in a few words. */
  readonly approach: string;
  /** What it is best for. */
  readonly best: string;
  readonly note?: string;
  readonly contents: readonly Entry[];
}

export interface TextFile {
  readonly title: string;
  readonly url: string;
  /** The page of the whole text that is the first page of this file. */
  readonly from: number;
  readonly pages: number;
}

/** One line of a table of contents. */
export interface Entry {
  /** As it is printed: "3.1.2", "IV". Left out for what has none. */
  readonly number?: string;
  readonly title: string;
  readonly page: number;
}

/** A book, or a course of lectures, that the ideas are matched with chapter by chapter. In `books/<id>.json`. */
export interface Book {
  readonly id: Id;
  readonly title: string;
  readonly by: string;
  readonly edition?: string;
  readonly publisher?: string;
  readonly year?: number;
  /** Where all of it can be watched or read. */
  readonly url?: string;
  /** Where the titles and the pages here were found. No page shows it. */
  readonly found: string;
  readonly chapters: readonly Chapter[];
}

/** A chapter of a book, or a lecture. */
export interface Chapter {
  readonly number: number;
  readonly title: string;
  /** The page it begins on in the printed book. */
  readonly page?: number;
  /** Where a lecture can be watched. */
  readonly url?: string;
  /** Where the same is written down: a text in the library, and the page of it. */
  readonly notes?: { readonly text: Id; readonly page: number };
  /** Ideas that belong to it and do not cite it. Those that cite it are counted without being written here. */
  readonly ideas?: readonly Id[];
}

// ----------------------------------------------------------------------------------------------------- the front page

/** The front page: everything there is to study, on a chart with three axes. In `front/`, a file for each of these. */
export interface Front {
  readonly chart: Chart;
  /** The ages that time is divided into, from today to the beginning. Each is one sheet of the stack. */
  readonly ages: readonly Age[];
  /** The things on the chart. What is written later is drawn over what is written earlier. */
  readonly things: readonly Thing[];
  /** The names of the fields, where they stand on the chart. */
  readonly names: readonly Label[];
  readonly points: readonly Point[];
  readonly laws: Laws;
  /** What is said of a drawing when it is pointed at, by its name: "a clay tablet". */
  readonly called: Readonly<Record<string, string>>;
}

/** The chart is laid out twice: tall for a phone and wide for a desk. Every place on it is therefore given twice too. */
export interface Chart {
  readonly tall: Sheet;
  readonly wide: Sheet;
}

export interface Sheet {
  readonly size: readonly [width: number, height: number];
  /** The size of the names of the fields. */
  readonly type: number;
  /** How far down the line runs that physics is written on. */
  readonly line: number;
  /** The frame that ideas stand in, because they have no size: left, top, width and height. */
  readonly ideas: readonly [left: number, top: number, width: number, height: number];
  /** The brain that the frame opens out of. */
  readonly brain: Spot;
  /** The words along the ruler of sizes, each with how far across it is. */
  readonly scale: readonly (readonly [across: number, word: string])[];
  /** The words along the axis of complexity, each with how far down it is. */
  readonly complexity: readonly (readonly [down: number, word: string])[];
}

export interface Age {
  readonly id: string;
  /** Years ago that it began. */
  readonly ago: number;
  /** The same in words: "6,000 years ago". */
  readonly when: string;
  /** What began then: "the first cities". */
  readonly what: string;
  /** One short sentence. Left out for today. */
  readonly say?: string;
  /** The drawing that stands for it. */
  readonly hero: string;
}

/** Something drawn on the chart. */
export interface Thing {
  /** The name of the drawing. */
  readonly draw: string;
  readonly field: Id;
  /** Its size in metres as a power of ten, so 0 is one metre and 3 is a kilometre. An idea has none, and says `null`. */
  readonly size: number | null;
  /** The first age that has it and the last. */
  readonly ages: readonly [first: string, last: string];
  /** Its middle and its height on the tall chart, and on the wide one. */
  readonly tall: readonly [x: number, y: number, height: number];
  readonly wide: readonly [x: number, y: number, height: number];
}

/** The name of a field on the chart. A field can have more than one, for one age after another. */
export interface Label {
  readonly field: Id;
  readonly ages: readonly [first: string, last: string];
  readonly tall: Spot;
  readonly wide: Spot;
  /** The place is where it begins, and not its middle. */
  readonly begins?: true;
}

/** A place on the chart with a name. It is an address on the front page, and where "you are here" can be marked. */
export interface Point {
  readonly id: Id;
  /** The field it opens, or `laws`. */
  readonly field: Id;
  readonly name: string;
  /** The thing it is at, or else a place on the tall chart. */
  readonly at: string | Spot;
}

/** The page inside physics: a cube with a theory at each corner. */
export interface Laws {
  readonly name: string;
  /** The field it is inside. */
  readonly field: Id;
  readonly say: string;
  /** The three constants, each with what it counts for: "c", "fast". */
  readonly axes: readonly (readonly [constant: string, word: string])[];
  readonly corners: readonly Corner[];
}

export interface Corner {
  readonly id: Id;
  /** For each axis, whether its constant is taken into account. */
  readonly on: readonly [0 | 1, 0 | 1, 0 | 1];
  /** The theory, cut into the lines it is set in. */
  readonly name: readonly string[];
  /** The same where there is less height. */
  readonly short?: readonly string[];
  /** The plate that treats it. */
  readonly plate: Id;
  /** Where its name is: `t` above, `tl` above and to the left, `br` below and to the right. */
  readonly side: 't' | 'tl' | 'br';
  /** The same on a desk, where it differs. */
  readonly wide?: 't' | 'tl' | 'br';
  /** Nobody has this theory yet. */
  readonly open?: true;
}

// --------------------------------------------------------------------------------------------------------- all of it

/** Everything in `content/`, each kind in the order in which it is shown. */
export interface Knowledge {
  readonly fields: ReadonlyMap<Id, Field>;
  /** Field by field, and in the order of each field. */
  readonly plates: ReadonlyMap<Id, Plate>;
  readonly sources: ReadonlyMap<Id, Source>;
  readonly maps: ReadonlyMap<Id, IdeaMap>;
  /** Map by map, part by part, and in the order to read them in. */
  readonly ideas: ReadonlyMap<Id, Idea>;
  readonly routes: ReadonlyMap<Id, Route>;
  readonly library: ReadonlyMap<Id, Text>;
  readonly books: ReadonlyMap<Id, Book>;
  readonly front: Front;
  readonly order: Order;
  /** Files that belong to nothing, such as a lesson with no `idea.json` beside it. */
  readonly strays: readonly string[];
}

/** In what order things are shown that belong to nothing larger. In `order.json`. */
export interface Order {
  /** The fields in the list of plates, from the ground up. */
  readonly fields: readonly Id[];
  /** The fields again, as the front page goes through them. */
  readonly front: readonly Id[];
  /** The maps. They are numbered in this order. */
  readonly maps: readonly Id[];
  readonly routes: readonly Id[];
  /** The library. A text has its number in the address, so a new one goes at the end and none is taken out. */
  readonly library: readonly Id[];
}
