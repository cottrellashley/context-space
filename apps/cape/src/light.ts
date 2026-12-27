/** The light of an hour: where the Sun stands, what it sends, and how far the eye has opened. */
import { sun, type V3 } from '../../look/src/view.ts';

export interface Table {
  from: number;
  to: number;
  step: number;
  /** For each height of the Sun: its own light, then that of the sky from above, from its side and from the other. */
  rows: number[];
}
export interface Day {
  lon: number;
  lat: number;
  day: string;
  /** The hours at which the Sun comes up and goes down, in universal time. */
  rise: number;
  fall: number;
  light: Table;
}
export interface Hour {
  /** The way to what throws the shadows, the Sun or the Moon, and how far it is on its way over the sky, 0 to 1. */
  lamp: V3;
  way: number;
  sent: V3;
  above: V3;
  front: V3;
  back: V3;
  /** What everything is multiplied by, because the eye opens in the dark. */
  open: number;
  sun: V3;
  /** How dark the page is: 0 is paper, and 1 is the dark page. */
  page: number;
}

/** How far the eye has opened, in stops, for the height of the Sun. It follows only part of the way. */
const OPENED = [
  [-18, 16.74],
  [-12, 14.63],
  [-6, 9.18],
  [0, 4.65],
  [5, 2.73],
  [10, 1.98],
  [30, 0.56],
  [60, 0],
  [90, -0.06],
] as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const eased = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A full Moon is some 400,000 times fainter than the Sun. */
const MOON = 1.6e-6;

/** `hour` is in universal time, 0 to 24. The Moon goes the way of the Sun, half a day later. It is as good as full. */
export function hourOf(day: Day, hour: number): Hour {
  const at = (h: number) =>
    sun(new Date(Date.parse(`${day.day}T00:00:00Z`) + h * 3_600_000), day.lon, day.lat);
  const own = at(hour);
  const high = (Math.asin(own[2]) * 180) / Math.PI;
  const { rows, from, step } = day.light;
  const last = rows.length / 12 - 1;
  const look = (degrees: number) => {
    const x = Math.min(last, Math.max(0, (degrees - from) / step));
    const i = Math.min(last - 1, Math.floor(x));
    return (k: number): V3 =>
      [0, 1, 2].map((c) => {
        const [a, b] = [rows[i * 12 + k * 3 + c]!, rows[(i + 1) * 12 + k * 3 + c]!];
        return Math.max(0, mix(a, b, x - i));
      }) as V3;
  };
  const sky = look(high);
  let i = 1;
  while (i < OPENED.length - 1 && OPENED[i]![0] < high) i++;
  const [a, b] = [OPENED[i - 1]!, OPENED[i]!];
  const stops = mix(a[1], b[1], Math.min(1, Math.max(0, (high - a[0]) / (b[0] - a[0]))));
  const night = own[2] < -0.07;
  const lampHour = night ? (hour + 12) % 24 : hour;
  const lamp = night ? at(lampHour) : own;
  const moonHigh = (Math.asin(lamp[2]) * 180) / Math.PI;
  const share = night ? MOON * eased(-0.07, -0.16, own[2]) : 1;
  return {
    lamp,
    way: (lampHour - day.rise) / (day.fall - day.rise),
    sent: look(night ? moonHigh : high)(0).map((x) => x * share) as V3,
    above: sky(1),
    front: sky(2),
    back: sky(3),
    open: 2 ** (stops + 0.8),
    sun: own,
    page: eased(-0.045, -0.135, own[2]),
  };
}
