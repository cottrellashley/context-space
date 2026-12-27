# 11. A guide acts through one list of hands

27 December 2026. In force.

**The choice.** A language model can be asked inside the universe. It is called the guide. It sees and does only what
`packages/guide` lists: look at what is on the page, find records, read them, ask who and what is known to have been at a place in a
year, go somewhere, and tell a story. The list is an interface, `Stage`, and the package knows nothing of how anything is drawn.
`apps/universe/src/guide/stage.ts` is the one place where the two meet.

A story is data: a cast, and scenes that each have a view, a few words, and paths on the ground in metres. The page plays it. The
universe is not changed by it, and it is gone when the reader leaves it.

**What a story has to keep to.** `check.ts` reads each story before it is shown and sends it back with the reasons if it breaks one of
these.

- Words that name a record as their source come from one that the guide has read, and every number in them is in that record. All
  other words are shown as the guide's own.
- Whoever is on the stage is a kind that the tables have for that place and year. No known person is played by anybody.
- People walk and cars drive no faster than they can, and buildings stand still.

This does not prove that the words are true. A wrong sentence without a number in it can pass.

**The reader stays in charge.** Whoever drags, scrolls or changes the date holds the story by that, and can go on with it or leave.
The page is whole without the guide, and one story is ready made for where there is none.

**Who can ask.** The model costs money for each question, so `api/guide.js` answers only on previews, which are behind a sign-in. It
adds the model, the brief and the tools itself, so a page cannot ask for anything else. What is sent is the conversation and what is on
the page. Nothing else about the reader is sent.

**What it costs.** Vercel builds nothing here, so `api/guide.js` is built and committed like the page, at 1.7 MB. While a story is
told, the square of 30 metres round it is cleared of houses and plants, or they would hide the actors.
