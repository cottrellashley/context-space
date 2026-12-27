/** Packs pieces of pictures on a thread of its own. `blocks.ts` starts it. */
import { parentPort } from 'node:worker_threads';
import { type Piece, pack } from './blocks.ts';

parentPort?.on('message', async (piece: Piece) => parentPort?.postMessage(await pack(piece)));
