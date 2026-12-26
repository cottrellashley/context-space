// Writes docs/catalogue/README.md, the catalogue as a page to read, from catalogue.json.
//   node tools/catalogue/page.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const at = (file) => new URL(`../../docs/catalogue/${file}`, import.meta.url);
const { waves, assets } = JSON.parse(readFileSync(at('catalogue.json'), 'utf8'));

const POWERS = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const metres = (n) => `10${[...String(Math.round(n))].map((c) => POWERS[c]).join('')}`;
const size = ({ size_log10_m: s }) => {
  if (!s) return 'an idea, with no size';
  const [low, high] = s.map(metres);
  return low === high ? `${low} m` : `${low} to ${high} m`;
};
const cell = (text) => (text ?? '').replaceAll('|', '\\|');

const page = `# What to draw, and in what order

The library holds every thing and idea that is drawn on the site, each made once. This page lists the ${assets.length} that are planned, from
quarks to the universe. Together they serve all 116 subjects and take over every drawing the site has today.

It is a proposal. Dates and sizes were looked up, and \`catalogue.json\` says for each source whether it was read or only
found. Read the ones only found before building from them. The page is made from that file by \`node tools/catalogue/page.mjs\`, and
\`node tools/catalogue/check.mjs\` checks that nothing is larger than what it sits in or older than what it is made of.
${waves
  .map(
    (w) => `
## ${w.n}. ${w.name}

${w.why} Done when: ${w.done_when[0].toLowerCase()}${w.done_when.slice(1)}

| | Size | What a reader does | Work |
| --- | --- | --- | --- |
${assets
  .filter((a) => a.wave === w.n)
  .map(
    (a) =>
      `| ${cell(a.name)} | ${size(a)} | ${cell(a.hand)} | ${{ S: 'small', M: 'medium', L: 'large' }[a.effort]} |`,
  )
  .join('\n')}
`,
  )
  .join('')}`;
writeFileSync(at('README.md'), page);
