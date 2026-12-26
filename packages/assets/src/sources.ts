/** Something a fact was taken from. Its key is what an asset names: the first author and the year, as `merdith-2021`. */
export interface Source {
  readonly title: string;
  readonly by: string;
  readonly year: number;
  readonly url?: string;
  /** The terms it may be used under, when something of it is used and not only its facts. */
  readonly licence?: string;
  /** The line its licence asks for, if it asks for one in particular. */
  readonly credit?: string;
}

/** In the order of their keys. */
export const sources: Readonly<Record<string, Source>> = {
  'agnoli-2004': {
    title: 'Why does the meter beat the second?',
    by: "Paolo Agnoli and Giulio D'Agostini",
    year: 2004,
    url: 'https://arxiv.org/abs/physics/0412078',
  },
  'cern-2026': {
    title: 'The early universe',
    by: 'CERN',
    year: 2026,
    url: 'https://home.cern/science/physics/early-universe/',
  },
  'lemos-2026': {
    title: 'Comments on the origin of pendulums: the controversy surrounding the pulsilogium',
    by: 'Luan Santos Lemos, in Revista Brasileira de Ensino de Física 48',
    year: 2026,
    url: 'https://doi.org/10.1590/1806-9126-RBEF-2026-0067',
  },
  'littlejohn-2012': {
    title: 'Notes 1: Manifolds, Tangent Vectors and Covectors',
    by: 'Robert G. Littlejohn, for Physics 250 at the University of California, Berkeley',
    year: 2012,
    url: 'https://bohr.physics.berkeley.edu/classes/250/f12/notes/manifold.pdf',
  },
  'navas-2024': {
    title: 'Review of Particle Physics',
    by: 'S. Navas and others, in Physical Review D 110',
    year: 2024,
    url: 'https://pdg.lbl.gov/2024/',
  },
  'planck-2020': {
    title: 'Planck 2018 results. VI. Cosmological parameters',
    by: 'Planck Collaboration, in Astronomy and Astrophysics 641, A6',
    year: 2020,
    url: 'https://arxiv.org/pdf/1807.06209',
  },
  'shinbrot-1992': {
    title: 'Chaos in a double pendulum',
    by: 'Troy Shinbrot, Celso Grebogi, Jack Wisdom and James A. Yorke, in American Journal of Physics 60',
    year: 1992,
    url: 'https://scilit.com/publications/ccf3e9327c21adba9496e25a26a3f1e8',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'wilde-2001': {
    title:
      'Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago',
    by: 'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
    year: 2001,
    url: 'https://doi.org/10.1038/35051550',
  },
  'zeus-2016': {
    title: 'Limits on the effective quark radius from inclusive ep scattering at HERA',
    by: 'ZEUS Collaboration, in Physics Letters B 757',
    year: 2016,
    url: 'https://arxiv.org/abs/1604.01280',
  },
};
