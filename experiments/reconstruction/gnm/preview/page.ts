// GNM head preview: projected photo skin and eyes, 3D teeth/gums/tongue in colours sampled from the open-mouth photo,
// neck fade, mouth driven by a phoneme track.
import * as THREE from 'three';
import {mouthCues} from '../../../lipsync/visemes/mouth-cues.ts';
import {LAM_VISEMES} from '../../../lipsync/visemes/lam-visemes.ts';

const q = new URLSearchParams(location.search), gain = Number(q.get('gain') ?? 1), size = Number(q.get('size') ?? 480);
const mesh = await (await fetch(`/head/mesh.json`)).json();
const glasses = q.get('glasses') === '1';
const track = await (await fetch('/track.json')).json();
const cue = mouthCues(track.events, Number(q.get('duration')), true);
const BG = new THREE.Color(0x242629);

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
const uv = new Float32Array(mesh.uv.length);
for (let i = 0; i < uv.length; i += 2) { uv[i] = mesh.uv[i] - Math.floor(mesh.uv[i]); uv[i + 1] = mesh.uv[i + 1]; }
geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
// Mouth interior shading (the photo texture carries the face's light, the mouth parts have none): ambient occlusion
// toward the back of the mouth and toward the corners, never black; teeth also get a soft key light from their facets
// so the crowns read as 3D instead of flat white pills.
const P = mesh.positions as number[], parts = mesh.part as number[];
let zMin = Infinity, zMax = -Infinity, xMax = 1e-6;
for (let i = 0; i < parts.length; i++) if (parts[i] > 0) { zMin = Math.min(zMin, P[3 * i + 2]); zMax = Math.max(zMax, P[3 * i + 2]); xMax = Math.max(xMax, Math.abs(P[3 * i])); }
const shade = new Float32Array(parts.length * 3);
for (let t = 0; t < parts.length; t += 3) {
  const a = [P[3 * t], P[3 * t + 1], P[3 * t + 2]], b = [P[3 * t + 3], P[3 * t + 4], P[3 * t + 5]], c = [P[3 * t + 6], P[3 * t + 7], P[3 * t + 8]];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nl = Math.hypot(n[0], n[1], n[2]) || 1;
  const key = 0.62 + 0.38 * Math.max(0, (0.25 * n[1] + 0.97 * n[2]) / nl);          // light slightly from above, toward the camera
  for (let k = 0; k < 3; k++) {
    const i = t + k; if (!(parts[i] > 0)) { shade.set([1, 1, 1], 3 * i); continue; }
    const depth = (P[3 * i + 2] - zMin) / Math.max(1e-6, zMax - zMin), side = Math.min(1, Math.abs(P[3 * i]) / xMax);
    const ao = (0.34 + 0.66 * Math.pow(depth, 1.6)) * (1 - 0.3 * side * side);
    const f = parts[i] === 1 ? ao * key : parts[i] === 4 ? Math.max(0.42, ao) : ao;
    shade.set([f, f, f], 3 * i);
  }
}
geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
const names = Object.keys(mesh.morphs);
geo.morphAttributes.position = names.map((n) => new THREE.Float32BufferAttribute(mesh.morphs[n], 3));
geo.morphTargetsRelative = true;

const load = (t: number) => new THREE.TextureLoader().loadAsync(`/head/tile-${t}.png`).then((x) => { x.colorSpace = THREE.SRGBColorSpace; x.flipY = true; x.anisotropy = 4; return x; });
const [skin, eyeL, eyeR] = await Promise.all([load(1001), load(1002), load(1004)]);
const mc = { teeth: '#c9bfae', gums: '#a8635f', tongue: '#9a5550', cavity: '#2e1614', ...(mesh.mouthColors ?? {}) };
// Fade the neck/shoulder flap into the background below the chin (GNM is only a head).
const fadeTop = mesh.chinY - 0.03, fadeBottom = mesh.chinY - 0.085;
function neckFade(m: THREE.MeshBasicMaterial) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBg = { value: new THREE.Vector3(0x24 / 255, 0x26 / 255, 0x29 / 255) }; s.uniforms.uTop = { value: fadeTop }; s.uniforms.uBottom = { value: fadeBottom };
    s.vertexShader = 'varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
    s.fragmentShader = 'uniform vec3 uBg; uniform float uTop; uniform float uBottom; varying float vY;\n' +
      s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(uBg, gl_FragColor.rgb, smoothstep(uBottom, uTop, vY));');
  };
  return m;
}
const mats = [
  neckFade(new THREE.MeshBasicMaterial({ map: skin })),
  new THREE.MeshBasicMaterial({ map: eyeL }),
  new THREE.MeshBasicMaterial({ map: eyeR }),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(mc.teeth), vertexColors: true }),   // 4 teeth
  new THREE.MeshBasicMaterial({ color: new THREE.Color(mc.tongue), vertexColors: true }),  // 5 tongue
  new THREE.MeshBasicMaterial({ color: new THREE.Color(mc.cavity), vertexColors: true }),  // 6 mouth cavity
  new THREE.MeshBasicMaterial({ color: new THREE.Color(mc.gums), vertexColors: true }),    // 7 gums
];
const matOf = (tile: number, part: number) => part === 4 ? 6 : part === 3 || tile === 1007 ? 5 : part === 2 ? 7 : part === 1 || tile === 1006 ? 4
  : tile === 1001 ? 0 : tile === 1002 ? 1 : tile === 1004 ? 2 : 3;
