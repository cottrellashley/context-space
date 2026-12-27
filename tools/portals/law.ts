/**
 * What kind of law held in which state, and when. Nobody has made a table of this for all of history, so this one was
 * written by hand from the pages named in `packages/portals/src/data/subjects.json`. What is only `likely` is shown as such.
 */
type Kinds = string;
/** States of the map, by their names there. A year that is left out is that of the state itself. */
export const STATES: readonly {
  readonly of: string;
  readonly kinds: Kinds;
  readonly from?: number;
  readonly to?: number;
  readonly likely?: boolean;
}[] = [
  { of: 'roman-republic', kinds: 'civil', from: -448 },
  { of: 'roman-empire western-roman-empire eastern-roman-empire byzantine-empire', kinds: 'civil' },
  { of: 'holy-roman-empire holy-roman-empire-minor-states', kinds: 'civil', from: 1495, likely: true },
  { of: 'denmark-norway', kinds: 'civil', from: 1687 },
  { of: 'kingdom-of-sweden', kinds: 'civil', from: 1734 },
  { of: 'united-kingdoms-of-sweden-and-norway', kinds: 'civil' },
  { of: 'kingdom-of-prussia', kinds: 'civil', from: 1794 },
  { of: 'first-french-empire duchy-of-warsaw', kinds: 'civil' },
  { of: 'austrian-empire austria-hungary', kinds: 'civil', from: 1811 },
  { of: 'german-empire nazi-germany', kinds: 'civil' },
  { of: 'german-confederation north-german-confederation', kinds: 'civil', likely: true },
  { of: 'french-africa french-indochina', kinds: 'civil', likely: true },
  { of: 'empire-of-japan', kinds: 'civil', from: 1898, likely: true },
  { of: 'tang-dynasty', kinds: 'chinese', from: 652 },
  { of: 'northern-song southern-song ming-dynasty qing-dynasty', kinds: 'chinese' },
  {
    of: 'nara-japan heian-japan unified-silla goryeo joseon ai-viet le-dynasty nguyen-dynasty',
    kinds: 'chinese',
    likely: true,
  },
  { of: 'rashidun-caliphate umayyad-caliphate', kinds: 'islamic', likely: true },
  {
    of: 'abbasid-caliphate emirate-of-cordoba caliphate-of-cordoba fatimid-caliphate almoravid-dynasty almohad-caliphate ayyubid-sultanate mamluk-sultanate',
    kinds: 'islamic',
  },
  { of: 'ottoman-empire', kinds: 'islamic', to: 1869 },
  { of: 'ottoman-empire', kinds: 'islamic civil', from: 1869 },
  { of: 'mughal-empire safavid-dynasty', kinds: 'islamic' },
  {
    of: 'samanid-empire ghaznavid-empire great-seljuk-empire sultanate-of-rum khwarezmid-dynasty zengid-dynasty hafsid-dynasty zayyanid-dynasty marinid-sultanate aghlabid-dynasty idrisids mali-empire songhai-empire bornu-empire timurid-empire golden-horde tughlaq-dynasty lodi-dynasty saadi-sultanate sharifian-empire sokoto-caliphate qajar-dynasty durrani-empire beylik-of-tunis regency-of-algiers emirate-of-diriyah khanate-of-khiva khanate-of-bukhara emirate-of-bukhara khanate-of-kokand crimean-khanate kelantan',
    kinds: 'islamic',
    likely: true,
  },
  {
    of: 'gupta-empire chola-empire pala-empire rashtrakuta-dynasty chalukya-dynasty western-chalukya-empire hoysala-kingdom vijayanagara-empire maratha-empire khmer-empire mataram-kingdom kediri-kingdom singhasari majapahit balinese-kingdom kingdom-of-nepal',
    kinds: 'hindu',
    likely: true,
  },
  { of: 'kingdom-of-england', kinds: 'common', from: 1154 },
  { of: 'commonwealth-of-england kingdom-of-great-britain united-kingdom', kinds: 'common' },
  { of: 'english-colonial-empire british-colonial-empire british-empire', kinds: 'common' },
  { of: 'united-states-of-america', kinds: 'common' },
  { of: 'british-east-india-company british-raj', kinds: 'common hindu', from: 1772 },
  { of: 'british-gold-coast', kinds: 'common', likely: true },
  { of: 'british-africa', kinds: 'common', likely: true },
  { of: 'british-cape-colony', kinds: 'civil common', likely: true },
  { of: 'union-of-soviet-socialist-republics', kinds: 'socialist' },
];
/** Countries of today, by their three letters, with the kind of law that they have now. */
export const TODAY: Readonly<Record<Kinds, string>> = {
  civil:
    'ALB AGO ARG ARM AUT AZE BLR BEL BEN BOL BIH BRA BGR BFA BDI TCD COD COG KHM CPV CAF CHL COL CRI HRV CZE DNK DOM ECU GNQ SLV EST ETH FIN FRA GAB GIN GNB GEO DEU GRC GTM HTI HND HUN ISL ITA CIV JPN LVA LBN LTU LUX MEX MNG MNE MOZ NLD NPL MKD NOR PAN PRY PER POL PRT ROU RUS RWA STP SRB SVK SVN KOR ESP SUR SWE CHE TWN TLS TUR UKR URY UZB VEN',
  common: 'AUS BRB BTN CAN FJI GHA HKG IND IRL ISR JAM LBR MMR NZL PNG SGP TTO UGA USA GBR',
  'civil common': 'BWA CMR CYP SWZ GUY KEN LSO MLT MUS NAM PHL ZAF LKA THA VUT ZWE SYC',
  'civil islamic': 'DZA BHR COM DJI EGY ERI IDN JOR MRT MAR OMN QAT SYR ARE',
  'common islamic': 'BGD BRN GMB MYS NGA PAK',
  islamic: 'AFG IRN SAU YEM',
  'civil socialist': 'CHN CUB VNM',
};
/** Since when the law of a country is socialist as well, for those where it still is. */
export const TURNED: Readonly<Record<string, number>> = { CHN: 1949, CUB: 1960, VNM: 1976 };
/** Since when a country has its code, where that is known. For the others it is only likely. */
export const CODES: Readonly<Record<string, number>> = {
  FRA: 1804, NLD: 1838, ITA: 1865, ROU: 1865, PRT: 1867, ESP: 1889, SRB: 1844, DEU: 1900, CHE: 1912, BRA: 1916, TUR: 1926,
  EGY: 1949, AUT: 1811, DNK: 1687, SWE: 1734,
}; // biome-ignore format: a table is read more easily in rows
/** Countries of eastern Europe and Asia in the years when their law was of the Soviet kind. */
export const SOVIET: readonly (readonly [country: string, from: number, to: number])[] = [
  ...['POL', 'HUN', 'BGR', 'ROU', 'CZE', 'DDR', 'YUG', 'SRB', 'ALB'].map((c) => [c, 1947, 1990] as const),
  ['MNG', 1924, 1990],
];
/** Since these years such a code is what the country goes by, and nothing is only likely any more. */
export const SURE = 2000;
