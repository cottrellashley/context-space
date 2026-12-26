/** Making the elements of a page. It is all there is instead of a framework. */

type Child = Node | string | undefined | false;
type Listeners = { readonly [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void };

interface Given {
  readonly class?: string;
  readonly on?: Listeners;
  /** Any other attribute. One that is `false` or left undefined is not set. */
  readonly [attribute: string]: string | number | boolean | Listeners | undefined;
}

function dress(element: Element, given: Given, children: readonly Child[]): void {
  for (const [name, value] of Object.entries(given)) {
    if (value === undefined || value === false) continue;
    if (name === 'on') {
      for (const [event, listener] of Object.entries(value as Listeners)) {
        element.addEventListener(event, listener as EventListener);
      }
    } else element.setAttribute(name, value === true ? '' : String(value));
  }
  element.append(
    ...children.filter((child): child is Node | string => child !== undefined && child !== false),
  );
}

/** An element of the page: `make('a', { href: '#earth' }, 'the Earth')`. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  given: Given = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  dress(element, given, children);
  return element;
}

/** An element of a drawing in SVG. */
export function mark<K extends keyof SVGElementTagNameMap>(
  tag: K,
  given: Given = {},
  ...children: Child[]
): SVGElementTagNameMap[K] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  dress(element, given, children);
  return element;
}

/** Put other words in an element, if they are other words. Most pictures change none of them. */
export function say(element: Element, words: string): void {
  if (element.textContent !== words) element.textContent = words;
}
