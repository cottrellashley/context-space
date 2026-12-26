/* The threads.

   Everything on the chart came out of something that was there before it, and every line of the field is one of those descents. A thread
   leaves the thing it came from and arrives at the thing it became. Between the two it is not one line but many, as in a sum over
   histories: they part in the empty paper and meet again at the thing. When a thing is chosen its threads draw together, back through
   everything it came from to the first particles, and what was a field becomes a line.

   A thread also has a depth, which is the age it crosses. Seen from the front all ages lie on one sheet, and the threads lie on it too.
   When the pages turn (`frames` then holds a sheet for every age) the same threads run back through them.

     LINKS                  what came from what, and in which words
     threadsOf(canvas)      { size, lay, draw, stop }, or null where there is no WebGL2 */

// child, parent. Common knowledge, chosen and not complete. "beam" is a thread that goes with the light from the brain to the ideas in it.
const THREADS = {
  links: [
    ["atom", "particle"], ["sun", "atom"], ["galaxy", "sun"], ["molecule", "atom"], ["molecule", "sun"], ["snowflake", "molecule"], ["stone", "sun"], ["stone", "atom"],
    ["earth", "stone"], ["earth", "sun"], ["youngEarth", "stone"], ["youngEarth", "sun"], ["oceanEarth", "stone"], ["earlierEarth", "stone"],
    ["cell", "molecule"], ["cell", "earth"], ["jellyfish", "cell"], ["ant", "cell"], ["leaf", "cell"], ["leaf", "sun"], ["tree", "leaf"], ["dinosaur", "cell"], ["dinosaur", "tree"],
    ["brain", "cell"], ["person", "brain"], ["person", "leaf"],
    ["handAxe", "stone"], ["handAxe", "brain"], ["handprint", "person"], ["tablet", "earth"], ["tablet", "brain"], ["lyre", "tree"], ["lyre", "person"], ["boat", "tree"], ["boat", "person"], ["town", "earth"], ["town", "person"], ["dolmen", "stone"], ["dolmen", "person"],
    ["phone", "stone"], ["phone", "icosahedron"], ["phone", "quantifiers"], ["book", "tree"], ["book", "brain"], ["violin", "tree"], ["violin", "person"], ["ship", "tree"], ["ship", "person"], ["temple", "stone"], ["temple", "person"], ["city", "stone"], ["city", "person"],
    ["eye", "brain", "beam"], ["quantifiers", "brain", "beam"], ["icosahedron", "brain", "beam"], ["tokens", "brain", "beam"],
  ],
  say: {
    particle: "The first things there were. Everything else on the page is made of them.", atom: "An atom is particles that stay together.", sun: "The Sun is atoms, fallen together until they burn.", galaxy: "A galaxy is stars, and what is left over for more of them.",
    molecule: "A molecule is atoms, and most of its atoms were made inside stars.", snowflake: "A snowflake is one kind of molecule, keeping step.", stone: "A stone is what old stars left behind.", earth: "The Earth is stone and iron that gathered round a new Sun.",
    youngEarth: "The Earth is stone and iron that gathered round a new Sun.", oceanEarth: "The Earth is stone and iron that gathered round a new Sun.", earlierEarth: "The Earth is stone and iron that gathered round a new Sun.",
    cell: "A cell is molecules that copy themselves, in the water of the Earth.", jellyfish: "A jellyfish is cells that move together.", ant: "An ant is cells, and so is every ant beside it.", leaf: "A leaf is cells that live on the light of the Sun.", tree: "A tree is what its leaves have made out of air and light.", dinosaur: "A dinosaur is cells, fed by leaves.",
    brain: "A brain is cells that speak to one another.", person: "You are cells, fed by leaves, with a brain that can ask.", handAxe: "A hand axe is a stone, and an idea of what it is for.", handprint: "The first pictures are of the hands that made them.",
    tablet: "A tablet is wet clay, and somebody with something to say.", lyre: "A lyre is wood from a tree, and hands to play it.", boat: "A boat is a tree that people sail in.", town: "The first towns are mud brick, and people who stay.", dolmen: "A dolmen is stones that people have lifted.",
    phone: "A phone is sand from stone, and logic and mathematics running in it.", book: "A book is paper from trees, and what somebody thought.", violin: "A violin is wood from a tree, and hands to play it.", ship: "A ship was a forest, and is sailed by people.", temple: "A temple is stone, and what people believed.", city: "A city is stone again, and people who live close together.",
    eye: "Philosophy is a brain that looks at itself.", quantifiers: "Logic is how one thought follows from another.", icosahedron: "Mathematics is found in a mind, and matter obeys a part of it.", tokens: "Counting begins in the mind, with things that can be held.",
  },
};

