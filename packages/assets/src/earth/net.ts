import { Cut, DEGREE, type Globe, once, type Pen, partLog, Rings, towards } from '@hkp/engine';

/** Every so many degrees there is a line, once the globe has come to so many pixels. */
const NETS = [
  { every: 30, from: 480, to: 900 },
  { every: 10, from: 1000, to: 2000 },
] as const;
/** From one point of a line to the next, and how far the meridians go, so that they do not all run into one point. In degrees. */
const STEP = 3;
const LAST = 81;

/** The lines of each net that the wider ones do not have already. */
const lines = once(() =>
  NETS.map(({ every }, i) => {
    const rings = new Rings(true);
    const isNew = (degrees: number): boolean => NETS.slice(0, i).every((net) => degrees % net.every !== 0);
    const put = (lon: number, lat: number): void => rings.push(...towards(lon * DEGREE, lat * DEGREE));
    for (let lon = -180; lon < 180; lon += every) {
      if (!isNew(lon)) continue;
      for (let lat = -LAST; lat <= LAST; lat += STEP) put(lon, lat);
      rings.close();
    }
    for (let lat = -90 + every; lat < 90; lat += every) {
      if (!isNew(lat)) continue;
      for (let lon = -180; lon <= 180; lon += STEP) put(lon, lat);
      rings.close();
    }
    return rings;
  }),
);

let cut: Cut | undefined;

/** The net of meridians and parallels that a map has, in hairlines over the sea. It comes in as the globe grows. */
export function drawNet(pen: Pen, globe: Globe): void {
  if (pen.px <= NETS[0].from) return;
  if (cut?.globe !== globe) cut = new Cut(globe);
  for (const [i, { from, to }] of NETS.entries()) {
    const much = partLog(pen.px, from, to);
    if (much <= 0) continue;
    cut.clear().add(lines()[i]!);
    cut.lines((part) => pen.ink(part, { weight: 0.3 * much }));
  }
}
