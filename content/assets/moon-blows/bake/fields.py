"""Writes a recipe into content/fields for each date of the Moon's ground, for the nets that `ground` writes.

python3 fields.py <grain> <columns> <date> <date> ...      the same dates as for `ground`

There is a map of the heights and one of how new it was for each date, and one of the lava for each date since it came up.
"""
import json, os, sys
grain, columns, *dates = sys.argv[1:]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../fields')
ma = [round(float(d) * 1000) for d in dates]; FLOOD = 3700      # the last date before the lava
SOURCE = {'title': 'Craters and basins of the young Moon, laid down in the order of their ages', 'url': 'https://github.com/cottrellashley/context-space/tree/main/content/assets/moon-blows', 'licence': 'CC0-1.0', 'version': '1', 'read': '2026-12-27'}
WHAT = {
    'height': ('The heights of the Moon', 'How far the ground lay above or below a ball with a radius of 1,737.4 km.', {'unit': 'm', 'off': 20}, 'i16', 0.5),
    'since': ('How new the ground of the Moon was', 'How many million years before this date the ground was made anew, by a blow or by lava.', {'unit': 'million years', 'off': 0, 'step': 0.5, 'mean': 'nearest'}, 'u16', 0.1),
    'lava': ('The lava plains of the Moon', 'How much of the ground was covered by lava, from 0 to 1.', {'off': 0.02, 'step': 0.02}, 'u8', 0.004)}
for k, when in enumerate(ma):
    for of, (name, about, more, numbers, times) in WHAT.items():
        if of == "lava" and when > FLOOD: continue
        folder = os.path.join(out, f'moon-{of}-{when}'); os.makedirs(folder, exist_ok=True)
        last = k == len(ma) - 1
        recipe = {'format': 'field@1', 'name': f'{name}, {when:,} million years ago', 'about': about, 'subjects': ['earth'], 'source': SOURCE,
                  'mind': 'Worked out and not measured. Only the great basins and the lava plains lie where they are. All other craters are placed by chance.',
                  'in': 'moon', 'when': {'from': f'{when} Ma', 'to': '*'} if last else f'{when} Ma', 'of': of, **more,
                  'net': {'made': 'content/assets/moon-blows/bake', 'file': f'moon-blows/{of}-{when}.raw', 'numbers': numbers, 'width': int(columns), 'height': int(columns) // 2, 'lon': [-180, 180], 'lat': [90, -90], 'times': times}, 'grain': grain}
        json.dump(recipe, open(os.path.join(folder, 'field.json'), 'w'), indent=2, ensure_ascii=False)
print(len(ma), 'dates')
