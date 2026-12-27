/** The sheet of ground under the picture: near rows are close together and narrow, far rows wide apart and broad. */
const LIE = `
uniform vec3 eye; uniform vec2 page; uniform float tall, focal, dark; uniform vec2 pitch;
vec2 lie(vec2 uv) {
  float v = uv.y;
  float d = mix(-0.62 * max(1.0, page.y / page.x), 3.4, v * v * 0.75 + v * 0.25);
  float w = (focal + d * pitch.y) / focal;
  return vec2((uv.x - 0.5) * 1.24 * w, d);
}`;

export const SHEET = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The height of the ground, its slope and its colour. Below nought is the sea. */
export const FLOOR = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv;
uniform sampler2D hills; uniform int count;
layout(location = 0) out vec4 ground;
layout(location = 1) out vec4 tint;
${LIE}
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334677u, 3812015801u);
  return float((q.x ^ q.y) * 1597334677u) / 4294967295.0;
}
vec3 noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  float k1 = b - a, k2 = c - a, k3 = a - b - c + d;
  return vec3(-1.0 + 2.0 * (a + k1 * u.x + k2 * u.y + k3 * u.x * u.y), 2.0 * du * vec2(k1 + k3 * u.y, k2 + k3 * u.x));
}
void main() {
  vec2 p = eye.xy + lie(uv) * eye.z * vec2(1.0, -1.0);
  float sum = 0.0, weight = 1e-5; vec2 slope = vec2(0); vec3 colour = vec3(0);
  float broad = 0.0; vec2 lean = vec2(0);
  for (int i = 0; i < count; i++) {
    vec4 h = texelFetch(hills, ivec2(i, 0), 0);
    vec2 d = p - h.xy; float rr = h.z * h.z, q = dot(d, d) / rr;
    if (q > 9.0) continue;
    float s = sqrt(q * 9.0 + 0.02);
    float wide = h.w * exp(-q * 1.1), peak = h.w * exp(-s * 1.7);
    broad += wide; lean += -2.2 * d / rr * wide;
    sum += peak * 0.85; slope += -1.7 * 9.0 / s * d / rr * peak * 0.85;
    float w = wide * wide + peak; weight += w; colour += w * texelFetch(hills, ivec2(i, 1), 0).rgb;
  }
  float base = 1.0 - exp(-broad * 1.15);
  slope += 0.62 * 1.15 * exp(-broad * 1.15) * lean;
  float h = 0.62 * base + sum;
  float rough = 0.0; vec2 rs = vec2(0); float f = 3.2, a = 0.15;
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8), m = mat2(1.0);
  float most = log2(150.0 / eye.z / 3.2);
  for (int k = 0; k < 14; k++) {
    float in_ = clamp(most - float(k), 0.0, 1.0); if (in_ <= 0.0) break;
    vec3 n = noise(m * p * f + float(k) * 17.0);
    rough += in_ * a * n.x; rs += in_ * a * f * (n.yz * m);
    f *= 2.0; a *= 0.5; m = turn * m;
  }
  float on = 0.3 + 1.1 * h;
  ground = vec4(h - 0.17 + rough * on, slope + rs * on + 1.1 * rough * slope, 0.0);
  tint = vec4(colour / weight, 1.0);
}`;

export const LAND = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D ground; uniform ivec2 grid;
out vec2 uv; out float far;
${LIE}
void main() {
  uv = vec2(gl_VertexID % (grid.x + 1), gl_VertexID / (grid.x + 1)) / vec2(grid);
  vec2 g = lie(uv);
  float z = max(0.0, texture(ground, uv).x) * tall / eye.z;
  far = focal + g.y * pitch.y - z * pitch.x;
  float up = g.y * pitch.x + z * pitch.y;
  float s = 2.0 * focal;
  gl_Position = vec4(g.x * s, up * s * page.x / page.y - 0.08 * far, far * 0.9 - 0.1, far);
}`;

/** An engraved chart: height lines and a low light on the land, and the lines of the shore repeated out into the sea. */
export const SKIN = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; in float far;
uniform sampler2D ground, tints; uniform vec3 paper, ink, sea;
${LIE}
out vec4 colour;
float line(float v, float width) {
  float w = max(fwidth(v), 1e-5);
  return (1.0 - smoothstep(width - 0.5, width + 0.5, abs(fract(v - 0.5) - 0.5) / w)) * (1.0 - smoothstep(0.25, 0.6, w));
}
void main() {
  vec4 g = texture(ground, uv); float h = g.x;
  vec3 tint = texture(tints, uv).rgb;
  vec3 n = normalize(vec3(-g.y * tall, g.z * tall, 1.0));
  float light = dot(n, normalize(vec3(-0.55, 0.6, 0.62))) / 0.62;
  float w = max(fwidth(h), 1e-5);
  float land = smoothstep(-w, w, h);
  float gap = log2(clamp(eye.z, 0.02, 3.0) / 1.1) * 0.8;
  float whole = floor(gap), part = gap - whole, step0 = 0.04 * exp2(whole);
  float thin = line(h / step0, 0.45) * (1.0 - part) ;
  float mid = line(h / (step0 * 2.0), 0.45);
  float bold = line(h / (step0 * 8.0), 0.85);
  vec3 top = mix(paper, tint, dark > 0.5 ? 0.9 : 0.85);
  top = mix(top, paper, smoothstep(0.5, 1.2, h) * 0.75);
  top *= dark > 0.5 ? mix(0.55, 1.35, clamp(light * 0.6, 0.0, 1.0)) : mix(0.6, 1.03, clamp(light * 0.95, 0.0, 1.0));
  top = mix(top, ink, max(max(thin * 0.2, mid * 0.26), bold * 0.42));
  float deep = -h;
  float shore = line(pow(deep / 0.17, 0.62) * 7.0, 0.4) * exp(-deep * 17.0);
  vec3 water = mix(mix(paper, sea, 0.75), mix(paper, sea, 0.3), smoothstep(0.0, 0.16, deep));
  water = mix(water, ink, shore * 0.5);
  colour = vec4(mix(water, top, land), 1.0);
  float coast = 1.0 - smoothstep(0.6, 1.7, abs(h) / w);
  colour.rgb = mix(colour.rgb, ink, coast * 0.85);
  float away = smoothstep(1.35, 2.15, far / focal);
  colour.rgb = mix(colour.rgb, paper, away);
}`;
