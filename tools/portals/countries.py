"""
Who ruled each country and how, for every year since 1789, and what a person there earned, from the two datasets that
know. It writes the two small tables in `evidence/` that `land.ts` ties to the states on the map.

Download first:
  vdem.RData  https://github.com/vdeminstitute/vdemdata/tree/master/data         (V-Dem 16, CC BY-SA 4.0)
  maddison.csv  https://github.com/datasets/gdp-per-capita-long-run, data/       (Maddison Project 2023, CC BY 4.0)

  pip install pyreadr pandas
  python tools/portals/countries.py vdem.RData maddison.csv
"""
import csv, os, re, sys
import pyreadr

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'evidence')
v = list(pyreadr.read_r(sys.argv[1]).values())[0]
NEED = ['country_text_id', 'year', 'v2x_regime', 'v2x_polyarchy', 'v2svindep', 'e_boix_regime', 'v2x_ex_party', 'v2x_ex_military',
        'v2ex_hosw', 'v2ex_hogw', 'v2exnamhos', 'v2extithos', 'v2exnamhog', 'v2extithog']
v = v[NEED]
n = lambda x: None if x is None or x != x else float(x)
t = lambda x: '' if x is None or x != x else str(x).strip()

KEEP = {'Napoléon I', 'Napoléon III', 'Gia Long', 'Minh Mang', 'Thieu Tri', 'Tu Duc', 'Khai Dinh', 'Kien Phuoc',
        'Dong Khanh', 'Thanh Tai', 'Mongkut', 'Nangklao', 'Alexander von Battenberg'}
ENGLISH = {
    'Friedrich Wilhelm II': 'Frederick William II', 'Friedrich Wilhelm III': 'Frederick William III',
    'Friedrich Wilhelm IV': 'Frederick William IV', 'Wilhelm I': 'William I', 'Wilhelm II': 'William II',
    'Nikolay II': 'Nicholas II', 'Hongli': 'The Qianlong Emperor', 'Yongyan': 'The Jiaqing Emperor',
    'Minning': 'The Daoguang Emperor', 'Yizhu': 'The Xianfeng Emperor', 'Zaitian': 'The Guangxu Emperor',
    'Mutsuhito': 'The Meiji Emperor', 'Yoshihito': 'The Taisho Emperor',
}


def name(raw):
    """One plain name. Another way to write it stands in brackets, and is taken only where it is the better known."""
    raw = t(raw)
    if not raw or raw.startswith('['):
        return ''
    other = re.findall(r'[\[(]([^\])]+)[\])]', raw)
    for o in other:
        if o in KEEP:
            return o
    plain = re.sub(r'\s*[\[(][^\])]*[\])]', ' ', raw)
    plain = re.sub(r'\s*"[^"]*"', '', plain)
    plain = re.sub(r'\s+', ' ', plain).strip(' ,')
    return ENGLISH.get(plain, plain)


def title(raw):
    return re.sub(r'\s*[\[(].*$', '', t(raw)).strip()


CROWN = re.compile(r"\b(King|Queen|Emperor|Empress|Tsar|Shah|Sultan|Emir|Amir|Grand Duke|Duke|Prince|Khedive|Pasha|Bey|Dey|Imam|"
                   r"Negus|Khan|Maharaj\w*|Shogun|Wali|Hakim|Padishah|Raja|Paramount Chief|Rana|Bishop and Vladike|Pope|Ruler of)\b")
NOT_CROWN = re.compile(r"Governor|Resident|Prince Regent of the|Prime Minister|President|Viceroy")
# Wikipedia, "One-party state", for those that V-Dem scores in another way
ONE_PARTY = {'CHN': (1949, 2030), 'CUB': (1965, 2030), 'ERI': (1994, 2030), 'LAO': (1975, 2030), 'PRK': (1948, 2030),
             'VNM': (1945, 2030), 'ALB': (1944, 1990), 'HUN': (1949, 1989), 'DDR': (1949, 1989), 'POL': (1947, 1989),
             'RUS': (1922, 1990), 'MOZ': (1975, 1990), 'COD': (1970, 1990), 'IRQ': (1968, 2002),
             'DEU': (1933, 1945), 'ITA': (1926, 1943)}


