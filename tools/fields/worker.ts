import { parentPort, workerData } from 'node:worker_threads';
import type { Cell } from '@hkp/contract';
import { Builder, type Job } from './builder.ts';
import { Sheets } from './net.ts';

const job = workerData as Job;
const sheets = new Sheets(job.net, job.file, job.cache, job.rules.radius, job.rules.light);
const builder = new Builder(job, sheets);
parentPort!.on('message', (cell: Cell) => {
  parentPort!.postMessage({ cell, done: builder.make(cell) });
});
