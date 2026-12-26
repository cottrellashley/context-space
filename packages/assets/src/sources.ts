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
  'alberti-1435': {
    title: 'On Painting, translated by John R. Spencer',
    by: 'Leon Battista Alberti',
    year: 1435,
    url: 'http://employees.oneonta.edu/farberas/arth/arth213/alberti_on_painting.html',
  },
  'allan-2022': {
    title: 'The Evolution of Sails in 18th-Century Warships',
    by: 'Philip K. Allan, Naval History, volume 36, number 1, US Naval Institute',
    year: 2022,
    url: 'https://www.usni.org/magazines/naval-history/2022/february/evolution-sails-18th-century-warships',
  },
  'apple-2017': {
    title: 'The future is here: iPhone X',
    by: 'Apple',
    year: 2017,
    url: 'https://www.apple.com/uk/newsroom/2017/09/the-future-is-here-iphone-x/',
  },
  'apple-2024': {
    title: 'iPhone 16, technical specifications',
    by: 'Apple',
    year: 2024,
    url: 'https://support.apple.com/en-us/121029',
  },
  'arkenberg-2002': {
    title: 'Renaissance Violins',
    by: 'Rebecca Arkenberg, The Metropolitan Museum of Art',
    year: 2002,
    url: 'https://www.metmuseum.org/essays/renaissance-violins',
  },
  'batavialand-2026': {
    title: 'Questions and answers about the Batavia',
    by: 'Museum Batavialand, Lelystad',
    year: 2026,
    url: 'https://www.batavialand.nl/en/?p=4482',
  },
  'borromeo-2020': {
    title: 'Framing the Heron Panel: Iconographic and Technical Comparanda',
    by: 'Borromeo, Collins, Cooper, Merck, Murray and Neuman, in Mummy Portraits of Roman Egypt, Getty Publications',
    year: 2020,
    url: 'https://www.getty.edu/publications/mummyportraits/part-one/9/',
  },
  'british-museum-2026': {
    title: 'Queen’s Lyre, found at Ur',
    by: 'The British Museum, object 1928,1010.1.a',
    year: 2026,
    url: 'https://artsandculture.google.com/asset/queen-s-lyre/hQGYmBMqQ6fKOw',
  },
  'cadw-2026': {
    title: 'Pentre Ifan Burial Chamber',
    by: 'Cadw, for the Welsh Government',
    year: 2026,
    url: 'https://cadw.gov.wales/visit/places-to-visit/pentre-ifan-burial-chamber',
  },
  'carter-2006': {
    title: 'Boat remains and maritime trade in the Persian Gulf during the sixth and fifth millennia BC',
    by: 'Robert Carter, in Antiquity 80',
    year: 2006,
    url: 'https://doi.org/10.1017/S0003598X0009325X',
  },
  'chicago-architecture-center-2026': {
    title: 'Home Insurance Building',
    by: 'Chicago Architecture Center',
    year: 2026,
    url: 'https://www.architecture.org/online-resources/buildings-of-chicago/home-insurance-building',
  },
  'computer-history-museum-2026': {
    title: '1958: All Semiconductor “Solid Circuit” is Demonstrated, in The Silicon Engine',
    by: 'Computer History Museum',
    year: 2026,
    url: 'https://www.computerhistory.org/siliconengine/all-semiconductor-solid-circuit-is-demonstrated/',
  },
  'connelly-2014': {
    title: 'Simon says be smart',
    by: 'Charlotte Connelly, Science Museum',
    year: 2014,
    url: 'https://blog.sciencemuseum.org.uk/simon-says-be-smart',
  },
  'cooper-hewitt-iphone-2026': {
    title: 'iPhone Model 2G, 2007',
    by: 'Cooper Hewitt, Smithsonian Design Museum',
    year: 2026,
    url: 'https://si.edu/es/object/iphone-model-2g%3Achndm_2009-29-1',
  },
  'cooper-hewitt-simon-2026': {
    title: 'Simon personal communicator, 1993',
    by: 'Cooper Hewitt, Smithsonian Design Museum',
    year: 2026,
    url: 'https://si.edu/es/object/simon%3Achndm_1996-23-1-a_d',
  },
  'empire-state-building-2026': {
    title: 'Empire State Building, facts and figures',
    by: 'Empire State Building',
    year: 2026,
    url: 'https://www.esbnyc.com/about/facts-figures',
  },
  'heath-1908': {
    title: "The Thirteen Books of Euclid's Elements, translated from the text of Heiberg",
    by: 'T. L. Heath',
    year: 1908,
    url: 'https://www.maths.tcd.ie/~dwilkins/Euclid/Elements_Heath1908/BookI/EuclidElementsBk01Definitions_Heath1908.php',
    licence: 'Public domain',
  },
  'hemingway-2002': {
    title: 'The Kithara in Ancient Greece',
    by: 'Colette Hemingway, The Metropolitan Museum of Art',
    year: 2002,
    url: 'https://www.metmuseum.org/essays/the-kithara-in-ancient-greece',
  },
  'hemingway-2003': {
    title: 'Architecture in Ancient Greece',
    by: 'Colette Hemingway, The Metropolitan Museum of Art',
    year: 2003,
    url: 'https://www.metmuseum.org/essays/architecture-in-ancient-greece',
  },
  'kroll-2010': {
    title: 'The Coins of Sardis',
    by: 'John H. Kroll, in The Lydians and Their World',
    year: 2010,
    url: 'https://sardisexpedition.org/en/essays/latw-kroll-coins-of-sardis',
  },
  'mariners-museum-2026': {
    title: 'Carrack, in The Ages of Exploration',
    by: 'The Mariners’ Museum',
    year: 2026,
    url: 'https://exploration.marinersmuseum.org/watercraft/carrack-nao',
  },
  'met-2002': {
    title: 'Ur: The Ziggurat',
    by: 'Department of Ancient Near Eastern Art, The Metropolitan Museum of Art',
    year: 2002,
    url: 'https://www.metmuseum.org/essays/ur-the-ziggurat',
  },
  'ohogan-2015': {
    title: 'The beginnings of the codex',
    by: 'Cillian O’Hogan, British Library',
    year: 2015,
    url: 'https://www.bl.uk/stories/blogs/posts/the-beginnings-of-the-codex',
  },
  'pausanias-1918': {
    title: 'Description of Greece, 5.10.3, translated by W. H. S. Jones and H. A. Ormerod',
    by: 'Pausanias',
    year: 1918,
    url: 'https://cts.perseids.org/read/greekLit/tlg0525/tlg001/perseus-eng2/5.10.3-5.11.4',
  },
  'renesas-2026': {
    title: 'PLQP0032GB-A, a package with 32 leads',
    by: 'Renesas Electronics',
    year: 2026,
    url: 'https://www.renesas.com/en/package/pkg7475',
  },
  'schmandt-besserat-2026': {
    title: 'Tokens: their Significance for the Origin of Counting and Writing',
    by: 'Denise Schmandt-Besserat, University of Texas at Austin',
    year: 2026,
    url: 'https://sites.utexas.edu/dsb/tokens/tokens/',
  },
  'schulz-paulsson-2019': {
    title: 'Radiocarbon dates and Bayesian modeling support maritime diffusion model for megaliths in Europe',
    by: 'Bettina Schulz Paulsson, in Proceedings of the National Academy of Sciences 116',
    year: 2019,
    url: 'https://doi.org/10.1073/pnas.1813268116',
  },
  'science-museum-2026': {
    title: 'Month-going longcase clock, about 1680',
    by: 'Science Museum Group Collection',
    year: 2026,
    url: 'https://collection.sciencemuseumgroup.org.uk/objects/co8558706/month-going-longcase-clock-with-a-1-seconds-pendulum',
  },
  'spar-2004': {
    title: 'The Origins of Writing',
    by: 'Ira Spar, The Metropolitan Museum of Art',
    year: 2004,
    url: 'https://www.metmuseum.org/essays/the-origins-of-writing',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'vincent-2003': {
    title: 'European Clocks in the Seventeenth and Eighteenth Centuries',
    by: 'Clare Vincent, The Metropolitan Museum of Art',
    year: 2003,
    url: 'https://www.metmuseum.org/en/essays/european-clocks-in-the-seventeenth-and-eighteenth-century',
  },
  'wilde-2001': {
    title:
      'Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago',
    by: 'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
    year: 2001,
    url: 'https://doi.org/10.1038/35051550',
  },
  'wolfe-2026': {
    title: 'Violin acoustics: an introduction',
    by: 'Joe Wolfe, University of New South Wales',
    year: 2026,
    url: 'https://www.phys.unsw.edu.au/jw/violintro.html',
  },
  'woolley-1924': {
    title: 'The Ziggurat of Ur',
    by: 'C. Leonard Woolley, in The Museum Journal 15',
    year: 1924,
    url: 'https://www.penn.museum/sites/journal/1235/',
  },
};
