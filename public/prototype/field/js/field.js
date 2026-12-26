// The field: one drawing behind everything, made of lines that never end. A line is where a smooth function of the page passes a whole
// number, so lines cannot cross, break or jump, whatever happens to the things they pass.
//
//   shape   worked out at the corners of a fine mesh (vertex shader): the lines waver, and part around every thing
//   ink     worked out at every pixel (fragment shader): how far to the nearest line, and how heavy that line is just here
//
// Everything is in CSS pixels with y down. Nothing is remembered between frames.

export const WAVES = 20, ROOM = 60, CHARGES = 16, HUMPS = 8;
const TAU = Math.PI * 2;

const VERT = `#version 300 es
precision highp float;
in vec2 at;
uniform vec2 uSize; uniform vec4 uBase;                 // base: how psi and phi climb across the page
uniform vec4 uWave[${WAVES}];                              // kx, ky, phase, height
uniform vec4 uThing[${ROOM}]; uniform int uThings;      // x, y, half width, half height
uniform vec4 uCalm;                                     // where it is still, where it is restless, and how much of each
uniform vec4 uString; uniform float uHump[${HUMPS}]; uniform int uPlucked;
out vec2 vFlow; out vec2 vStray;
float restless(vec2 p){ float h = clamp((uCalm.x - p.y) / (uCalm.x - uCalm.y), -0.25, 1.15); return mix(uCalm.z, uCalm.w, smoothstep(-0.12, 1.1, h)); }
void main(){
  vec2 p = at * uSize, mid = uSize * 0.5, d = p - mid; float low = restless(p);
  vec2 w = vec2(0.0);
  for (int i = 0; i < ${WAVES}; i++){ vec4 k = uWave[i]; if (k.w == 0.0) continue; float a = dot(k.xy, d) + k.z; w += k.w * vec2(sin(a), cos(a)); }
  w *= vec2(low, low * 0.6);
  // things make room. Where two stand close their shares are held to one, so that the lines go round both and never curl
  vec2 push = vec2(0.0); float sum = 0.0;
  for (int i = 0; i < uThings; i++){ vec4 s = uThing[i]; vec2 e = p - s.xy, n = e / s.zw; float q = dot(n, n); if (q > 60.0) continue; float h = pow(1.0 + q, -1.4) * smoothstep(60.0, 25.0, q); push += e * h; sum += h; }
  push /= pow(1.0 + pow(sum, 5.0), 0.2);
  if (uPlucked == 1){ vec2 a = uString.xy, b = uString.zw, t = b - a; float L = length(t); t /= L; vec2 e = p - a; float u = clamp(dot(e, t) / L, 0.0, 1.0), off = abs(t.x * e.y - t.y * e.x), past = max(0.0, max(-dot(e, t), dot(e, t) - L)), y = 0.0;
    for (int i = 0; i < ${HUMPS}; i++) y += uHump[i] * sin(float(i + 1) * 3.14159265 * u); push += vec2(-t.y, t.x) * y * exp(-off / (L * 0.16) - past / (L * 0.1)); }
  vStray = -push; vFlow = w;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uSize; uniform float uDpr, uSec, uRun, uFr, uGap, uHeavy, uDark;
uniform vec4 uBase; uniform vec2 uFrom;                 // psi and phi at the middle of the page
uniform vec4 uPole;                                     // where every line comes from, as time runs out: x, y, lines, how much
uniform vec4 uMaths; uniform float uMathsOn;
uniform vec3 cPaper, cInk, cLine, cMaths, cMathsWash, cHi, cSea, cLand, cBare, cWarm, cMatter;
uniform vec4 uCharge[${CHARGES}]; uniform int uCharges; uniform vec3 uReach;
uniform vec4 uEarth, uTurn, uState, uState2; uniform sampler2D tEarth;
in vec2 vFlow; in vec2 vStray; out vec4 ink;
const float TAU = 6.28318530718;

// how much ink the nearest line leaves at a place where the count is v, with g pixels to a line; w is half its width in pixels.
// Lines that would crowd each other leave out every other one, and then every other one again
float lines(float v, float g, float nominal, float w, float least){
  float i = floor(v + 0.5), d = abs(v - i) * g, s = min(g, nominal), on = 0.0, k = 1.0;
  for (int j = 0; j < 6; j++){ if (mod(abs(i) + 0.25, k) < 0.5) on = max(on, smoothstep(least * 0.75, least * 1.5, s * k)); k *= 2.0; }
  return on * (1.0 - smoothstep(w - 0.5 / uDpr, w + 0.6 / uDpr, d));
}
float swell(vec2 c){ return sin(TAU * (3.0 * c.x + 5.0 * c.y) / 64.0 - uRun) * sin(TAU * (5.0 * c.x - 7.0 * c.y) / 64.0 - uRun * 0.62) + 0.45 * sin(TAU * (c.x * 2.0 - c.y * 9.0) / 64.0 - uRun * 1.7); }
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cloud(vec3 p){ return noise(p) * 0.53 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.14 + noise(p * 8.3) * 0.06; }

// the globe is engraved with the lines that reach it: they go on across it, spread by its roundness, and grow heavy where it is dark
vec4 globe(vec2 p, vec2 count, vec4 under){
  vec2 q = (p - uEarth.xy) / uEarth.z; float r = length(q), R = uEarth.z, px = 1.0 / R;
  if (r > 1.6) return under;
  float air = uState2.x * (1.0 - smoothstep(0.0, 0.16, r - 1.0)) * step(1.0, r);
  under.rgb = mix(under.rgb, mix(cPaper, cSea, 0.9), air * 0.75);
  float inside = 1.0 - smoothstep(1.0 - px * 0.7, 1.0 + px * 0.7, r); if (inside <= 0.0) return under;
  float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(q.x, -q.y, z);
  float cb = cos(uTurn.y), sb = sin(uTurn.y); vec3 m = vec3(n.x, n.y * cb + n.z * sb, n.z * cb - n.y * sb);
  float lon = atan(m.x, m.z) + uTurn.x, lat = asin(clamp(m.y, -1.0, 1.0));
  vec3 g = vec3(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat));
  vec2 uv = vec2(fract(lon / TAU + 0.5), 0.5 - lat / 3.14159265); vec4 map = textureLod(tEarth, uv, 0.0);
  float fray = (cloud(g * 9.0) - 0.5) * uState2.y, was = map.g + fray * 0.16;
  float shore = (mix(map.r, was, uState.y) - 0.5) - uState.z;                        // over nought is land
  float land = smoothstep(-0.02, 0.02, shore) * (1.0 - uState.x);
  float sun = dot(n, normalize(vec3(-0.55, 0.52, 0.66))), lit = smoothstep(-0.35, 0.85, sun);
  float ice = smoothstep(-0.02, 0.03, abs(lat) - (1.18 - uState.w * 1.25) + (cloud(g * 6.0) - 0.5) * 0.35) * (1.0 - uState.x) * step(0.001, uState2.x);
  float sky = smoothstep(0.52, 0.70, cloud(vec3(g.x * 2.4 + uSec * 0.012, g.y * 5.2, g.z * 2.4) + cloud(g * 3.0) * 1.3)) * uState2.x;
  float hot = uState.x, crust = cloud(g * 3.2 + vec3(0.0, uSec * 0.02, 0.0)), crack = 1.0 - smoothstep(0.0, 0.11, abs(crust - 0.5) - hot * 0.012);
  float dry = smoothstep(0.30, 0.0, abs(abs(lat) - 0.42)) * smoothstep(0.35, 0.75, map.b + 0.15);
  vec3 wash = mix(cSea, mix(cBare, mix(cLand, cBare, dry), uState2.z), land); wash = mix(wash, cPaper, max(ice, sky) * 0.92);
  wash = mix(wash, mix(cMatter, cWarm, crack), hot);
  wash = mix(wash, wash * mix(0.86, 0.62, uDark), (1.0 - lit) * 0.6);
  // tone, as an engraver has it: how much of each gap the line fills
  float tone = 0.10 + 0.62 * pow(1.0 - lit, 1.5) + land * (0.10 + 0.16 * map.b) - max(ice, sky) * 0.14 + hot * (0.34 * (1.0 - crack) - 0.05);
  tone = clamp(tone, 0.035, 0.86);
  // the count of lines on the ball: the same as on the page at its edge
  float bow = r < 1e-3 ? 0.63662 : asin(min(r, 1.0)) * 0.63662 / r; vec2 fromMid = (p - uEarth.xy) * bow;
  float want = clamp(R * 0.030, 2.3, 5.2), step2 = exp2(floor(log2(uGap / want) + 0.5)), gap = uGap / step2;
  float v = (uTurn.w + dot(fromMid, uBase.xy)) * step2 + (land * 0.42 + map.b * land * 0.5) * smoothstep(40.0, 120.0, R);
  float gp = min(1.0 / max(length(vec2(dFdx(v), dFdy(v))) * uDpr, 1e-4), gap * 1.6), d = abs(v - floor(v + 0.5)) * gp, w = 0.5 * gp * tone;
  float l = 1.0 - smoothstep(w - 0.5 / uDpr, w + 0.55 / uDpr, d);
  float e = fwidth(shore) + 1e-5, coast = (1.0 - smoothstep(0.6 * e * uDpr, 1.5 * e * uDpr, abs(shore))) * (1.0 - hot) * smoothstep(14.0, 40.0, R) * (1.0 - ice * 0.6) * (1.0 - sky * 0.5);
  float rim = 1.0 - smoothstep(0.6 * px, 1.7 * px, abs(r - 1.0 + px));
  vec3 c = mix(wash, cInk, max(max(l * mix(0.92, 0.8, uDark), coast), rim));
  float town = smoothstep(0.70, 0.80, noise(g * 46.0)) * smoothstep(0.52, 0.66, noise(g * 7.0 + 2.0)) * land * smoothstep(0.25, -0.12, sun) * uState2.w;
  c = mix(c, cHi, town); c = mix(c, cWarm, hot * crack * (1.0 - l * 0.5) * 0.7);
  return vec4(mix(under.rgb, c, inside * uEarth.w), 1.0);
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr, d = p - uSize * 0.5, s = d + vStray;
  // the page as it was: the count climbs evenly. As it began: every line comes from one point
  vec2 even = vec2(dot(s, uBase.xy), dot(s, uBase.zw)); vec2 count = uFrom + even + vFlow; float gap = uGap;
  vec2 slope = uBase.xy;
  if (uPole.w > 0.0){ vec2 e = p + vStray - uPole.xy; float r = length(e) + 1e-3, a = atan(e.y, e.x) / TAU;
    vec2 round = vec2(a, 0.0) * uPole.z + vec2(0.0, log(r) * uPole.z / TAU); count = round + uFrom + vFlow * smoothstep(0.0, uGap * 14.0, r); slope = vec2(-e.y, e.x) / (r * r) * uPole.z / TAU; }
  vec2 gx = dFdx(vStray), gy = dFdy(vStray); vec2 wx = vec2(dFdx(vFlow.x), dFdy(vFlow.x)) * uDpr;
  vec2 grad = vec2(slope.x + dot(slope, gx) * uDpr, slope.y - dot(slope, gy) * uDpr) + vec2(wx.x, -wx.y);
  float g = 1.0 / max(length(grad), 1e-4);
  float edge = uMaths.y + 2.2 * sin(p.x * 0.021 + uSec * 0.3) + 1.6 * sin(p.x * 0.0093 - uSec * 0.21);
  float inM = smoothstep(-0.6, 0.6, p.y - edge) * smoothstep(-0.6, 0.6, p.x - uMaths.x) * smoothstep(-0.6, 0.6, uMaths.z - p.x) * smoothstep(-0.6, 0.6, uMaths.w - p.y) * uMathsOn;
  vec3 c = mix(cPaper, cMathsWash, inM);
  float life = mix(swell(count), swell(count * 2.0), uFr);
  float w = max(0.26, 0.40 + 0.24 * life) * uHeavy;
  float a = lines(count.x * 2.0, g * 0.5, uGap * 0.5, w, 5.0 );
  float hush = uCharges > 0 ? 1.0 - 0.62 * uReach.y : 1.0;
  c = mix(c, mix(cLine, cMaths, inM * 0.62), a * (0.55 + 0.45 * smoothstep(-0.7, 1.0, life)) * hush * (1.0 - inM * 0.35));
  if (inM > 0.0){ float gy2 = 1.0 / max(length(vec2(dFdx(count.y), dFdy(count.y))) * uDpr, 1e-4); float b = lines(count.y * 2.0, gy2 * 0.5, uGap * 0.5, 0.30 * uHeavy, 5.0); c = mix(c, cMaths, b * inM * 0.34 * hush); 
    float rim = 1.0 - smoothstep(0.5, 1.4, abs(p.y - edge)); c = mix(c, cMaths, rim * step(uMaths.x, p.x) * step(p.x, uMaths.z) * uMathsOn); 
    vec2 side = min(abs(p - uMaths.xw), abs(p - uMaths.zw)); c = mix(c, cMaths, inM * (1.0 - smoothstep(0.4, 1.3, min(side.x, side.y)))); }
  // what is tied to what: lines leave the thing that was chosen and end on the things it has to do with
  if (uCharges > 0){ float v = 0.0; vec2 e = vec2(0.0); float clear = 1.0;
    for (int i = 0; i < uCharges; i++){ vec4 q = uCharge[i]; vec2 b = p - q.xy; float r2 = dot(b, b) + 1e-3; v += q.z * atan(b.y, b.x); e += q.z * vec2(-b.y, b.x) / r2; clear *= smoothstep(q.w * 0.92, q.w * 1.12, sqrt(r2)); }
    v /= TAU; float gg = TAU / max(length(e), 1e-5), dd = abs(v - floor(v + 0.5)) * gg, from = length(p - uCharge[0].xy);
    float on = smoothstep(uReach.x, uReach.x - 60.0, from) * uReach.y * (1.0 - smoothstep(uReach.z * 0.5, uReach.z, gg)) * clear * smoothstep(2.0, 4.5, gg);
    float hi = 1.0 - smoothstep(mix(1.7, 0.9, uDark), mix(2.6, 1.5, uDark), dd), run = 0.5 + 0.5 * sin(from * 0.035 - uSec * 2.6);
    c = mix(c, cHi, hi * on * (0.62 + 0.38 * run)); c = mix(c, mix(cInk, cHi, uDark), (1.0 - smoothstep(0.35 - 0.3 / uDpr, 0.45 + 0.6 / uDpr, dd)) * on * 0.9); }
  ink = vec4(c, 1.0);
  if (uEarth.w > 0.0) ink = globe(p, count, ink);
}`;

