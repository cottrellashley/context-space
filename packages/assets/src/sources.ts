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
  'batchelor-2019': {
    title: 'The configuration of Northern Hemisphere ice sheets through the Quaternary',
    by: 'C. L. Batchelor and others, in Nature Communications',
    year: 2019,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6697730',
    licence: 'CC BY 4.0',
  },
  'bennett-2025': {
    title: 'Cliopatria: a geospatial database of world-wide political entities from 3400BCE to 2024CE',
    by: 'J. S. Bennett and others, in Scientific Data',
    year: 2025,
    url: 'https://doi.org/10.1038/s41597-025-04516-9',
    licence: 'CC BY 4.0',
    credit:
      'Borders from Cliopatria, by the Seshat Global History Databank, simplified. CC BY 4.0. They are one reading of borders that historians dispute.',
  },
  'bereiter-2015': {
    title: 'Revision of the EPICA Dome C CO2 record from 800 to 600 kyr before present',
    by: 'B. Bereiter and others, in Geophysical Research Letters',
    year: 2015,
    url: 'https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/antarctica2015co2edc.txt',
  },
  'burgess-2015': {
    title:
      "High-precision geochronology confirms voluminous magmatism before, during, and after Earth's most severe extinction",
    by: 'S. D. Burgess and S. A. Bowring, in Science Advances',
    year: 2015,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4643808',
  },
  'cao-2024': {
    title: "Earth's tectonic and plate boundary evolution over 1.8 billion years, version 2.4 of the model",
    by: 'X. Cao, A. S. Collins, S. Pisarevsky, N. Flament, S. Li, D. Hasterok and R. D. Müller, in Geoscience Frontiers',
    year: 2024,
    url: 'https://zenodo.org/records/13628813',
    licence: 'CC BY 4.0',
    credit: 'Moving continents from the plate model of Cao and others (2024), simplified. CC BY 4.0.',
  },
  'catling-2020': {
    title: 'The Archean atmosphere',
    by: 'D. C. Catling and K. J. Zahnle, in Science Advances',
    year: 2020,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7043912',
  },
  'ceed-2022': {
    title: 'Global sea level in deep time',
    by: 'Centre for Earth Evolution and Dynamics, University of Oslo',
    year: 2022,
    url: 'https://mn.uio.no/ceed/english/about/blog/2022/global-sea-level-in-deep-time.html',
  },
  'daley-2018': {
    title: 'Early fossil record of Euarthropoda and the Cambrian Explosion',
    by: 'A. C. Daley and others, in PNAS',
    year: 2018,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6003487',
  },
  'dhuime-2018': {
    title:
      'Rates of generation and destruction of the continental crust: implications for continental growth',
    by: 'B. Dhuime, C. J. Hawkesworth, H. Delavault and P. A. Cawood, in Philosophical Transactions of the Royal Society A 376',
    year: 2018,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6189557',
  },
  'farhat-2022': {
    title: 'The resonant tidal evolution of the Earth-Moon distance',
    by: 'M. Farhat and others, in Astronomy and Astrophysics',
    year: 2022,
    url: 'https://arxiv.org/pdf/2207.00438',
    licence: 'CC BY 4.0',
  },
  'feulner-2012': {
    title: 'The faint young Sun problem',
    by: 'G. Feulner, in Reviews of Geophysics',
    year: 2012,
    url: 'https://arxiv.org/pdf/1204.4449',
  },
  'gumsley-2017': {
    title: 'Timing and tempo of the Great Oxidation Event',
    by: 'A. P. Gumsley and others, in PNAS',
    year: 2017,
    url: 'https://portal.research.lu.se/en/publications/timing-and-tempo-of-the-great-oxidation-event/',
  },
  'haq-1987': {
    title: 'Sea level curve of 1987, as archived with Miller and others (2005)',
    by: 'B. U. Haq and others, at NOAA Paleoclimatology',
    year: 1987,
    url: 'https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/miller2005/miller2005-haq87.txt',
  },
  'hoffman-2017': {
    title: 'Snowball Earth climate dynamics and Cryogenian geology-geobiology',
    by: 'P. F. Hoffman and others, in Science Advances',
    year: 2017,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5677351',
  },
  'ics-2026': {
    title: 'International Chronostratigraphic Chart, v2026/06',
    by: 'International Commission on Stratigraphy',
    year: 2026,
    url: 'https://github.com/i-c-stratigraphy/chart',
    licence: 'CC BY 4.0',
  },
  'judd-2024': {
    title: "A 485-million-year history of Earth's surface temperature, with its data set PhanDA",
    by: 'E. J. Judd and others, in Science',
    year: 2024,
    url: 'https://github.com/EJJudd/PhanDA',
  },
  'kocsis-2023': {
    title: 'PaleoMAP PaleoCoastlines, v7.3',
    by: 'A. T. Kocsis and C. R. Scotese, at Zenodo',
    year: 2023,
    url: 'https://zenodo.org/records/7994000',
    licence: 'CC BY 4.0',
  },
  'kominz-2008': {
    title: 'New Jersey sea level, as archived with Miller and others (2005)',
    by: 'M. A. Kominz and others, at NOAA Paleoclimatology',
    year: 2008,
    url: 'https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/miller2005/miller2005-kominz08.txt',
  },
  'korenaga-2021': {
    title: 'Was there land on the early Earth?',
    by: 'J. Korenaga, in Life 11, 1142',
    year: 2021,
    url: 'https://doi.org/10.3390/life11111142',
  },
  'krissansen-totton-2018': {
    title: 'Constraining the climate and ocean pH of the early Earth with a geological carbon cycle model',
    by: 'J. Krissansen-Totton, G. Arney and D. C. Catling, in PNAS',
    year: 2018,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5910859',
  },
  'lambeck-2014': {
    title: 'Sea level and global ice volumes from the Last Glacial Maximum to the Holocene',
    by: 'K. Lambeck and others, in PNAS',
    year: 2014,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4217469',
  },
  'lyons-2021': {
    title: "Oxygenation, life, and the planetary system during Earth's middle history",
    by: 'T. W. Lyons and others, in Astrobiology',
    year: 2021,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8403206',
  },
  'mills-2023': {
    title: 'Evolution of atmospheric O2 through the Phanerozoic, revisited',
    by: 'B. J. W. Mills and others, in Annual Review of Earth and Planetary Sciences',
    year: 2023,
    url: 'https://doi.org/10.1146/annurev-earth-032320-095425',
  },
  'mills-2025': {
    title: 'SCION Earth evolution model, v1.3',
    by: 'B. J. W. Mills and others',
    year: 2025,
    url: 'https://github.com/bjwmills/SCION',
    licence: 'Apache-2.0',
  },
  'morris-2018': {
    title: 'The timescale of early land plant evolution',
    by: 'J. L. Morris and others, in PNAS',
    year: 2018,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/5877938',
  },
  'natural-earth': {
    title: 'Natural Earth, version 5',
    by: 'Tom Patterson, Nathaniel Vaughn Kelso and others',
    year: 2022,
    url: 'https://www.naturalearthdata.com',
    licence: 'public domain',
  },
  'noaa-2026': {
    title: 'Trends in atmospheric carbon dioxide, global monthly mean',
    by: 'NOAA Global Monitoring Laboratory',
    year: 2026,
    url: 'https://gml.noaa.gov/ccgg/trends/global.html',
  },
  'odea-2016': {
    title: 'Formation of the Isthmus of Panama',
    by: "A. O'Dea and others, in Science Advances",
    year: 2016,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4988774',
  },
  'openstax-history-1': {
    title: 'World History, Volume 1, section 2.3',
    by: 'OpenStax',
    year: 2023,
    url: 'https://openstax.org/books/world-history-volume-1/pages/2-3-the-neolithic-revolution',
  },
  'owid-extinctions': {
    title: 'Mass extinctions, after Barnosky and others (2011)',
    by: 'Our World in Data',
    year: 2026,
    url: 'https://ourworldindata.org/mass-extinctions',
    licence: 'CC BY 4.0',
  },
  'owid-land': {
    title: 'Share of land that is glacier, barren and habitable',
    by: 'Our World in Data',
    year: 2026,
    url: 'https://ourworldindata.org/global-land-for-agriculture',
    licence: 'CC BY 4.0',
  },
  'pearce-2018': {
    title: 'Constraining the time interval for the origin of life on Earth',
    by: 'B. K. D. Pearce and others, in Astrobiology',
    year: 2018,
    url: 'https://arxiv.org/pdf/1808.09460',
  },
  'richter-2017': {
    title:
      'The age of the hominin fossils from Jebel Irhoud, Morocco, and the origins of the Middle Stone Age',
    by: 'D. Richter and others, in Nature',
    year: 2017,
    url: 'https://openresearch-repository.anu.edu.au/handle/1885/138054',
  },
  'scotese-2021': {
    title: 'Phanerozoic paleotemperatures, as the temperature curve kept with the SCION model',
    by: 'C. R. Scotese and others',
    year: 2021,
    url: 'https://github.com/bjwmills/SCION/tree/main/data',
    licence: 'Apache-2.0',
  },
  'sperling-2022': {
    title: 'Breathless through time',
    by: 'E. A. Sperling and others, in Biological Bulletin',
    year: 2022,
    url: 'https://doi.org/10.1086/721754',
  },
  'sprain-2019': {
    title: 'The eruptive tempo of Deccan volcanism in relation to the Cretaceous-Paleogene boundary',
    by: 'C. J. Sprain and others, in Science',
    year: 2019,
    url: 'https://par.nsf.gov/servlets/purl/10111636',
  },
  'spratt-2016': {
    title: 'A late Pleistocene sea level stack',
    by: 'R. M. Spratt and L. E. Lisiecki, in Climate of the Past 12',
    year: 2016,
    url: 'https://doi.org/10.5194/cp-12-1079-2016',
    licence: 'CC BY 3.0',
  },
  'stein-2020': {
    title: 'Mid-Devonian Archaeopteris roots signal revolutionary change in earliest fossil forests',
    by: 'W. E. Stein and others, in Current Biology',
    year: 2020,
    url: 'https://eprints.whiterose.ac.uk/id/eprint/157363',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'tierney-2020': {
    title: 'Glacial cooling and climate sensitivity revisited',
    by: 'J. E. Tierney and others, in Nature 584',
    year: 2020,
    url: 'https://doi.org/10.1038/s41586-020-2617-x',
  },
  'van-der-meer-2022': {
    title:
      'Long-term Phanerozoic global mean sea level: insights from strontium isotope variations and estimates of continental glaciation',
    by: 'D. G. van der Meer and others, in Gondwana Research',
    year: 2022,
    url: 'https://doi.org/10.1016/j.gr.2022.07.014',
    licence: 'CC BY 4.0',
  },
  'wikipedia-craton': {
    title: 'Craton',
    by: 'Wikipedia',
    year: 2026,
    url: 'https://en.wikipedia.org/wiki/Craton',
  },
  'wikipedia-ediacaran-biota': {
    title: 'Ediacaran biota',
    by: 'Wikipedia',
    year: 2026,
    url: 'https://en.wikipedia.org/wiki/Ediacaran_biota',
  },
  'wikipedia-pangaea': {
    title: 'Pangaea',
    by: 'Wikipedia',
    year: 2026,
    url: 'https://en.wikipedia.org/wiki/Pangaea',
  },
  'wikipedia-supercontinent': {
    title: 'Supercontinent',
    by: 'Wikipedia',
    year: 2026,
    url: 'https://en.wikipedia.org/wiki/Supercontinent',
  },
  'wikipedia-uruk': {
    title: 'Uruk',
    by: 'Wikipedia',
    year: 2026,
    url: 'https://en.wikipedia.org/wiki/Uruk',
  },
  'wilde-2001': {
    title:
      'Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago',
    by: 'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
    year: 2001,
    url: 'https://doi.org/10.1038/35051550',
  },
  'wong-hearing-2026': {
    title:
      'A Phanerozoic-style icehouse climate in the middle Ediacaran, a preprint, with the ice latitudes of Macdonald and others (2019)',
    by: 'T. W. Wong Hearing and others, in EGUsphere',
    year: 2026,
    url: 'https://github.com/twwh01/MEIH',
  },
  'wu-2023': {
    title: 'Paleogene India-Eurasia collision constrained by observed plate rotation',
    by: 'Wu and others, in Nature Communications',
    year: 2023,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10638303',
  },
  'zahnle-2007': {
    title: 'Emergence of a habitable planet',
    by: 'K. Zahnle and others, in Space Science Reviews',
    year: 2007,
    url: 'https://sseh.uchicago.edu/doc/Zahnle2007.pdf',
  },
};
