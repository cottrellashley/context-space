// What fills the page: the face of the star, the inside of the eye, and the cells at the back of it.
// Everything is engraved: a tone is the width of a line. Ink stands for light on both surfaces.

const VERTEX = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uSize, uCentre;
uniform float uPx, uT;
uniform vec4 uStar;      // radius, how much colour, how present, wildness
uniform vec3 uInk, uPaper, uWarm;
uniform vec3 uEye;       // radius of the pupil, how present, light
uniform vec4 uCells;     // size of a cell, how present, how much of the middle one is cleared, murmur
uniform vec3 uHit[10];   // where light lands, and how strong it is

float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.03 + 7.1) * .28 + noise(p * 4.1 + 3.7) * .17; }
float lines(float h, float tone) {
  float w = max(fwidth(h), 1e-5);
  float cut = clamp((tone * .5 - abs(fract(h) - .5)) / w + .5, 0., 1.);
  return mix(cut, tone, smoothstep(.35, .8, w));
}

void main() {
  vec2 p = (vec2(gl_FragCoord.x, uSize.y * uPx - gl_FragCoord.y) / uPx) - uCentre;
  float r = length(p), ang = atan(p.y, p.x);
  vec3 col = uPaper;

  if (uStar.z > 0. && uStar.x > 1.) {
    float R = uStar.x, q = r / R;
    if (q < 1.9) {
      float z = sqrt(max(0., 1. - q * q));
      vec3 n = vec3(p / R, z);
      float c = cos(uT * .02), s = sin(uT * .02);
      vec3 m = vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x);
      float big = fbm(m * 2.1 + vec3(0., uT * .035, uT * .02));
      float small = noise(m * 9. + vec3(uT * .08, 0., big * 4.));
      float K = clamp(R / 7., 3., 60.);
      float h = (asin(clamp(n.y, -1., 1.)) + (big - .5) * .85 + (small - .5) * .07) * K;
      float tone = (.16 + .84 * smoothstep(.30, .66, big + small * .1)) * (.3 + .7 * pow(z, .55));
      float disc = clamp((R - r) * uPx * .7 + .5, 0., 1.);
      float cov = lines(h, clamp(tone, .1, .93));
      cov = max(cov, smoothstep(2.2, .6, abs(R - r)) * .9);
      vec3 base = mix(uPaper, mix(uPaper, uWarm, .30 + .55 * tone), uStar.y);
      vec3 pen = mix(uInk, mix(uInk, uWarm, .55), uStar.y);
      vec3 face = mix(base, pen, cov * mix(1., .8, uStar.y));
      // what the star throws off
      float a = noise(vec3(cos(ang) * 5., sin(ang) * 5., uT * .07 - q * 1.2)) ;
      float reach = .10 + .75 * a * a * uStar.w;
      float ray = lines(ang * floor(clamp(R * .55, 24., 170.)) / 6.28318 + (a - .5) * 2.2 * (q - 1.), clamp(.52 * (1. - (q - 1.) / reach), 0., .6));
      vec3 out_ = mix(col, mix(uInk, uWarm, uStar.y), ray * step(1., q) * smoothstep(1.0, 1.03, q) * .8);
      col = mix(col, mix(out_, face, disc), uStar.z);
    }
  }

  if (uEye.y > 0. && r > uEye.x - 1.) {
    float P = uEye.x, I = P * 1.72 + 6.;
    vec3 wall = uPaper; float cov;
    if (r < I) {
      float k = (r - P) / (I - P);
      float w1 = noise(vec3(cos(ang) * 9., sin(ang) * 9., k * 2.)), w2 = noise(vec3(cos(ang) * 30., sin(ang) * 30., k * 5.));
      float N = floor(clamp(I * .9, 60., 260.));
      float tone = mix(.62, .16, smoothstep(0., .5, k)) + .35 * smoothstep(.35, .0, abs(k - .42)) * w1 + .25 * w2 * k;
      cov = lines(ang * N / 6.28318 + (w1 - .5) * 3. * k + (w2 - .5) * .8, clamp(tone, .05, .8));
      cov = max(cov, smoothstep(2., .6, abs(r - P - 1.)));
      cov *= smoothstep(1., .93, k) * .85 + .15;
    } else {
      float d = (r - I) / max(uSize.x, uSize.y);
      float w = noise(vec3(p * .006, 3.)) - .5;
      float ring = lines(pow(r, .8) * .42 + w * 5., clamp(.32 * exp(-d * 5.), .05, .5));
      cov = ring * .55 * smoothstep(0., 14., r - I) + smoothstep(3., .5, abs(r - I)) * .5;
    }
    float inside = clamp((r - P) * uPx + .5, 0., 1.);
    col = mix(col, mix(wall, uInk, cov * uEye.z), inside * uEye.y);
  }

  if (uCells.y > 0.) {
    vec2 q = p / uCells.x; q = vec2(q.x - q.y / 1.7320508, q.y * 1.1547005);
    vec2 g = floor(q); float d1 = 1e9, d2 = 1e9; vec2 id = vec2(0.), at = vec2(0.);
    for (int i = -1; i < 3; i++) for (int j = -1; j < 3; j++) {
      vec2 c = g + vec2(i, j), jit = (hash2(c + 41.) - .5) * .34;
      if (abs(c.x) + abs(c.y) < .5) jit = vec2(0.);
      vec2 w = c + jit; w = vec2(w.x + w.y * .5, w.y * .8660254);
      float d = distance(w, p / uCells.x);
      if (d < d1) { d2 = d1; d1 = d; id = c; at = w; } else if (d < d2) d2 = d;
    }
    float kind = hash(vec3(id, 5.)), mid = step(abs(id.x) + abs(id.y), .5);
    if (mid > .5) kind = .3;
    float lit = 0.;
    for (int i = 0; i < 10; i++) { vec2 v = at - uHit[i].xy / uCells.x; lit += uHit[i].z * exp(-dot(v, v) * 1.1); }
    lit += uCells.w * step(.985, hash(vec3(id, floor(uT * 3. + kind * 7.)))) * .3;
    lit = min(lit, 1.);
    // three kinds of cone, told apart by the way the lines run, as engravers did for colours
    vec2 v = p - at * uCells.x;
    float h = kind < .60 ? v.x : kind < .92 ? (v.x + v.y) * .7071 : v.y;
    float edge = (d2 - d1) * .5 * uCells.x;
    float body = smoothstep(1.5, 3., edge);
    float cov = lines(h / 5.2 + .5, .09 + .8 * lit) * body * (1. - mid * uCells.z);
    cov = max(cov, smoothstep(2.1, .9, edge) * (.34 + .5 * lit));
    float fall = mix(1., .35, smoothstep(.2, .75, r / max(uSize.x, uSize.y)));
    col = mix(col, mix(uPaper, uInk, cov * fall), uCells.y);
  }
  o = vec4(col, 1.);
}`;

export function makeDeep(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const compile = (type, text) => {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let at;
  const build = () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    at = {}; for (const n of ["uSize", "uCentre", "uPx", "uT", "uStar", "uInk", "uPaper", "uWarm", "uEye", "uCells", "uHit"]) at[n] = gl.getUniformLocation(prog, n);
  };
  build();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", build);
  const hits = new Float32Array(30);
  return {
    size(w, h, px) { canvas.width = Math.round(w * px); canvas.height = Math.round(h * px); },
    draw(s) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.uSize, s.w, canvas.height / s.px); gl.uniform2f(at.uCentre, s.cx, s.cy);
      gl.uniform1f(at.uPx, s.px); gl.uniform1f(at.uT, s.t);
      gl.uniform4fv(at.uStar, s.star); gl.uniform3fv(at.uEye, s.eye); gl.uniform4fv(at.uCells, s.cells);
      gl.uniform3fv(at.uInk, s.ink); gl.uniform3fv(at.uPaper, s.paper); gl.uniform3fv(at.uWarm, s.warm);
      hits.fill(0); s.hits.forEach((h, i) => { if (i < 10) hits.set(h, i * 3); });
      gl.uniform3fv(at.uHit, hits);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
