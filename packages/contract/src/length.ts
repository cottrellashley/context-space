/** Lengths are in metres. A person may write them with a unit: "30 km", "1.5 au", "0.1 nm". */
export type LengthText = number | string;

export const AU = 149_597_870_700;
export const LIGHT_YEAR = 9.460_730_472_580_8e15;
export const PARSEC = 3.085_677_581_491_367e16;

const UNITS: Record<string, number> = {
  m: 1,
  km: 1e3,
  cm: 1e-2,
  mm: 1e-3,
  um: 1e-6,
  µm: 1e-6,
  μm: 1e-6,
  nm: 1e-9,
  pm: 1e-12,
  fm: 1e-15,
  planck: 1.616_255e-35,
  au: AU,
  ly: LIGHT_YEAR,
  kly: LIGHT_YEAR * 1e3,
  mly: LIGHT_YEAR * 1e6,
  gly: LIGHT_YEAR * 1e9,
  pc: PARSEC,
  kpc: PARSEC * 1e3,
  mpc: PARSEC * 1e6,
  gpc: PARSEC * 1e9,
};

/** Metres, from a number of metres or from words. */
export const metres = (text: LengthText): number => {
  if (typeof text === 'number') return text;
  const m = /^\s*(-?[\d.,]+(?:e[+-]?\d+)?)\s*([a-zµμ]+)\s*$/i.exec(text);
  const unit = m && (UNITS[m[2]!] ?? UNITS[m[2]!.toLowerCase()]);
  if (!m || !unit)
    throw new Error(`"${text}" is not a length. Write metres, or "30 km", "1.5 au", "0.1 nm".`);
  return Number(m[1]!.replaceAll(',', '')) * unit;
};
