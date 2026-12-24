import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { HEIGHT, COLORS } from './parts.js';

export const U = 0.4; // altezza di una piastrina, con 1 bottoncino = 1
export const WHEEL_R = 1.5;
const GAP = 0.015;

const mats = new Map();
const mat = (hex, extra = {}) => {
  const k = hex + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0, ...extra }));
  return mats.get(k);
};
const thin = new LineMaterial({ color: 0x1d2b36, linewidth: 1.1, transparent: true, opacity: 0.55 });
const thinLight = new LineMaterial({ color: 0x9fb0bb, linewidth: 1.1, transparent: true, opacity: 0.6 });
export const fresh = new LineMaterial({ color: 0xe5007e, linewidth: 3.2 });

const flat = g => (g.index ? g.toNonIndexed() : g);
const merge = list => mergeGeometries(list.map(flat));
const box = (w, h, d, x, y, z, r = 0.035) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z);
const cyl = (r, h, x, y, z, seg = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z);
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const studs = (w, d, h) => {
  const o = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) o.push(cyl(0.3, 0.2, i + 0.5 - w / 2, h + 0.1, j + 0.5 - d / 2));
  return o;
};

function outline(boxes) {
  const pos = [];
  for (const [w, h, d, y] of boxes) {
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d).translate(0, y, 0));
    pos.push(...e.attributes.position.array);
  }
  return new LineSegmentsGeometry().setPositions(pos);
}

function wheel(side) {
  const g = new THREE.Group();
  const tyre = memo('tyre', () => {
    const l = [cyl(WHEEL_R - 0.12, 1.6, 0, 0, 0, 40)];
    for (let i = 0; i < 20; i++) for (const s of [-1, 1])
      l.push(box(0.3, 0.16, 0.74, WHEEL_R - 0.09, 0, 0, 0.02).rotateX(Math.PI / 2).translate(0, s * 0.42, 0).rotateY(((i + (s > 0 ? 0.5 : 0)) / 20) * Math.PI * 2));
    return merge(l).rotateX(Math.PI / 2);
  });
  const rim = memo('rim', () => merge([cyl(0.82, 1.66, 0, 0, 0, 32)]).rotateX(Math.PI / 2));
  const hub = memo('hub', () => merge([cyl(0.3, 1.74, 0, 0, 0, 20), ...[0, 1, 2].map(i => box(1.3, 1.7, 0.12, 0, 0, 0, 0.02).rotateY(i * Math.PI / 3))]).rotateX(Math.PI / 2));
  g.add(new THREE.Mesh(tyre, mat('#1c1e20', { roughness: 0.85 })), new THREE.Mesh(rim, mat('#d99a1e')), new THREE.Mesh(hub, mat('#f3b52c')));
  g.position.z = side * 2.87;
  g.position.y = 0.6;
  g.userData.wheel = true;
  return g;
}

