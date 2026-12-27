import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import './style.css';
import { Depths, wayDown } from '@hkp/depths';
import { surfaceOf } from '@hkp/minimap';
import steps from '@hkp/nature/steps.json';
import { aboutX, aboutY, after, Engraver, type Mat } from '@hkp/solid';

const canvas = document.querySelector('canvas')!;
const night = matchMedia('(prefers-color-scheme: dark)');
const engraver = Engraver.on(canvas, surfaceOf(night.matches))!;
const asks = new URLSearchParams(location.hash.slice(1));
const made = asks.get('made');
const depths = made
  ? new Depths(engraver, Number(asks.get('seed') ?? 1), wayDown(steps as never, made))
  : new Depths(engraver);
let want = Number(asks.get('high') ?? 1.4e-3);
let high = want;
let turn: Mat = after(aboutX(Number(asks.get('tip') ?? 0)), aboutY(Number(asks.get('turn') ?? 0)));
let last = 0;
const [title, say, foot, names] = ['h1', 'header p', 'footer', '#names'].map(
  (s) => document.querySelector<HTMLElement>(s)!,
) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];

addEventListener('wheel', (e) => {
  want *= Math.exp(e.deltaY * 0.0016);
});
let held: [number, number] | undefined;
addEventListener('pointerdown', (e) => {
  held = [e.clientX, e.clientY];
});
addEventListener('pointermove', (e) => {
  if (!held) return;
  turn = after(after(aboutX((e.clientY - held[1]) * 0.006), aboutY((e.clientX - held[0]) * 0.006)), turn);
  held = [e.clientX, e.clientY];
});
addEventListener('pointerup', () => {
  held = undefined;
});

function draw(t: number): void {
  const [w, h] = [innerWidth, innerHeight];
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  high *= (want / high) ** (1 - Math.exp(-dt * 7));
  const dpr = Math.min(2, devicePixelRatio);
  const dark = night.matches;
  engraver.surface = surfaceOf(dark);
  document.documentElement.dataset.surface = dark ? 'board' : 'paper';
  engraver.begin(w, h, dpr, t / 1000);
  const middle = [w / 2, h / 2] as const;
  depths.show({ high, focal: 1.5 * h, turn, middle, page: [w, h], sec: t / 1000, dt, dark });
  title.textContent = depths.here?.name ?? '';
  say.textContent = depths.here?.say ?? '';
  foot.textContent = `The page is ${(high / 1.5).toExponential(1)} metres tall.`;
  names.replaceChildren(
    ...depths.said.map((s) => {
      const e = document.createElement('span');
      e.textContent = s.name;
      e.style.cssText = `transform: translate(${s.x}px, ${s.y}px); opacity: ${s.ink}`;
      return e;
    }),
  );
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
