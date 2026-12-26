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
  'hemingway-2003': {
    title: 'Architecture in Ancient Greece',
    by: 'Colette Hemingway, The Metropolitan Museum of Art',
    year: 2003,
    url: 'https://www.metmuseum.org/essays/architecture-in-ancient-greece',
  },
  'met-2002': {
    title: 'Ur: The Ziggurat',
    by: 'Department of Ancient Near Eastern Art, The Metropolitan Museum of Art',
    year: 2002,
    url: 'https://www.metmuseum.org/essays/ur-the-ziggurat',
  },
  'pausanias-1918': {
    title: 'Description of Greece, 5.10.3, translated by W. H. S. Jones and H. A. Ormerod',
    by: 'Pausanias',
    year: 1918,
    url: 'https://cts.perseids.org/read/greekLit/tlg0525/tlg001/perseus-eng2/5.10.3-5.11.4',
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
  'woolley-1924': {
    title: 'The Ziggurat of Ur',
    by: 'C. Leonard Woolley, in The Museum Journal 15',
    year: 1924,
    url: 'https://www.penn.museum/sites/journal/1235/',
  },
};
