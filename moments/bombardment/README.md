# The blows that marked the Moon

From 4.35 to 3.05 billion years ago, with one small blow watched by the second. It is the last part of the line of time at `/birth/journey.html`, on a computer with WebGPU.

| What | Where |
| --- | --- |
| Where it is known from, what is disputed, and what was measured, computed or chosen | [record.json](record.json) |
| Every crater wider than 20 km, in the order in which they formed | [bake/craters.py](bake/craters.py) |
| Lays them down and draws the Moon | [globe.js](../../public/birth/globe.js) |
| The one blow, second by second | [minute.js](../../public/birth/minute.js) |

```sh
cd bake
python3 craters.py ../../../public/birth/data/craters
```

The ground at a date is the first so many craters of the list, laid down in turn. So any date can be opened at once, and it is always the same. A file of measured craters in the same order can take the place of this one.
