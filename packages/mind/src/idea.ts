/** One place and time at which an idea was held: a way back to the Earth. */
export interface Hold {
  readonly place: string;
  /** Longitude and latitude, in degrees. */
  readonly at: readonly [number, number];
  readonly from: number;
  /** Missing while it is still held. */
  readonly to?: number;
  readonly note?: string;
}

export interface Idea {
  readonly id: string;
  readonly name: string;
  /** The idea or subject it is a kind of. Subjects have none. */
  readonly in?: string;
  /** What it is, in a sentence or two. */
  readonly say?: string;
  /** The subject people study that it lies beside, where the site has a page. */
  readonly beside?: string;
  /** The first year of which there is a record. Missing where none has been written down here. */
  readonly since?: number;
  /** How much of the world held it, from 0 to 1, by year. Missing where nobody has measured it. */
  readonly share?: readonly (readonly [year: number, share: number])[];
  /** What the share is a share of. */
  readonly of?: string;
  readonly holds?: readonly Hold[];
  /** What it grew out of. */
  readonly from?: readonly string[];
  /** A rule that things in the universe follow. */
  readonly rule?: boolean;
  readonly source?: string;
}

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** The share at a date, on straight lines between the years that are known. */
export function shareAt(idea: Idea, year: number): number | undefined {
  const s = idea.share;
  if (!s?.length) return undefined;
  const first = s[0]!;
  if (year <= first[0]) return first[1];
  for (let i = 1; i < s.length; i++) {
    const [y1, v1] = s[i]!;
    if (year > y1) continue;
    const [y0, v0] = s[i - 1]!;
    return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0 || 1);
  }
  return s.at(-1)![1];
}

/** How long a new idea takes to come out of the sea, in years. It is longer ago, so it is less exactly known. */
const dawn = (since: number): number => Math.max(6, (2030 - since) * 0.04);

/** Whether some place had an idea before any whole state is counted for it, from 0 to 1. It fades once states are. */
function early(idea: Idea, year: number): number {
  const place = idea.holds?.length ? Math.min(...idea.holds.map((h) => h.from)) : undefined;
  if (place === undefined || year < place) return 0;
  const states = idea.share?.find(([, v]) => v > 0)?.[0];
  return states === undefined ? 1 : 1 - smooth((year - states) / 100);
}

/**
 * How high an idea stands at a date, from 0 (under the sea) to 1. The root lets a rare idea still be seen. An idea that
 * nobody has measured stands at one middle height, once there is a record of it.
 */
export function heightAt(idea: Idea, year: number): number {
  if (idea.since === undefined) return 0.3;
  const born = smooth((year - idea.since) / dawn(idea.since) + 0.35);
  if (!born) return 0;
  const share = shareAt(idea, year);
  if (share !== undefined) {
    const counted = 0.28 * Math.min(1, share * 12) + 0.72 * Math.sqrt(share);
    return born * Math.max(counted, 0.3 * early(idea, year));
  }
  const { holds } = idea;
  const over = holds?.length && holds.every((h) => h.to !== undefined);
  const end = over ? Math.max(...holds.map((h) => h.to!)) : undefined;
  const kept = end === undefined ? 1 : 1 - 0.75 * smooth((year - end) / dawn(end));
  return born * 0.46 * kept;
}

/** Where it is held at a date, the newest first. */
export const heldAt = (idea: Idea, year: number): readonly Hold[] =>
  (idea.holds ?? [])
    .filter((h) => h.from <= year && (h.to === undefined || h.to >= year))
    .sort((a, b) => b.from - a.from);

export const yearWords = (year: number): string => {
  const y = Math.round(year);
  return y < -9999
    ? `${(Math.round((2000 - y) / 100) * 100).toLocaleString('en')} years ago`
    : y <= 0
      ? `${1 - y} BC`
      : y < 1000
        ? `AD ${y}`
        : String(y);
};
