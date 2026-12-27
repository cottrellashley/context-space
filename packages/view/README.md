# Small views

A thing of the engine, set in a page: an electron, an orbit, a pendulum, the life of a star. Each has its own clock and its
own numbers. A reader can turn it, hold its time, and change it, while the universe beside the page goes on.

## Putting one in a page

```ts
import '@hkp/view/style.css';
import { view } from '@hkp/view';

const electron = view('electron', { n: '2', l: '1' });
if (electron) page.append(electron.el);
// when the page is turned
electron?.stop();
```

- Nothing comes back for a name that is not known.
- `el` is as wide as the place it is put in, and sets its own height.
- The second part has the numbers of the thing, as text or as numbers. Three more can stand beside them: `ago`, a date in
  years before 2026, for things that have a life. `scale`, how many metres tall the picture is, for things that are
  measured. `hold=1`, to stand still until the reader lets time run.
- It follows `data-surface` on the root, stands still for a reader who asks for less motion, and is only drawn while it
  is on the screen. A swipe up or down still scrolls the page.
- Load it when a page opens and not before, because it brings the whole engraver with it.

`faults(id, how)` from `@hkp/view/forms` says what is wrong with a name and its numbers, in plain words. It needs no
browser, so a check of recipes or pages can use it.

## What there is

| Name | What it is | Its numbers |
| --- | --- | --- |
| `electron` | The electron in a hydrogen atom | `n`, `l`, `m`. With `share`, `n2`, `l2` and `m2` it is in two states at once |
| `orbit` | A planet on its way round a star | `out`, `across` in distances of the Earth from the Sun, `mass` in Suns |
| `pendulum` | A pendulum without friction | `length` in metres, `swing` in degrees, `gravity` |
| `sun`, `supergiant`, `red-dwarf`, `neutron-star`, `white-dwarf`, `black-hole`, `sagittarius-a` | The life of a star or a black hole | `ago` |
| `universe`, `galaxy`, `solar-system` | How they came about | `ago` |
| `earth`, `moon`, `mars`, `venus`, `exoplanet`, `hot-jupiter`, `mercury`, `jupiter`, `saturn`, `uranus`, `neptune`, `comet` | A world from its beginning until today | `ago` |
| `cell`, `creature`, `dinosaur`, `brain` | Living things as they change | `ago` |
| `dna`, `polyhedron` | Things that only move | |

The stars and worlds are drawn from `@hkp/chosen`, so a better date there is a better picture here.

## Adding one

Write a `Form` in `src/forms` and put it in the list in `src/forms/index.ts`. Then it can be used in every page.

- `begin` makes one that is alive. It is asked for its `pieces` for every picture, and is told its numbers, its own clock
  `t`, and the seconds that have been watched.
- Work out where things are from `t`, and not from where they were in the last picture. Then time can be held, drawn
  back and begun anywhere.
- One picture is 1 tall, with 0 in the middle. `tall` says how many metres that is, and draws the line of scale.
- `words` is one line about what is seen at that moment, made from the numbers.
- A lesson says what a thing means. A form only shows it, so that many lessons can use one.

## Where the numbers come from

- The hydrogen atom: the states are the exact ones, without spin. The constants are those of
  [CODATA 2022](https://en.wikipedia.org/wiki/List_of_physical_constants), for an electron that goes round a proton as
  heavy as it is. The lines it gives off agree with the
  [tables of NIST](https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm) to 0.01 nanometres.
- Each stroke of the cloud goes where the probability flows, and is renewed after a few seconds. A change of state takes
  six seconds here. In nature it takes millions of swings.
- The orbit is Kepler's equation, solved for each picture. The pendulum is worked out with Jacobi's functions, for any
  height of swing and over the top.
- The pull on other worlds is from [NASA's fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/index.html).

## What it costs

All small views of a page share one graphics context, because a browser gives a page only a few. When the page can not
keep up, they are drawn in every second, third or fourth picture, in turns, so that the universe goes on smoothly.