function threadsOf(canvas) {
  "use strict";
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const SEG = 44, MOST = 110, AGES = 10;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 ab; layout(location=1) in vec4 cc; layout(location=2) in vec4 q; layout(location=3) in vec4 w; layout(location=4) in vec4 sp;
  uniform vec2 O[${AGES}], U[${AGES}], V[${AGES}]; uniform float Z[${AGES}]; uniform vec4 L[${MOST}]; uniform vec3 inks[4];
  uniform vec2 page; uniform float sec, loose, dpr, turned, now, dense; uniform vec4 heart;
  out vec4 col; out float across; out float half_;
  const float PI = 3.14159265;
  float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float g(float n) { return (h(n) + h(n + 7.1) + h(n + 13.7) - 1.5) * 1.55; }          // near enough to a bell curve
  vec2 on(float d, vec2 p) { d = clamp(d, 0., ${AGES - 1}.); int i = int(min(floor(d), ${AGES - 2}.)); float f = d - float(i); int h0 = max(i - 1, 0), h3 = min(i + 2, ${AGES - 1}); vec2 a = O[h0] + p.x * U[h0] + p.y * V[h0], b = O[i] + p.x * U[i] + p.y * V[i], c = O[i + 1] + p.x * U[i + 1] + p.y * V[i + 1], e = O[h3] + p.x * U[h3] + p.y * V[h3];
    return b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - e + f * (3. * (b - c) + e - a))); }          // a smooth way through all the sheets
  vec2 mid(float s, float tight) {
    vec2 a = ab.xy + sp.xy * (1. - .85 * tight), b = ab.zw + sp.zw * (1. - .85 * tight), c = cc.xy + sp.xy, d = cc.zw + sp.zw; float r = 1. - s;
    return on(mix(q.x, q.y, s), r * r * r * a + 3. * r * r * s * c + 3. * r * s * s * d + s * s * s * b);
  }
  void main() {
    vec4 l = L[int(q.w)]; float s = float(gl_VertexID / 2) / ${SEG}., side = float(gl_VertexID % 2) * 2. - 1., n = q.z, e = .012;
    vec2 P = mid(s, l.y), T = mid(min(1., s + e), l.y) - mid(max(0., s - e), l.y); float len = max(length(T), 1e-4); vec2 N = vec2(-T.y, T.x) / len;
    // the ways it might have gone: a few slow waves between two fixed ends
    float o = 0.; for (int k = 1; k < 4; k++) { float f = float(k); o += g(n + f * 3.3) * sin(f * PI * s) / pow(f, 1.9) * cos(sec * (.10 + .09 * h(n + f)) * f * w.x / (w.x + 20.) + 6.283 * h(n * 1.7 + f) * step(1.5, f)); }
    float dz = clamp(mix(q.x, q.y, s), 0., ${AGES - 1}.); int zi = int(min(floor(dz), ${AGES - 2}.)); float amp = w.x * loose * (1. - .93 * l.y) * mix(Z[zi], Z[zi + 1], dz - float(zi)); P += N * o * amp;
    vec2 heartP = heart.xy; P = heartP + (P - heartP) * heart.z;
    float head = l.x * 1.3 - .3 * h(n + 2.2), a = w.z * (1. - smoothstep(head - .14, head + .001, s)) * smoothstep(0., .07, s) * smoothstep(1., .95, s);
    // those far from the middle are fainter, as they are in the sum
    a *= mix(exp(-o * o * .55), 1., .25 + .5 * l.y);
    float run = fract(sec * (.028 + .03 * h(n + 5.)) + h(n + 9.)), bead = exp(-pow((s - run * 1.3 + .15) * 11., 2.));      // something is always on its way
    a *= 1. + 1.1 * bead * (1. - l.y);
    a = mix(a, min(1., a * 2.6 + .10), l.y) * mix(1., .16, l.z) * dense * heart.w;
    if (turned > 0.) a *= mix(1., smoothstep(now - .35, now + .05, mix(q.x, q.y, s)) , turned);
    vec3 ink = mix(inks[int(w.w) / 4], inks[int(w.w) % 4], smoothstep(.25, .8, s));
    float wide = w.y * mix(1., 1.35, l.y) * dpr; half_ = wide * .5; across = side * (half_ + 1.);
    vec2 px = P * dpr + N * across; gl_Position = vec4(px.x / page.x * 2. - 1., 1. - px.y / page.y * 2., 0., 1.);
    col = vec4(ink, a);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec4 col; in float across; in float half_; out vec4 o;
  void main() { float a = col.a * clamp(half_ + .5 - abs(across), 0., 1.) * min(1., half_ * 2.); o = vec4(col.rgb * a, a); }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let P, at, buf, vao, count = 0;
  function start() {
    P = gl.createProgram(); gl.attachShader(P, make(gl.VERTEX_SHADER, VS)); gl.attachShader(P, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
    at = new Proxy({}, { get: (m, k) => (k in m ? m[k] : (m[k] = gl.getUniformLocation(P, k))) });
    buf = gl.createBuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  try { start(); } catch (e) { console.warn("The threads are not drawn: " + e.message); return null; }
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  let kept = null; canvas.addEventListener("webglcontextrestored", () => { start(); if (kept) lay(kept); });
  // a strand is { a, b, c, d, qa, qb, link, amp, width, shade, inks: [from, to], sa, sb }, in the units of the frames
  function lay(list) {
    kept = list; const F = new Float32Array(list.length * 20);
    list.forEach((s, i) => F.set([...s.a, ...s.b, ...s.c, ...s.d, s.qa, s.qb, (i * 0.61803 % 1) * 40 + 1, s.link, s.amp, s.width, s.shade, s.inks[0] * 4 + s.inks[1], ...s.sa, ...s.sb], i * 20));
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW); count = list.length;
  }
  const lv = new Float32Array(MOST * 4);
  return {
    gl,
    // a browser keeps only so many of these, and the front page is opened many times
    stop() { const x = gl.getExtension("WEBGL_lose_context"); kept = null; if (x) x.loseContext(); },
    size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); },
    lay,
    // f: { frames: [{ o, u, v }], links: [[grown, tight, dim]], inks, sec, loose, dpr, turned, now, heart, dense, clip }
    draw(f) {
      if (gl.isContextLost()) return;
      gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!count || f.dense <= 0) return;
      if (f.clip) { const [x, y, w, h] = f.clip.map((v) => Math.round(v * f.dpr)); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, canvas.height - y - h, Math.max(0, w), Math.max(0, h)); }
      gl.useProgram(P); gl.bindVertexArray(vao);
      for (const [k, n] of [["O", "o"], ["U", "u"], ["V", "v"]]) gl.uniform2fv(at[k], f.frames.flatMap((s) => s[n]));
      gl.uniform1fv(at.Z, f.frames.map((s) => s.z)); f.links.forEach((l, i) => lv.set(l, i * 4)); gl.uniform4fv(at.L, lv); gl.uniform3fv(at.inks, f.inks.flat());
      gl.uniform2f(at.page, canvas.width, canvas.height); gl.uniform4f(at.heart, ...f.heart);
      gl.uniform1f(at.sec, f.sec); gl.uniform1f(at.loose, f.loose); gl.uniform1f(at.dpr, f.dpr); gl.uniform1f(at.turned, f.turned); gl.uniform1f(at.now, f.now); gl.uniform1f(at.dense, f.dense);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, count);
    },
  };
}
