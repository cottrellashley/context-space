import { type ToHand, working } from '@hkp/grow';
import { rules } from './tables.ts';

/** Grows the ground beside the page. It reads the tables for itself, so that the page has nothing to do with it. */
const work = working((answer, move) => postMessage(answer, { transfer: move }), rules);
addEventListener('message', (e: MessageEvent<ToHand>) => work(e.data));
