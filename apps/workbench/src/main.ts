import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import './style/base.css';
import './style/library.css';
import './style/asset.css';
import './style/rail.css';
import './style/controls.css';
import { library } from '@hkp/assets';
import { Workbench } from './workbench.ts';

/** On the window, so that a script which takes pictures can get at the clock and the camera. */
Object.assign(window, { workbench: new Workbench(document.body, library()) });
