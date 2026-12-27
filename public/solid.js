/* Solid things in space, drawn as an engraver would.

   There is one camera, in the units of the page: a thing that is `F` pixels away from it is drawn at its own size, a nearer one larger. A ball
   is cut with lines that go round its own axis and swell where the light does not reach, so it can be turned and still look drawn. Depth is
   kept for every point, so what is behind something is hidden by it.

     solidOf(canvas)   { gl, program, set, ball, clear, size, stop }, or null where there is no WebGL2
     SPACE             turning and looking, for the script and in the same words for a shader */

const SPACE = (() => {
  const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) o.push(a[i * 3] * b[k] + a[i * 3 + 1] * b[k + 3] + a[i * 3 + 2] * b[k + 6]); return o; };
  return {
    // x to the right, y up, z towards the reader. Rows, for `turn`; a shader takes them with transpose = true
    look(yaw, pitch, roll) { const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]; return mul([cr, -sr, 0, sr, cr, 0, 0, 0, 1], mul([1, 0, 0, 0, cp, -sp, 0, sp, cp], [cy, 0, sy, 0, 1, 0, -sy, 0, cy])); },
    turn: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
    unit(v) { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); },
    mul,
    // from space, in pixels round `at`, to the page: x, y, how near, and how much larger that makes it
    seen(at, F, v) { const f = F / Math.max(F * 0.06, F - v[2]); return [at[0] + v[0] * f, at[1] - v[1] * f, v[2], v[2] > F * 0.9 ? 0 : f]; },
    glsl: `
    uniform vec2 page; uniform float dpr, F;
    float far(float z) { return clamp(.5 - z / 12000., 0., 1.); }
    // the same as SPACE.seen
    vec4 seen(vec2 at, vec3 v) { float f = F / max(F * .06, F - v.z); return vec4(at.x + v.x * f, at.y - v.y * f, v.z, v.z > F * .9 ? 0. : f); }
    vec4 onPage(vec2 P, float z) { return vec4(P.x * dpr / page.x * 2. - 1., 1. - P.y * dpr / page.y * 2., far(z) * 2. - 1., 1.); }`,
  };
})();

