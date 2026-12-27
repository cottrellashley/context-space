import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { csv, tableOf, untar } from '../rows.ts';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const rowsOf = (text: string, name: string) => [...tableOf(bytes(text), name).rows];

describe('tables', () => {
  it('read cells in quotation marks, with commas and lines in them', () => {
    const lines = [...csv('a,b\n"x, ""y""\nz",2\r\n3,\n')];
    expect(lines.map((l) => l.cells)).toEqual([
      ['a', 'b'],
      ['x, "y"\nz', '2'],
      ['3', ''],
    ]);
    expect(lines.map((l) => l.line)).toEqual([1, 2, 4]);
  });
  it('keep a name that looks like a number', () => {
    expect(rowsOf('fips,n,m\n01001,-2.5e3,0.5\n', 't.csv')[0]!.row).toEqual({
      fips: '01001',
      n: -2500,
      m: 0.5,
    });
  });
  it('say where a line is wrong', () => {
    expect(() => rowsOf('a,b\n1,2\n1,2,3\n', 't.csv')).toThrow('Line 3 has 3 cells, and there are 2 columns');
    expect(() => rowsOf('a,b\n"1,2\n', 't.csv')).toThrow('Line 2: a quotation mark is not closed');
  });
  it('read shapes and ways', () => {
    const at = (type: string, coordinates: unknown) => ({
      type: 'Feature',
      properties: { type },
      geometry: { type, coordinates },
    });
    const ring = [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 0],
    ];
    const text = JSON.stringify({
      type: 'FeatureCollection',
      features: [at('Polygon', [ring]), at('LineString', ring)],
    });
    const [area, way] = rowsOf(text, 't.geojson');
    expect(area!.shape).toEqual([[0, 0, 2, 0, 2, 2, 0, 0]]);
    expect(way!.path).toEqual([0, 0, 2, 0, 2, 2, 0, 0]);
  });
  it('put the lines of a topology together, whichever way they run', () => {
    const topology = {
      type: 'Topology',
      transform: { scale: [0.5, 0.5], translate: [10, 0] },
      arcs: [
        [
          [0, 0],
          [4, 0],
          [0, 4],
        ],
        [
          [0, 0],
          [0, 4],
          [4, 0],
        ],
      ],
      objects: {
        land: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', id: 'x', arcs: [[0, -2]] }] },
      },
    };
    const [one] = rowsOf(JSON.stringify(topology), 't.json');
    expect(one!.row).toEqual({ layer: 'land', id: 'x' });
    expect(one!.shape).toEqual([[10, 0, 12, 0, 12, 2, 10, 2, 10, 0]]);
  });
});

it('takes one file out of a tar', () => {
  const block = (name: string, text: string): Buffer => {
    const head = Buffer.alloc(512);
    head.write(name);
    head.write(text.length.toString(8).padStart(11, '0'), 124);
    const body = Buffer.alloc(Math.ceil(text.length / 512) * 512);
    body.write(text);
    return Buffer.concat([head, body]);
  };
  const tar = Buffer.concat([block('a.txt', 'one'), block('b.txt', 'two'), Buffer.alloc(1024)]);
  expect(new TextDecoder().decode(untar(tar, 'b.txt'))).toBe('two');
  expect(() => untar(tar, 'c.txt')).toThrow('It has a.txt, b.txt');
  expect(gzipSync(tar).length).toBeGreaterThan(0);
});
