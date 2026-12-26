import type { Library } from '../asset/library.ts';
import type { AnyFacts, Part } from '../asset/types.ts';

/** What a thing is found in, for going out past the edge of the first one. */
export interface Outside {
  readonly asset: string;
  readonly part: string;
}

/**
 * One asset in one place. The same asset can be in many places, and each is a node of its own.
 *
 * Nodes are made as they are come to, inwards and outwards, so a world may go round in a circle: the physical world
 * lies in mathematics, mathematics in a mind, and that mind in the physical world.
 */
export class Node {
  readonly facts: AnyFacts;
  /** The way here from the first node: `earth/moon` goes in, `..` goes out. The first node is ''. */
  readonly path: string;
  readonly #world: { readonly library: Library; outside?(asset: string): Outside | undefined };
  #part: Part | undefined;
  #whole: Node | undefined;
  #parts: readonly Node[] | undefined;

  constructor(
    world: { readonly library: Library; outside?(asset: string): Outside | undefined },
    asset: string,
    path = '',
    whole?: Node,
    part?: Part,
  ) {
    this.#world = world;
    this.facts = world.library.facts(asset);
    this.path = path;
    this.#whole = whole;
    this.#part = part;
  }

  /** What it is in, if it is in anything. */
  get whole(): Node | undefined {
    if (this.#whole) return this.#whole;
    const outside = this.#world.outside?.(this.facts.id);
    if (!outside) return undefined;
    const whole = new Node(this.#world, outside.asset, this.path === '' ? '..' : `${this.path}/..`);
    const parts = (whole.facts.parts ?? []) as readonly Part[];
    const mine = parts.find((p) => p.id === outside.part);
    if (!mine) throw new Error(`${outside.asset} has no part called ${outside.part}.`);
    this.#whole = whole;
    this.#part = mine;
    whole.#parts = whole.#known(parts).map((p) => (p === mine ? this : whole.#make(p)));
    return whole;
  }

  /** How it is placed in what it is in. */
  get part(): Part | undefined {
    return this.whole && this.#part;
  }

  get parts(): readonly Node[] {
    this.#parts ??= this.#known((this.facts.parts ?? []) as readonly Part[]).map((p) => this.#make(p));
    return this.#parts;
  }

  /** A part that is not in the library is passed over here. The rules are what complain of it. */
  #known(parts: readonly Part[]): readonly Part[] {
    return parts.filter((p) => this.#world.library.has(p.asset));
  }

  /** Follow a path from here. */
  find(path: string): Node | undefined {
    let node: Node | undefined = this;
    for (const name of path.split('/')) {
      if (name === '') continue;
      node = name === '..' ? node?.whole : node?.parts.find((n) => n.#part?.id === name);
    }
    return node;
  }

  /** Whether it is somewhere inside another. */
  isIn(other: Node): boolean {
    let whole = this.#whole;
    while (whole && whole !== other) whole = whole.#whole;
    return whole !== undefined;
  }

  /** The nodes from the outermost that has been come to, down to this one. */
  get line(): readonly Node[] {
    const line: Node[] = [this];
    while (line[0]!.#whole) line.unshift(line[0]!.#whole);
    return line;
  }

  #make(part: Part): Node {
    return new Node(
      this.#world,
      part.asset,
      this.path === '' ? part.id : `${this.path}/${part.id}`,
      this,
      part,
    );
  }
}
