/**
 * Draws how people lived from the data alone, one flat map for each date, to see whether the data is right. It is
 * plain, and not how history looks on the site.
 *
 *   node tools/history/lives.ts out.png
 *
 * Green is foraging, blue herding, yellow fields that move and red fields that stay. The more of the land, the
 * stronger the colour. A ring is a region with a city.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { ringOf } from '../lines.ts';
import { type Point, points } from '../rings.ts';

const assets = new URL('../../packages/assets/src/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, assets), 'utf8'));
const [out] = process.argv.slice(2);
if (!out) throw new Error('Say where to put the picture.');

const today = read('earth/data/today.json');
const { at, sure, levels, step, regions, lines } = read('history/data/ways.json');
const share: number[] = levels.map(([from, to]: number[]) => (from! + to!) / 2);
const colours = {
  foraging: [96, 140, 84],
  herding: [70, 110, 160],
  shifting: [214, 170, 60],
  farming: [186, 72, 48],
} as const;
const paper = [251, 250, 246] as const;
const [wide, high, gap, across] = [640, 320, 26, 3];
const canvas = createCanvas(across * (wide + 8), Math.ceil(at.length / across) * (high + gap));
const pen = canvas.getContext('2d');
pen.fillStyle = `rgb(${paper})`;
pen.fillRect(0, 0, canvas.width, canvas.height);

const trace = (ring: readonly Point[], step: number): void =>
  ring.forEach(([u, v], i) => {
    const to = [((u * step + 180) / 360) * wide, ((90 - v * step) / 180) * high] as const;
    if (i) pen.lineTo(...to);
    else pen.moveTo(...to);
  });

at.forEach((year: number, n: number) => {
  pen.save();
  pen.translate((n % across) * (wide + 8), Math.floor(n / across) * (high + gap));
  pen.fillStyle = '#222';
  pen.font = '16px serif';
  const when = year < 1000 ? `${1950 - year} years ago` : `${year}`;
  pen.fillText(`${when}${sure[n] === 'guess' ? ', a guess' : ''}`, 10, high + 18);
  pen.beginPath();
  pen.rect(0, 0, wide, high);
  pen.clip();
  const cities: Point[] = [];
  for (const region of regions) {
    const rings: Point[][] = region.rings.map((r: number[]) => ringOf(r, lines));
    const parts = Object.entries(colours).map(([way, c]) => [share[Number(region[way][n])]!, c] as const);
    const all = parts.reduce((sum, [s]) => sum + s, 0);
    const deep = Math.min(1, all / 0.6);
    const mixed = paper.map((p, k) =>
      Math.round(p + deep * 0.85 * (parts.reduce((sum, [s, c]) => sum + s * c[k]!, 0) / (all || 1) - p)),
    );
    pen.beginPath();
    for (const ring of rings) trace(ring, step);
    pen.fillStyle = `rgb(${all ? mixed : paper})`;
    pen.fill('evenodd');
    pen.strokeStyle = 'rgba(34,34,34,.35)';
    pen.lineWidth = 0.4;
    pen.stroke();
    const widest = rings.reduce((a, b) => (b.length > a.length ? b : a));
    if (region.cities[n] === '2')
      cities.push(
        [0, 1].map((k) => widest.reduce((s, p) => s + p[k]!, 0) / widest.length) as unknown as Point,
      );
  }
  // The coasts of today over it, to see whether the regions lie where the land is.
  pen.beginPath();
  for (const s of today.shapes.filter((s: any) => s.kind === 'coast')) trace(points(s.ring), today.step);
  pen.strokeStyle = '#222';
  pen.lineWidth = 0.6;
  pen.stroke();
  for (const [u, v] of cities) {
    pen.beginPath();
    pen.arc(((u * step + 180) / 360) * wide, ((90 - v * step) / 180) * high, 3, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.restore();
});
writeFileSync(out, canvas.toBuffer('image/png'));
