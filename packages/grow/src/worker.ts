import { type ToHand, working } from './hands.ts';

const work = working((answer, move) => postMessage(answer, { transfer: move }));
addEventListener('message', (e: MessageEvent<ToHand>) => work(e.data));
