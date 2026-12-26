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
  'carniani-2024': {
    title: 'Spectroscopic confirmation of two luminous galaxies at a redshift of 14',
    by: 'Stefano Carniani and others',
    year: 2024,
    url: 'https://arxiv.org/abs/2405.18485',
  },
  'chaisson-2026': {
    title: 'Cosmic Evolution, epoch 1: particle evolution',
    by: 'Eric J. Chaisson, Center for Astrophysics, Harvard and Smithsonian',
    year: 2026,
    url: 'https://lweb.cfa.harvard.edu/~ejchaisson/cosmic_evolution/docs/text/text_part_3.html',
  },
  'christensen-dalsgaard-2021': {
    title: 'Solar structure and evolution',
    by: 'Jørgen Christensen-Dalsgaard, in Living Reviews in Solar Physics 18',
    year: 2021,
    url: 'https://arxiv.org/abs/2007.06488',
  },
  'christian-1998': {
    title: 'Why the Quantum Must Yield to Gravity',
    by: 'Joy Christian',
    year: 1998,
    url: 'https://arxiv.org/abs/gr-qc/9810078',
  },
  'connelly-2012': {
    title: 'The Absolute Chronology and Thermal Processing of Solids in the Solar Protoplanetary Disk',
    by: 'James N. Connelly and others, in Science 338',
    year: 2012,
    url: 'https://doi.org/10.1126/science.1226919',
  },
  'david-1955': {
    title: 'Studies in the History of Probability and Statistics I. Dicing and Gaming',
    by: 'F. N. David, in Biometrika 42',
    year: 1955,
    url: 'https://doi.org/10.1093/biomet/42.1-2.1',
  },
  'feynman-1948': {
    title: 'Space-Time Approach to Non-Relativistic Quantum Mechanics',
    by: 'R. P. Feynman, in Reviews of Modern Physics 20',
    year: 1948,
    url: 'https://doi.org/10.1103/RevModPhys.20.367',
  },
  'feynman-1964': {
    title: 'The Principle of Least Action, chapter 19 of The Feynman Lectures on Physics, volume II',
    by: 'Richard P. Feynman, Robert B. Leighton and Matthew Sands',
    year: 1964,
    url: 'https://www.feynmanlectures.caltech.edu/II_19.html',
  },
  'hergt-2024': {
    title: 'Some Times in Standard Cosmology',
    by: 'Lukas Tobias Hergt and Douglas Scott',
    year: 2024,
    url: 'https://arxiv.org/abs/2411.07703',
  },
  'hofmann-2023': {
    title: "Earth's first glaciation at 2.9 Ga revealed by triple oxygen isotopes",
    by: 'A. Hofmann and I. N. Bindeman, in Geochemical Perspectives Letters 26',
    year: 2023,
    url: 'https://doi.org/10.7185/geochemlet.2319',
  },
  'huang-2016': {
    title: 'Convergent evolution of caffeine in plants by co-option of exapted ancestral enzymes',
    by: 'Ruiqi Huang and others, in Proceedings of the National Academy of Sciences 113',
    year: 2016,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5035902',
  },
  'joyce-2013': {
    title: "Euclid's Elements, book XIII, proposition 16",
    by: 'Euclid, in the edition of David E. Joyce, Clark University',
    year: 2013,
    url: 'https://mathcs.clarku.edu/~djoyce/elements/bookXIII/propXIII16.html',
  },
  'libbrecht-2019': {
    title: 'Snow Crystals',
    by: 'Kenneth G. Libbrecht',
    year: 2019,
    url: 'https://arxiv.org/abs/1910.06389',
  },
  'lorenz-1963': {
    title: 'Deterministic Nonperiodic Flow',
    by: 'Edward N. Lorenz, in Journal of the Atmospheric Sciences 20',
    year: 1963,
    url: 'https://doi.org/10.1175/1520-0469(1963)020%3C0130:DNF%3E2.0.CO;2',
  },
  'mcmurry-2023': {
    title: 'Organic Chemistry, tenth edition, 1.1 Atomic Structure: The Nucleus',
    by: 'John McMurry, OpenStax',
    year: 2023,
    url: 'https://openstax.org/books/organic-chemistry/pages/1-1-atomic-structure-the-nucleus',
  },
  'miller-2026': {
    title: 'Earliest Uses of Symbols of Set Theory and Logic',
    by: 'Jeff Miller, at the MacTutor History of Mathematics Archive',
    year: 2026,
    url: 'https://mathshistory.st-andrews.ac.uk/Miller/mathsym/set/',
  },
  'mohr-2025': {
    title: 'CODATA recommended values of the fundamental physical constants: 2022',
    by: 'Peter J. Mohr and others, in Reviews of Modern Physics 97',
    year: 2025,
    url: 'https://doi.org/10.1103/RevModPhys.97.025002',
  },
  'nasa-milky-way': {
    title: 'How Big is Our Galaxy, the Milky Way?',
    by: 'NASA',
    year: 2026,
    url: 'https://science.nasa.gov/universe/stories/quick-reads/how-big-is-our-galaxy-the-milky-way/',
  },
  'nasa-saturn': {
    title: 'Saturn: Facts',
    by: 'NASA',
    year: 2026,
    url: 'https://science.nasa.gov/saturn/facts',
  },
  'nist-2026': {
    title: 'Caffeine, in the NIST Chemistry WebBook',
    by: 'National Institute of Standards and Technology',
    year: 2026,
    url: 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C58082',
  },
  'nobel-1960': {
    title: 'Donald A. Glaser, facts, the Nobel Prize in Physics 1960',
    by: 'The Nobel Foundation',
    year: 1960,
    url: 'https://www.nobelprize.org/prizes/physics/1960/glaser/facts/',
  },
  'okun-2001': {
    title: 'Cube or hypercube of natural units?',
    by: 'L. B. Okun',
    year: 2001,
    url: 'https://arxiv.org/abs/hep-ph/0112339',
  },
  'oriti-2018': {
    title: 'The Bronstein hypercube of quantum gravity',
    by: 'Daniele Oriti',
    year: 2018,
    url: 'https://arxiv.org/abs/1803.02577',
  },
  'pds-2026': {
    title: "Vital Statistics for Saturn's Rings",
    by: 'The Ring-Moon Systems Node of the Planetary Data System, SETI Institute',
    year: 2026,
    url: 'https://pds-rings.seti.org/saturn/saturn_rings_table.html',
  },
  'przytycki-2006': {
    title: '3-coloring and other elementary invariants of knots',
    by: 'Józef H. Przytycki',
    year: 2006,
    url: 'https://arxiv.org/abs/math/0608172',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'vignale-2025': {
    title:
      'Yerba mate (Ilex paraguariensis) genome provides new insights into convergent evolution of caffeine biosynthesis',
    by: 'Federico A. Vignale and others, in eLife 13',
    year: 2025,
    url: 'https://elifesciences.org/articles/104759',
  },
  'wilde-2001': {
    title:
      'Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago',
    by: 'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
    year: 2001,
    url: 'https://doi.org/10.1038/35051550',
  },
  'williams-2024': {
    title: 'Sun Fact Sheet',
    by: 'David R. Williams, NASA Space Science Data Coordinated Archive',
    year: 2024,
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
  },
  'williams-2025': {
    title: 'Saturn Fact Sheet',
    by: 'David R. Williams, NASA Space Science Data Coordinated Archive',
    year: 2025,
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html',
  },
  'woithe-2019': {
    title: 'Track inspection: how to spot subatomic particles',
    by: 'J. Woithe, R. Schmidt and F. Naumann, in Science in School 46',
    year: 2019,
    url: 'https://scienceinschool.web.cern.ch/wp-content/uploads/2019/03/issue46_bubblechamber.pdf',
  },
  'xiao-2025': {
    title: 'PANORAMIC: Discovery of an ultra-massive grand-design spiral galaxy at z ~ 5.2',
    by: 'Mengyuan Xiao and others, in Astronomy and Astrophysics 696',
    year: 2025,
    url: 'https://doi.org/10.1051/0004-6361/202453487',
  },
};
