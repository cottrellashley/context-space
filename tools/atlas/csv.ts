/** Reads a table with a row of names on top. A cell in quotes may hold commas and new lines. */
export function readCsv<Name extends string>(text: string): Record<Name, string>[] {
  const rows: string[][] = [[]];
  let [cell, quoted] = ['', false];
  const end = (): void => {
    rows.at(-1)!.push(cell);
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') end();
    else if (c === '\n') {
      end();
      rows.push([]);
    } else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1)!.length) end();
  const [names, ...rest] = rows.filter((r) => r.length > 1 || r[0]);
  return rest.map((r) => Object.fromEntries(names!.map((n, k) => [n, r[k] ?? ''])) as Record<Name, string>);
}
