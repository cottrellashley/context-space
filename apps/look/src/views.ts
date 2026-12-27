/** Places to stand. Each is metres east, north and up from the middle of the temple's floor. */
export interface Sight {
  at: [number, number, number];
  to: [number, number, number];
  /** How much of the height is seen, in degrees. */
  tall: number;
  when: string;
  exposure?: number;
}

export const VIEWS: Record<string, Sight> = {
  morning: { at: [36, -37, 74.6], to: [4, -2.5, 75.8], tall: 30, when: '2026-10-01T06:15:00Z' },
  temple: { at: [48, -62, 66], to: [0, 0, 66], tall: 42, when: '2026-09-24T14:45:00Z' },
  dusk: { at: [70, 40, 68], to: [-10, -8, 66], tall: 40, when: '2026-09-24T16:12:00Z' },
  cape: { at: [420, -760, 210], to: [-10, 20, 45], tall: 40, when: '2026-09-24T06:10:00Z' },
  attica: { at: [9_000, -22_000, 9_500], to: [-6_000, 14_000, 0], tall: 45, when: '2026-09-24T06:30:00Z' },
  sea: { at: [-120_000, -520_000, 420_000], to: [0, 60_000, 0], tall: 45, when: '2026-09-24T07:30:00Z' },
  space: {
    at: [-900_000, -2_600_000, 9_500_000],
    to: [100_000, -200_000, 0],
    tall: 45,
    when: '2026-09-24T09:30:00Z',
  },
  rocks: { at: [-28, -30, 60.5], to: [-8, -14, 57], tall: 45, when: '2026-09-24T14:45:00Z' },
};

export function asked(q: URLSearchParams) {
  const n = (k: string) => (q.has(k) ? Number(q.get(k)) : undefined);
  return {
    view: q.get('view') ?? 'morning',
    stills: n('stills'),
    when: q.has('when') ? new Date(q.get('when')!) : undefined,
    year: n('year') ?? (q.has('view') ? undefined : -430),
    tall: n('tall'),
    beat: n('beat'),
    exposure: n('exposure'),
    /** How much of the sky the small clouds of fine weather take up. No record tells it, so it is a guess. */
    fair: n('fair'),
    scale: n('scale'),
    speed: q.has('speed'),
    look: q.get('look') ?? 'drawn',
  };
}
