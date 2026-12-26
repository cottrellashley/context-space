import { type Ago, DEGREE, fromYear, towards, type Vec } from '@hkp/engine';

export interface City {
  readonly name: string;
  /** x, y and z of where it is. */
  readonly at: Vec;
  /** From when to when it was one of the large cities of the world. */
  readonly from: Ago;
  readonly to: Ago;
}

/**
 * Some of the large cities of each age, with the year they are first counted among them and the year they were left or fell. A year
 * is written as astronomers do, with 1 BC as 0. The first years are those of the page on historical urban community sizes in
 * Wikipedia, which gathers estimates by several historians. Those who were left behind, and when, is rounded.
 */
const LIST: readonly (readonly [name: string, lon: number, lat: number, from: number, to?: number])[] = [
  ['Uruk', 45.6, 31.3, -3699, 300],
  ['Memphis', 31.3, 29.8, -3099, 640],
  ['Ur', 46.1, 31.0, -2799, -500],
  ['Mohenjo-daro', 68.1, 27.3, -2599, -1900],
  ['Harappa', 72.9, 30.6, -2599, -1900],
  ['Thebes', 32.6, 25.7, -1999, -80],
  ['Babylon', 44.4, 32.5, -1799, 100],
  ['Avaris', 31.8, 30.8, -1599, -1070],
  ['Yin', 114.3, 36.1, -1199, -1045],
  ['Luoyang', 112.4, 34.6, -999],
  ['Haojing', 108.7, 34.2, -999, -770],
  ['Nineveh', 43.2, 36.4, -799, -611],
  ['Linzi', 118.3, 36.8, -699, 300],
  ['Rome', 12.5, 41.9, -499],
  ['Pataliputra', 85.1, 25.6, -399],
  ['Alexandria', 29.9, 31.2, -299],
  ['Carthage', 10.3, 36.9, -199, 698],
  ['Seleucia', 44.5, 33.1, -199, 200],
  ['Antioch', 36.2, 36.2, -199, 600],
  ["Chang'an", 109, 34.3, -199],
  ['Nanjing', 118.8, 32.1, -199],
  ['Teotihuacan', -98.8, 19.7, -199, 600],
  ['London', -0.1, 51.5, 100],
  ['Constantinople', 29, 41, 361],
  ['Tikal', -89.6, 17.2, 361, 900],
  ['Kyoto', 135.8, 35, 775],
  ['Cordoba', -4.8, 37.9, 775, 1240],
  ['Angkor', 103.9, 13.4, 775, 1430],
  ['Baghdad', 44.4, 33.3, 800],
  ['Gao', 0, 16.3, 800, 1600],
  ['Paris', 2.4, 48.9, 1000],
  ['Cairo', 31.2, 30, 1000],
  ['Fez', -5, 34, 1000],
  ['Nishapur', 58.8, 36.2, 1000, 1221],
  ['Kaifeng', 114.3, 34.8, 1000],
  ['Hangzhou', 120.2, 30.3, 1000],
  ['Cahokia', -90.1, 38.7, 1100, 1350],
  ['Delhi', 77.2, 28.7, 1100],
  ['Merv', 62.2, 37.7, 1150, 1221],
  ['Beijing', 116.4, 39.9, 1200],
  ['Vijayanagara', 76.5, 15.3, 1350, 1565],
  ['Samarkand', 67, 39.7, 1400],
  ['Mexico City', -99.1, 19.4, 1500],
  ['Cusco', -72, -13.5, 1500],
  ['Kano', 8.5, 12, 1500],
  ['Moscow', 37.6, 55.8, 1600],
  ['Tokyo', 139.7, 35.7, 1600],
  ['New York', -74, 40.7, 1700],
  ['Mumbai', 72.9, 19, 1750],
  ['Kolkata', 88.4, 22.6, 1750],
  ['Buenos Aires', -58.4, -34.6, 1950],
  ['Lagos', 3.4, 6.5, 1950],
  ['Jakarta', 106.8, -6.2, 1950],
];

/** In the order they came. */
export const cities: readonly City[] = LIST.map(([name, lon, lat, from, to]) => ({
  name,
  at: towards(lon * DEGREE, lat * DEGREE),
  from: fromYear(from),
  to: to === undefined ? 0 : fromYear(to),
}));
