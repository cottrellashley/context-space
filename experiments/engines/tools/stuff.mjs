// What things can be made of. One list for everything that is added, so that a wall in Rome and a tower in New York lie in the same
// light and belong to the same world. Colours are linear. `kind` is -1 for a plain colour, -3 for copper, which turns green with the years.
const lin = (h) => [16, 8, 0].map((b) => { const c = ((Number.parseInt(h.slice(1), 16) >> b) & 255) / 255; return +(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(4); }), plain = (h) => ({ kind: -1, colour: lin(h) });
export const STUFF = {
  granite: plain('#8b8070'), limestone: plain('#b8ab92'), marble: plain('#ddd6c8'), 'coloured marble': plain('#a86a52'), travertine: plain('#d3c3a2'), tuff: plain('#a08a6c'), concrete: plain('#9d968a'), brick: plain('#9a5c43'), plaster: plain('#d8c6a4'), 'red plaster': plain('#a9563c'),
  tiles: plain('#b0643f'), slate: plain('#4d5156'), lead: plain('#7b8186'), bronze: plain('#8a6a37'), gold: plain('#d8a83e'), iron: plain('#3e3b39'), steel: plain('#5f676f'), 'painted steel': plain('#53718a'), aluminium: plain('#b9bec2'), copper: { kind: -3, colour: lin('#7fb09b') },
  wood: plain('#7c6549'), 'dark wood': plain('#54402c'), thatch: plain('#a08e5e'), canvas: plain('#e6dcc4'), earth: plain('#77644a'), grass: plain('#414d2a'), sand: plain('#d2bd8d'), water: plain('#33505a'), shade: plain('#2a2622'), white: plain('#e9e4d8'), black: plain('#1d1b1a'), red: plain('#a33a2a'), blue: plain('#3c5f86'), glass: plain('#46565f'),
};
