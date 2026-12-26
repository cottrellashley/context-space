// The studies that move. `root` is the document when the folio stands alone, and a shadow root when it
// is a section of Theory Space. Returns a function that stops everything it started.
function initStudies(root) {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var all = function (el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); };
  var byId = function (id) { return root.getElementById ? root.getElementById(id) : root.querySelector('#' + id); };
  var alive = true, frames = [];

  // ---- Study A: the rule of time builds the chart (drawn twice: tall for a phone, wide for a desk) ----
  (function () {
    var fig = byId('study-a'), data = byId('a-stops');
    if (!fig || !data) return;
    var stops = JSON.parse(data.textContent);
    var range = byId('a-when-range'), out = byId('a-when-name'), story = byId('a-story');
    var charts = all(fig, 'svg[data-hx]').map(function (svg) {
      var edge = svg.querySelector('.veil-edge');
      return {
        svg: svg, hx: JSON.parse(svg.getAttribute('data-hx')), right: +svg.getAttribute('data-right'),
        parts: all(svg, '[data-k]'), lids: all(svg, '[data-lid]'), marks: all(svg, '[data-from]'),
        veil: svg.querySelector('.veil'), box: svg.querySelector('.veilbox'), edge: edge, edgeName: edge.querySelector('text')
      };
    });
    function show(i) {
      var s = stops[i];
      out.textContent = s.name;
      story.textContent = s.story;
      charts.forEach(function (c) {
        c.parts.forEach(function (p) {
          var k = p.getAttribute('data-k');
          var on = k === 'laws' || s.exists.indexOf(k) >= 0;
          p.classList.toggle('is-off', !on);
          p.classList.toggle('is-quiet', on && !!s.lit && k !== 'laws' && s.lit.indexOf(k) < 0);
        });
        c.lids.forEach(function (l) { l.classList.toggle('on', s.exists.indexOf(l.getAttribute('data-lid')) < 0); });
        c.marks.forEach(function (m) { m.classList.toggle('is-off', i < +m.getAttribute('data-from')); });
        c.svg.classList.toggle('no-mind', s.exists.indexOf('mind') < 0);
        var x = c.hx[i], left = x < c.right * 0.7;
        c.veil.style.display = x < c.right - 1 ? '' : 'none';
        c.box.setAttribute('x', x);
        c.box.setAttribute('width', Math.max(0, c.right + 1 - x));
        c.edge.setAttribute('transform', 'translate(' + x + ' 0)');
        c.edgeName.setAttribute('text-anchor', left ? 'start' : 'end');
        c.edgeName.setAttribute('x', left ? 5 : -5);
      });
    }
    range.addEventListener('input', function () { show(+range.value); });
    show(+range.value);
  })();

  // ---- Study I: choose a thing, see the upright through it ----
  (function () {
    var fig = byId('study-i');
    if (!fig) return;
    var svg = fig.querySelector('svg');
    var picks = all(fig, '[data-pick]');
    picks.forEach(function (b) {
      b.addEventListener('click', function () {
        svg.setAttribute('data-show', b.getAttribute('data-pick'));
        picks.forEach(function (p) { p.setAttribute('aria-pressed', p === b ? 'true' : 'false'); });
      });
    });
  })();

  // ---- Study C: go in. Each step passes through the window at the summit into the next world. ----
  (function () {
    var fig = byId('study-c');
    if (!fig) return;
    var svg = fig.querySelector('svg'), g = byId('c-zoom'), btn = byId('c-go'), where = byId('c-where');
    var sig = +g.getAttribute('data-s'), cx = +g.getAttribute('data-cx'), cy = +g.getAttribute('data-cy');
    var words = JSON.parse(g.getAttribute('data-words'));
    var depth = 0, busy = false;
    function place(t) {
      var k = Math.pow(1 / sig, t);
      g.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + k + ') translate(' + (-cx) + ' ' + (-cy) + ')');
    }
    function say() { where.innerHTML = words[depth]; }
    function go() {
      if (busy) return;
      var from = depth, start = null, ms = 1500;
      function done() { depth = (from + 1) % 3; place(depth); busy = false; say(); }
      if (calm.matches) { done(); return; }
      busy = true;
      function step(now) {
        if (!alive) return;
        if (start === null) start = now;
        var u = Math.min(1, (now - start) / ms);
        var e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        place(from + e);
        if (u < 1) requestAnimationFrame(step); else done();
      }
      requestAnimationFrame(step);
    }
    btn.addEventListener('click', go);
    svg.addEventListener('click', go);
    place(0);
    say();
  })();

  // ---- Study M: every level at its own tempo. Still under the base, restless at the top. ----
  (function () {
    var fig = byId('study-m');
    if (!fig) return;
    var g = fig.querySelector('.tempo'), btn = byId('m-run');
    var lines = JSON.parse(g.getAttribute('data-lines')), plume = JSON.parse(g.getAttribute('data-plume'));
    var base = +g.getAttribute('data-base'), top = +g.getAttribute('data-top');
    var paths = g.querySelectorAll('path');
    var running = false, clock = 0, last = null;
    function height(y) { return Math.max(0, Math.min(1, (base - y) / (base - top))); }
    function draw(sets, t, sideways) {
      var d = '';
      for (var n = 0; n < sets.length; n++) {
        var pts = sets[n], ph = n * 1.7;
        for (var i = 0; i < pts.length; i++) {
          var x = pts[i][0], y = pts[i][1], u = height(y);
          if (i) { var dx = x - pts[i - 1][0], dy = y - pts[i - 1][1]; ph += 2 * Math.PI * Math.sqrt(dx * dx + dy * dy) / (44 - 34 * u); }
          var w = 3.3 * Math.pow(u, 1.25) * Math.sin(ph - (0.5 + 7.5 * u * u) * t);
          if (sideways) x += 1.5 * w; else y += w;
          d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }
      }
      return d;
    }
    function paint() { paths[0].setAttribute('d', draw(lines, clock, false)); paths[1].setAttribute('d', draw(plume, clock, true)); }
    function tick(now) {
      if (!alive || !running) { last = null; return; }
      if (last !== null) clock += Math.min(0.05, (now - last) / 1000);
      last = now;
      paint();
      requestAnimationFrame(tick);
    }
    btn.addEventListener('click', function () {
      if (calm.matches) return;
      running = !running;
      btn.setAttribute('aria-pressed', running ? 'true' : 'false');
      btn.textContent = running ? 'Hold still' : 'Let it run';
      if (running) requestAnimationFrame(tick);
    });
    if (calm.matches) btn.hidden = true;
    paint();
  })();

  // ---- Study P: one space, two views. A point keeps its coordinate; the view decides where it falls on the page ----
  (function () {
    var fig = byId('study-p'), dataEl = byId('p-data');
    if (!fig || !dataEl) return;
    var D = JSON.parse(dataEl.textContent), G = D.geo, C = G.chart, W3 = D.worlds;
    var svg = fig.querySelector('svg'), NS = 'http://www.w3.org/2000/svg';
    var where = byId('p-where'), read = byId('p-read'), grounds = byId('p-grounds');
    // m: 0 the chart, 1 the regress. B: the world stood in. z: how far into its window (0 to 1).
    var S = { m: 0, z: 0, B: 0, view: 'chart', path: D.start, sel: null, busy: false };
    var J0 = -1, J1 = 5, byPid = {}, pels = [];
    D.points.forEach(function (p) { byPid[p.id] = p; });

    function mk(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function f(v) { return Math.round(v * 100) / 100; }
    function f4(v) { return Math.round(v * 10000) / 10000; }
    function mod3(n) { return ((n % 3) + 3) % 3; }
    function pathOf() { for (var i = 0; i < D.paths.length; i++) if (D.paths[i].id === S.path) return D.paths[i]; return null; }

    // ---- what is drawn, from the back to the front ----
    var back = mk('g', { 'class': 'k-math' }, svg), backLine = mk('path', { 'class': 'ln frame' }, back);
    var scene = mk('g', { 'clip-path': 'url(#p-clip)' }, svg);
    var gTerr = mk('g', { 'clip-path': 'url(#p-above)' }, scene), gStrips = mk('g', {}, scene), gLinks = mk('g', {}, scene), gPts = mk('g', {}, scene), gLab = mk('g', {}, scene);
    var axis = mk('g', {}, svg);
    var routeHi = mk('path', { 'class': 'route-hi' }, gLinks), route = mk('path', { 'class': 'route' }, gLinks), ties = mk('path', { 'class': 'tie' }, gLinks);
    var yg = G.oy + G.fh;

    var slots = [];
    for (var j = J0; j <= J1; j++) (function (j) {
      var g = mk('g', {}, gTerr), s = { j: j, g: g };
      s.frame = mk('rect', { 'class': 'window' }, g);
      s.tint = mk('rect', { 'class': 'wtint' }, g);
      s.mt = mk('g', {}, g);
      s.mt.innerHTML = D.mt;
      s.net = mk('path', { 'class': 'ln hair' }, g);
      s.arcG = mk('g', {}, g);
      s.arcs = mk('path', { 'class': 'ln hair' }, s.arcG);
      s.meshName = mk('text', { 'class': 'it', 'text-anchor': 'end' }, g);
      s.names = G.names.map(function (n) { return mk('text', { 'class': 'cap kt halo', 'text-anchor': n[2] }, g); });
      s.wlab = mk('g', {}, g);
      s.wname = mk('text', { 'class': 'cap kt' }, s.wlab);
      s.wgloss = mk('text', { 'class': 'it kt', y: 12 }, s.wlab);
      slots.push(s);
    })(j);

    // the mesh a world rests on, laid flat under its ground: two of them, so one can give way to the next
    var strips = [0, 1].map(function () {
      var g = mk('g', {}, gStrips), s = { g: g }, rows = '', ups = '', i;
      for (i = 0; i < 4; i++) rows += 'M' + f(G.ox + 97) + ' ' + f(yg + 11 + 14 * i) + 'H' + f(G.ox + G.fw);
      for (i = 0; i < 17; i++) ups += 'M' + f(G.ox + 101 + 13.3 * i) + ' ' + f(yg + G.strip) + 'V' + f(yg);
      s.rows = mk('path', { 'class': 'stream', d: rows }, g);
      s.upG = mk('g', {}, g);
      mk('path', { 'class': 'ln hair', d: ups, opacity: 0.75 }, s.upG);
      s.cap = mk('text', { 'class': 'cap soft', x: G.ox + 8, y: yg + 18 }, g);
      s.g1 = mk('text', { 'class': 'it', x: G.ox + 8, y: yg + 30 }, g);
      s.g2 = mk('text', { 'class': 'it', x: G.ox + 8, y: yg + 41 }, g);
      return s;
    });
    function setStrip(s, w) {
      var m = W3[w].mesh;
      s.upG.setAttribute('class', W3[w].k);
      s.cap.textContent = m.cap; s.g1.textContent = m.gloss[0]; s.g2.textContent = m.gloss[1];
    }

    // the ground line and, in the physical world, the measure of size along it
    var ya = yg + G.strip;
    mk('path', { 'class': 'ln', d: 'M' + G.ox + ' ' + ya + 'H' + (G.ox + G.fw + 12) + 'm-5 -3l5 3l-5 3' }, axis);
    var ticks = mk('g', {}, axis);
    G.ticks.forEach(function (t, i) {
      var x = G.ox + t[0], n = t[1], last = i === G.ticks.length - 1;
      mk('path', { 'class': 'ln', d: 'M' + f(x) + ' ' + ya + 'v4' }, ticks);
      var lab = mk('text', { 'class': 'rm', x: f(x), y: ya + 16, 'text-anchor': i === 0 ? 'start' : last ? 'end' : 'middle' }, ticks);
      lab.innerHTML = n === 0 ? '1 m' : '10<tspan dy="-4" class="sup">' + (n < 0 ? '\u2212' : '') + Math.abs(n) + '</tspan><tspan dy="4"> m</tspan>';
    });
    var sc1 = mk('text', { 'class': 'cap', x: G.ox + 152, y: ya + 33, 'text-anchor': 'end' }, ticks), sc2 = mk('text', { 'class': 'it', x: G.ox + 158, y: ya + 33 }, ticks);
    sc1.textContent = 'Scale'; sc2.textContent = 'the size of a thing';

    // ---- which world is in which place, and a mark for every copy of a point that can show ----
    function config() {
      slots.forEach(function (s) {
        var w = W3[mod3(S.B + s.j)], up = W3[mod3(S.B + s.j + 1)];
        s.w = mod3(S.B + s.j);
        s.g.setAttribute('class', w.k);
        s.arcG.setAttribute('class', up.k);
        s.names.forEach(function (t, k) { t.textContent = w.levels[k]; });
        s.wname.textContent = w.name; s.wgloss.textContent = w.gloss; s.meshName.textContent = w.mesh.net;
      });
      setStrip(strips[0], mod3(S.B + 2));
      setStrip(strips[1], S.B);
      gPts.textContent = ''; gLab.textContent = ''; pels = [];
      slots.forEach(function (s) {
        if (s.j > 3) return;
        D.points.forEach(function (p) {
          var mesh = p.h >= 0.75;
          if (p.w !== s.w || (mesh && s.j > 2) || (!mesh && s.j < 0)) return;
          var g = mk('g', { 'class': 'pt', 'data-id': p.id + ':' + s.j }, gPts), pe = { p: p, j: s.j, mesh: mesh, g: g };
          mk('circle', { 'class': 'hit', r: 12 }, g);
          if (p.num) {
            pe.c = mk('circle', { 'class': 'disc', r: 7.6 }, g);
            mk('text', { 'class': 'num', 'text-anchor': 'middle', y: 3.3 }, g).textContent = p.num;
          } else {
            pe.c = mk('circle', { 'class': 'disc planned', r: 4.4 }, g);
            mk('circle', { 'class': 'dot core', r: 1.7 }, g);
          }
          pe.lab = mk('text', { 'class': 'it2 halo' }, gLab);
          g.addEventListener('click', function (ev) {
            ev.stopPropagation();
            S.sel = S.sel === p.id ? null : p.id;
            mark(); draw();
          });
          pels.push(pe);
        });
      });
    }

    // of all the copies of a point, the one in the first turn of the loop from where you stand
    function principal(pe) {
      var jj = pe.j - (S.z >= 0.5 ? 1 : 0);
      return pe.mesh ? (jj >= -1 && jj <= 1) : (jj >= 0 && jj <= 2);
    }

    // ---- the state of each mark: on the chosen path, linked to it, or neither ----
    function mark() {
      var path = pathOf(), on = {}, near = {};
      if (path) {
        path.chains.forEach(function (ch) { ch.forEach(function (id) { on[id] = 1; }); });
        path.links.forEach(function (l) { if (!on[l.b]) near[l.b] = 1; });
      }
      pels.forEach(function (pe) {
        var id = pe.p.id, cls = 'pt', text = '', kind = 'it2 halo', off = pe.p.lo || [pe.p.num ? 12 : 9, 3.5, 'start'];
        pe.dim = 1; pe.flat = null; pe.boxed = null;
        if (path && on[id]) {
          cls += id === path.goal ? ' on goal' : ' on';
          text = path.short[id] || path.as[id]; kind = 'rm halo';
          off = [id === path.goal ? 11 : pe.p.num ? 12 : 9, 3.5, 'start'];
          if (path.side && path.side[id]) pe.flat = path.side[id];      // where its name goes when its mesh is laid flat
        } else if (path && near[id]) { cls += ' near'; text = pe.p.name; off = [pe.p.num ? 12 : 9, 3.5, 'start']; }
        else if (path) { pe.dim = 0.36; }
        else text = pe.p.label || '';
        if (pe.p.num) pe.boxed = [0, 19, 'middle'];                     // a plate inside a region of the chart is named under its disc
        if (S.sel === id) { cls += ' sel'; if (!text) text = pe.p.name; pe.dim = 1; }
        pe.g.setAttribute('class', cls);
        if (!pe.p.num) pe.c.setAttribute('r', path && on[id] ? (id === path.goal ? 5.2 : 3) : 4.4);
        pe.lab.textContent = text;
        pe.lab.setAttribute('class', kind);
        pe.off = off; pe.has = !!text;
      });
      readout();
    }

    // ---- where everything is, for the state as it stands ----
    function geom() {
      var e = S.m, out = {}, j, r, sc, reg, g, cb;
      for (j = J0; j <= J1 + 1; j++) {
        r = j - S.z; sc = Math.pow(G.sig, r);
        reg = { x: G.ox + G.cx * (1 - sc), y: G.oy + G.cy * (1 - sc), w: G.fw * sc, h: G.fh * sc };
        g = { j: j, r: r, sc: sc, reg: reg, x: reg.x, y: reg.y, w: reg.w, h: reg.h, ls: sc, mo: 1 };
        cb = j === 1 ? C.mind : j === 2 ? C.math : null;
        if (cb && e < 1) {       // in the chart, mind and mathematics are regions, not windows
          g.x = lerp(G.ox + cb[0], reg.x, e); g.y = lerp(G.oy + cb[1], reg.y, e);
          g.w = lerp(cb[2], reg.w, e); g.h = lerp(cb[3], reg.h, e);
          g.ls = lerp(1, sc, e); g.mo = e;
        }
        g.vis = r <= -1 ? 0 : r < 0 ? 1 - smooth((-r - 0.25) / 0.6) : clamp((sc - 0.02) / 0.05, 0, 1);
        if (j < 0 || j > 2) g.vis *= e;      // the chart shows one turn of the loop and no more
        g.sx = g.w / G.fw; g.sy = g.h / G.fh;
        out[j] = g;
      }
      return out;
    }
    function netOf(j, geo) {
      var a = geo[j], b = geo[j + 1];
      var a0 = j === 0 ? lerp(C.attach[0], G.attach[0], S.m) : G.attach[0], a1 = j === 0 ? lerp(C.attach[1], G.attach[1], S.m) : G.attach[1];
      return { b0: a.x + G.sum[0] * a.sx, b1: a.x + G.sum[1] * a.sx, yb: a.y + G.ys * a.sy, t0: b.x + a0 * b.w, t1: b.x + a1 * b.w, yt: b.y + b.h };
    }
    function netPt(n, u, s) { return [lerp(lerp(n.b0, n.b1, u), lerp(n.t0, n.t1, u), s), lerp(n.yb, n.yt, s)]; }

    function place(pe, geo) {
      var p = pe.p, g = geo[pe.j], e = S.m, x, y, v, n, A, w, mb, strip;
      if (!pe.mesh) {
        x = g.reg.x + p.lx * g.sc; y = g.reg.y + p.ly * g.sc;
        if (e < 1 && (pe.j === 1 || pe.j === 2)) {
          A = pe.j === 1 ? C.mindArea : C.mathArea;
          x = lerp(G.ox + A[0] + p.x * A[2], x, e); y = lerp(G.oy + A[1] - (p.h / 0.75) * A[3], y, e);
        }
        return { x: x, y: y, s: g.ls, o: g.vis };
      }
      v = (p.h - 0.75) / 0.25;
      strip = [G.ox + G.x0 + p.x * G.xw, yg + 4 + (1 - v) * 56];
      if (pe.j === -1) return { x: strip[0], y: strip[1], s: 1, o: 1 - smooth(S.z / 0.5) };
      n = netPt(netOf(pe.j, geo), p.x, v);
      if (pe.j === 0) { w = smooth(S.z); return { x: lerp(n[0], strip[0], w), y: lerp(n[1], strip[1], w), s: 1, o: 1 }; }
      if (pe.j === 1 && e < 1) {
        mb = C.math;
        n = [lerp(G.ox + mb[0] + mb[2] + 6 + v * 8, n[0], e), lerp(G.oy + mb[1] + mb[3] * (1 - p.x), n[1], e)];
      }
      return { x: n[0], y: n[1], s: g.ls, o: Math.min(g.vis, geo[pe.j + 1].vis) * (pe.j === 2 ? e : 1) };
    }

    function draw() {
      var geo = geom(), e = S.m, z = S.z, at = {};
      slots.forEach(function (s) {
        var g = geo[s.j], up = geo[s.j + 1], show = g.vis > 0.01, o, n, th = '', ar = '', i, u, k, a, b, mid, own = s.j === 0 ? e : 1;
        s.g.style.display = show ? '' : 'none';
        if (!show) return;
        [s.frame, s.tint].forEach(function (r) {
          r.setAttribute('x', f(g.x)); r.setAttribute('y', f(g.y)); r.setAttribute('width', f(Math.max(0, g.w))); r.setAttribute('height', f(Math.max(0, g.h)));
          r.setAttribute('rx', f(Math.min(9, 5 * g.ls + 4 * (1 - g.mo))));
        });
        s.frame.style.strokeWidth = f(Math.max(0.45, 1.3 * Math.min(1.4, g.ls)));
        s.frame.style.opacity = f(g.vis * own);
        s.tint.style.fillOpacity = f(0.075 * (1 - g.mo) * g.vis);
        s.mt.setAttribute('transform', 'matrix(' + f4(g.sx) + ' 0 0 ' + f4(g.sy) + ' ' + f(g.x) + ' ' + f(g.y) + ')');
        s.mt.style.opacity = f(g.vis * g.mo);
        o = g.vis * g.mo * smooth((g.ls - 0.3) / 0.2);
        s.names.forEach(function (t, k) {
          t.style.display = o < 0.02 ? 'none' : '';
          if (o < 0.02) return;
          t.setAttribute('transform', 'translate(' + f(g.x + G.names[k][0] * g.sx) + ' ' + f(g.y + G.names[k][1] * g.sy) + ') scale(' + f4(g.ls) + ')');
          t.style.opacity = f(o);
        });
        o = g.vis * own * smooth((g.ls - 0.3) / 0.2);
        s.wlab.style.display = o < 0.02 ? 'none' : '';
        s.wlab.setAttribute('transform', 'translate(' + f(g.x + 7 * g.ls) + ' ' + f(g.y + 19 * g.ls) + ') scale(' + f4(g.ls * 0.93) + ')');
        s.wlab.style.opacity = f(o);
        // the mesh between this summit and the world above it
        o = up ? Math.min(g.vis * g.mo, up.vis) * (g.r < 0 ? 1 - smooth(-g.r * 1.4) : 1) : 0;
        s.net.style.display = s.arcG.style.display = s.meshName.style.display = o < 0.02 ? 'none' : '';
        if (o < 0.02) return;
        n = netOf(s.j, geo);
        for (i = 0; i < 7; i++) { u = i / 6; a = netPt(n, u, 0); b = netPt(n, u, 0.86); th += 'M' + f(a[0]) + ' ' + f(a[1]) + 'L' + f(b[0]) + ' ' + f(b[1]); }
        for (k = 0; k < 5; k++) { mid = netPt(n, 0.5, 0.2 + 0.62 * k / 4); ar += 'M' + f(n.t0) + ' ' + f(n.yt) + 'Q' + f(2 * mid[0] - (n.t0 + n.t1) / 2) + ' ' + f(2 * mid[1] - n.yt) + ' ' + f(n.t1) + ' ' + f(n.yt); }
        s.net.setAttribute('d', th); s.arcs.setAttribute('d', ar);
        s.net.style.strokeWidth = s.arcs.style.strokeWidth = f(Math.max(0.3, 0.7 * Math.min(1, g.ls)));
        s.net.style.opacity = s.arcs.style.opacity = f(o);
        a = netPt(n, 0, 0.42);
        s.meshName.setAttribute('transform', 'translate(' + f(a[0] - 8 * g.ls) + ' ' + f(a[1] + 3 * g.ls) + ') scale(' + f4(g.ls) + ')');
        s.meshName.style.opacity = f(o * smooth((g.ls - 0.5) / 0.2));
      });
      strips[0].g.style.opacity = f(1 - smooth(z / 0.5));
      strips[1].g.style.opacity = f(smooth((z - 0.5) / 0.5));
      // the measure of size belongs to the physical world only
      ticks.style.opacity = f(S.B === 0 ? 1 - clamp(z * 3, 0, 1) : S.B === 2 ? clamp((z - 0.67) * 3, 0, 1) : 0);
      // in the chart the loop is closed by a line from the laws up to mathematics
      back.style.opacity = f(S.B === 0 && z === 0 ? 1 - e : 0);
      backLine.setAttribute('d', 'M' + f(G.ox) + ' ' + f(yg + 33) + 'H' + f(G.ox - 7) + 'V' + f(G.oy + C.math[1] + C.math[3] / 2) + 'H' + f(G.ox + C.math[0]));

      pels.forEach(function (pe) {
        var q = place(pe, geo), o = q.s < 0.16 ? 0 : q.o * pe.dim, main = principal(pe), lo;
        if (!pe.mesh) o *= clamp((yg + 1 - q.y) / 7, 0, 1);      // a world's own points sink out of sight below the ground
        pe.g.style.display = o < 0.02 ? 'none' : '';
        pe.lab.style.display = 'none';
        if (main) at[pe.p.id] = q;
        if (o < 0.02) return;
        pe.g.setAttribute('transform', 'translate(' + f(q.x) + ' ' + f(q.y) + ') scale(' + f4(q.s) + ')');
        pe.g.style.opacity = f(o);
        lo = pe.has && main ? o * smooth((q.s - 0.6) / 0.15) * (z < 0.12 ? 1 - z / 0.12 : z > 0.88 ? (z - 0.88) / 0.12 : 0) : 0;
        if (lo < 0.02) return;
        pe.lab.style.display = '';
        var off = pe.flat && pe.j === -1 ? pe.flat : pe.boxed && e < 0.5 && pe.j > 0 ? pe.boxed : pe.off;
        pe.lab.setAttribute('text-anchor', off[2]);
        pe.lab.setAttribute('transform', 'translate(' + f(q.x + off[0] * q.s) + ' ' + f(q.y + off[1] * q.s) + ') scale(' + f4(q.s) + ')');
        pe.lab.style.opacity = f(lo);
      });

      // the chosen path, and the dotted ties to what is linked to it
      var path = pathOf(), d = '', dt = '', lineO = z < 0.15 ? 1 - z / 0.15 : z > 0.85 ? (z - 0.85) / 0.15 : 0;
      if (path) {
        path.chains.forEach(function (ch) {
          ch.forEach(function (id, i) { if (at[id]) d += (i ? 'L' : 'M') + f(at[id].x) + ' ' + f(at[id].y); });
        });
        path.links.forEach(function (l) { if (at[l.a] && at[l.b]) dt += 'M' + f(at[l.a].x) + ' ' + f(at[l.a].y) + 'L' + f(at[l.b].x) + ' ' + f(at[l.b].y); });
      }
      route.setAttribute('d', d); routeHi.setAttribute('d', d); ties.setAttribute('d', dt);
      gLinks.style.opacity = f(lineO);
      S.geo = geo;
    }

    // ---- the words under the drawing ----
    function size(s) { return s === 0 ? '1 m' : '10<sup>' + (s < 0 ? '\u2212' : '') + Math.abs(s) + '</sup> m'; }
    function coord(p) { return '(' + (p.w + p.h).toFixed(2) + ', ' + (p.size != null ? size(p.size) : p.x.toFixed(2)) + ')'; }
    function placeOf(p) {
      var w = W3[p.w];
      if (p.h >= 0.75) return 'in ' + w.mesh.net + ', the mesh between ' + w.the + ' and ' + W3[mod3(p.w + 1)].the;
      return 'in ' + w.the + ', at the level of ' + w.levels[Math.min(4, Math.floor(p.h / 0.15))].toLowerCase();
    }
    function readout() {
      var path = pathOf(), h = '', p, seen = {}, list = [];
      if (S.sel) {
        p = byPid[S.sel];
        h += '<p class="picked"><b>' + p.name.charAt(0).toUpperCase() + p.name.slice(1) + '</b>' + (p.also.length ? ', also ' + p.also.join(', ') : '') +
          '. It is ' + placeOf(p) + ', at <span class="co">' + coord(p) + '</span>.</p>';
      }
      if (path) {
        path.chains.forEach(function (ch) { ch.forEach(function (id) { if (!seen[id] && !(path.chains.length > 1 && id === path.goal)) { seen[id] = 1; list.push(id); } }); });
        if (path.chains.length > 1) list.push(path.goal);
        h += '<p class="read-h">The path to ' + path.name + '</p><ol class="stations">' + list.map(function (id) {
          return '<li>' + path.as[id] + ' <span class="co">' + coord(byPid[id]) + '</span></li>';
        }).join('') + '</ol>' + path.links.map(function (l) {
          return '<p class="tied">Linked: ' + byPid[l.b].name + ' <span class="co">' + coord(byPid[l.b]) + '</span>. ' + l.say + '</p>';
        }).join('');
      }
      read.innerHTML = h;
    }
    function status() {
      var w = W3[S.B], reg = S.view === 'regress';
      all(fig, '[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === S.view ? 'true' : 'false'); });
      all(fig, '[data-ground]').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-ground') === S.B ? 'true' : 'false'); });
      all(fig, '[data-path]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-path') === S.path ? 'true' : 'false'); });
      grounds.hidden = !reg;
      where.innerHTML = reg
        ? 'You are in <b>' + w.the + '</b>. Taken as the ground, this is <b>' + w.ism + '</b>. ' + w.say + ' Tap the window to go in.'
        : 'The chart closes the loop and lays it flat: the physical world large, mind as its sky, mathematics inside mind, the laws under the ground.';
    }

    // ---- moving between states ----
    function tween(ms, step, done) {
      if (calm.matches) { step(1); if (done) done(); return; }
      var t0 = null;
      function tick(now) {
        if (!alive) return;
        if (t0 === null) t0 = now;
        var t = clamp((now - t0) / ms, 0, 1);
        step(t);
        if (t < 1) frames.push(requestAnimationFrame(tick)); else if (done) done();
      }
      frames.push(requestAnimationFrame(tick));
    }
    function toGround(b, then) {
      if (b === S.B) { if (then) then(); return; }
      S.busy = true;
      if (mod3(b - S.B) === 1) {       // the world asked for is the window: go in
        tween(1300, function (t) { S.z = ease(t); draw(); }, function () {
          S.B = mod3(S.B + 1); S.z = 0; config(); mark(); draw(); S.busy = false; status(); if (then) then();
        });
      } else {                         // it is the world this one is a window of: come out
        S.B = mod3(S.B + 2); S.z = 1; config(); mark(); status();
        tween(1300, function (t) { S.z = 1 - ease(t); draw(); }, function () { S.z = 0; draw(); S.busy = false; if (then) then(); });
      }
    }
    function morph(to) {
      var from = S.m;
      S.busy = true;
      tween(900, function (t) { S.m = lerp(from, to, ease(t)); draw(); }, function () { S.m = to; draw(); S.busy = false; });
    }
    function setView(v) {
      if (S.busy || v === S.view) return;
      S.view = v; status();
      if (v === 'regress') morph(1);
      else if (S.B !== 0) toGround(0, function () { status(); morph(0); });
      else morph(0);
    }

    all(fig, '[data-view]').forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); }); });
    all(fig, '[data-ground]').forEach(function (b) { b.addEventListener('click', function () { if (!S.busy && S.view === 'regress') toGround(+b.getAttribute('data-ground')); }); });
    all(fig, '[data-path]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-path');
        S.path = S.path === id ? null : id; S.sel = null;
        mark(); status(); draw();
      });
    });
    svg.addEventListener('click', function (ev) {
      if (S.busy || S.view !== 'regress' || S.m < 1 || !S.geo || !svg.getScreenCTM) return;
      var pt = svg.createSVGPoint(), g = S.geo[1], q;
      pt.x = ev.clientX; pt.y = ev.clientY;
      q = pt.matrixTransform(svg.getScreenCTM().inverse());
      if (q.x >= g.x && q.x <= g.x + g.w && q.y >= g.y && q.y <= g.y + g.h) toGround(mod3(S.B + 1));
    });

    config(); mark(); status(); draw();
  })();

  return function () { alive = false; frames.forEach(function (id) { cancelAnimationFrame(id); }); };
}
