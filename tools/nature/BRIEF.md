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
