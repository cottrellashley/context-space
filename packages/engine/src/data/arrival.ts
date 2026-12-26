const listeners = new Set<() => void>();
/** What has been asked for, and has neither come nor been given up. */
const coming = new Set<Promise<unknown>>();

/** Be told when something that was asked for has arrived, so that what waited for it can be drawn again. */
export function onArrival(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const arrived = (): void => {
  for (const listener of [...listeners]) listener();
};

/** Keep account of something that is on its way. */
export function expected(what: Promise<unknown>): void {
  coming.add(what);
  const over = (): void => {
    coming.delete(what);
  };
  what.then(over, over);
}

/**
 * Wait for all that is on its way, for a picture that has to be complete. Says whether there was anything, because what
 * has come may be the reason to ask for more.
 */
export async function allHere(): Promise<boolean> {
  const wasAny = coming.size > 0;
  while (coming.size > 0) await Promise.allSettled(coming);
  return wasAny;
}
