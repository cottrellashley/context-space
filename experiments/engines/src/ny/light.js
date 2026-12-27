// The renderer, the sun, the sky and the air. One light for everything, so that all things look like parts of one world.
import * as THREE from 'three/webgpu';
import { cameraPosition, float, Fn, fog, mix, mrt, normalView, output, pass, positionWorld, positionWorldDirection, screenUV, smoothstep, vec3, vec4 } from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

export async function light({ canvas, size: [W, H], dpr = 1, shadows = true, u, reach = 6000, occlusion = true }) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: !occlusion, reversedDepthBuffer: true, trackTimestamp: false });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H); const q = new URLSearchParams(location.search); renderer.toneMapping = q.get('tone') === 'agx' ? THREE.AgXToneMapping : q.get('tone') === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(q.get('exp') ?? 0.95); renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init(); renderer.backend.device?.addEventListener?.('uncapturederror', (e) => console.log('GPU', e.error.message.slice(0, 900)));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 1, 1e6), dir = u.sun.value;
  const sun = new THREE.DirectionalLight('#ffe2b8', 4.6); sun.position.copy(dir).multiplyScalar(12000); sun.castShadow = shadows; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 1; sun.shadow.camera.far = 40000; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5; sun.shadow.camera.layers.set(1);
  if (shadows) { const csm = new CSMShadowNode(sun, { cascades: 4, maxFar: reach, mode: 'practical', lightMargin: 900 }); csm.fade = true; sun.shadow.shadowNode = csm; }
  scene.add(sun);
  // One sky for everything: it is seen behind the world, it lights what lies in the shade, it is seen again in water and glass, and
  // things far away take on its colour.
  const heaven = Fn(([d]) => {
    const h = d.y.max(0), s = d.dot(u.sun).max(0), low = h.oneMinus().pow(5);
    const blue = mix(vec3(0.07, 0.19, 0.47), vec3(0.22, 0.43, 0.72), h.oneMinus().pow(2.4)), pale = mix(vec3(0.56, 0.7, 0.82), vec3(1.15, 0.82, 0.52), s.pow(3).mul(0.8));
    return mix(blue, pale, low).add(vec3(1, 0.72, 0.42).mul(s.pow(24).mul(0.35).add(s.pow(420).mul(3)))).mul(mix(float(1), float(0.55), smoothstep(0, -0.25, d.y)));
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false })); dome.material.colorNode = vec4(heaven(positionWorld.sub(cameraPosition).normalize()), 1);
  const room = new THREE.Scene(), inside = new THREE.Mesh(dome.geometry, new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide })); inside.material.colorNode = vec4(mix(heaven(positionWorld.normalize()), vec3(0.2, 0.19, 0.17), smoothstep(0.02, -0.12, positionWorld.normalize().y)), 1); room.add(inside);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0, 1, 1000).texture; scene.environmentIntensity = +(q.get('ei') ?? 0.6); scene.backgroundNode = heaven(positionWorldDirection);
  const way = positionWorld.sub(cameraPosition), far = way.length(), flatWay = way.mul(vec3(1, 0, 1)).normalize(), air = heaven(vec3(flatWay.x, 0.06, flatWay.z)).mul(0.92);
  scene.fogNode = fog(air, float(1).sub(far.mul(u.haze).pow(1.25).negate().exp()));
  let post = null;
  if (occlusion) {
    post = new THREE.RenderPipeline(renderer); const p = pass(scene, cam, { samples: 4 }); p.setMRT(mrt({ output, normal: normalView }));
    const c = p.getTextureNode('output'), n = p.getTextureNode('normal'), d = p.getTextureNode('depth'); const shade = ao(d, n, cam); shade.resolutionScale = 0.5; shade.radius.value = 14; shade.thickness.value = 12; shade.distanceFallOff.value = 0.6; shade.scale.value = 1.1; shade.samples.value = 12;
    const k = shade.getTextureNode().sample(screenUV).r; post.outputNode = vec4(c.rgb.mul(mix(vec3(0.32, 0.3, 0.33), vec3(1), k)), c.a); post.shade = shade;
  }
  return { renderer, scene, cam, sun, render: () => (post ? post.render() : renderer.render(scene, cam)) };
}
