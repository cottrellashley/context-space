# How to write a rule for the generator

Read `packages/nature/src/types.ts` first. It is the format. A generator draws a place at a date from these rows, so each
one has to be right enough to stand in front of a reader, and has to say how sure it is.

## An evidence file

One JSON file in `tools/nature/evidence/`, with any of these: `{ "settings": [], "kinds": [], "steps": [], "sources": {} }`.
A source is `"smith-2010": { "cite": "Smith, Title, Journal 2010", "url": "https://...", "read": "whole" | "part" | "summary" | "known" }`.
`known` means that nobody opened anything: general knowledge that any textbook has. It has `cite` "General knowledge" and no address.

## Rules

- **measured**: somebody counted or measured this, here or on this very thing. **modelled**: worked out from measurements,
  or carried over from a near place, date or relative. **guess**: a sensible filling of a gap. When in doubt, take the weaker word.
- Give a source that you opened, and say how much of it you read. Never write a source that you did not open.
- `note` says how a number was come by, where it was not simply read, and what is disputed.
- `say` is for the reader: one or two short plain sentences, up to 240 signs, with something worth knowing. No middle dots,
  no dashes for effect, no capital letters for effect, no jokes, nothing about the generator.
- `look` is for whoever draws it: what makes this one different from its neighbours when seen from 200 metres, and from 2.
- Colours are `#rrggbb`, natural and a little muted, the most of it first.
- A range is the usual least and most, not the record.
- An id is in small letters with hyphens. A kind of a time long gone gets its own id, even if its family lives today.
- People of a place are shown at work and with dignity. Say who was enslaved, and whose land it had been.
- Do not copy sentences from a source.

`node tools/nature/check.ts` says what is wrong. Run it until it says nothing about your file.

## How people lived

`"livings": []` in an evidence file says how people lived by one way (`Way` in types.ts) in some regions for some time. The map
of which way was common where and when is `packages/assets/src/history/data/ways.json`: 255 archaeologists were asked about 146
regions at ten dates. A living only says how it looked.

- Wherever the map says that a way was there, there has to be exactly one living for it. `check.ts` says where there is none or two.
- `patches` are the land that people made their own: fields, pastures, orchards, a village, a camp. For cities it is the town alone.
  `adds` puts herds, herders, hunters and tents on country that stayed wild, by its cover.
- For shifting fields the resting land is a patch of its own, as `scrub`, and larger than the fields.
- `many` for people is those who are out of doors at one moment: about a tenth of those who live there.
- A fence, hedge or wall round fields, the size of plots and the plan of streets go in `plan`.
- Name a people only where a source ties them to that region and time, and say it with respect. Otherwise say farmer, herder, hunter.
- Say who was enslaved or driven off where that was so, in plain words.
- `only` and `not` on something held name the regions where it is or is not found, for a living that covers several.
- Where people live there has to be a house or tent in every region at every date. `check.ts` says where there is none.

## What is built

Every house, tent, boat and cart has a row in `tools/nature/evidence/forms.json`, which `Form` in types.ts explains. Read it from
`look`, and keep the two saying the same.
