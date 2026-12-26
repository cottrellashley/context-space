/** Something that is listened for on the host of a stage. */
export type Ear = readonly [name: string, listener: (e: any) => void, how?: AddEventListenerOptions];

/** Listen, until what is given back is called. */
export function listen(host: HTMLElement, ears: readonly Ear[]): () => void {
  for (const [name, listener, how] of ears) host.addEventListener(name, listener, how);
  return () => {
    for (const [name, listener, how] of ears) host.removeEventListener(name, listener, how);
  };
}
