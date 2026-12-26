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
  'angeli-2013': {
    title: 'Table of experimental nuclear ground state charge radii: An update',
    by: 'Istvan Angeli and Krassimira Marinova, in Atomic Data and Nuclear Data Tables 99',
    year: 2013,
    url: 'https://www-nds.iaea.org/radii',
  },
  'berry-2015': {
    title: 'Measurement of surface and interfacial tension using pendant drop tensiometry',
    by: 'Joseph D. Berry and others, in Journal of Colloid and Interface Science 454',
    year: 2015,
    url: 'https://researchers.ms.unimelb.edu.au/~dycc@unimelb/pdfs/220.pdf',
  },
  'bissey-2007': {
    title: 'Gluon flux-tube distribution and linear confinement in baryons',
    by: 'F. Bissey and others, in Physical Review D 76',
    year: 2007,
    url: 'https://arxiv.org/abs/hep-lat/0606016',
  },
  'cern-2026': {
    title: 'The early universe',
    by: 'CERN',
    year: 2026,
    url: 'https://home.cern/science/physics/early-universe/',
  },
  'chaplin-2021': {
    title: 'Water Structure and Science: the water molecule',
    by: 'Martin Chaplin, at London South Bank University',
    year: 2021,
    url: 'https://water.lsbu.ac.uk/water/water_molecule.html',
  },
  'clementi-1963': {
    title: 'Atomic Screening Constants from SCF Functions',
    by: 'E. Clementi and D. L. Raimondi, in Journal of Chemical Physics 38',
    year: 1963,
    url: 'https://doi.org/10.1063/1.1733573',
  },
  'cordero-2008': {
    title: 'Covalent radii revisited',
    by: 'Beatriz Cordero and others, in Dalton Transactions',
    year: 2008,
    url: 'https://doi.org/10.1039/b801115j',
  },
  'eaves-2005': {
    title: 'Hydrogen bonds in liquid water are broken only fleetingly',
    by: 'J. D. Eaves and others, in Proceedings of the National Academy of Sciences 102',
    year: 2005,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1201598',
  },
  'fujiya-2012': {
    title: 'Evidence for the late formation of hydrous asteroids from young meteoritic carbonates',
    by: 'Wataru Fujiya and others, in Nature Communications 3',
    year: 2012,
    url: 'https://doi.org/10.1038/ncomms1635',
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
  'mit-2003': {
    title: 'Researchers dive into the intricacies of water’s H-O bonds',
    by: 'MIT News',
    year: 2003,
    url: 'https://news.mit.edu/2003/hydrogen-0924',
  },
  'mohr-2025': {
    title: 'CODATA recommended values of the fundamental physical constants: 2022',
    by: 'Peter J. Mohr and others, in Reviews of Modern Physics 97',
    year: 2025,
    url: 'https://doi.org/10.1103/RevModPhys.97.025002',
  },
  'navas-2024': {
    title: 'Review of Particle Physics',
    by: 'S. Navas and others, in Physical Review D 110',
    year: 2024,
    url: 'https://pdg.lbl.gov/2024/',
  },
  'nave-2026': {
    title: 'HyperPhysics: The Most Probable Radius',
    by: 'R. Nave, at Georgia State University',
    year: 2026,
    url: 'https://hyperphysics.gsu.edu/hbase/quantum/hydr.html',
  },
  'nist-2014': {
    title: 'Toward New Precision in Measuring the Neutron Lifetime',
    by: 'National Institute of Standards and Technology',
    year: 2014,
    url: 'https://www.nist.gov/news-events/news/2014/02/toward-new-precision-measuring-neutron-lifetime',
  },
  'nist-oxygen': {
    title: 'Atomic Weights and Isotopic Compositions for Oxygen',
    by: 'National Institute of Standards and Technology',
    year: 2026,
    url: 'https://www.physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=O',
  },
  'planck-2020': {
    title: 'Planck 2018 results. VI. Cosmological parameters',
    by: 'Planck Collaboration, in Astronomy and Astrophysics 641, A6',
    year: 2020,
    url: 'https://arxiv.org/pdf/1807.06209',
  },
  'royal-mint-2026': {
    title: '1p Coin Designs and Specifications',
    by: 'The Royal Mint',
    year: 2026,
    url: 'https://www.royalmint.com/discover/uk-coins/coin-design-and-specifications/one-penny-coin/',
  },
  'shinbrot-1992': {
    title: 'Chaos in a double pendulum',
    by: 'Troy Shinbrot, Celso Grebogi, Jack Wisdom and James A. Yorke, in American Journal of Physics 60',
    year: 1992,
    url: 'https://scilit.com/publications/ccf3e9327c21adba9496e25a26a3f1e8',
  },
  'skinner-2013': {
    title:
      'Benchmark oxygen-oxygen pair-distribution function of ambient water from x-ray diffraction measurements with a wide Q-range',
    by: 'Lawrie B. Skinner and others, in Journal of Chemical Physics 138',
    year: 2013,
    url: 'https://dissem.in/p/227386/benchmark-oxygen-oxygen-pair-distribution-function-of-ambient-water-from-x-ray-diffraction-measurements-with-a-wide-q-range',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'trigo-rodriguez-2019': {
    title:
      'Accretion of water in carbonaceous chondrites: current evidence and implications for the delivery of water to early Earth',
    by: 'Josep M. Trigo-Rodríguez and others, in Space Science Reviews',
    year: 2019,
    url: 'https://arxiv.org/abs/1902.00367',
  },
  'walker-loud-2018': {
    title: 'Dissecting the Mass of the Proton',
    by: 'André Walker-Loud, in Physics 11, 118',
    year: 2018,
    url: 'https://doi.org/10.1103/Physics.11.118',
  },
  'whalen-2025': {
    title: 'Abundant water from primordial supernovae at cosmic dawn',
    by: 'D. J. Whalen, M. A. Latif and C. Jessop, in Nature Astronomy',
    year: 2025,
    url: 'https://doi.org/10.1038/s41550-025-02479-w',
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
