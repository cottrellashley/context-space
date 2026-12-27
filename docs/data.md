# How data is kept and found

The data is what will make this worth having, and it will be gathered for years. This page says how it is kept, why sets that know nothing of each other can be seen together, and what happens when there is a hundred times as much. How to add a set is in [content/data](../content/data/README.md). Maps of whole globes with millions of measured numbers are kept in another way, which is in [How measured maps come in](measured-maps.md).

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

## What is not known is said

**Dates.** A date is kept as a day and the seconds into it. Every day since the beginning is exact in that, and so is the hour of anything in our own time. So where one thing ends and the next begins there is no gap and no overlap. Some dates are known only roughly, such as "between 1810 and 1842". Then the record keeps those words, and from when to when the thing was there for certain. Outside that time the page says "perhaps here". "Before 1842", "by 1842" and "after 1842" are three different things. None of them says how far it reaches, so where that does not follow from the thing itself, the set has to say it.

**Numbers.** A number can be unknown, or somebody can know it and not say it. Neither is a zero, and a set says which it is.

**Rows.** What could not be placed is counted, and shown with the set: so many rows, and so large a part of the whole.

**Views.** A view cannot show everything. For what is too small in it, or over too soon, there is a gathered mark that says how much there is. That goes for tiles that are not fetched, and for things in a tile that is here. So nothing is missing without a word.

## What there is

| Word | Meaning |
| --- | --- |
| **Set** | One folder: rows, a source, and what the columns mean |
| **Record** | One thing: a battle, a county, the people who went from Messina to the United States. Its name, such as `battles/q48965466`, never changes |
| **Piece** | A record at one place for one stretch of time. A county with eleven votes is one record and eleven pieces |
| **Tile** | Up to 1,024 pieces of one kind that lie close together in place, scale and time |
| **Pack** | The tiles and the records of one set, in files of up to 4 MB. Small sets share one |
| **Directory** | Where every tile of every pack is |

Outlines, such as those of counties, lie beside the records. Each is kept twice, rough and fine, and a page asks for the one it needs.

Things written by hand in `content/assets` go through the same door. A palace is found next to the harvest of its year.

## How a view finds what it needs

A view is a place, a width, a date, and how fast time goes by. The compiler works out for each piece the widest view in which it is worth showing.

The directory is a tree. What is seen from far off is at the top, and what is seen only from close by is further down. Each step down cuts the rest in two, across the longest of the three sides of space or across time. To answer a view, the reader goes down only where the view is. So it needs little more when there is much more to choose from.

The first page of the directory lists up to 2,048 parts of it. So any view is four trips to the server from nothing: `block.json`, that page, the pages under it, and the tiles. What is on one level comes at the same time.

This is what a reader with nothing in memory needs for a view 20 km wide, on made-up data that is crowded in cities and in recent years:

| Records | Trips at most | To fetch | To work out what to fetch |
| --- | --- | --- | --- |
| 1 million | 3 | 240 kB | 0.2 ms |
| 10 million | 4 | 290 kB | 0.3 ms |

Moving on from there needs only what is new. `node tools/data/measure.ts` does this again.

Everything is plain files. No server works anything out, so there is nothing to keep running and nothing that can be too slow when many people come.

## What can go wrong on the way

The reader believes nothing that it did not check. Each part says how long it is and has a sum. If a server sends other bytes, or too few, the reader asks once more and goes round every copy that was kept on the way. If they are still wrong, it stops with an error and shows nothing false.

Some servers send a whole file when they are asked for a part. A file is never larger than 4 MB, so that costs little, and it is fetched once for all who want something from it. If a server were to send something far larger, the reader hangs up.

When a new block takes the place of an old one, files of the old one can be gone while somebody still reads it. The reader then says that there is a newer one. It never puts the two together.

## How it stays true for years

**Old data never has to change.** A set says which form it is written in, `set@1`. If we need another one day, it will be `set@2`, and the first will still be read.

**Names stay.** A record is known by its name for ever. If one has to change, `moved` keeps the old one working.

**Every source is held fast.** Rows are kept in the repository, or fetched with a hash. If somebody changes the file at the other end, the check fails. We keep our own copies of what is fetched, so that a build works on a day when a source does not answer. They are the files of [a release](https://github.com/cottrellashley/context-space/releases/tag/sources), outside the history of the repository, so they can be taken away again. Beside them is a list of who made each file, and under which licence. Without a copy, the source is asked.

**Every change can be seen.** `lock.json` has the number of rows, records and left out rows of every set, and the hash of all that it came to. A pull request that changes any of this shows it.

**A set can only change itself.** Each pack has the hash of its content in its name. When a set is added, its own pack is new, and so is the directory. All other files stay as they are, in the browsers of readers too. The small sets that share a pack are the exception.

## How it grows

| Records | What changes |
| --- | --- |
| Up to about 10 million | Nothing |
| More | The packs go to a store for large files, such as Vercel Blob. Only the address changes, because the reader asks for parts of files already |
| 100 million | The directory is made from the directories of the sets instead of all at once, and sets that go together get a pack for each region |

The compiler works on several sets at the same time and leaves alone those that have not changed. All thirteen take about 25 seconds from nothing and one second when nothing is new.

## What is not there yet

- **Finding by word.** You can find by place, date and name, but not yet search the text. The pages of names are sorted, so it can be added in the same way.
- **Copies of measured maps.** The files of the sets have copies of our own, but measured maps are fetched from their source only. A file of a release can have up to 2 GB, and some of those maps are larger.
- **Old files for open visits.** When a new block takes the place of an old one, a visit that is going on has to open the block again. Files are named by what is in them, so the old ones could stay for some days and nobody would notice. That is to be settled together with the store for large files.
- **Borders that change.** Counties and countries have the borders of today. A place can have other outlines at other dates, but nobody has added them.
- **When something came to be known.** A record can say it, but no set does so yet, and a view cannot ask what was known in a given year.
- **How exact a place is.** A place in a tile is good to about a ten millionth of the width of the tile. For something seen from all over the Earth that is half a metre. The record has it exactly.
