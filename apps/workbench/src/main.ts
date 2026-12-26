import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import './style.css';
import { library } from '@hkp/assets';
import { Clock, controls, inkLayer, Stage, tempo, World } from '@hkp/engine';

const id = new URLSearchParams(location.search).get('asset') ?? 'pendulum';
const world = new World({ library: library(), root: id });
const clock = new Clock({
  tempo: tempo([0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9]),
});
const stage = new Stage({ host: document.getElementById('stage')!, world, clock, layers: [inkLayer()] });
controls(stage);
Object.assign(window, { stage });
