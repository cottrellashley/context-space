# How to write phases

One file for each group of assets in `tools/phases/evidence/`. It says which form each asset takes, when, what sets off the change,
what matters most about it then, and which physics it follows. `node tools/phases/check.ts` checks it.

```json
{
 "about": "What was opened, and what is weak.",
 "sources": { "key-2020": { "cite": "Surname A. et al., 2020, Title, Journal", "url": "https://…", "licence": null, "read": "full | abstract | search-snippet | dataset" } },
 "assets": {
  "earth": {
   "along": "time",
   "phases": [{
     "id": "lava", "name": "An ocean of lava",
     "say": "One plain sentence for the reader.",
     "from": 4500000000, "to": 4498000000, "turn": 1000,
     "form": "lava",
     "look": "What is seen, and how it moves, in one or two sentences.",
     "trigger": { "say": "Another young planet strikes it.", "kind": "event", "of": "moon/contact" },
     "matters": ["It glows", "Plates of crust form and sink"],
     "physics": [{ "law": "cooling", "say": "The skin thickens as heat leaves.", "how": "exact", "numbers": { "temperature_c": 1527 } }],
     "hand": "Stir it",
     "place": { "size": 12742000, "complexity": 0.1, "region": "earth" },
     "source": ["zahnle-2007"], "sure": "modelled", "dispute": null
   }]
  }
 }
}
```

- `along` is the axis that changes it most: `time` (years before 2026, oldest first), `scale` (its height on the screen in pixels, small first,
  from 0 to null) or `complexity` (0 to 1, from 0 to 1). A thing with a history uses `time`. A process that repeats, or an idea, uses one of the others. An
  asset may have a second set in `also`, of the same shape as itself (`{ "along": …, "phases": […] }`), if it changes along another axis too.
- **Phases meet.** `to` of one is `from` of the next. The last goes to 0 for what is still here, or to when it ended. Two to eight phases.
- `turn` is how long the change **into** the phase takes, in the unit of the axis and no longer than the phase itself. The first phase has the time it takes to appear.
- `trigger.kind` is `clock` (only the date), `amount` (something passes a level: give `of` as `asset/curve` with `above` or `below`), `event` (something happens to it:
  `of` as `asset/moment`), or `hand` (the reader does it). `of` may be null when no data in the repository has it. The names that exist are in
  `packages/assets/src/<asset>/data/curves.json` and `moments.json`. Curve names there are camelCase.
- `matters` is one to three short things, most important first. The first is what must still be seen when it is 24 pixels tall.
- `law` is a key from `laws.json`. If none fits, add what is missing to `new_laws` in your file in the same shape. `how` is `exact`, `step` or `bake`.
  `numbers` holds real values with the unit in the name, and only values that a source gives or that follow from the formula.
- `place.size` is its true height or width in metres in that phase, a number, or null for an idea. `complexity` is a judgement from 0 (an even gas) to 1 (a modern city), and
  must agree with its neighbours in the list you are given. `region` is one of: logic, mathematics, physics, computing, chemistry, life, earth, psychology, language, economics, society, history, philosophy, arts.
- `sure` is `measured`, `modelled` or `guess`, about the dates and the form. `guess` may have no source. Anything else has one. Where dates are disputed say so in `dispute`, in words, without source keys in the text.
- For along scale and complexity the numbers `from` and `to` are choices, so `sure` is about the form.
- Words for the reader (`say`, `name`, `matters`, `hand`) are short and plain. No em dashes, no arrows, no middle dots, no exclamation marks, nothing in bold. `say` is one sentence.
- Do not invent. A source must say what it is named for. If you did not open it, write `search-snippet`, and do not rest a date on it alone.
