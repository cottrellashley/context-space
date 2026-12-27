import { type Cell, cellName, childrenOf } from '@hkp/contract';
import { type Columns, shrink, writeColumns } from './columns.ts';
import { type FieldLine, inOrder, TOP } from './field.ts';
import { FILE } from './files.ts';
import { holds } from './grid.ts';
import { outward } from './round.ts';
import { endOf, type Part } from './wire.ts';

/** The most lines in a page, as long as there are no more than `PAGES` pages. */
const LINES = 512;
const PAGES = 2048;

interface Leaf {
  readonly cell: Cell;
  readonly lines: readonly FieldLine[];
}

/** Which cells get a page of their own: the globe is cut where the most tiles are, until no page has too many. */
function cutPages(lines: readonly FieldLine[]): readonly Leaf[] {
  const of = (cell: Cell, from: readonly FieldLine[]): Leaf => ({
    cell,
    lines: from.filter((l) => holds(l.cell, cell) || holds(cell, l.cell)),
  });
  let done: Leaf[] = [];
  let open = [0, 1, 2, 3, 4, 5].map((face) => of({ face, level: 0, x: 0, y: 0 }, lines));
  while (open.length) {
    const large = open.filter((p) => p.lines.length > LINES);
    done.push(...open.filter((p) => p.lines.length <= LINES));
    if (done.length + large.length * 4 > PAGES) {
      done = done.concat(large);
      break;
    }
    open = large.flatMap((p) => childrenOf(p.cell).map((c) => of(c, p.lines)));
  }
  return done.filter((p) => p.lines.length).sort((a, b) => inOrder(a.cell, b.cell));
}

function pageOf(lines: readonly FieldLine[], pages: readonly { readonly cell: Cell; readonly part: Part }[]) {
  const all = [...lines, ...pages];
  const files = [...new Set(all.map((l) => l.part[0]))];
  const at = new Map(files.map((f, i) => [f, i]));
  const line = (i: number): FieldLine | undefined => lines[i];
  const columns: Columns = {
    face: Uint8Array.from(all, (l) => l.cell.face),
    level: Uint8Array.from(all, (l) => l.cell.level),
    x: Uint32Array.from(all, (l) => l.cell.x),
    y: Uint32Array.from(all, (l) => l.cell.y),
    file: Uint16Array.from(all, (l) => at.get(l.part[0])!),
    at: Uint32Array.from(all, (l) => l.part[1]),
    size: Uint32Array.from(all, (l) => l.part[2]),
    check: Uint32Array.from(all, (l) => l.part[3]!),
    // rounded away from what they promise, so that the promise holds
    error: Float32Array.from(all, (_, i) => outward(line(i)?.error ?? 0, 1)),
    least: Float32Array.from(all, (_, i) => outward(line(i)?.least ?? 0, -1)),
    most: Float32Array.from(all, (_, i) => outward(line(i)?.most ?? 0, 1)),
    layer: Uint8Array.from(all, (_, i) => line(i)?.layer ?? 0),
    room: Uint32Array.from(all, (_, i) => line(i)?.room ?? 0),
  };
  return shrink(writeColumns({ files, pages: pages.length }, columns));
}

/**
 * Makes the directory of a field. `put` writes a file and gives back its name. The first page comes last, because it has to
 * know where the others are.
 */
export async function makeFieldDirectory(
  all: readonly FieldLine[],
  put: (bytes: Uint8Array) => string,
): Promise<Part> {
  const lines = [...all].sort((a, b) => inOrder(a.cell, b.cell));
  const seen = new Set(lines.map((l) => cellName(l.cell)));
  if (seen.size !== lines.length) throw new Error('A cell has two tiles');
  const leaves = lines.length > LINES ? cutPages(lines) : [];
  const pages: { cell: Cell; part: Part }[] = [];
  let waiting: { cell: Cell; bytes: Uint8Array }[] = [];
  const write = (): void => {
    const joined = new Uint8Array(waiting.reduce((n, w) => n + w.bytes.length, 0));
    const spots = waiting.reduce<{ cell: Cell; at: number; bytes: Uint8Array }[]>((out, w) => {
      const last = out.at(-1);
      out.push({ ...w, at: last ? last.at + last.bytes.length : 0 });
      return out;
    }, []);
    for (const s of spots) joined.set(s.bytes, s.at);
    const file = put(joined);
    for (const s of spots)
      pages.push({ cell: s.cell, part: [file, s.at, s.bytes.length, endOf(s.bytes)[0]] });
    waiting = [];
  };
  let size = 0;
  for (const { cell, lines: own } of leaves) {
    const bytes = await pageOf(own, []);
    if (waiting.length && size + bytes.length > FILE) {
      write();
      size = 0;
    }
    waiting.push({ cell, bytes });
    size += bytes.length;
  }
  if (waiting.length) write();
  const root = await pageOf(leaves.length ? lines.filter((l) => l.cell.level <= TOP) : lines, pages);
  return [put(root), 0, root.length, endOf(root)[0]];
}
