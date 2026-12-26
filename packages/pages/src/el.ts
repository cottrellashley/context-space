export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name = '',
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};
