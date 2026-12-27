// The renderer, the sun, the air and the look. One light and one air for everything, from the street to orbit, and at the end one pass
// over the whole picture. That is also where the same world is drawn in ink instead.
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, dot, float, Fn, If, max, mix, mrt, normalize, normalView, output, pass, positionWorld, screenCoordinate, screenSize, screenUV, select, smoothstep, uniform, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { EARTH } from './event.js';

const depthFn = wgslFn(`
fn chap(X: f32, h: f32, mu: f32) -> f32 {
  let c = sqrt(X + h); if (mu >= 0.0) { return c / (c * mu + 1.0) * exp(-h); }
  let x0 = sqrt(max(1.0 - mu * mu, 0.0)) * (X + h); return 2.0 * sqrt(x0) * exp(min(X - x0, 40.0)) - c / (1.0 - c * mu) * exp(-h);
}`);
/**
 * The air between the eye and what is seen. First column: the light that it adds; second: how much it lets through; third: how much
 * of the sky is left for the stars. `e` is the eye, in metres from the middle of the view on the sea; `far` how far away the thing is.
 */
const airFn = wgslFn(`
fn air(e: vec3f, d: vec3f, far: f32, sun: vec3f, haze: f32) -> mat3x3<f32> {
  let R = ${EARTH}.0; let top = 80000.0; let q = dot(e, e) + 2.0 * R * e.y; let b = dot(d, e) + d.y * R; let C = q - top * (2.0 * R + top); let D = b * b - C;
  if (D <= 0.0) { return mat3x3<f32>(vec3f(0.0), vec3f(1.0), vec3f(1.0)); }
  let s = sqrt(D); let out = C > 0.0; if (out && b > 0.0) { return mat3x3<f32>(vec3f(0.0), vec3f(1.0), vec3f(1.0)); }
  var t0 = 0.0; if (out) { t0 = C / (-b + s); } var t1 = select(-b + s, -C / (b + s), b > 0.0); t1 = min(t1, far); if (t1 <= t0) { return mat3x3<f32>(vec3f(0.0), vec3f(1.0), vec3f(1.0)); }
  let bR = vec3f(5.8e-6, 13.5e-6, 33.1e-6); let bM = 4.0e-6 * haze; let mu = dot(d, sun); let pR = 0.0597 * (1.0 + mu * mu); let g = 0.76; let pM = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  var tR = 0.0; var tM = 0.0; var L = vec3f(0.0); let N = 14; let long = t1 - t0; let hit = far < 1e11;
  for (var i = 0; i < N; i++) {
    let u = (f32(i) + 0.5) / f32(N); var k = u; var w = 1.0; if (!out) { k = u * u; w = 2.0 * u; } else if (hit) { k = 1.0 - (1.0 - u) * (1.0 - u); w = 2.0 * (1.0 - u); }
    let t = t0 + long * k; let dt = long * w / f32(N); let qt = q + t * t + 2.0 * b * t; let h = max(qt / (sqrt(R * R + qt) + R), 0.0); let up = (e + d * t + vec3f(0.0, R, 0.0)) / (R + h); let m = dot(up, sun);
    let dR = exp(-h / 8000.0) * dt; let dM = exp(-h / 1200.0) * dt; tR += dR * 0.5; tM += dM * 0.5;
    let sR = 8000.0 * chap(R / 8000.0, h / 8000.0, m); let sM = 1200.0 * chap(R / 1200.0, h / 1200.0, m);
    let through = exp(-(bR * tR + vec3f(bM * 1.1 * tM))); let lit = exp(-(bR * sR + vec3f(bM * 1.1 * sM)));
    L += through * ((bR * dR * pR + vec3f(bM * dM * pM)) * lit + (bR * dR + vec3f(bM * dM)) * vec3f(0.030, 0.034, 0.040) * smoothstep(-0.25, 0.35, m)); tR += dR * 0.5; tM += dM * 0.5;
  }
  let T = exp(-(bR * tR + vec3f(bM * 1.1 * tM))); return mat3x3<f32>(L, T, vec3f(T.y));
}`, [depthFn]);
const starsFn = wgslFn(`
fn stars(d: vec3f) -> f32 {
  let a = abs(d); var uv = d.xy / a.z; var f = 0.0; if (a.x > a.y && a.x > a.z) { uv = d.yz / a.x; f = 1.0; } else if (a.y > a.z) { uv = d.xz / a.y; f = 2.0; }
  let q = uv * 190.0; let i = floor(q); let h = fract(sin(dot(vec3f(i, f + sign(d.x + d.y * 2.0 + d.z * 4.0) * 3.0), vec3f(12.9898, 78.233, 37.719))) * 43758.5453); let g = fract(h * 917.31); let c = vec2f(fract(h * 71.7), fract(h * 33.3)) * 0.7 + 0.15;
  return smoothstep(0.978, 1.0, g) * exp(-dot(q - i - c, q - i - c) * 42.0) * (0.35 + 2.2 * pow(fract(h * 131.7), 6.0));
}`);

