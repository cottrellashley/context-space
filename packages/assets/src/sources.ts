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
  'christensen-dalsgaard-2021': {
    title: 'Solar structure and evolution',
    by: 'Jørgen Christensen-Dalsgaard, in Living Reviews in Solar Physics 18',
    year: 2021,
    url: 'https://arxiv.org/abs/2007.06488',
  },
  'connelly-2012': {
    title: 'The Absolute Chronology and Thermal Processing of Solids in the Solar Protoplanetary Disk',
    by: 'James N. Connelly and others, in Science 338',
    year: 2012,
    url: 'https://doi.org/10.1126/science.1226919',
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
  'libbrecht-2019': {
    title: 'Snow Crystals',
    by: 'Kenneth G. Libbrecht',
    year: 2019,
    url: 'https://arxiv.org/abs/1910.06389',
  },
  'mcmurry-2023': {
    title: 'Organic Chemistry, tenth edition, 1.1 Atomic Structure: The Nucleus',
    by: 'John McMurry, OpenStax',
    year: 2023,
    url: 'https://openstax.org/books/organic-chemistry/pages/1-1-atomic-structure-the-nucleus',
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
  'williams-2024': {
    title: 'Sun Fact Sheet',
    by: 'David R. Williams, NASA Space Science Data Coordinated Archive',
    year: 2024,
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
  },
};
