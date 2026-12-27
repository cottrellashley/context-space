import { type Line, lifeFrom, lineFor, lives } from '../../../content/forms/built/life.ts';
import { build, model } from '../../../content/forms/built/model.ts';
import type { Built } from '../../../content/forms/built/yard.ts';

/**
 * Lets a person put a model of their own into the world, by dropping its file on the page. A `life.csv` that is dropped
 * with it says when each part came and went. Without one the whole thing was always there.
 */
export function guests(come: (grades: Built[], told: string) => void) {
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', async (e: DragEvent) => {
    e.preventDefault();
    const files = [...(e.dataTransfer?.files ?? [])];
    const file = files.find((f) => /\.glb$/i.test(f.name));
    if (!file) return come([], 'Drop a model in the form of a .glb file.');
    try {
      const m = model(await file.arrayBuffer());
      const table = files.find((f) => /\.csv$/i.test(f.name));
      const lines: Line[] = table ? lives(await table.text()) : [];
      const life = (name: string) => {
        const l = lineFor(lines, name);
        return l ? lifeFrom(l) : { set: -1e8 };
      };
      const without = lines.length ? m.parts.filter((p) => !lineFor(lines, p.name)).length : 0;
      const grades = ([0, 1, 2] as const).map((g) => build(m, life, g));
      const told = [`${file.name} has ${m.parts.length} parts.`, ...m.left];
      if (without) told.push(`${without} of them are not in the table, so they were always there.`);
      come(grades, told.join(' '));
    } catch (wrong) {
      come([], (wrong as Error).message);
    }
  });
}