export async function light({ canvas, size: [W, H], dpr = 1, u, shadows = true, reach = 6000 }) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true, trackTimestamp: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init(); renderer.backend.device?.addEventListener?.('uncapturederror', (e) => console.log('GPU', e.error.message.slice(0, 1200)));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, W / H, 1, 1e8), dir = u.sun.value;
  const sun = new THREE.DirectionalLight('#ffe3bd', 5.2); sun.position.copy(dir).multiplyScalar(12000); sun.castShadow = shadows; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 1; sun.shadow.camera.far = 60000; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5; sun.shadow.camera.layers.set(1);
  let csm = null; if (shadows) { csm = new CSMShadowNode(sun, { cascades: 4, maxFar: reach, mode: 'practical', lightMargin: 1200 }); csm.fade = true; sun.shadow.shadowNode = csm; }
  scene.add(sun);
  // what lies in the shade is lit by the sky, and water and glass show it again
  const heaven = Fn(([d]) => { const h = d.y.max(0), s = d.dot(u.sun).max(0), low = h.oneMinus().pow(5), blue = mix(vec3(0.07, 0.19, 0.47), vec3(0.22, 0.43, 0.72), h.oneMinus().pow(2.4)), pale = mix(vec3(0.56, 0.7, 0.82), vec3(1.15, 0.82, 0.52), s.pow(3).mul(0.8)); return mix(blue, pale, low).add(vec3(1, 0.72, 0.42).mul(s.pow(24).mul(0.35).add(s.pow(420).mul(3)))); });
  const room = new THREE.Scene(), inside = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide })); inside.material.colorNode = vec4(mix(heaven(positionWorld.normalize()), vec3(0.4, 0.36, 0.3), smoothstep(0.02, -0.12, positionWorld.normalize().y)), 1); room.add(inside);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0, 1, 1000).texture; scene.environmentIntensity = 0.85;
  // ---- the pass over the whole picture
  const post = new THREE.RenderPipeline(renderer), p = pass(scene, cam, { samples: 4 }); p.setMRT(mrt({ output, normal: normalView }));
  const c = p.getTextureNode('output'), n = p.getTextureNode('normal'), d = p.getTextureNode('depth'), shade = ao(d, n, cam); shade.resolutionScale = 0.5; shade.radius.value = 14; shade.thickness.value = 12; shade.distanceFallOff.value = 0.6; shade.scale.value = 1.1; shade.samples.value = 12;
  const v = { x: uniform(new THREE.Vector3()), y: uniform(new THREE.Vector3()), z: uniform(new THREE.Vector3()), near: uniform(1), far: uniform(1e8), haze: uniform(0.7), ink: uniform(0), board: uniform(0), shade: uniform(1) };
  const distance = (at) => { const k = d.sample(at).r; return v.near.mul(v.far).div(k.mul(v.far.sub(v.near)).add(v.near)); };
  const look = Fn(() => {
    const at = screenUV, ray = v.z.add(v.x.mul(at.x.mul(2).sub(1))).add(v.y.mul(float(1).sub(at.y.mul(2)))).toVar(), long = ray.length().toVar(), D = ray.div(long).toVar(), k = d.sample(at).r.toVar(), z = distance(at).toVar(), sky = k.lessThanEqual(1e-9), far = select(sky, float(1e12), z.mul(long)).toVar();
    const A = airFn(u.eye.xyz, D, far, u.sun, v.haze).toVar(), sunlight = vec3(4.9, 4.4, 3.8), gain = A.element(1).y.oneMinus().pow(1.5).mul(1.9).add(0.95), k2 = mix(float(1), shade.getTextureNode().sample(at).r, v.shade), base = c.sample(at).rgb.mul(mix(vec3(0.32, 0.3, 0.33), vec3(1), k2));
    const s = D.dot(u.sun).max(0), space = starsFn(D).mul(A.element(2).x.pow(3)), disc = vec3(1, 0.86, 0.66).mul(smoothstep(0.99994, 0.99997, s).mul(60).add(s.pow(900).mul(1.2))).mul(A.element(1));
    const real = select(sky, vec3(space).add(disc), base.mul(A.element(1))).add(A.element(0).mul(sunlight).mul(gain)).toVar();
    // ---- the same in ink: outlines where the depth or the lie of the surface breaks, and strokes for the shade
    If(v.ink.greaterThan(0.001), () => {
      const px = vec2(1).div(screenSize), w = float(1).toVar(), here = n.sample(at).xyz.toVar(), edge = float(0).toVar(), wide = max(screenSize.y.div(900), 1);
      for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const o = vec2(x, y).mul(px).mul(wide), a = distance(at.add(o)), b = distance(at.sub(o)), f = abs(a.add(b).sub(z.mul(2))).div(z.min(a).min(b)), g = float(1).sub(n.sample(at.add(o)).xyz.dot(n.sample(at.sub(o)).xyz)); edge.assign(max(edge, max(smoothstep(0.02, 0.09, f), smoothstep(0.25, 0.75, g).mul(0.8)))); }
      const tone = clamp(real.dot(vec3(0.3, 0.59, 0.11)).pow(0.55).mul(1.05), 0, 1).toVar(), q = screenCoordinate.xy.div(wide), hatch = (a, step) => { const t = q.x.mul(Math.cos(a)).add(q.y.mul(Math.sin(a))).div(step).fract().sub(0.5).abs().mul(2); return t; };
      const lines = float(0).toVar(), put = (level, a, step) => { const dark = clamp(float(level).sub(tone).mul(3.2), 0, 1); lines.assign(max(lines, smoothstep(dark.oneMinus().add(0.12), dark.oneMinus().sub(0.12), hatch(a, step)).mul(smoothstep(0, 0.12, dark)))); };
      put(0.62, 0.72, 5.2); put(0.4, -0.72, 5.2); put(0.24, 1.55, 4.1);
      const ink = clamp(max(edge, lines.mul(0.72)), 0, 1).mul(select(sky, float(0), float(1))), paper = mix(vec3(0.913, 0.886, 0.823), vec3(0.055, 0.075, 0.07), v.board), pen = mix(vec3(0.085, 0.075, 0.07), vec3(0.86, 0.85, 0.79), v.board), wash = mix(paper, paper.mul(real.div(real.dot(vec3(0.3, 0.59, 0.11)).max(0.02)).clamp(0.4, 1.7)), 0.38), far_ = smoothstep(3000, 40000, z).mul(0.6).oneMinus();
      real.assign(mix(real, mix(wash, pen, ink.mul(far_)), v.ink));
    });
    return vec4(real, 1);
  });
  post.outputNode = look();
  return {
    renderer, scene, cam, sun, csm, v, post,
    size(W, H, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); cam.aspect = W / H; },
    /** What follows from the camera. Called after it was moved. `scale` is how many metres of the world the picture is high. */
    follow(scale, reach) {
      const t = Math.tan((cam.fov * Math.PI) / 360), e = cam.matrixWorld.elements; v.x.value.set(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect); v.y.value.set(e[4], e[5], e[6]).multiplyScalar(t); v.z.value.set(-e[8], -e[9], -e[10]); v.near.value = cam.near; v.far.value = cam.far;
      shade.radius.value = Math.min(30, Math.max(1.2, scale * 0.012)); shade.thickness.value = shade.radius.value * 0.9; v.shade.value = 1 - Math.min(1, Math.max(0, Math.log(scale / 12000) / Math.log(8))); if (csm) { csm.maxFar = reach; csm.updateFrustums(); }
    },
    /** How far away each range of the shadows begins and ends. Where two meet, the one goes over into the other. */
    ranges() { if (!csm?.breaks?.length || !csm.lights?.length) return [...Array(4)].map(() => (csm ? [-1e9, 1e9] : [1, 0])); csm.lights.forEach((l, i) => l.shadow.camera.layers.set(1 + i)); const far = Math.min(cam.far, csm.maxFar), at = (i, k) => (i < 0 ? 0 : csm.breaks[i] + k * 0.13 * csm.breaks[i] ** 2) * far; return csm.breaks.map((_, i) => [i ? at(i - 1, -1) : -1e9, at(i, 1) + 1]); },
    render: () => post.render(),
  };
}