function solidOf(canvas) {
  "use strict";
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: true, powerPreference: "low-power" });
  if (!gl) return null;
  const BALL = `#version 300 es
    precision highp float;
    ${SPACE.glsl}
    uniform vec3 at; uniform float reach, deep; out vec2 p;
    void main() { p = (vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.) * reach; gl_Position = onPage(at.xy + p * at.z, deep); }`;
  const SKIN = `#version 300 es
    precision highp float; in vec2 p; out vec4 o; uniform vec3 at, ink, paper, warm, hot, stone, cold, light, axis; uniform mat3 turned; uniform vec2 hit; uniform vec4 spots[4]; uniform float dpr, deep, bands, shine, chalk, sec, heat, crust, scars, spin, blow, flash, seed, px, fire, last;
    float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fbm(vec3 x) { return .53 * n(x) + .27 * n(x * 2.03 + 3.1) + .13 * n(x * 4.1 + 7.7) + .07 * n(x * 8.3); }
    // the plates of the first crust: how far a place is from the nearest crack
    float crack(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9., b = 9.; for (int X = -1; X < 2; X++) for (int Y = -1; Y < 2; Y++) for (int Z = -1; Z < 2; Z++) { vec3 g = vec3(X, Y, Z), q = g + .5 + .42 * sin(sec * .12 + 6.28 * vec3(h(i + g), h(i + g + 5.2), h(i + g + 9.7))) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(b) - sqrt(a); }
    void main() {
      // the blow runs round it
      float a = atan(p.y, p.x), struck = atan(-hit.y, hit.x), L = length(p), rim = 1. + blow * (.10 * cos(2. * (a - struck)) + .018 * sin(3. * a + sec * 2.) ) , r = L / rim, e = fwidth(L) * .9;
      float in_ = 1. - smoothstep(1. - e, 1. + e, r);
      float glow = 0.; if (r > 1.) { float cell = a * 34., id = floor(cell), at_ = fract(cell) - .5, w = h(vec3(id, 3., 1.)), near = pow(.5 + .5 * cos(a - struck), 2.2), long_ = .06 + near * (.25 + 1.25 * w * w); glow = flash * step(r, 1. + long_) * smoothstep(.34 * (1. - (r - 1.) / long_), .0, abs(at_ + (w - .5) * .3)) * smoothstep(.02, .10, near); }
      if (in_ + glow < .004) discard;
      vec3 N = vec3(p.x, -p.y, 0.) / rim; N.z = sqrt(max(0., 1. - min(1., r * r))); vec3 up = turned * axis, e1 = normalize(cross(up, vec3(0., 0., 1.)) + vec3(1e-4, 0., 0.)), e3 = cross(e1, up), Q = transpose(turned) * N; Q.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * Q.xz; Q += seed;
      float melt = fbm(Q * 2.1 + vec3(sec * .05, -sec * .035, 0.)), flow = fbm(Q * 2.4 + melt * 1.6 + vec3(0., sec * .045, 0.)), c = crack(Q * 2.7 + .35 * melt), skin = smoothstep(.02, .12, c - mix(.62, -.10, crust)) * smoothstep(0., .12, crust), lum = dot(N, light);
      float across = dot(N, up), belt = bands * (.5 + .5 * sin(across * 15. + 2.2 * (melt - .5) + 1.));
      // ink is laid on where it is dark, and chalk where it is light
      float tone = clamp(mix(.52 - .66 * lum, .24 + .56 * lum, chalk) + .34 * (flow - .5) * heat + .16 * (belt - .5 * bands) - .12 * bands, 0., 1.) + smoothstep(.72, 1., r) * .12;
      tone = mix(tone, .06 + .16 * (flow - .5) + .60 * smoothstep(.62, 1.04, r + .22 * dot(p, vec2(.6, .7))), shine);
      vec3 wash = mix(paper, mix(warm, hot, smoothstep(.42 - .30 * fire, .72 - .1 * fire, flow)), max(heat, .28 * (1. - crust)) * mix(.95, .6, smoothstep(.2, .9, lum))); float seam = 1. - smoothstep(.0, mix(.20, .07, crust), c);
      wash = mix(wash, stone, skin * mix(.95, .8, crust)); wash = mix(wash, warm, last * .42); wash = mix(wash, mix(warm, hot, .6), seam * smoothstep(.1, .4, crust) * mix(1., .3, smoothstep(.9, 1., crust)) * (1. - .8 * scars));
      wash = mix(wash, mix(mix(paper, cold, .20), mix(cold, paper, .42), belt), step(.01, bands)); wash = mix(wash, mix(warm, hot, .22 * smoothstep(.5, .7, flow)), shine);
      // night: the side away from the light takes the ink, except where it is hot enough to give its own
      float night = smoothstep(.12, -.55, lum) * (1. - shine) * (1. - .75 * heat); wash = mix(wash, mix(wash, chalk > .5 ? paper : ink, mix(.30, .62, chalk)), night);
      // craters, one after another
      float pit = 0., ring = 0.; if (scars > 0.) for (int i = 0; i < 16; i++) { float f = float(i); vec3 d = normalize(vec3(h(vec3(f, 1.3, 2.)), h(vec3(f, 4.7, 1.)), h(vec3(f, 9.1, 6.))) - .5); float w = (.10 + .16 * h(vec3(f, 2., 8.))) * smoothstep(f / 17., f / 17. + .06, scars), g = distance(normalize(Q - seed), d) / max(w, .001); if (g < 1.4) { pit = max(pit, (1. - smoothstep(.80, 1., g)) * step(.001, w)); ring = max(ring, 1. - smoothstep(0., .13, abs(g - 1.))); } }
      tone += pit * .26 * (1. - .5 * lum); 
      // where it has been struck it glows, and then it does not
      float hurt = 0.; for (int i = 0; i < 4; i++) if (spots[i].w > .01) { float g = distance(normalize(Q - seed), spots[i].xyz); hurt = max(hurt, spots[i].w * smoothstep(.05 + .24 * spots[i].w, .02, g)); ring = max(ring, .8 * smoothstep(.035, .0, abs(g - .17)) * smoothstep(.02, .3, spots[i].w)); }
      wash = mix(wash, mix(hot, warm, hurt), min(1., hurt * 1.4)); tone *= 1. - .8 * hurt;
      // the lines go round it, are pushed about by what is under them, and are thick where it is dark
      float step_ = 3.3 * px / at.z, lat = asin(clamp(across, -1., 1.)) + (flow - .5) * mix(.10, .42, heat) + pit * .05, v = lat / step_, fw = fwidth(v), ln = abs(fract(v) - .5) * 2.; float th = clamp((tone * 1.05 - .16) * mix(.62, 1., smoothstep(6., 34., at.z / px)), 0., .94), cut = smoothstep(th + fw, th - fw, ln) * step(.02, th) * smoothstep(1.1, .5, fw);
      float mer = atan(dot(N, e1), dot(N, e3) + .25) / step_ * .8 + flow, fm = fwidth(mer), lm = abs(fract(mer) - .5) * 2., tm = clamp((tone - .72) * 1.5, 0., .7); cut = max(cut, smoothstep(tm + fm, tm - fm, lm) * step(.01, tm) * smoothstep(1.1, .4, fm));
      cut = max(cut, max(ring * .75, seam * skin * .5 * smoothstep(.85, 1., crust)));
      float edge = smoothstep(1. - 1.7 * px / at.z - e, 1. - 1.7 * px / at.z + e * .5, r); vec3 k = mix(wash, mix(ink, hot * .45, heat * (1. - smoothstep(0., .6, tone)) * .4), max(cut * .92, edge)); k = mix(k, paper, flash * .75 * smoothstep(1.7, .2, distance(p, vec2(hit.x, -hit.y))));
      gl_FragDepth = in_ > .5 ? clamp(.5 - (deep + N.z * at.z) / 12000., 0., 1.) : 1.;
      o = vec4(k, 1.) * in_ + vec4(mix(ink, hot, .35), 1.) * glow * .8 * (1. - in_);
    }`;
  let B, none;
  const shader = (type, text) => { const x = gl.createShader(type); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
  function program(v, f) { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: (k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))) }; }
  // numbers, colours and places by their length, and a turning by its nine
  function set(P, o) { gl.useProgram(P.p); for (const k in o) { const v = o[k], u = P.u(k); if (typeof v === "number") gl.uniform1f(u, v); else if (v.length === 9) gl.uniformMatrix3fv(u, true, v); else gl["uniform" + v.length + "fv"](u, v); } }
  function start() { B = program(BALL, SKIN); none = gl.createVertexArray(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); }
  try { start(); } catch (e) { console.warn("Solid things are not drawn: " + e.message); return null; }
  const REST = { reach: 1.06, blow: 0, flash: 0, scars: 0, crust: 0, heat: 0, seed: 0, spin: 0, fire: 0, last: 0, bands: 0, shine: 0, chalk: 0, hit: [0.72, 0.68] }, NONE = new Float32Array(16);
  const solid = {
    gl, program, set, onrestored: null,
    page: (dpr, F) => ({ page: [canvas.width, canvas.height], dpr, F }),
    // o: { at: [x, y, r], deep, turned (how it is seen), axis (in space), light (as seen), inks, ... } and any of REST
    ball(o) { if (!(o.at[2] > 0.3)) return; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); const { spots, ...rest } = o; set(B, Object.assign({}, REST, rest)); gl.uniform4fv(B.u("spots"), spots || NONE); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(false); },
    clear() { if (gl.isContextLost()) return; gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    size(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); },
    // a browser keeps only so many of these, and the front page is opened many times
    stop() { const x = gl.getExtension("WEBGL_lose_context"); solid.onrestored = null; if (x) x.loseContext(); },
  };
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { start(); if (solid.onrestored) solid.onrestored(); });
  return solid;
}
