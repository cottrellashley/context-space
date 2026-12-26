// A string held at both ends. It is one thing in two places: a line of the field in Mathematical Physics, and a string of the violin.
const N = 8, PI = Math.PI;
export function makeString() {
  const S = { a: new Float32Array(N), humps: new Float32Array(N), t: 0, held: null, live: 0 };
  // held by a finger at u (0 to 1), pulled aside by h: a string with one corner in it, as a sum of humps
  const corner = (u, h) => { for (let i = 0; i < N; i++) { const n = i + 1; S.a[i] = 2 * h / (n * n * PI * PI * u * (1 - u)) * Math.sin(n * PI * u); } };
  S.pull = (u, h) => { u = Math.min(0.94, Math.max(0.06, u)); S.held = { u, h }; corner(u, h); S.humps.set(S.a); S.live = 1; S.t = 0; };
  S.free = () => { if (!S.held) return; const { u, h } = S.held; S.held = null; S.t = 0; sound(u, Math.min(1, Math.abs(h) / 0.12)); };
  S.tick = (ms) => { if (S.held || !S.live) return; S.t += ms / 1000; let m = 0; for (let i = 0; i < N; i++) { const n = i + 1; S.humps[i] = S.a[i] * Math.cos(2 * PI * 1.5 * n * S.t) * Math.exp(-S.t * (0.30 + 0.13 * n)); m = Math.max(m, Math.abs(S.a[i]) * Math.exp(-S.t * (0.30 + 0.13 * n))); } if (m < 0.0006) { S.live = 0; S.humps.fill(0); } };
  // how far aside it is at u, as a part of its length
  S.at = (u) => { if (S.held) { const q = S.held; return u < q.u ? q.h * u / q.u : q.h * (1 - u) / (1 - q.u); } let y = 0; for (let i = 0; i < N; i++) y += S.humps[i] * Math.sin((i + 1) * PI * u); return y; };
  let ear;
  function sound(u, loud) {
    try {
      ear = ear || new (window.AudioContext || window.webkitAudioContext)(); if (ear.state === "suspended") ear.resume(); const now = ear.currentTime, all = ear.createGain(); all.gain.value = 0.16 * (0.3 + 0.7 * loud); all.connect(ear.destination);
      // the G string of a violin
      for (let n = 1; n <= 12; n++) { const o = ear.createOscillator(), g = ear.createGain(); o.frequency.value = 196 * n; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(Math.abs(Math.sin(n * PI * u)) / n, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 / (1 + n * 0.32)); o.connect(g).connect(all); o.start(now); o.stop(now + 2.7); }
    } catch (e) { /* a page that may not make a sound still shows the string */ }
  }
  return S;
}
