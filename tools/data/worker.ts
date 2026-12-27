import { parentPort, workerData } from 'node:worker_threads';
import { Shop, work } from './shop.ts';

/** Compiles one set after the other, as they are asked for. */
const shop = new Shop(workerData);
parentPort!.on('message', async (id: string) => parentPort!.postMessage(await work(shop, id)));
