import { type FlowSpec, flowOf } from '@hkp/solid';

/** Works out the lines of an age beside the page, so that the page never waits for them. */
addEventListener('message', (e: MessageEvent<FlowSpec>) => {
  const flow = flowOf(e.data);
  postMessage(flow, { transfer: [flow.lines.buffer, flow.wash.buffer] });
});
