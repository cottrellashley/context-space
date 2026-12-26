import { type Box, join, nothing } from './box.ts';
import type { Table } from './mark.ts';
import { type Contents, FORMAT, RANKS, readSheet, type Sheet } from './sheet.ts';

/** What is known of a sheet before it is fetched, and its marks after. */
export interface Leaf {
  readonly atlas: Atlas;
  readonly number: number;
  readonly under: Leaf[];
  /** Round its own marks, and round those of all the sheets under it as well. */
  readonly own: Box;
  readonly all: Box;
  /** The same for its sorts, as bits. */
  readonly holds: number;
  holdsAll: number;
  /** The widest view, as a power of 2, that anything on it or under it matters in. */
  most: number;
  readonly count: number;
  readonly ranks: readonly number[];
  marks?: Table;
  asked: boolean;
  /** When it came and when it was last of use, in seconds. */
  came: number;
  used: number;
}

/** One set of records that has been cut into sheets, and the way to fetch them. */
export class Atlas {
  readonly contents: Contents;
  readonly leaves: readonly Leaf[];
  readonly #get: (sheet: number) => Promise<Sheet>;

  constructor(contents: Contents, get: (sheet: number) => Promise<Sheet>) {
    if (contents.format !== FORMAT) throw new Error(`Not an atlas that this can read: ${contents.format}`);
    this.contents = contents;
    this.#get = get;
    const leaves: Leaf[] = contents.parent.map((_, i) => {
      const own = Float64Array.from(contents.box.slice(i * 8, i * 8 + 8));
      const ranks = contents.ranks[i]!.split(' ').map((n) => Number.parseInt(n, 36));
      let top = RANKS - 1;
      while (top > 0 && !ranks[top]) top--;
      return {
        atlas: this,
        number: i,
        under: [],
        own,
        all: Float64Array.from(own),
        holds: contents.holds[i]!,
        holdsAll: contents.holds[i]!,
        // nothing on it matters in a wider view than the end of its highest rank, and the highest has no end
        most: top === RANKS - 1 ? 64 : top + 10,
        count: contents.marks[i]!,
        ranks,
        asked: false,
        came: 0,
        used: 0,
      };
    });
    // a sheet comes after the one above it, so going backwards everything under a sheet is done before it
    for (let i = leaves.length - 1; i > 0; i--) {
      const [me, above] = [leaves[i]!, leaves[contents.parent[i]!]!];
      above.under.push(me);
      join(above.all, me.all);
      above.holdsAll |= me.holdsAll;
      above.most = Math.max(above.most, me.most);
    }
    this.leaves = leaves;
  }

  /** Fetches one sheet. It says whether the sheet came. */
  async fetch(leaf: Leaf, now: () => number): Promise<boolean> {
    leaf.asked = true;
    try {
      leaf.marks = readSheet(await this.#get(leaf.number), this.contents.sorts);
      leaf.came = leaf.used = now();
      return true;
    } catch {
      // it is asked for again the next time that a view needs it
      leaf.asked = false;
      return false;
    }
  }
}

/** Opens an atlas that is kept as files in a folder. */
export async function openAtlas(folder: string): Promise<Atlas> {
  const get = async (name: string): Promise<unknown> => {
    const answer = await fetch(`${folder}/${name}.json`);
    if (!answer.ok) throw new Error(`${folder}/${name}.json: ${answer.status}`);
    return answer.json();
  };
  return new Atlas((await get('contents')) as Contents, async (n) => (await get(String(n))) as Sheet);
}

export { nothing };
