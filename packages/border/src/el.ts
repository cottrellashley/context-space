export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = name;
  return e;
};
