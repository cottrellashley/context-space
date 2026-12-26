/**
 * Which band a state is drawn in when history is unrolled. It is where the state was when it first appears, by the
 * part of the world that most of that land is in today. The parts are those of Natural Earth, joined where the source
 * splits what is better kept together, and with Russia divided at the Urals.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Point = readonly [number, number];
interface Country {
  readonly region: string;
  readonly box: readonly [number, number, number, number];
  readonly rings: readonly (readonly Point[])[];
}

const REGIONS: Readonly<Record<string, string>> = {
  'Northern Europe': 'northern-europe',
  'Western Europe': 'western-europe',
  'Southern Europe': 'southern-europe',
  'Eastern Europe': 'eastern-europe',
  'Northern Africa': 'north-africa',
  'Western Africa': 'west-africa',
  'Middle Africa': 'central-africa',
  'Eastern Africa': 'east-africa',
  'Southern Africa': 'southern-africa',
  'Western Asia': 'west-asia',
  'Central Asia': 'central-asia',
  'Southern Asia': 'south-asia',
  'South-Eastern Asia': 'south-east-asia',
  'Eastern Asia': 'east-asia',
  'Australia and New Zealand': 'oceania',
  Melanesia: 'oceania',
  'Northern America': 'north-america',
  'Central America': 'central-america',
  Caribbean: 'central-america',
  'South America': 'south-america',
};

/**
 * Empires go with the country they were ruled from, though the source first shows some of them overseas. Russia goes
 * with the plain it began in, and the German states with one another.
 */
const BY_HAND: Readonly<Record<string, string>> = {
  'austria-hungary': 'western-europe',
  'austrian-empire': 'western-europe',
  'batavian-republic': 'western-europe',
  'batavian-republic-whole': 'western-europe',
  'brandenburg-prussia': 'western-europe',
  'british-colonial-empire': 'northern-europe',
  'british-empire': 'northern-europe',
  'british-empire-whole': 'northern-europe',
  'estado-novo': 'southern-europe',
  'first-french-colonial-empire': 'western-europe',
  'french-first-republic-whole': 'western-europe',
  'french-fifth-republic': 'western-europe',
  'french-fourth-republic-whole': 'western-europe',
  'kingdom-of-prussia': 'western-europe',
  'netherlands-whole': 'western-europe',
  'portuguese-empire': 'southern-europe',
  'portuguese-republic': 'southern-europe',
  'republics-of-the-soviet-union': 'eastern-europe',
  'russian-empire': 'eastern-europe',
  'russian-federation': 'eastern-europe',
  'russian-federation-whole': 'eastern-europe',
  'russian-republic': 'eastern-europe',
  'russian-state': 'eastern-europe',
  'spanish-empire': 'southern-europe',
  'union-of-soviet-socialist-republics': 'eastern-europe',
  'vichy-france-whole': 'western-europe',
};
export function countriesIn(naturalEarth: string): readonly Country[] {
  const path = join(naturalEarth, 'geojson/ne_110m_admin_0_countries.geojson');
  const { features } = JSON.parse(readFileSync(path, 'utf8'));
  return features.flatMap((f: any) => {
    const { NAME, SUBREGION } = f.properties;
    // Persia belongs with Mesopotamia, whose history it shares, and not with India.
    const region = NAME === 'Iran' ? 'west-asia' : REGIONS[SUBREGION];
    if (!region) return [];
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return polygons.map((rings: Point[][]) => ({ region, rings, box: boxOf(rings[0]!) }));
  });
}

export function regionOf(
  id: string,
  outlines: readonly (readonly Point[])[],
  countries: readonly Country[],
): string {
  const said = BY_HAND[id];
  if (said) return said;
  const count = new Map<string, number>();
  for (const ring of outlines) {
    const [w, s, e, n] = boxOf(ring);
    const step = Math.max(0.1, Math.max(e - w, n - s) / 24);
    for (let y = s + step / 2; y < n; y += step)
      for (let x = w + step / 2; x < e; x += step) {
        if (!within(ring, x, y)) continue;
        const region = at(countries, x, y);
        if (region) count.set(region, (count.get(region) ?? 0) + step * step * Math.cos((y * Math.PI) / 180));
      }
  }
  if (count.size) return [...count].sort((a, b) => b[1] - a[1])[0]![0];
  return nearest(outlines[0]![0]!, countries);
}

function at(countries: readonly Country[], x: number, y: number): string | undefined {
  for (const { region, box, rings } of countries)
    if (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3] && within(rings[0]!, x, y))
      return region === 'eastern-europe' && x > 60 ? 'central-asia' : region;
  return undefined;
}

function nearest([x, y]: Point, countries: readonly Country[]): string {
  let best = { d: Number.POSITIVE_INFINITY, region: '' };
  for (const { region, rings } of countries)
    for (const [u, v] of rings[0]!) {
      const across = (((u - x + 540) % 360) - 180) * Math.cos((y * Math.PI) / 180);
      const d = Math.hypot(across, v - y);
      if (d < best.d) best = { d, region };
    }
  return best.region;
}

function boxOf(ring: readonly Point[]): [number, number, number, number] {
  const box: [number, number, number, number] = [180, 90, -180, -90];
  for (const [x, y] of ring) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return box;
}

function within(ring: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]!;
    const [bx, by] = ring[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
