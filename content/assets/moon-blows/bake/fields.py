"""Writes a recipe for each date of the Moon's ground, for `npm run fields`, beside the nets that `ground` has written.

python3 fields.py <folder with the nets> <folder for the recipes> <grain> <columns> <date> <date> ...      the same dates as for `ground`

There is a map of the heights and one of the turns for each date, and one of the lava for each date since it came up.
"""
import json, os, sys
nets, out, grain, columns, *dates = sys.argv[1:]
ma = [round(float(d) * 1000) for d in dates]; FLOOD = 3700      # the last date before the lava
SOURCE = {'title': 'Craters and basins of the young Moon, laid down in the order of their ages', 'url': 'https://github.com/cottrellashley/context-space/tree/main/content/assets/moon-blows', 'licence': 'CC0-1.0', 'version': '1', 'read': '2026-12-27'}
WHAT = {
    'height': ('The heights of the Moon', 'How far the ground lay above or below a ball with a radius of 1,737.4 km.', {'unit': 'm', 'off': 20}, 'i16', 0.5),
    'turn': ('When the ground of the Moon changed', 'How far along between the date before and this one the ground went from what it was to what it is here, from 0 to 1.', {'off': 0, 'step': 0.004}, 'u8', 0.004),
    'lava': ('The lava plains of the Moon', 'How much of the ground was covered by lava, from 0 to 1.', {'off': 0.02, 'step': 0.02}, 'u8', 0.004)}
for k, when in enumerate(ma):
    for of, (name, about, more, numbers, times) in WHAT.items():
        if (of == 'turn' and k == 0) or (of == 'lava' and when > FLOOD): continue
        folder = os.path.join(out, f'moon-{of}-{when}'); os.makedirs(folder, exist_ok=True); net = os.path.join(folder, 'numbers.raw')
        if not os.path.lexists(net): os.symlink(os.path.abspath(os.path.join(nets, f'{of}-{k}.raw')), net)
        last = k == len(ma) - 1
        recipe = {'format': 'field@1', 'name': f'{name}, {when:,} million years ago', 'about': about, 'subjects': ['earth'], 'source': SOURCE,
                  'mind': 'Worked out and not measured. Only the great basins and the lava plains lie where they are. All other craters are placed by chance.',
                  'in': 'moon', 'when': {'from': f'{when} Ma', 'to': '*'} if last else f'{when} Ma', 'of': of, **more,
                  'net': {'file': 'numbers.raw', 'numbers': numbers, 'width': int(columns), 'height': int(columns) // 2, 'lon': [-180, 180], 'lat': [90, -90], 'times': times}, 'grain': grain}
        json.dump(recipe, open(os.path.join(folder, 'field.json'), 'w'), indent=2)
print(len(ma), 'dates')
