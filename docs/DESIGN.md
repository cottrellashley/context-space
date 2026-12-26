# The hand Theory Space is drawn in

This is what makes the site look like itself. The owner rejected two earlier versions as looking generated,
and approved this one. Keep to it when adding anything.

## The idea

A physicist has two working surfaces, and the site is both.

- **Paper** is a typeset monograph: Latin Modern, the face of the equations, with figures printed in the same
  type.
- **Blackboard** is slate and chalk. It is not paper inverted. It has its own palette, and the reader's
  highlighter becomes an underline of yellow chalk.

The reader switches with the button in the bar or the `b` key. With no choice made, the site follows the
system's light or dark setting.

## Rules that hold everywhere

1. **Nothing sits in a card.** No boxes with rounded corners and soft shadows, no pills, no tinted panels
   behind content. Structure comes from numbers, margins and fine rules.
2. **Colour is data.** Type is black (or chalk). Colour appears in figures, in the knobs a reader can turn
   (blue), and in the reader's own marks (yellow). It is never decoration.
3. **One highlight.** The yellow highlighter marks where the reader is and what they have chosen. Nothing else
   is yellow.
4. **The page is a book page.** Text is left-aligned in a column of about seventy characters. From 1180 pixels
   an outline sits in the outer margin. Figures break out to the full width.
5. **Names are set in small capitals with an italic gloss.** A real small-caps face (TS Caps), never
   `text-transform: uppercase`. Kickers above headings in tracked capitals are not used.
6. **Lines are fine and drawn in ink.** Maps and diagrams are line drawings: strokes of about a pixel, open
   discs, dashes for what is hidden or planned. No fills that are not saying something. (Context Space is the one
   picture that is painted. Its own rules are below.)
7. **Motion answers the reader.** A point moves because a view was changed; the map folds into the page that
   was opened. Nothing animates by itself, except in Context Space, where the owner asked for more "zing" and for the
   "animation/game-engine like behaviour" to be kept up. Everything is still under "reduce motion".

## Context Space, the one painted picture

On 22 December the owner asked for the Context Space page to be made "much cleaner" and "more visually awesome", on
the same model: smooth, comprehensible and pleasing; and that evening, in comments, for it to be plain that each world
is within the one before it. So that page is one picture that fills the screen, and it has a hand of its own, built
from the same type, paper, slate and highlighter.

- **One image carries every idea.** Globes inside globes, engraved like an astrolabe or the rim of a coin. Anything
  added has to be part of that picture. No second diagram, no key, no panel.
- **Inside means inside.** A world is always drawn wholly within the one it lives in, with a rim, a shade inside the
  rim and its name set round it. If a change makes that harder to see on a phone, the change is wrong.
- **Three colours, one for each world:** ink on paper, violet, teal. They change places as the reader goes round the
  loop, which is how the loop is seen. Yellow stays the reader's own.
- **Colour fills what is a place.** The water at the foot of a globe has the colour of the world outside and fades to
  nothing at the shore, so the worlds run into each other as the model says they do. These are the only washes on the
  site.
- **A mountain is contour lines over a ramp**, mist at the foot and dark at the summit. The lines carry the form.
- **Four things to read, no more:** the names of the worlds round the rims, the names of the points beside their
  marks, one sentence at the foot, and the controls as words. Everything else is behind the "?".
- **It behaves like a thing, not a page.** What is under the finger stays under it; what is let go keeps its speed and
  comes to rest by itself; a knock travels outward and dies away. Every change starts gently, stops gently and can be
  interrupted.
- **What moves by itself is quiet and belongs to the picture:** the lines of the world outside stream, the water
  drifts, light runs along the chosen path, the forms turn. All of it is thin line in the ink of its own world.

## What reads as generated, and is not used

Bars and meters for progress. Rows of identical cards. Gradient washes as decoration. An eyebrow label over every heading.
Items joined by middle dots. An arrow appended to a link. One word of a headline in italics or colour. Bold in
the middle of a sentence. Emoji. Monospace for small labels. Several maps or charts on one screen.

## Type

Five families, all cut from Latin Modern so that words and formulas are one face. They are subsets holding the
characters the site uses, with lowercase Greek and the mathematical symbols taken from Latin Modern Math, so a
name like "ħ" or "φ⁴" in running text does not fall back to another font. `tools/build_fonts.py` records
how they were made.

