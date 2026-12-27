import { type Mind, type Reply, Unpaid } from '@hkp/guide';

const DOOR = '/api/guide';
/** Whether there is a model to ask here. On the live site there is none. */
export async function awake(): Promise<boolean> {
  try {
    const r = await fetch(DOOR);
    return r.ok && (r.headers.get('content-type') ?? '').includes('json') && (await r.json()).on === true;
  } catch {
    return false;
  }
}
/** Carries what was said to the model and brings back what it answers. The last line is the answer, and those before it only keep the way open. */
export const mind: Mind = async (messages, signal) => {
  const r = await fetch(DOOR, {
    ...{ method: 'POST', signal, headers: { 'content-type': 'application/json' } },
    body: JSON.stringify({ messages }),
  });
  if (!r.ok) throw new Error(`The guide answered ${r.status}`);
  const last = (await r.text()).trim().split('\n').at(-1)!;
  const said = JSON.parse(last) as Reply | { readonly error: string; readonly unpaid?: boolean };
  if ('error' in said) throw said.unpaid ? new Unpaid(said.error) : new Error(said.error);
  return said;
};
