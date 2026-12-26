/* sim: holonomy.js */
(function(){
/* Parallel transport on the unit sphere.
   A tangent vector is carried round a closed loop by solving dv/ds = −(v·ṗ) p, renormalised to stay tangent
   and of unit length. It comes back turned by the area the loop encloses (Gauss–Bonnet with K = 1), mod 2π.
   The same loop, read as the path of a magnetic-field direction n(t), gives a spin-½ aligned with the field the
   Berry phase γ = −Ω/2; here γ is computed independently as −arg Π⟨n_i|n_{i+1}⟩ (Bargmann's invariant). */
TS.sim("holonomy", {
  title: "Parallel transport round a loop on the sphere",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * Math.PI, DEG = 180 / PI;

    /* ---------- 3-vectors ---------- */
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const len = (a) => Math.hypot(a[0], a[1], a[2]);
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const unit = (a) => mul(a, 1 / (len(a) || 1));
    const sph = (th, ph) => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
    const tangentPart = (v, p) => sub(v, mul(p, dot(v, p)));
    const modp = (x, m) => ((x % m) + m) % m;
    const wrapPi = (x) => { const y = modp(x + PI, TAU) - PI; return y === -PI ? PI : y; }; // (−π, π]
    const fx = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; }; // typographic minus
    // rotate v about the unit axis u by angle a (Rodrigues)
    function rot(v, u, a) {
      const c = Math.cos(a), s = Math.sin(a), uv = cross(u, v), ud = dot(u, v) * (1 - c);
      return [v[0] * c + uv[0] * s + u[0] * ud, v[1] * c + uv[1] * s + u[1] * ud, v[2] * c + uv[2] * s + u[2] * ud];
    }
    function slerp(a, b, t) {
      const om = Math.acos(M.clamp(dot(a, b), -1, 1));
      if (om < 1e-9) return a.slice();
      const s = Math.sin(om);
      return unit(add(mul(a, Math.sin((1 - t) * om) / s), mul(b, Math.sin(t * om) / s)));
    }
    // Exact parallel transport along the great-circle arc a→b: the rotation about a×b that carries a to b.
    // (Along a geodesic, dv/ds = −(v·ṗ)p is solved by exactly this rotation.)
    function transportArc(v, a, b) {
      const ax = cross(a, b), s = len(ax);
      if (s < 1e-15) return v;
      return unit(tangentPart(rot(v, mul(ax, 1 / s), Math.atan2(s, dot(a, b))), b));
    }
    // Signed solid angle of the geodesic triangle (a,b,c): positive when a→b→c runs counterclockwise seen from outside.
    const triArea = (a, b, c) => 2 * Math.atan2(dot(a, cross(b, c)), 1 + dot(a, b) + dot(b, c) + dot(c, a));

    /* ---------- the view: world → view rotation, rows R0 R1 R2; view x right, y up, z towards the reader ---------- */
    let R0, R1, R2;
    {
      const tilt = 34 / DEG, c = Math.cos(tilt), s = Math.sin(tilt);
      const r1 = [0, 0, 1], r2 = [0, -1, 0];
      R0 = [1, 0, 0]; R1 = add(mul(r1, c), mul(r2, -s)); R2 = add(mul(r1, s), mul(r2, c));
    }
    const toView = (w) => [dot(R0, w), dot(R1, w), dot(R2, w)];
    const toWorld = (v) => add(add(mul(R0, v[0]), mul(R1, v[1])), mul(R2, v[2]));
    function turnView(ax, ang) {
      const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => rot(e, ax, ang)); // cols[j][i] = A_ij
      const rows = [R0, R1, R2];
      const nr = [0, 1, 2].map((i) => add(add(mul(rows[0], cols[0][i]), mul(rows[1], cols[1][i])), mul(rows[2], cols[2][i])));
      R0 = unit(nr[0]); R1 = unit(sub(nr[1], mul(R0, dot(nr[1], R0)))); R2 = cross(R0, R1);
    }
    const fromView2 = (x, y) => unit(toWorld([x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))]));

    /* ---------- loops ---------- */
    const BASE_LON = -128 / DEG;
    let mode = ["latitude", "triangle", "draw"].includes(opts.loop) ? opts.loop : "latitude";
    // the octant: equator at −135° → equator at −45° → north pole; three right angles, area π/2
    let tri = [sph(PI / 2, -135 / DEG), sph(PI / 2, -45 / DEG), [0, 0, 1]];
    let drawn = (() => { // a default hand-drawn-looking blob on the front of the sphere
      const pts = [];
      for (let i = 0; i < 160; i++) {
        const t = (TAU * i) / 160, r = 0.4 + 0.07 * Math.cos(3 * t) + 0.05 * Math.sin(2 * t);
        pts.push(fromView2(0.06 + r * Math.cos(t), -0.04 + 0.92 * r * Math.sin(t)));
      }
      return pts;
    })();

    // Close the bookkeeping for any loop: cumulative arc length, holonomy angle and Berry phase.
    function finish(P, V, area, inside, exact) {
      const n = P.length, Lc = new Float64Array(n);
      for (let i = 1; i < n; i++) Lc[i] = Lc[i - 1] + Math.acos(M.clamp(dot(P[i - 1], P[i]), -1, 1));
      const v0 = V[0], v1 = V[n - 1], p0 = P[0];
      const alpha = Math.atan2(dot(cross(v0, v1), p0), dot(v0, v1)); // counterclockwise about the outward normal
      // Berry phase of |n,+⟩ = (cos θ/2, e^{iφ} sin θ/2): γ = −arg Π ⟨n_i|n_{i+1}⟩ (gauge invariant)
      let re = 1, im = 0;
      const half = P.map((p) => { const th = Math.acos(M.clamp(p[2], -1, 1)); return [Math.cos(th / 2), Math.sin(th / 2), Math.atan2(p[1], p[0])]; });
      for (let i = 0; i + 1 < n; i++) {
        const a = half[i], b = half[i + 1], dph = b[2] - a[2];
        const or = a[0] * b[0] + a[1] * b[1] * Math.cos(dph), oi = a[1] * b[1] * Math.sin(dph);
        const nr = re * or - im * oi, ni = re * oi + im * or, m = Math.hypot(nr, ni) || 1;
        re = nr / m; im = ni / m;
      }
      const gamma = -Math.atan2(im, re);
      return { P, V, Lc, total: Lc[n - 1], area, inside, alpha, gamma, exact };
    }

    function buildLatitude(th) {
      const N = 720, P = [], V = [], st = Math.sin(th);
      const p = (s) => sph(th, BASE_LON + TAU * s);
      const pd = (s) => { const a = BASE_LON + TAU * s; return [-TAU * st * Math.sin(a), TAU * st * Math.cos(a), 0]; };
      const f = (s, v) => mul(p(s), -dot(v, pd(s)));   // dv/ds = −(v·ṗ) p
      let v = unit(pd(0));                              // start pointing along the path
      P.push(p(0)); V.push(v);
      const h = 1 / N;
      for (let i = 0; i < N; i++) {
        const s = i * h;
        const k1 = f(s, v), k2 = f(s + h / 2, add(v, mul(k1, h / 2))), k3 = f(s + h / 2, add(v, mul(k2, h / 2))), k4 = f(s + h, add(v, mul(k3, h)));
        v = add(v, mul(add(add(k1, mul(k2, 2)), add(mul(k3, 2), k4)), h / 6));
        const q = p(s + h);
        v = unit(tangentPart(v, q));                    // renormalise: tangent to the sphere, unit length
        P.push(q); V.push(v);
      }
      const cz = Math.cos(th);
      return finish(P, V, TAU * (1 - cz), (x, y, z) => z > cz, true);
    }

    function buildPolygon(Pts, area, inside) {
      const n = Pts.length, P = [];
      for (let i = 0; i < n; i++) {
        const a = Pts[i], b = Pts[(i + 1) % n], ang = Math.acos(M.clamp(dot(a, b), -1, 1)), m = Math.max(1, Math.ceil(ang / (0.75 / DEG)));
        for (let j = 0; j < m; j++) P.push(slerp(a, b, j / m));
      }
      P.push(Pts[0].slice());
      let v = unit(tangentPart(sub(P[1], P[0]), P[0]));
      const V = [v];
      for (let i = 0; i + 1 < P.length; i++) { v = transportArc(v, P[i], P[i + 1]); V.push(v); }
      return finish(P, V, area, inside, false);
    }

    function buildTriangle() {
      const [a, b, c] = tri, sgn = Math.sign(dot(a, cross(b, c))) || 1;
      const n1 = cross(a, b), n2 = cross(b, c), n3 = cross(c, a);
      const inside = (x, y, z) => sgn * (n1[0] * x + n1[1] * y + n1[2] * z) >= 0 && sgn * (n2[0] * x + n2[1] * y + n2[2] * z) >= 0 && sgn * (n3[0] * x + n3[1] * y + n3[2] * z) >= 0;
      return buildPolygon(tri, triArea(a, b, c), inside);
    }

    function buildDrawn() {
      const pts = drawn, n = pts.length;
      let cc = [0, 0, 0];
      for (const p of pts) cc = add(cc, p);
      cc = unit(cc);
      let area = 0;
      for (let i = 0; i < n; i++) area += triArea(cc, pts[i], pts[(i + 1) % n]);
      // inside test: gnomonic projection about cc maps great circles to straight lines, so a planar test is exact
      let cosMin = 1;
      for (const p of pts) cosMin = Math.min(cosMin, dot(p, cc));
      let inside = () => false;
      if (cosMin > 0.05) {
        const e1 = unit(Math.abs(cc[2]) < 0.9 ? cross([0, 0, 1], cc) : cross([1, 0, 0], cc)), e2 = cross(cc, e1);
        const U = new Float64Array(n), W = new Float64Array(n);
        pts.forEach((p, i) => { const d = dot(p, cc); U[i] = dot(p, e1) / d; W[i] = dot(p, e2) / d; });
        const cm = cosMin - 1e-9;
        inside = (x, y, z) => {
          const d = cc[0] * x + cc[1] * y + cc[2] * z;
          if (d < cm) return false;
          const u = (e1[0] * x + e1[1] * y + e1[2] * z) / d, w = (e2[0] * x + e2[1] * y + e2[2] * z) / d;
          let inn = false;
          for (let i = 0, j = n - 1; i < n; j = i++) {
            if ((W[i] > w) !== (W[j] > w) && u < ((U[j] - U[i]) * (w - W[i])) / (W[j] - W[i]) + U[i]) inn = !inn;
          }
          return inn;
        };
      }
      return buildPolygon(pts, area, inside);
    }

    let colat = M.clamp(opts.colat != null ? +opts.colat : 40, 5, 175);
    let loopData = null;
    const hist = [];
    function rebuild(record = true) {
      loopData = mode === "latitude" ? buildLatitude(colat / DEG) : mode === "triangle" ? buildTriangle() : buildDrawn();
      imgDirty = true;
      if (record) {
        const x = modp(loopData.area, 2 * TAU), last = hist[hist.length - 1];
        if (!last || Math.abs(last.x - x) > 0.04) { hist.push({ x, a: modp(loopData.alpha, TAU), g: modp(loopData.gamma, TAU) }); if (hist.length > 60) hist.shift(); }
      }
    }

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.84), 270, 440);
    const cvS = k.canvas(left, { height: HT, drag: true });
    const cvP = k.canvas(right, { height: HT });
    const piFmt = (v) => { const r = Math.round(v / PI); return r === 0 ? "0" : r === 1 ? "π" : `${r}π`; };
    const plot = k.plot(cvP, { x: [0, 2 * TAU], y: [-0.3, TAU + 0.3], xlabel: "enclosed area Ω  (mod 4π)", ylabel: "angle or phase  (mod 2π)",
      xticks: [0, PI, TAU, 3 * PI, 2 * TAU], yticks: [0, PI, TAU], xfmt: piFmt, yfmt: piFmt });

    const sel = k.select(ui.controls, { label: "loop", value: mode, options: [
      { value: "latitude", label: "latitude circle" }, { value: "triangle", label: "geodesic triangle" }, { value: "draw", label: "draw your own" }] });
    const col = k.slider(ui.controls, { label: "colatitude $\\theta_0$", min: 5, max: 175, step: 1, value: colat, fmt: (v) => `${Math.round(v)}°` });
    let armed = false;
    const drawBtn = k.button(ui.controls, "Draw a loop", () => { armed = !armed; syncControls(); });
    const anim = k.loop(step);
    k.playButton(ui.controls, anim);
    const ro = k.readout(ui.readout);
    const hintEl = ui.head.querySelector(".sim-hint");

    function syncControls() {
      col.el.style.display = mode === "latitude" ? "" : "none";
      drawBtn.style.display = mode === "draw" ? "" : "none";
      drawBtn.textContent = armed ? "Now drag on the sphere…" : "Draw a loop";
      drawBtn.classList.toggle("primary", armed);
      hintEl.textContent = mode === "triangle" ? "drag a corner to move it; drag elsewhere to turn the sphere"
        : mode === "draw" ? (armed ? "drag a closed loop on the sphere" : "press “Draw a loop”, then drag on the sphere")
        : "drag the sphere to turn it";
    }

    /* ---------- the sphere picture ---------- */
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    let img = null, imgDirty = true;
    const S = { cx: 0, cy: 0, R: 100 };
    const LIGHT = unit([-0.45, 0.55, 0.7]);
    function renderSphereImage() {
      const n = Math.max(48, Math.round(2 * S.R * Math.min(1.25, cvS.dpr || 1)));
      if (off.width !== n || !img) { off.width = n; off.height = n; img = offCtx.createImageData(n, n); }
      const d = img.data, c = k.colors();
      const lit = c.rgb(c.dark ? c.rule : c.panel), dim = c.rgb(c.dark ? c.panel : c.panel2), acc = c.rgb(c.accent);
      const aR = c.dark ? 0.34 : 0.26, inside = loopData.inside, half = n / 2, inv = 1 / half;
      const a0 = R0, a1 = R1, a2 = R2;
      for (let j = 0; j < n; j++) {
        const vy = (half - j - 0.5) * inv;
        for (let i = 0; i < n; i++) {
          const vx = (i + 0.5 - half) * inv, q = vx * vx + vy * vy, o = 4 * (j * n + i);
          if (q >= 1) { d[o + 3] = 0; continue; }
          const vz = Math.sqrt(1 - q);
          const wx = a0[0] * vx + a1[0] * vy + a2[0] * vz, wy = a0[1] * vx + a1[1] * vy + a2[1] * vz, wz = a0[2] * vx + a1[2] * vy + a2[2] * vz;
          let f = vx * LIGHT[0] + vy * LIGHT[1] + vz * LIGHT[2];
          f = 0.3 + 0.7 * (f < 0 ? 0 : f);
          let r = dim[0] + (lit[0] - dim[0]) * f, g = dim[1] + (lit[1] - dim[1]) * f, b = dim[2] + (lit[2] - dim[2]) * f;
          if (inside(wx, wy, wz)) { r += (acc[0] - r) * aR; g += (acc[1] - g) * aR; b += (acc[2] - b) * aR; }
          d[o] = r; d[o + 1] = g; d[o + 2] = b;
          d[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(q)) * half * 1.5);
        }
      }
      offCtx.putImageData(img, 0, 0);
      imgDirty = false;
    }
    const proj = (w) => { const v = toView(w); return [S.cx + S.R * v[0], S.cy - S.R * v[1], v[2]]; };

    // graticule polylines (world coordinates), built once
    const grat = [];
    for (let la = 30; la < 180; la += 30) { const pts = []; for (let i = 0; i <= 120; i++) pts.push(sph(la / DEG, (TAU * i) / 120)); grat.push({ pts, eq: la === 90 }); }
    for (let lo = 0; lo < 180; lo += 30) { const pts = []; for (let i = 0; i <= 120; i++) pts.push(sph((TAU * i) / 120, lo / DEG)); grat.push({ pts, eq: false }); }

    function strokeFrontBack(ctx, pts, front, back) {
      let prev = proj(pts[0]);
      const segs = [[], []];
      for (let i = 1; i < pts.length; i++) {
        const q = proj(pts[i]);
        segs[prev[2] >= 0 && q[2] >= 0 ? 0 : 1].push(prev, q);
        prev = q;
      }
      [front, back].forEach((st, which) => {
        if (!st) return;
        ctx.save(); ctx.strokeStyle = st.color; ctx.lineWidth = st.width || 1; ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
        ctx.setLineDash(st.dash || []); ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        const s = segs[which];
        for (let i = 0; i < s.length; i += 2) {
          if (i === 0 || s[i - 1] !== s[i]) ctx.moveTo(s[i][0], s[i][1]);
          ctx.lineTo(s[i + 1][0], s[i + 1][1]);
        }
        ctx.stroke(); ctx.restore();
      });
    }

    function arrow(ctx, p, v, L, st) {
      const a = proj(p), b = proj(add(p, mul(v, L)));
      const front = toView(p)[2] >= -0.02;
      ctx.save();
      ctx.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (front ? 1 : 0.22);
      ctx.strokeStyle = st.color; ctx.fillStyle = st.color; ctx.lineWidth = st.width || 2; ctx.lineCap = "round";
      ctx.setLineDash(st.dash || []);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l > 4) {
        const ux = dx / l, uy = dy / l, hl = Math.min(st.head || 9, l * 0.6), hw = hl * 0.5;
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - ux * hl - uy * hw, b[1] - uy * hl + ux * hw);
        ctx.lineTo(b[0] - ux * hl + uy * hw, b[1] - uy * hl - ux * hw);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // position along the loop at arc-length fraction s ∈ [0,1]: point and carried vector
    function along(s) {
      const D = loopData, target = M.clamp(s, 0, 1) * D.total, n = D.P.length;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D.Lc[mid] <= target) lo = mid; else hi = mid; }
      const seg = D.Lc[hi] - D.Lc[lo], f = seg > 0 ? (target - D.Lc[lo]) / seg : 0;
      const p = slerp(D.P[lo], D.P[hi], f);
      return { p, v: transportArc(D.V[lo], D.P[lo], p) };
    }

    let sAnim = 0;
    let drawing = null;
    function drawSphere() {
      const ctx = cvS.ctx, c = k.colors(), W = cvS.width, H = cvS.height, D = loopData;
      S.cx = W / 2; S.cy = H / 2; S.R = Math.max(40, Math.min(W, H) / 2 - 18);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      if (imgDirty || !img) renderSphereImage();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, S.cx - S.R, S.cy - S.R, 2 * S.R, 2 * S.R);
      for (const g of grat) strokeFrontBack(ctx, g.pts, { color: c.muted, width: 1, alpha: g.eq ? 0.55 : 0.28 }, null);
      ctx.save(); ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(S.cx, S.cy, S.R, 0, TAU); ctx.stroke(); ctx.restore();
      const np = proj([0, 0, 1]);
      if (np[2] > 0) {
        ctx.save(); ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.arc(np[0], np[1], 2.5, 0, TAU); ctx.fill();
        ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        ctx.fillText("N", np[0] + 4, np[1] - 2); ctx.restore();
      }
      // the loop
      strokeFrontBack(ctx, D.P, { color: c.ink, width: 2 }, { color: c.ink2, width: 1.5, alpha: 0.45, dash: [4, 4] });
      // a comb of carried vectors along the loop
      const nP = D.P.length, every = Math.max(1, Math.round(nP / 26));
      for (let i = every; i < nP - 1; i += every) arrow(ctx, D.P[i], D.V[i], 0.19, { color: c.series[0], width: 1.5, alpha: 0.5, head: 6 });
      // start and end vectors at the base point, and the angle between them
      const p0 = D.P[0], v0 = D.V[0], v1 = D.V[nP - 1];
      if (Math.abs(D.alpha) > 0.02) {
        const e2 = cross(p0, v0), pts = [], m = 40;
        for (let i = 0; i <= m; i++) { const t = (D.alpha * i) / m; pts.push(add(p0, mul(add(mul(v0, Math.cos(t)), mul(e2, Math.sin(t))), 0.17))); }
        strokeFrontBack(ctx, pts, { color: c.mark, width: 1.5, alpha: 0.9 }, { color: c.mark, width: 1.5, alpha: 0.3 });
      }
      arrow(ctx, p0, v0, 0.34, { color: c.ink, width: 2, dash: [5, 4], head: 9 });
      arrow(ctx, p0, v1, 0.34, { color: c.mark, width: 2.5, head: 10 });
      // the vector being carried
      if (anim.running) {
        const cur = along(Math.min(1, sAnim));
        arrow(ctx, cur.p, cur.v, 0.3, { color: c.series[0], width: 3, head: 11 });
        const q = proj(cur.p);
        ctx.save(); ctx.globalAlpha = q[2] >= 0 ? 1 : 0.3; ctx.fillStyle = c.series[0]; ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, TAU); ctx.fill(); ctx.restore();
      }
      const b = proj(p0);
      ctx.save(); ctx.globalAlpha = b[2] >= 0 ? 1 : 0.35;
      ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(b[0], b[1], 6, 0, TAU); ctx.fill();
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(b[0], b[1], 4, 0, TAU); ctx.fill(); ctx.restore();
      if (mode === "triangle") for (const t of tri) {
        const q = proj(t);
        ctx.save(); ctx.globalAlpha = q[2] >= 0 ? 1 : 0.3;
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(q[0], q[1], 6, 0, TAU); ctx.stroke(); ctx.restore();
      }
      if (drawing && drawing.length > 1) strokeFrontBack(ctx, drawing, { color: c.accent, width: 2.5 }, { color: c.accent, width: 1.5, alpha: 0.4 });
    }

    function drawPlot() {
      const c = k.colors(), D = loopData;
      plot.clear().frame();
      plot.line([0, TAU], [0, TAU], { color: c.ink2, width: 2 });
      plot.line([TAU, 2 * TAU], [0, TAU], { color: c.ink2, width: 2 });
      plot.line([0, 2 * TAU], [TAU, 0], { color: c.series[1], width: 2, dash: [6, 5] });
      const snap = (y, yl) => y + TAU * Math.round((yl - y) / TAU); // the vertical axis is a circle: draw on the branch nearest the line
      const hol = (x) => modp(x, TAU), ber = (x) => TAU - x / 2;
      for (const h of hist.slice(0, -1)) {
        plot.dot(h.x, snap(h.a, hol(h.x)), { color: c.series[0], r: 3, hollow: true, ring: false });
        plot.dot(h.x, snap(h.g, ber(h.x)), { color: c.series[1], r: 3, hollow: true, ring: false });
      }
      const x = modp(D.area, 2 * TAU);
      plot.dot(x, snap(modp(D.alpha, TAU), hol(x)), { color: c.series[0], r: 5.5 });
      plot.dot(x, snap(modp(D.gamma, TAU), ber(x)), { color: c.series[1], r: 5.5 });
      plot.text(0.15, TAU * 0.93, "spin-½: −Ω/2", { color: c.ink2, size: 11, dx: 6 });
      plot.text(TAU * 0.5, TAU * 0.5, "vector: Ω", { color: c.ink2, size: 11, dx: 10, dy: 8 });
    }

    let roMode = null;
    function girard() { // spherical excess from the three corner angles (Girard's theorem), an independent check of the area
      let s = 0;
      for (let i = 0; i < 3; i++) {
        const a = tri[i], b = tri[(i + 1) % 3], c = tri[(i + 2) % 3];
        s += Math.acos(M.clamp(dot(unit(tangentPart(b, a)), unit(tangentPart(c, a))), -1, 1));
      }
      return s - PI;
    }
    function readouts() {
      const D = loopData, diff = wrapPi(D.alpha - D.area);
      if (roMode !== mode) { ro.clear(); roMode = mode; }
      ro.set("om", mode === "draw" ? "enclosed area $\\Omega$ (sum of geodesic triangles) =" : "enclosed area $\\Omega$ =", `${fx(D.area, 4)} sr  (${fx(D.area * DEG, 2)}°)`);
      if (mode === "latitude") ro.set("ex", "$2\\pi(1-\\cos\\theta_0)$ =", `${fx(TAU * (1 - Math.cos(colat / DEG)), 4)} sr`);
      if (mode === "triangle") ro.set("ex", "Girard: $A+B+C-\\pi$ =", `${fx(girard(), 4)} sr`);
      ro.set("al", "vector turned by", `${fx(D.alpha * DEG, 2)}°`);
      ro.set("gb", "turn − Ω  (mod 360°)", `${fx(diff * DEG, 4)}°`);
      ro.set("be", "spin-½ Berry phase, from overlaps", `${fx(D.gamma, 4)} rad`);
      ro.set("b2", "$-\\Omega/2$ (mod $2\\pi$) =", `${fx(wrapPi(-D.area / 2), 4)} rad`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "loop", color: c.ink },
        { label: "region it encloses", color: c.alpha(c.accent, 0.45), swatch: true },
        { label: "vector carried along", color: c.series[0] },
        { label: "start", color: c.ink, dash: true },
        { label: "after one circuit", color: c.mark },
        { label: "turn = Ω (mod 2π)", color: c.ink2 },
        { label: "spin-½ Berry phase −Ω/2", color: c.series[1], dash: true },
      ]);
    }
    function drawAll() { drawSphere(); drawPlot(); readouts(); keys(); }

    function step(dt) {
      sAnim += dt / 7;
      if (sAnim > 1.25) sAnim = 0;
      drawSphere();
    }

    /* ---------- interaction ---------- */
    let drag = null;
    const unproject = (x, y) => {
      let vx = (x - S.cx) / S.R, vy = (S.cy - y) / S.R;
      const q = vx * vx + vy * vy;
      if (q > 1) { const s = 1 / Math.sqrt(q); vx *= s; vy *= s; }
      return unit(toWorld([vx, vy, Math.sqrt(Math.max(0, 1 - vx * vx - vy * vy))]));
    };
    function resampleClosed(pts, m) {
      const n = pts.length, Lc = [0];
      for (let i = 1; i <= n; i++) Lc.push(Lc[i - 1] + Math.acos(M.clamp(dot(pts[i - 1], pts[i % n]), -1, 1)));
      const tot = Lc[n], out = [];
      let j = 0;
      for (let i = 0; i < m; i++) {
        const t = (tot * i) / m;
        while (j < n - 1 && Lc[j + 1] < t) j++;
        const seg = Lc[j + 1] - Lc[j];
        out.push(slerp(pts[j], pts[(j + 1) % n], seg > 0 ? (t - Lc[j]) / seg : 0));
      }
      return { pts: out, tot };
    }
    k.pointer(cvS, {
      down(p) {
        if (mode === "draw" && armed) { drawing = [unproject(p.x, p.y)]; drag = { kind: "draw", x: p.x, y: p.y }; return; }
        if (mode === "triangle") {
          let best = -1, bd = 18;
          tri.forEach((t, i) => { const q = proj(t); const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (q[2] > -0.05 && d < bd) { bd = d; best = i; } });
          if (best >= 0) { drag = { kind: "vertex", i: best }; return; }
        }
        drag = { kind: "turn", x: p.x, y: p.y };
        cvS.canvas.style.cursor = "grabbing";
      },
      move(p) {
        if (!drag) return;
        if (drag.kind === "turn") {
          const dx = p.x - drag.x, dy = p.y - drag.y, d = Math.hypot(dx, dy);
          if (d > 0) { turnView([dy / d, dx / d, 0], d / S.R); imgDirty = true; }
          drag.x = p.x; drag.y = p.y;
          drawSphere();
        } else if (drag.kind === "vertex") {
          const w = unproject(p.x, p.y), o = tri.filter((_, j) => j !== drag.i);
          if (o.every((q) => dot(q, w) < Math.cos(3 / DEG))) { tri[drag.i] = w; rebuild(false); drawAll(); }
        } else if (drag.kind === "draw") {
          if (Math.hypot(p.x - drag.x, p.y - drag.y) > 3) { drawing.push(unproject(p.x, p.y)); drag.x = p.x; drag.y = p.y; drawSphere(); }
        }
      },
      up() {
        if (drag && drag.kind === "vertex") rebuild(true), drawAll();
        if (drag && drag.kind === "draw") {
          if (drawing.length >= 12) {
            const r = resampleClosed(drawing, 160);
            let cc = [0, 0, 0]; for (const q of r.pts) cc = add(cc, q);
            const spread = len(cc) / r.pts.length;
            if (r.tot > 0.4 && spread > 0.2) { drawn = r.pts; armed = false; rebuild(true); }
          }
          drawing = null; syncControls(); drawAll();
        }
        drag = null;
        cvS.canvas.style.cursor = "";
      },
      hover(p) {
        let cur = mode === "draw" && armed ? "crosshair" : "grab";
        if (mode === "triangle") tri.forEach((t) => { const q = proj(t); if (q[2] > -0.05 && Math.hypot(q[0] - p.x, q[1] - p.y) < 18) cur = "pointer"; });
        cvS.canvas.style.cursor = cur;
      },
    });

    sel.on((v) => { mode = v; armed = false; syncControls(); rebuild(true); drawAll(); });
    col.on((v) => { colat = v; rebuild(true); drawAll(); });
    anim.onChange(() => drawSphere());
    cvS.onResize = () => { imgDirty = true; drawSphere(); };
    cvP.onResize = drawPlot;
    k.onTheme(() => { imgDirty = true; drawAll(); });
    syncControls();
    rebuild(true);
    drawAll();
  },
});

})();