def kind(r):
    """How a country is ruled. Whether it is free is what the source says. The rest goes by who rules it."""
    free, votes, year = n(r['v2x_regime']), n(r['v2x_polyarchy']), int(r['year'])
    if n(r['v2svindep']) == 0:
        return 'colonial-rule'
    # Regimes of the World says from 1900 on what is a democracy: free elections with more than one party
    if (free or 0) >= 2:
        return 'democracy'
    # until 1945 it is enough that half of the men had a vote in elections that were contested (Boix, Miller and Rosato),
    # or no country would have been one before its women had a vote
    if year <= 1945 and n(r['e_boix_regime']) == 1:
        return 'democracy'
    a, b = ONE_PARTY.get(r['country_text_id'], (1, 0))
    if a <= year <= b or (year >= 1917 and (n(r['v2x_ex_party']) or 0) >= 0.5):
        return 'one-party-rule'
    what = t(r['v2extithos'])
    if CROWN.search(what) and not NOT_CROWN.search(re.sub(r'\(.*', '', what)):
        return 'monarchy'
    if (n(r['v2x_ex_military']) or 0) >= 0.5 and 'Supreme Leader' not in what:
        return 'military-rule'
    if votes is None:
        return ''
    return 'republic' if year < 1920 and votes >= 0.2 else 'autocracy'


rows = []
for (code,), g in v.sort_values('year').groupby(['country_text_id']):
    last = None
    every = {int(r['year']): kind(r) for r in g.to_dict('records')}
    # a regent or a stand-in of a year or two is not another way of ruling
    years = sorted(every)
    for i, y in enumerate(years):
        for long in (1, 2):
            if i and i + long < len(years) and every[years[i - 1]] == every[years[i + long]] != 'colonial-rule':
                for j in range(long):
                    every[years[i + j]] = every[years[i - 1]]
    free_at = {y for y, k in every.items() if k == 'democracy'}
    foreign_at = {y for y, k in every.items() if k == 'colonial-rule'}
    for r in g.to_dict('records'):
        k = every[int(r['year'])]
        # between the end of foreign rule and the first election nothing has been settled yet
        if k == 'autocracy' and any(y in free_at for y in range(int(r['year']) + 1, int(r['year']) + 4)) and any(
                y in foreign_at for y in range(int(r['year']) - 3, int(r['year']))):
            k = ''
        votes, hos, hog = n(r['v2x_polyarchy']) or 0, n(r['v2ex_hosw']), n(r['v2ex_hogw'])
        # where parliament rules, whoever leads the government is the one who governs
        by = 'hog' if votes >= 0.42 and (hog or 0) > (hos or 0) and name(r['v2exnamhog']) else 'hos'
        who, what = name(r[f'v2exnam{by}']), title(r[f'v2extit{by}'])
        now = (k, who, what if who else '')
        if last and last[2:] == list(now) and last[1] == int(r['year']) - 1:
            last[1] = int(r['year'])
            rows[-1][2] = last[1]
        else:
            last = [int(r['year']), int(r['year']), *now]
            rows.append([code, last[0], last[1], *now])
with open(os.path.join(here, 'rule.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n')
    w.writerow(['country', 'from', 'to', 'kind', 'ruler', 'title'])
    w.writerows(rows)

kept, last = [], {}
for r in csv.DictReader(open(sys.argv[2], encoding='utf8')):
    if not r['gdp_per_capita']:
        continue
    y, c = int(r['year']), r['country_code']
    # one year in five is enough for a colour, and every year is kept where there are few
    if c in last and y - last[c] < 5 and y != 2022:
        continue
    last[c] = y
    kept.append([c, y, round(float(r['gdp_per_capita'])), round(float(r['population'])) if r['population'] else ''])
with open(os.path.join(here, 'income.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n')
    w.writerow(['country', 'year', 'income', 'people'])
    w.writerows(kept)
print(len(rows), len(kept))