let start = 0, cur = -1;
for (let v = 0; v <= mesh.tile.length; v += 3) {
  const m = v < mesh.tile.length ? matOf(mesh.tile[v], mesh.part[v]) : -2;
  if (m !== cur) { if (cur >= 0) geo.addGroup(start, v - start, cur); start = v; cur = m; }
}
const head = new THREE.Mesh(geo, mats);
const scene = new THREE.Scene(); scene.background = BG; scene.add(head);

if (glasses) {
  // Frames placed against the actual head surface: rims clear the brow/cheeks, bridge rests on the nose, temples follow the head width.
  const S = mesh.skin as number[], pts: number[][] = [];
  for (let i = 0; i < S.length; i += 3) pts.push([S[i], S[i + 1], S[i + 2]]);
  const maxZ = (f: (p: number[]) => boolean) => pts.filter(f).reduce((m, p) => Math.max(m, p[2]), -Infinity);
  const rim = Number(q.get('rim') ?? 0.0228), tube = 0.00105, drop = 0.002;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.35, metalness: 0.6 });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 2.2)); const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(0.3, 0.5, 1); scene.add(key);
  const [L, R] = [mesh.eyes.left, mesh.eyes.right];
  let frontZ = -Infinity;
  for (const e of [L, R]) frontZ = Math.max(frontZ, maxZ((p) => Math.hypot(p[0] - e[0], p[1] - (e[1] - drop)) < rim + 0.003) + 0.0045, e[2] + 0.017);
  const ey = (L[1] + R[1]) / 2 - drop;
  for (const e of [L, R]) {
    const side = Math.sign(e[0]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rim, tube, 12, 64), frameMat); ring.position.set(e[0], ey, frontZ); head.add(ring);
    // Temple: from the rim's outer hinge back to just above the ear, outside the widest head point on the way.
    const band = pts.filter((p) => Math.abs(p[1] - (ey + 0.004)) < 0.008 && p[2] < frontZ - 0.01);
    const halfW = band.reduce((m, p) => Math.max(m, Math.abs(p[0])), 0) + 0.003;
    const a = new THREE.Vector3(e[0] + side * rim, ey + 0.002, frontZ), b = new THREE.Vector3(side * halfW, ey + 0.004, frontZ - 0.085);
    const len = a.distanceTo(b), temple = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0018, len), frameMat);
    temple.position.copy(a).add(b).multiplyScalar(0.5); temple.lookAt(head.localToWorld(b.clone())); head.add(temple);
  }
  const noseZ = maxZ((p) => Math.abs(p[0]) < 0.006 && Math.abs(p[1] - (ey + 0.003)) < 0.006) + 0.0025;
  const gap = Math.abs(L[0] - R[0]) / 2 - rim;
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(gap, tube, 10, 24, Math.PI), frameMat);
  bridge.position.set((L[0] + R[0]) / 2, ey + 0.002, Math.min(frontZ, noseZ + 0.002)); head.add(bridge);
}

const camera = new THREE.PerspectiveCamera(22, 1, 0.01, 10); const z = Number(q.get('z') ?? 0.98); camera.position.set(0, -0.005, z); camera.lookAt(0, -0.005, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(size, size); renderer.outputColorSpace = THREE.SRGBColorSpace; document.body.append(renderer.domElement);

const avg = (r: Record<string, number>, k: string) => ((r[k + 'Left'] ?? 0) + (r[k + 'Right'] ?? 0)) / 2;
function channels(shape: string | null) {
  const r = shape ? LAM_VISEMES[shape.replace(/_[012]$/, '')] ?? {} : {};
  return { open: (r.jawOpen ?? 0) + 0.3 * avg(r, 'mouthLowerDown'), round: r.mouthFunnel ?? 0, pucker: r.mouthPucker ?? 0,
    wide: avg(r, 'mouthStretch') + 0.5 * avg(r, 'mouthSmile'), press: 0 };
}
(window as any).step = async (t: number) => {
  const c = cue(t), a = channels(c.first), b = channels(c.next ?? c.first);
  names.forEach((n, i) => { head.morphTargetInfluences![i] = (n === 'open' ? gain : 0.75) * ((a as any)[n] * (1 - c.mix) + (b as any)[n] * c.mix); });
  head.rotation.set(THREE.MathUtils.degToRad(4 * Math.sin(t * 2)), THREE.MathUtils.degToRad(15 * Math.sin(t * 1.6)), 0);
  renderer.render(scene, camera);
};
(window as any).ready = true;
