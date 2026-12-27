import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { shrink } from '../src/columns.ts';
import { Broken, endOf, Gone, getFrom, open, type Part, Recent } from '../src/index.ts';

/** Parts packed as they are in a real file, one after the other, with some room between them. */
const texts = Array.from({ length: 40 }, (_, i) =>
  Array.from({ length: 900 }, (_, k) => (i * 7919 + k * 104_729) % 65_521).join(' '),
);
const packed = await Promise.all(texts.map((t) => shrink(new TextEncoder().encode(t))));
const GAP = 40_000;
const FILE = new Uint8Array(packed.reduce((n, p) => n + p.length + GAP, 0));
const PARTS: Part[] = [];
packed.reduce((at, p) => {
  FILE.set(p, at);
  PARTS.push(['f.pack', at, p.length, endOf(p)[0]]);
  return at + p.length + GAP;
}, 0);
const rangeOf = (range = ''): readonly [number, number] => {
  const [a, b] = range.match(/\d+/g)!.map(Number);
  return [a!, b!];
};

const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) {
    s.close();
    s.closeAllConnections();
  }
});
/** A server that does what a test wants, and how often it was asked. */
async function served(handle: (n: number, ...of: Parameters<RequestListener>) => void) {
  const spent = { asked: 0 };
  const s = createServer((ask, answer) => {
    handle(++spent.asked, ask, answer);
  }).listen(0);
  servers.push(s);
  await new Promise((ok) => s.once('listening', ok));
  const folder = `http://localhost:${(s.address() as AddressInfo).port}`;
  return { get: getFrom(folder, { waits: [1, 1] }), spent };
}
const proper: RequestListener = (ask, answer) => {
  const [a, b] = rangeOf(ask.headers.range);
  answer.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${FILE.length}`, 'Content-Length': b - a + 1 });
  answer.end(FILE.subarray(a, b + 1));
};
const read = async (get: Parameters<typeof open>[0], i: number): Promise<string> =>
  new TextDecoder().decode(await open(get, PARTS[i]!));

describe('a server that sends parts', () => {
  it('is asked once for each part, and once for neighbours', async () => {
    const { get, spent } = await served((_, ...of) => proper(...of));
    expect(await Promise.all([3, 0, 7].map((i) => read(get, i)))).toEqual([texts[3], texts[0], texts[7]]);
    expect(spent.asked).toBe(3);
    const near = getFrom('http://nowhere', {
      gap: GAP,
      ask: async (_, init) => {
        spent.asked++;
        const [a, b] = rangeOf(new Headers(init?.headers).get('Range')!);
        return new Response(FILE.slice(a, b + 1), { status: 206 });
      },
    });
    expect(await Promise.all([4, 2, 3].map((i) => read(near, i)))).toEqual([texts[4], texts[2], texts[3]]);
    expect(spent.asked).toBe(4);
  });

  it('is asked no more than so many things at once', async () => {
    let [now, most] = [0, 0];
    const { get } = await served(async (_, ...of) => {
      most = Math.max(most, ++now);
      await new Promise((ok) => setTimeout(ok, 5));
      now--;
      proper(...of);
    });
    const all = await Promise.all(PARTS.map((_, i) => read(get, i)));
    expect(all).toEqual(texts);
    expect(most).toBeLessThanOrEqual(12);
  });

  it('lets go when nobody waits any more', async () => {
    const { get } = await served((_, __, answer) => void answer.writeHead(206));
    const off = new AbortController();
    const wait = open(get, PARTS[0]!, off.signal);
    setTimeout(() => off.abort(), 20);
    await expect(wait).rejects.toThrow(/abort/i);
  });
});

describe('a server that sends whole files', () => {
  it('sends a small one once, however many parts are wanted', async () => {
    const { get, spent } = await served((_, __, answer) => {
      answer.writeHead(200, { 'Content-Length': FILE.length });
      answer.end(FILE);
    });
    const all = [0, 5, 10, 15, 20, 25, 30, 35];
    expect(await Promise.all(all.map((i) => read(get, i)))).toEqual(all.map((i) => texts[i]));
    expect(await read(get, 12)).toBe(texts[12]);
    expect(spent.asked).toBeLessThanOrEqual(all.length);
  });

  for (const [how, head] of [
    ['says how long it is', { 'Content-Length': 2 ** 30 }],
    ['does not say how long it is', {}],
  ] as const) {
    it(`is stopped when a file is large and it ${how}`, async () => {
      let sent = 0;
      const { get } = await served((_, __, answer) => {
        answer.writeHead(200, head);
        const more = (): void => {
          while (!answer.destroyed && sent < 2 ** 30) {
            sent += 65_536;
            if (!answer.write(new Uint8Array(65_536))) return void answer.once('drain', more);
          }
        };
        more();
      });
      await expect(read(get, 1)).rejects.toThrow(/too much to take whole/);
      await new Promise((ok) => setTimeout(ok, 30));
      expect(sent).toBeLessThan(40 * 2 ** 20);
    });
  }
});

describe('a server that is wrong', () => {
  const wrong: Record<string, RequestListener> = {
    'sends another part and says so': (_, answer) => {
      answer.writeHead(206, { 'Content-Range': `bytes 0-${PARTS[1]![2] - 1}/${FILE.length}` });
      answer.end(FILE.subarray(0, PARTS[1]![2]));
    },
    'sends another part and does not say so': (_, answer) => {
      answer.writeHead(206);
      answer.end(FILE.subarray(0, PARTS[1]![2]));
    },
    'sends too little': (ask, answer) => {
      const [a] = rangeOf(ask.headers.range);
      answer.writeHead(206);
      answer.end(FILE.subarray(a, a + 100));
    },
    'sends too much': (ask, answer) => {
      const [a] = rangeOf(ask.headers.range);
      answer.writeHead(206);
      answer.end(FILE.subarray(a));
    },
    'sends one wrong bit': (ask, answer) => {
      const [a, b] = rangeOf(ask.headers.range);
      const bytes = FILE.slice(a, b + 1);
      bytes[bytes.length >> 1]! ^= 4;
      answer.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${FILE.length}` });
      answer.end(bytes);
    },
    'is busy': (_, answer) => void answer.writeHead(503).end(),
    'hangs up': (_, answer) => void answer.destroy(),
  };
  for (const [name, handle] of Object.entries(wrong)) {
    it(`is asked again when it ${name}, and is never believed`, async () => {
      const once = await served((n, ...of) => (n === 1 ? handle(...of) : proper(...of)));
      expect(await read(once.get, 1)).toBe(texts[1]);
      const always = await served((_, ...of) => handle(...of));
      await expect(read(always.get, 1)).rejects.toThrow();
      expect(always.spent.asked).toBeLessThanOrEqual(6);
    });
  }

  it('is not asked again when the file is gone', async () => {
    for (const status of [404, 410, 416]) {
      const { get, spent } = await served((_, __, answer) => void answer.writeHead(status).end());
      await expect(read(get, 1)).rejects.toBeInstanceOf(Gone);
      expect(spent.asked).toBe(1);
    }
  });
  it('gives an error that says which part is broken', async () => {
    const { get } = await served((_, ...of) => wrong['sends one wrong bit']!(...of));
    await expect(read(get, 1)).rejects.toBeInstanceOf(Broken);
    await expect(read(get, 1)).rejects.toThrow(/f\.pack, \d+ bytes from \d+/);
  });
});

it('keeps what was used last, and nothing that failed', async () => {
  const recent = new Recent<number>(2);
  let made = 0;
  const make = async (): Promise<number> => ++made;
  await recent.get('a', make);
  await recent.get('b', make);
  await recent.get('a', make);
  await recent.get('c', make);
  expect(await recent.get('a', make)).toBe(1);
  expect(await recent.get('b', make)).toBe(4);
  await expect(recent.get('d', async () => Promise.reject(new Error('no')))).rejects.toThrow('no');
  expect(await recent.get('d', make)).toBe(5);
});
