const SVG = 'http://www.w3.org/2000/svg';
export function svg(
  name: string,
  its: Readonly<Record<string, string | number>>,
  ...inside: (Node | string)[]
): SVGElement {
  const e = document.createElementNS(SVG, name);
  for (const k in its) e.setAttribute(k, String(its[k]));
  e.append(...inside);
  return e;
}
