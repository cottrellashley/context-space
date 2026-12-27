/**
 * Draws the borders from the data alone, one flat map for each year, to see whether the data is right. It is plain, and
 * not how history looks on the site.
 *
 *   node tools/history/maps.ts out.png [year...]      (1 BC is 0, and 44 BC is -43)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { ringOf } from '../lines.ts';
import { type Point, points } from '../rings.ts';

const assets = new URL('../../packages/assets/src/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, assets), 'utf8'));
const [out, ...said] = process.argv.slice(2);
if (!out) throw new Error('Say where to put the picture.');
const years = said.length
  ? said.map(Number)
  : [-2500, -1300, -499, -200, 117, 450, 750, 1000, 1279, 1500, 1700, 1800, 1914, 1942, 2025];

const today = read('earth/data/today.json');
const index = read('history/data/borders.json');
const states = new Map<string, any>(index.polities.map((p: any) => [p.id, p]));
const [wide, high, gap, across] = [640, 320, 26, 3];
const canvas = createCanvas(across * (wide + 8), Math.ceil(years.length / across) * (high + gap));
const pen = canvas.getContext('2d');
pen.fillStyle = '#fbfaf6';
pen.fillRect(0, 0, canvas.width, canvas.height);

const trace = (ring: readonly Point[], step: number): void =>
  ring.forEach(([u, v], i) => {
    const at = [((u * step + 180) / 360) * wide, ((90 - v * step) / 180) * high] as const;
    if (i) pen.lineTo(...at);
    else pen.moveTo(...at);
  });
/** The parts of one empire are given one colour. */
const colour = (id: string): string => {
  const whole: string = states.get(id).of?.[0] ?? id;
  return `hsla(${[...whole].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0)},45%,55%,.55)`;
};

years.forEach((year, n) => {
  const { file } = index.periods.find((p: any) => year >= p.from && year < p.to);
  const { lines, spans, step } = read(`history/data/${file}`);
  pen.save();
  pen.translate((n % across) * (wide + 8), Math.floor(n / across) * (high + gap));
  pen.fillStyle = '#222';
  pen.font = '16px serif';
  pen.fillText(year > 0 ? `${year}` : `${1 - year} BC`, 10, high + 18);
  pen.beginPath();
  pen.rect(0, 0, wide, high);
  pen.clip();
  for (const s of today.shapes.filter((s: any) => s.kind === 'coast')) {
    pen.beginPath();
    trace(points(s.ring), today.step);
    pen.fillStyle = s.hole ? '#fbfaf6' : '#eee6d0';
    pen.fill();
  }
  const inked = new Set<number>();
  for (const s of spans.filter((s: any) => s.from <= year && s.to > year)) {
    pen.beginPath();
    for (const ring of s.rings) {
      trace(ringOf(ring, lines), step);
      for (const line of ring) inked.add(line < 0 ? -line - 1 : line);
    }
    pen.fillStyle = colour(s.polity);
    pen.fill();
  }
  pen.beginPath();
  for (const line of inked) trace(points(lines[line]), step);
  pen.strokeStyle = '#222';
  pen.lineWidth = 0.7;
  pen.stroke();
  pen.restore();
});
writeFileSync(out, canvas.toBuffer('image/png'));