| Family | Cut from | Used for |
| --- | --- | --- |
| TS Roman (regular, italic, bold) | Latin Modern Roman 10 | Body text. |
| TS Small (regular, italic, bold) | Latin Modern Roman 8 | Anything under about 16 pixels: captions, controls, the bar, labels on maps. The 8 point cut is sturdier at small sizes. |
| TS Display | Latin Modern Roman 17 | Page titles. Lighter and narrower, as a large cut should be. |
| TS Caps | Latin Modern Roman Caps 10 | Names on maps and in drawings. |
| TS Mono | Latin Modern Mono 10 | Code and keys only. |

The scale is in `src/css/app.css` under `:root`: body 18 pixels on a phone and 19 from 720, small sizes of 13,
15 and 16, headings of 20 and 26 (30 from 720), and a title that grows with the window from 40 to 68.
Line height is 1.5. The measure is 33em.

A new character that is not in the subsets will show in a fallback face. Look at any new symbol on the page;
if it is wrong, either avoid it or rebuild the subsets (that needs the TeX Live Latin Modern fonts).

## Colour

Tokens live in `src/tokens.json`, one set per surface with the same names, and the build writes them into the
page. Styles and figures use the names only. The ones that matter most:

| Token | Paper | Blackboard | For |
| --- | --- | --- | --- |
| `paper` | `#fdfdfb` | `#1e2725` | The ground. |
| `ink` | `#0e0e10` | `#eceade` | Text and line. |
| `muted` | `#62656b` | `#9ba39b` | Glosses, captions. |
| `rule`, `rule-2` | `#d7d7d1`, `#a3a39d` | `#38443f`, `#5f6e67` | Fine rules; the firmer one for axes and underlines. |
| `hi` | `#ffe45c` | `#f2d864` | The reader's mark. |
| `accent` | `#2150d0` | `#8fc5f2` | What can be turned or pressed inside a figure. |
| `lens` | `#5b3fc4` | `#bda9f5` | The "Geometry lens" asides in lessons. |
| `sx-mat-sky`, `-high`, `-line` | `#fdfdfb`, `#8d9091`, `#0e0e10` | `#1e2725`, `#8a948c`, `#eceade` | Matter in the Context Space picture: its sky, its summit, its lines and name. |
| `sx-mind-sky`, `-high`, `-line` | `#e6e1fa`, `#7c66d6`, `#3d2796` | `#2c2847`, `#8f78e0`, `#d9cffb` | Mind, the same three. |
| `sx-math-sky`, `-high`, `-line` | `#d9eeec`, `#2f9a9c`, `#07565e` | `#17393a`, `#46a8a4`, `#b5ebe7` | Mathematics, the same three. |
| `s1` to `s8` | | | Series in figures. |
| `seq-*`, `div-*` | | | Ramps for fields and heat maps. |

On paper the highlight is a band behind the lower half of the words (`hl-size: 46%`). On the blackboard it is
a two-pixel underline, and the words themselves turn chalk yellow.

## Copy

- Sentence case. Plain verbs. Short sentences. Say what a thing is or does.
- A drawing gets a title and one or two sentences, not a paragraph.
- Controls are named for what they change: "View", "Path", "Ground".
- Punctuation: no middle dots, no arrows in running text, no spaced dashes as labels, no non-breaking spaces.
- Numbers of ideas, plates and the like are written out as words where a book would.
- Errors say what happened and what to do, in the site's voice: "The notes did not load. … Check the
  connection, then try again."

## Maps and drawings

- An idea on a map is an open disc holding a small emblem (`src/js/glyphs.js`), with its name beside it.
  An idea marked as understood is filled with ink. The reader's place has a ringed halo in the highlight.
- Prerequisites are thin lines with small arrowheads. `tools/make_data.py` places every name so that
  nothing touches, which is why the maps hold up at 320 pixels.
- On the home chart an axis is a fine rule with ticks and small numerals, and a region is named in small capitals.
  There and in Context Space, what is unknown is drawn empty or dashed.
- Every drawing is checked at 320, 390, 768 and 1360 pixels wide and on both surfaces before it ships.

## Phone first

The owner reads on an iPhone. A page must work at 320 pixels with nothing sliding sideways, touch targets
must be comfortable, and rows of choices should stay on one line from 390 pixels up. Below 480 pixels the gaps
in the bar close; below 375 the brand mark is dropped so the four links fit.

## Access

Visible focus on everything that takes it (a two-pixel ink outline). Figures redraw for both surfaces from the tokens.
Every mark and every form in the Context Space picture is a button with a name, reached with the Tab key and pressed with Enter; the up
and down arrows go in and out of the worlds, Escape lets go, and the sentence at the foot is announced as it changes.
