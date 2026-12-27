// The mast for television on the North Tower, 110 m high.
export default function (b, { detail }) { const n = detail === 1 ? 10 : detail >= 0.5 ? 6 : 4; b.round([[0, 3], [3, 2.6], [26, 2.4], [27, 1.7], [58, 1.5], [59, 1], [88, 0.8], [89, 0.35], [109.7, 0.15]], n, 'white', { sharp: false }); if (detail >= 0.5) for (const y of [16, 34, 48, 66, 78]) b.round([[y, 2.7], [y + 3.4, 2.7]], n, 'red'); }
