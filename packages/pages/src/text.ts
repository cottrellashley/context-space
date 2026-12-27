import { LINK } from './markdown.ts';

/** What a link in a page asks for. */
export interface Asks {
  go(id: string, ago?: number): void;
  /** A page, or `lesson:paths`, or `plate:integral`. */
  open(id: string): void;
}

/** Turns the few marks that a text can have into elements. Nothing in a text can become any other element. */
export function written(text: string, asks: Asks): DocumentFragment {
  const out = document.createDocumentFragment();
  let from = 0;
  for (const m of text.matchAll(LINK)) {
    out.append(text.slice(from, m.index));
    from = m.index + m[0].length;
    if (m[5]) {
      const em = document.createElement('em');
      em.textContent = m[5];
      out.append(em);
      continue;
    }
    const [, words, way, id, ago] = m;
    out.append(
      link(words!, way === 'go' ? 'go' : 'page', () => {
        if (way === 'go') asks.go(id!, ago ? Number(ago) : undefined);
        else asks.open(way === 'page' ? id! : `${way}:${id}`);
      }),
    );
  }
  out.append(text.slice(from));
  return out;
}
export function link(words: string, way: string, run: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `side-link side-${way}`;
  b.textContent = words;
  b.addEventListener('click', run);
  return b;
}
