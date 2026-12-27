/** A new part of the page, with a class and what is in it. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  ...inside: readonly (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...inside);
  return e;
}
/** Words that do something. */
export function act(words: string, cls: string, run: () => void): HTMLButtonElement {
  const b = el('button', cls, words);
  b.type = 'button';
  b.addEventListener('click', run);
  return b;
}
export const write = (e: HTMLElement, words: string): void => {
  if (e.textContent !== words) e.textContent = words;
};
