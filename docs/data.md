# How data is kept and found

The data is what will make this worth having, and it will be gathered for years. This page says how it is kept, why sets that know nothing of each other can be seen together, and what happens when there is a hundred times as much. How to add a set is in [content/data](../content/data/README.md).

## The idea

Every record says where and when it was. That is the only thing that all knowledge has in common, and it is enough.

A list of people who left Italy and a list of votes in America have no column in common. They were made by different people for different reasons. But both say where and when. So a reader who stands in New York in 1912 finds them side by side, and with them the parishes that were built there and the books that came out in that year.

Nobody had to join the two lists. Nobody who adds a third has to know of them.

## Near is not because

The system says that things are near each other in place, size and time. It never says that one had to do with the other. No word on the page may say so either: it writes "2 km away, a year before" and never "led to". What people make of it is up to them.

Three things keep this honest.

- Each set shows its source and what to mind about it.
- Two sources that count the same thing and differ are both shown. Neither is thrown away and no average is made.
- Each record says how sure it is: measured, worked out, disputed or a guess.

## What there is

| Word | Meaning |
| --- | --- |
| **Set** | One folder: rows, a source, and what the columns mean |
| **Record** | One thing: a battle, a county, the people who went from Messina to the United States. Its name, such as `battles/q48965466`, never changes |
| **Piece** | A record at one place for one stretch of time. A county with eleven votes is one record and eleven pieces |
| **Tile** | Up to 1,024 pieces of one kind that lie close together in place, scale and time |
| **Pack** | The tiles and the records of one set, in one file. Small sets share one |
| **Directory** | Where every tile of every pack is |

Outlines, such as those of counties, lie beside the records. Each is kept twice, rough and fine, and a page asks for the one it needs.

Things written by hand in `content/assets` go through the same door. A palace is found next to the harvest of its year.

## How a view finds what it needs

A view is a place, a width, a date, and how fast time goes by. The compiler works out for each piece the widest view in which it is worth showing.

The directory is a tree. What is seen from far off is at the top, and what is seen only from close by is further down. Each step down cuts the rest in two, across the longest of the three sides of space or across time. To answer a view, the reader goes down only where the view is. So it needs little more when there is much more to choose from.

This is what a reader with nothing in memory needs for a view of a town, on made-up data that is crowded in cities and in recent years:

| Records | Requests | To fetch | To work out what to fetch |
| --- | --- | --- | --- |
| 1 million | 11 | 190 kB | 0.07 ms |
| 10 million | 19 | 330 kB | 0.3 ms |

Moving on from there needs only what is new. `node tools/data/measure.ts` does this again.

Everything is plain files. No server works anything out, so there is nothing to keep running and nothing that can be too slow when many people come.

## How it stays true for years

**Old data never has to change.** A set says which form it is written in, `set@1`. If we need another one day, it will be `set@2`, and the first will still be read.

**Names stay.** A record is known by its name for ever. If one has to change, `moved` keeps the old one working.

**Every source is held fast.** Rows are kept in the repository, or fetched with a hash. If somebody changes the file at the other end, the check fails.

**Every change can be seen.** `lock.json` has the number of rows, records and left out rows of every set, and the hash of all that it came to. A pull request that changes any of this shows it.

**A set can only change itself.** Each pack has the hash of its content as its name. When a set is added, its own pack is new, and so is the directory. All other files stay as they are, in the browsers of readers too. The small sets that share a pack are the exception.

## How it grows

| Records | What changes |
| --- | --- |
| Up to about 10 million | Nothing |
| More | The packs go to a store for large files, such as Vercel Blob. Only the address changes, because the reader asks for parts of files already |
| 100 million | The directory is made from the directories of the sets instead of all at once, and sets that go together get a pack for each region |

The compiler works on several sets at the same time and leaves alone those that have not changed. All thirteen take about 20 seconds from nothing and one second when nothing is new.

## What is not there yet

- **Finding by word.** You can find by place, date and name, but not yet search the text. The pages of names are sorted, so it can be added in the same way.
- **A copy of what we fetch.** Eight sets come from Zenodo and npm when they are compiled. If one of those closes, the hash will tell us, but we would have to find the file. We should keep our own copies.
- **Borders that change.** Counties and countries have the borders of today. A place can have other outlines at other dates, but nobody has added them.
- **How exact a place is.** A place in a tile is good to about a ten millionth of the width of the tile. For something seen from all over the Earth that is half a metre. The record has it exactly.
