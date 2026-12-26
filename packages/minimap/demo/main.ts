import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import '../src/style.css';
import { type Plates, platesFrom } from '@hkp/assets/solid';
import { MiniMap } from '../src/index.ts';

platesFrom(async () => (await import('@hkp/assets/plates')).default as unknown as Plates);
const state = { selected: 'earth', ago: 0, dark: false, picked: [] as string[] };
const map = new MiniMap(document.querySelector<HTMLElement>('#map')!, {
  pick: (id) => {
    state.picked.push(id);
    state.selected = id;
  },
});
const show = (dt: number): void => {
  document.documentElement.dataset.surface = state.dark ? 'board' : 'paper';
  map.show({ ...state, dt });
};
let last = performance.now();
let held = false;
const frame = (t: number): void => {
  if (!held) show(Math.min(0.05, (t - last) / 1000));
  last = t;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
Object.assign(window, {
  state,
  step: (s: number) => {
    held = true;
    for (let i = 0; i < s * 30; i++) show(1 / 30);
  },
});
