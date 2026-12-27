# Portals

A portal is a place on the Earth that leads to an idea in the mind. Law, politics, economics, philosophy and art have them.

Choose one of the five in the list at the top right. The Earth then shows that subject at the date on the clock:

- **Law, politics and economics had borders**, so they colour the states that the map already has. Two colours side by side
  mean that two things held at once. Paler land is only probable, and grey land has no record here.
- **Philosophy and art had none**, so there is no line round them. There are the places where something was thought or made,
  and the ways between them. A broken way is one whose date is not certain.
- Politics also names who ruled.

A touch on the land, a place or the key opens the mind beside the Earth, at that idea. The Earth stays where it is. In the
mind the idea has a list of the places that had it first, and each of them leads back to the Earth, to that place and year.

## Where it is

`packages/portals` holds the data and reads it. It knows nothing of the engine.

| File | What is in it |
|---|---|
| `src/data/subjects.json` | The five subjects, their kinds of land, and the ideas with their places, dates and sources. Written by hand. |
| `src/data/land.json` | For each state, what it was coloured for and from when to when. Made by `node tools/portals/land.ts`. |
| `src/data/rulers.json` | For each state, who ruled it. Made by the same tool. |

`apps/universe/src/portals` draws it: the colours, the key, the places and the way into the mind.

## To add to it

**An idea.** Add it to its subject in `subjects.json`, with `on` for the subject of the mind that it lies beside.

**A place that an idea reached.** Add a mark: `place`, `at` as longitude and latitude, the year `from`, and `say` in one plain
sentence. `by` names the earlier place of the same idea that it came from, and draws the way. Write `"sure": "likely"` when
the year stands for a longer time or is not certain. The year 0 is 1 BC, so 508 BC is -507.

**The law of a state.** Add it to `tools/portals/law.ts` and run `node tools/portals/land.ts`, which takes about a minute.

**A ruler.** Add a line to `tools/portals/evidence/rulers.txt` and run the same tool.

`npx vitest run packages/portals` checks all of it.

## How the land got its colours

The sources count by countries and the map by states. Each country is tied to the state in which its capital lay in that
year. Where several countries were in one state, the state goes by the largest that ruled itself.

- **Politics from 1789** goes by V-Dem, with these steps of our own. A country that was not independent is ruled from abroad.
  It is a democracy where V-Dem counts it as an electoral or a liberal one, and until 1945 also where Boix and others do.
  Then come one party, a king, and the army, and what is left is an autocracy. Changes of one or two years are left out.
  Others would draw some of these lines differently.
- **Politics before 1789** goes by what the state is called, so it is only probable.
- **Colonies** are ruled from abroad for as long as the map draws them as one land, even where a country in them, such as
  Canada, had begun to govern itself.
- **Law** has no table for all of history. It was written by hand from the pages that `subjects.json` names. For the countries
  of today it goes by the list of national legal systems, which leaves some out, and those are grey.
- **Economics** goes by what a person made in a year, in dollars of 2011. Years between two counts are filled in when they are
  no more than 30 years apart. A land of many countries is grey if none of them had half of its people.

## Sources

| What | From | Licence |
|---|---|---|
| Rule and rulers from 1789 | V-Dem, version 16, 2026, https://doi.org/10.23696/vdemds26 | CC BY-SA 4.0 |
| Incomes and people | Maddison Project Database 2023, Bolt and van Zanden, https://doi.org/10.1111/joes.12618 | CC BY 4.0 |
| Rulers before 1789, law, and the places of ideas | Wikipedia, the pages named in the data | CC BY-SA 4.0 |
| Where the capitals are | Natural Earth | Public domain |

What was made from V-Dem and Wikipedia is under CC BY-SA 4.0 as well: `rulers.json`, the politics and law in `land.json`, and
the files in `tools/portals/evidence`.