/** Un pezzo, centrato in x/z, con la base a y=0. */
export function buildPart(p) {
  const g = new THREE.Group();
  const H = HEIGHT[p.kind] * U, w = p.w - GAP, d = p.d - GAP, hex = COLORS[p.color][0];
  const m = p.kind === 'light' ? mat(hex, { transparent: true, opacity: 0.8, emissive: hex, emissiveIntensity: 0.35, roughness: 0.1 }) : p.color === 'clear' ? mat(hex, { transparent: true, opacity: 0.42, roughness: 0.05, depthWrite: false }) : mat(hex);
  let geo, lines = [[w, H, d, H / 2]];
  if (p.kind === 'frame') {
    const alongX = p.w > p.d, L = Math.max(p.w, p.d) - GAP, D = Math.min(p.w, p.d) - GAP, t = 0.22;
    geo = memo('frame' + alongX, () => {
      const parts = [box(L, t, D, 0, t / 2, 0), box(L, t, D, 0, H - t / 2, 0), box(t, H, D, -(L - t) / 2, H / 2, 0), box(t, H, D, (L - t) / 2, H / 2, 0)].map(q => (alongX ? q : q.rotateY(Math.PI / 2)));
      return merge([...parts, ...studs(p.w, p.d, H)]);
    });
    const i = L - 2 * t, ih = H - 2 * t;
    lines.push(alongX ? [i, ih, d, H / 2] : [w, ih, i, H / 2]);
  } else if (p.kind === 'flower') {
    geo = memo('flower', () => merge([cyl(0.3, 0.55, 0, 0.3, 0), ...[0, 1, 2, 3, 4].map(i => cyl(0.24, 0.22, 0.34, 0.2, 0, 16).rotateY(i * Math.PI * 0.4))]));
    lines = null;
  } else if (p.kind === 'light') {
    geo = memo('light', () => merge([cyl(0.3, 0.2, 0, 0.1, 0), cyl(0.36, 0.9, 0, 0.65, 0, 24, 0.44)]));
    lines = null;
  } else if (p.kind === 'eye') {
    geo = memo('eye', () => cyl(0.48, H, 0, H / 2, 0, 32));
    g.add(new THREE.Mesh(memo('pupil', () => cyl(0.3, 0.02, 0.06, H + 0.01, 0, 28)), mat('#15181a')));
    g.add(new THREE.Mesh(memo('glint', () => cyl(0.1, 0.02, 0.17, H + 0.025, -0.1, 16)), mat('#ffffff')));
    lines = null;
  } else if (p.kind === 'round') {
    geo = memo('round', () => merge([cyl(0.48, H, 0, H / 2, 0, 28), cyl(0.3, 0.2, 0, H + 0.1, 0)]));
    lines = null;
  } else if (p.kind === 'snot') {
    // bottoncini avanti e dietro (asse x)
    geo = memo('snot', () => merge([box(w, H, d, 0, H / 2, 0), ...studs(1, 1, H), ...[-1, 1].map(s => cyl(0.3, 0.2, 0, 0, 0).rotateZ(Math.PI / 2).translate(s * 0.6, H / 2, 0))]));
  } else if (p.kind === 'prop') {
    // croce 3x3 in piedi, spessa una piastrina, che gira attorno al bottoncino centrale
    const blades = new THREE.Group();
    const cross = memo('prop', () => merge([box(U, 3 - GAP, 1 - GAP, 0, 0, 0), box(U, 1 - GAP, 3 - GAP, 0, 0, 0), ...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([y, z]) => cyl(0.3, 0.2, 0, 0, 0).rotateZ(Math.PI / 2).translate(U / 2 + 0.1, y, z))]));
    blades.add(new THREE.Mesh(cross, m)); blades.position.set(-0.5 + U / 2, 0.6, 0); blades.userData.prop = true;
    const l = new LineSegments2(memo('propline', () => {
      const e = new THREE.EdgesGeometry(new THREE.ExtrudeGeometry(new THREE.Shape([[.5, 1.5], [.5, .5], [1.5, .5], [1.5, -.5], [.5, -.5], [.5, -1.5], [-.5, -1.5], [-.5, -.5], [-1.5, -.5], [-1.5, .5], [-.5, .5], [-.5, 1.5]].map(q => new THREE.Vector2(...q))), { depth: U, bevelEnabled: false }).translate(0, 0, -U / 2).rotateY(Math.PI / 2));
      return new LineSegmentsGeometry().setPositions(e.attributes.position.array);
    }), thin);
    l.userData.base = thin; blades.add(l); g.add(blades); g.userData.outline = l; lines = null;
  } else if (p.kind === 'grille') {
    // righe verticali sulle due facce lunghe
    const alongX = p.w > p.d;
    geo = memo('grille' + alongX, () => {
      const ribs = [];
      for (let i = 0; i < 11; i++) for (const s of [-1, 1]) ribs.push(box(0.09, H - 0.06, 0.08, -0.9 + i * 0.18, H / 2, s * 0.455, 0.01));
      return merge([...[box(2 - GAP, H, 0.86, 0, H / 2, 0), ...ribs].map(q => (alongX ? q : q.rotateY(Math.PI / 2))), ...studs(p.w, p.d, H)]);
    });
  } else {
    geo = memo(`${p.kind}${p.w}x${p.d}`, () => merge([box(w, H, d, 0, H / 2, 0), ...studs(p.w, p.d, H)]));
  }
  if (geo) g.add(new THREE.Mesh(geo, m));
  if (p.kind === 'axle') g.add(wheel(-1), wheel(1));
  g.traverse(o => { if (o.isMesh) { o.castShadow = p.kind !== 'light' && p.color !== 'clear'; o.receiveShadow = true; } });
  if (lines) {
    const l = new LineSegments2(outline(lines), p.color === 'black' ? thinLight : thin);
    l.userData.base = l.material;
    g.add(l); g.userData.outline = l;
  }
  return g;
}

export function placePart(p) {
  const g = buildPart(p);
  g.position.set(p.x + p.w / 2, p.y * U, p.z + p.d / 2);
  g.userData.y = g.position.y;
  return g;
}

export function lights(scene, shadow = true) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c8d2, 2.1));
  const k = new THREE.DirectionalLight(0xffffff, 2.4);
  k.position.set(9, 40, 6.5); k.target.position.set(6, 2, 3);
  if (shadow) {
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.normalBias = 0.03;
    Object.assign(k.shadow.camera, { left: -16, right: 16, top: 16, bottom: -14, near: 1, far: 70 });
  }
  scene.add(k, k.target);
  const f = new THREE.DirectionalLight(0xffffff, 0.7); f.position.set(-12, 8, -10); scene.add(f);
}

export function setLineResolution(w, h) { for (const m of [thin, thinLight, fresh]) m.resolution.set(w, h); }

/** Miniature dei pezzi, disegnate con un renderer a parte che poi si butta. */
export function thumbnails(parts, px = 176) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(px, px, false);
  const out = new Map();
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  for (const [k, p] of parts) {
    const s = new THREE.Scene(); lights(s, false);
    const q = p.d > p.w && p.kind !== 'prop' ? { ...p, w: p.d, d: p.w } : p;
    // gli assi hanno le ruote lungo z: si tengono come sono
    const g = buildPart(p.kind === 'axle' ? p : q); if (p.kind === 'prop') g.rotation.z = Math.PI / 3;
    const ol = []; g.traverse(c => { if (c.isLineSegments2) ol.push(c); }); ol.forEach(c => c.removeFromParent());
    s.add(g);
    const sph = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    const dist = Math.max(sph.radius, 0.95) / Math.sin(THREE.MathUtils.degToRad(12)) * 0.96;
    cam.position.copy(sph.center).add(new THREE.Vector3(0.62, 0.72, 0.95).normalize().multiplyScalar(dist));
    cam.lookAt(sph.center);
    r.render(s, cam);
    out.set(k, r.domElement.toDataURL());
  }
  r.dispose(); r.forceContextLoss();
  return out;
}
