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
  'alberts-2002': {
    title: 'Molecular Biology of the Cell, fourth edition',
    by: 'Bruce Alberts, Alexander Johnson, Julian Lewis, Martin Raff, Keith Roberts and Peter Walter',
    year: 2002,
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK26834/',
  },
  'beerling-2001': {
    title:
      'Evolution of leaf-form in land plants linked to atmospheric CO2 decline in the Late Palaeozoic era',
    by: 'David J. Beerling, Colin P. Osborne and William G. Chaloner, in Nature 410',
    year: 2001,
    url: 'https://doi.org/10.1038/35066546',
  },
  'bekerman-2014': {
    title: 'Variations in Eyeball Diameters of the Healthy Adults',
    by: 'Inessa Bekerman, Paul Gottlieb and Michael Vaiman, in Journal of Ophthalmology',
    year: 2014,
    url: 'https://doi.org/10.1155/2014/503645',
  },
  'betts-2018': {
    title: "Integrated genomic and fossil evidence illuminates life's early evolution and eukaryote origin",
    by: 'Holly C. Betts and others, in Nature Ecology & Evolution 2',
    year: 2018,
    url: 'https://doi.org/10.1038/s41559-018-0644-x',
  },
  'beyene-2013': {
    title: 'The characteristics and chronology of the earliest Acheulean at Konso, Ethiopia',
    by: 'Yonas Beyene and others, in Proceedings of the National Academy of Sciences 110',
    year: 2013,
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3562807',
  },
  'bolton-2026': {
    title: 'Morphological Terms',
    by: 'Barry Bolton and others, for AntWiki',
    year: 2026,
    url: 'https://www.antwiki.org/wiki/Morphological_Terms',
  },
  'clark-2018': {
    title: 'Biology 2e',
    by: 'Mary Ann Clark, Matthew Douglas and Jung Choi, for OpenStax',
    year: 2018,
    url: 'https://openstax.org/books/biology-2e/pages/1-introduction',
  },
  'collins-2024': {
    title: "Earth's earliest forest revealed in Somerset fossils",
    by: 'Sarah Collins, for the University of Cambridge',
    year: 2024,
    url: 'https://www.cam.ac.uk/stories/earths-earliest-forest-somerset',
  },
  'daugustino-2015': {
    title: 'Where do trees get their mass from?',
    by: "Tracy D'Augustino, for Michigan State University Extension",
    year: 2015,
    url: 'https://www.canr.msu.edu/news/where_do_trees_get_their_mass_from',
  },
  'davies-2024': {
    title:
      "Earth's earliest forest: fossilized trees and vegetation-induced sedimentary structures from the Middle Devonian (Eifelian) Hangman Sandstone Formation, Somerset and Devon, SW England",
    by: 'Neil S. Davies, William J. McMahon and Christopher M. Berry, in Journal of the Geological Society 181',
    year: 2024,
    url: 'https://doi.org/10.1144/jgs2023-204',
  },
  'delatorre-2016': {
    title:
      'The origins of the Acheulean: past and present perspectives on a major transition in human evolution',
    by: 'Ignacio de la Torre, in Philosophical Transactions of the Royal Society B 371',
    year: 2016,
    url: 'https://doi.org/10.1098/rstb.2015.0245',
  },
  'hublin-2017': {
    title: 'New fossils from Jebel Irhoud, Morocco and the pan-African origin of Homo sapiens',
    by: 'Jean-Jacques Hublin and others, in Nature 546',
    year: 2017,
    url: 'https://doi.org/10.1038/nature22336',
  },
  'kobayashi-1997': {
    title: 'Unique morphology of the human eye',
    by: 'Hiromi Kobayashi and Shiro Kohshima, in Nature 387',
    year: 1997,
    url: 'https://doi.org/10.1038/42842',
  },
  'lepeco-2025': {
    title: 'A hell ant from the Lower Cretaceous of Brazil',
    by: 'Anderson Lepeco and others, in Current Biology 35',
    year: 2025,
    url: 'https://doi.org/10.1016/j.cub.2025.03.023',
  },
  'lepre-2011': {
    title: 'An earlier origin for the Acheulian',
    by: 'Christopher J. Lepre and others, in Nature 477',
    year: 2011,
    url: 'https://doi.org/10.1038/nature10372',
  },
  'mcnichol-2021': {
    title:
      'Evaluating and Improving Small Subunit rRNA PCR Primer Coverage for Bacteria, Archaea, and Eukaryotes Using Metagenomes from Global Ocean Surveys',
    by: 'Jesse McNichol, Paul M. Berube, Steven J. Biller and Jed A. Fuhrman, in mSystems 6',
    year: 2021,
    url: 'https://doi.org/10.1128/mSystems.00565-21',
  },
  'meyer-1999': {
    title: 'Archaeopteris is the earliest known modern tree',
    by: 'Brigitte Meyer-Berthaud, Stephen E. Scheckler and Jobst Wendt, in Nature 398',
    year: 1999,
    url: 'https://doi.org/10.1038/19516',
  },
  'miao-2024': {
    title: '1.63-billion-year-old multicellular eukaryotes from the Chuanlinggou Formation in North China',
    by: 'Lanyun Miao, Zongjun Yin, Andrew H. Knoll, Yuangao Qu and Maoyan Zhu, in Science Advances 10',
    year: 2024,
    url: 'https://doi.org/10.1126/sciadv.adk3208',
  },
  'miller-2026': {
    title: 'Earliest Uses of Symbols of Set Theory and Logic',
    by: 'Jeff Miller, at the MacTutor History of Mathematics Archive',
    year: 2026,
    url: 'https://mathshistory.st-andrews.ac.uk/Miller/mathsym/set/',
  },
  'moody-2024': {
    title: 'The nature of the last universal common ancestor and its impact on the early Earth system',
    by: 'Edmund R. R. Moody and others, in Nature Ecology & Evolution 8',
    year: 2024,
    url: 'https://doi.org/10.1038/s41559-024-02461-1',
  },
  'moon-2023': {
    title: 'A macroscopic free-swimming medusa from the middle Cambrian Burgess Shale',
    by: 'Justin Moon, Jean-Bernard Caron and Joseph Moysiuk, in Proceedings of the Royal Society B 290',
    year: 2023,
    url: 'https://doi.org/10.1098/rspb.2022.2490',
  },
  'moussaid-2012': {
    title: 'Traffic Instabilities in Self-Organized Pedestrian Crowds',
    by: 'Mehdi Moussaïd and others, in PLoS Computational Biology 8',
    year: 2012,
    url: 'https://doi.org/10.1371/journal.pcbi.1002442',
  },
  'neubauer-2018': {
    title: 'The evolution of modern human brain shape',
    by: 'Simon Neubauer, Jean-Jacques Hublin and Philipp Gunz, in Science Advances 4',
    year: 2018,
    url: 'https://doi.org/10.1126/sciadv.aao5961',
  },
  'noaa-2026': {
    title: 'What are jellyfish made of?',
    by: 'The National Ocean Service of the National Oceanic and Atmospheric Administration',
    year: 2026,
    url: 'https://oceanservice.noaa.gov/facts/jellyfish.html',
  },
  'oktaviana-2026': {
    title: 'Rock art from at least 67,800 years ago in Sulawesi',
    by: 'Adhi Agus Oktaviana and others, in Nature',
    year: 2026,
    url: 'https://doi.org/10.1038/s41586-025-09968-y',
  },
  'ornes-2014': {
    title: 'Stone Age stencils: Really old art',
    by: 'Stephen Ornes, for Science News Explores',
    year: 2014,
    url: 'https://www.snexplores.org/article/stone-age-stencils-really-old-art',
  },
  'osterloff-2026': {
    title: 'Brontosaurus: Reinstating a prehistoric icon',
    by: 'Emily Osterloff, for the Natural History Museum in London',
    year: 2026,
    url: 'https://www.nhm.ac.uk/discover/brontosaurus-reinstating-a-prehistoric-icon.html',
  },
  'perkins-2007': {
    title: 'Forest primeval: the oldest known trees finally gain a crown',
    by: 'Sid Perkins, in Science News',
    year: 2007,
    url: 'https://www.sciencenews.org/article/forest-primeval-oldest-known-trees-finally-gain-crown',
  },
  'raichle-2002': {
    title: "Appraising the brain's energy budget",
    by: 'Marcus E. Raichle and Debra A. Gusnard, in Proceedings of the National Academy of Sciences 99',
    year: 2002,
    url: 'https://doi.org/10.1073/pnas.172399499',
  },
  'renne-2013': {
    title: 'Time Scales of Critical Events Around the Cretaceous-Paleogene Boundary',
    by: 'Paul R. Renne and others, in Science 339',
    year: 2013,
    url: 'https://ui.adsabs.harvard.edu/abs/2013Sci...339..684R/abstract',
  },
  'roser-2021': {
    title: 'Human Height',
    by: 'Max Roser, Cameron Appel and Hannah Ritchie, for Our World in Data',
    year: 2021,
    url: 'https://ourworldindata.org/human-height',
  },
  'sedgewick-2011': {
    title: 'Algorithms, fourth edition',
    by: 'Robert Sedgewick and Kevin Wayne',
    year: 2011,
    url: 'https://algs4.cs.princeton.edu/33balanced',
  },
  'stein-2007': {
    title: "Giant cladoxylopsid trees resolve the enigma of the Earth's earliest forest stumps at Gilboa",
    by: 'William E. Stein and others, in Nature 446',
    year: 2007,
    url: 'https://doi.org/10.1038/nature05705',
  },
  'strogatz-2015': {
    title: 'Nonlinear Dynamics and Chaos, second edition',
    by: 'Steven H. Strogatz',
    year: 2015,
  },
  'tschopp-2015': {
    title:
      'A specimen-level phylogenetic analysis and taxonomic revision of Diplodocidae (Dinosauria, Sauropoda)',
    by: 'Emanuel Tschopp, Octávio Mateus and Roger B. J. Benson, in PeerJ 3',
    year: 2015,
    url: 'https://peerj.com/articles/857/',
  },
  'watson-1953': {
    title: 'A Structure for Deoxyribose Nucleic Acid',
    by: 'James D. Watson and Francis H. C. Crick, in Nature 171',
    year: 1953,
    url: 'https://doi.org/10.1038/171737a0',
  },
  'wilde-2001': {
    title:
      'Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago',
    by: 'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
    year: 2001,
    url: 'https://doi.org/10.1038/35051550',
  },
  'windley-1960': {
    title: 'Trees, Forests and Rearranging',
    by: 'P. F. Windley, in The Computer Journal 3',
    year: 1960,
    url: 'https://doi.org/10.1093/comjnl/3.2.84',
  },
  'zollikofer-1994': {
    title: 'Stepping patterns in ants: I. Influence of speed and curvature',
    by: 'Christoph P. E. Zollikofer, in Journal of Experimental Biology 192',
    year: 1994,
    url: 'https://doi.org/10.1242/jeb.192.1.95',
  },
};