export function makeField(canvas, picture) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let P, U, mesh = { n: 0 }, size = [1, 1, 1], tex;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  function build() {
    P = gl.createProgram(); gl.attachShader(P, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(P, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(P));
    gl.useProgram(P); U = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(P, k))) });
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    mesh = { n: 0 };
  }
  function weave(w, h) {
    const cell = w < 700 ? 6 : 9, nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), v = new Float32Array((nx + 1) * (ny + 1) * 2), ix = new Uint32Array(nx * ny * 6); let o = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { v[o++] = i / nx; v[o++] = j / ny; } o = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if ((i + j) % 2) ix.set([a, b, c, b, d, c], o); else ix.set([a, b, d, a, d, c], o); o += 6; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(P, "at"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); mesh = { n: ix.length, w, h };
  }
  build();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", build);

  const waves = new Float32Array(WAVES * 4), things = new Float32Array(ROOM * 4), charge = new Float32Array(CHARGES * 4);
  return {
    gl,
    size(w, h, dpr) { size = [w, h, dpr]; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
    draw(f) {
      const [w, h, dpr] = size; if (gl.isContextLost()) return; if (mesh.w !== w || mesh.h !== h) weave(w, h);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const one = (n, v) => gl.uniform1f(U[n], v), two = (n, a, b) => gl.uniform2f(U[n], a, b), four = (n, v) => gl.uniform4f(U[n], v[0], v[1], v[2], v[3]);
      two("uSize", w, h); one("uDpr", dpr); one("uSec", f.sec % 5000); one("uRun", f.run % (TAU * 500)); one("uHeavy", f.heavy); one("uDark", f.dark ? 1 : 0);
      // the page is ruled at home, and ruled again twice as fine each time it is twice as large
      const cam = f.cam, k = cam.s / cam.home, L = Math.log2(k), oct = Math.floor(L), up = Math.pow(2, oct), S = f.gap, gap = S * k / up, dir = f.angle, nx = -Math.sin(dir), ny = Math.cos(dir);
      const wrap = (v) => v - Math.floor(v / 64) * 64, wx = cam.x * cam.home, wy = cam.y * cam.home;      // the middle of the page, in pixels as they are at home
      four("uBase", [nx / gap, ny / gap, ny / gap, -nx / gap]); one("uGap", gap); one("uFr", L - oct);
      let from = [(wx * nx + wy * ny) / S * up, (wx * ny - wy * nx) / S * up]; 
      waves.fill(0); 
      for (let i = 0, o = 0; i < WAVES / 2 && i <= oct + 2; i++) for (let j = 0; j < 2; j++, o++) {
        const len = [430, 250][j] / Math.pow(2, i), a = dir + [1.15, -0.72][j] + i * 0.9, kx = Math.cos(a) * TAU / len, ky = Math.sin(a) * TAU / len, tall = [1.5, 0.62][j] * S / 11 * Math.pow(0.42, i) * up * Math.min(1, Math.max(0, L + 2.5 - i)), ph = (wx * kx + wy * ky + f.sec * (0.10 + 0.05 * j) * (1 + i * 0.4) * (j ? -1 : 1) + i * 2.1 + j) % TAU;
        waves.set([kx / k, ky / k, ph, tall], o * 4); }
      if (f.pole) { const [x, y, N] = f.pole, ex = f.pole[3] - x, ey = f.pole[4] - y, n = N * up; from = [from[0] + ((f.pole[3] - w / 2) * nx + (f.pole[4] - h / 2) * ny) / gap - Math.atan2(ey, ex) / TAU * n, from[1] + ((f.pole[3] - w / 2) * ny - (f.pole[4] - h / 2) * nx) / gap - Math.log(Math.hypot(ex, ey) + 1e-3) * n / TAU]; }
      two("uFrom", wrap(from[0]), wrap(from[1])); gl.uniform4fv(U.uWave, waves); four("uCalm", f.calm);
      four("uPole", f.pole ? [f.pole[0], f.pole[1], f.pole[2] * up, 1] : [0, 0, 0, 0]);
      const n = Math.min(ROOM, f.things.length); for (let i = 0; i < n; i++) things.set(f.things[i], i * 4); gl.uniform4fv(U.uThing, things); gl.uniform1i(U.uThings, n);
      four("uMaths", f.maths); one("uMathsOn", f.mathsOn);
      const q = f.tie, m = q && q.reach[1] > 0.004 ? Math.min(CHARGES, q.charges.length) : 0; for (let i = 0; i < m; i++) charge.set(q.charges[i], i * 4); if (m) { gl.uniform4fv(U.uCharge, charge); gl.uniform3f(U.uReach, ...q.reach); } gl.uniform1i(U.uCharges, m);
      gl.uniform1i(U.uPlucked, f.string ? 1 : 0); if (f.string) { four("uString", f.string.ends); gl.uniform1fv(U.uHump, f.string.humps); }
      const E = f.earth; if (E) { four("uEarth", [E.x, E.y, E.r, E.g]); four("uTurn", [E.turn, 0.36, 0, wrap(from[0]) + (E.x - w / 2) * nx / gap + (E.y - h / 2) * ny / gap]); four("uState", E.state); four("uState2", E.state2); } else four("uEarth", [0, 0, 1, 0]);
      for (const c in f.inks) gl.uniform3fv(U[c], f.inks[c]);
      gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
    },
  };
}
