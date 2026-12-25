import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HEIGHT, key, label, tally } from './parts.js';
import { placePart, lights, setLineResolution, thumbnails, fresh, U, WHEEL_R } from './model3d.js';

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function start(project) {
  const N = project.steps.length, LAST = N + 1; // 0 = pezzi, 1..N = passi, N+1 = finito
  const all = tally(project.steps.flatMap(s => s.parts));
  const total = all.reduce((a, t) => a + t.n, 0);
  const canvas = $('#scena'), stage = $('.stage');
  let step = 0, three = null, thumbs = new Map();

  try { three = scene(); thumbs = thumbnails(all.map(t => [t.k, t.p])); }
  catch (e) { console.error(e); stage.classList.add('no3d'); }

  // ---------- pannello ----------
  const store = 'pezzi:' + project.slug;
  const found = new Set((() => { try { return JSON.parse(localStorage.getItem(store)) || []; } catch { return []; } })());
  const save = () => { try { localStorage.setItem(store, JSON.stringify([...found])); } catch {} };
  const pic = k => el('img', { src: thumbs.get(k) || 'data:,', alt: '', width: 88, height: 88, hidden: !thumbs.has(k) });

  function partsPanel() {
    const count = el('p', { className: 'count' });
    const upd = () => { const n = all.filter(t => found.has(t.k)).reduce((a, t) => a + t.n, 0); count.textContent = n === total ? 'Ci sono tutti. Si parte!' : `Trovati ${n} di ${total}`; };
    const ul = el('ul', { className: 'inventory' });
    for (const t of all) {
      const c = el('input', { type: 'checkbox', checked: found.has(t.k) });
      c.addEventListener('change', () => { c.checked ? found.add(t.k) : found.delete(t.k); save(); upd(); });
      const txt = el('span', { className: 'txt' }, el('b', { textContent: `${t.n}×` }), ' ' + label(t.p));
      if (project.swaps[t.k]) txt.append(el('small', { textContent: project.swaps[t.k] }));
      ul.append(el('li', {}, el('label', {}, c, pic(t.k), txt)));
    }
    upd();
    return [el('h1', { textContent: project.title }), el('p', { textContent: `Trova prima questi ${total} pezzi e spuntali. Se un colore non salta fuori, usane un altro: conta la misura.` }), ...(project.note ? [el('p', { className: 'tip', textContent: project.note })] : []), count, ul];
  }
  function stepPanel(i) {
    const s = project.steps[i - 1];
    const ul = el('ul', { className: 'callout' });
    for (const t of tally(s.parts)) ul.append(el('li', {}, pic(t.k), el('b', { textContent: `${t.n}×` }), el('span', { textContent: label(t.p) })));
    const out = [el('div', { className: 'num', ariaHidden: 'true', textContent: i }), el('h2', { textContent: s.title }), ul, el('p', { textContent: s.text })];
    if (s.tip) out.push(el('p', { className: 'tip', textContent: s.tip }));
    const again = el('button', { type: 'button', className: 'link', textContent: 'Rivedi il passo' });
    again.onclick = () => three?.show(i, true);
    if (three && !calm.matches) out.push(again);
    return out;
  }
  function donePanel() {
    const go = el('button', { type: 'button', className: 'big', textContent: project.go });
    go.onclick = async () => { go.disabled = true; await Promise.all([sound(), three?.drive()]); go.disabled = false; };
    return [el('h2', { textContent: 'Finito!' }), el('p', { textContent: `${total} pezzi in ${N} passi. ${project.done}` }), go,
      el('p', { className: 'after' }, el('a', { href: '/', textContent: 'Torna ai progetti' }))];
  }

  const prev = $('#prev'), next = $('#next'), range = $('#range'), where = $('#where'), panel = $('#pannello');
  range.max = LAST;
  function go(i, focus = false) {
    step = Math.max(0, Math.min(LAST, i));
    panel.replaceChildren(...(step === 0 ? partsPanel() : step === LAST ? donePanel() : stepPanel(step)));
    panel.scrollTop = 0;
    const name = step === 0 ? 'Pezzi' : step === LAST ? 'Finito' : `Passo ${step} di ${N}`;
    where.textContent = name; range.value = step; range.setAttribute('aria-valuetext', name);
    prev.disabled = step === 0; next.disabled = step === LAST;
    next.textContent = step === 0 ? 'Costruisci' : step === N ? 'Finito!' : 'Avanti';
    history.replaceState(null, '', step === 0 ? location.pathname : step === LAST ? '#finito' : `#passo-${step}`);
    three?.show(step, false);
    if (focus) panel.focus({ preventScroll: true });
  }
  prev.onclick = () => go(step - 1); next.onclick = () => go(step + 1);
  range.oninput = () => go(+range.value);
  addEventListener('keydown', e => {
    if (e.target === range || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') go(step + 1); else if (e.key === 'ArrowLeft') go(step - 1);
  });
  const fromHash = () => location.hash === '#finito' ? LAST : +(location.hash.match(/^#passo-(\d+)$/)?.[1] ?? 0);
  addEventListener('hashchange', () => go(fromHash()));
  go(fromHash());
  document.documentElement.dataset.ready = '1';

  // ---------- scena ----------
  function scene() {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const sc = new THREE.Scene(); lights(sc);
    const truck = new THREE.Group(); sc.add(truck);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
    const parts = project.steps.flatMap(s => s.parts), lo = parts.some(p => p.kind === 'axle') ? 0.6 - WHEEL_R : project.motion === 'hover' ? Math.min(0, ...parts.map(p => p.y * U)) : 0;
    // chi fluttua, a modello finito sta staccato da terra
    const gap = i => (project.motion === 'hover' && (i === 0 || i > N) ? 1.6 : 0);
    const sea = project.motion === 'sail' ? new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.8, 96), new THREE.MeshStandardMaterial({ color: 0x4bb0d6, transparent: true, opacity: 0.6, roughness: 0.15 })) : null;
    if (sea) { sea.position.set(6, 0.55, 3); sea.receiveShadow = true; sea.renderOrder = 2; sc.add(sea); }
    floor.position.y = lo; floor.receiveShadow = true; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.5, 300);
    const ctl = new OrbitControls(cam, canvas);
    ctl.enablePan = false; ctl.enableDamping = !calm.matches; ctl.maxPolarAngle = Math.PI * 0.62; ctl.minDistance = 10; ctl.maxDistance = 90;
    const groups = project.steps.map(s => s.parts.map(p => { const g = placePart(p); g.visible = false; g.userData.under = p.under; truck.add(g); return g; }));
    const wheels = [], props = []; truck.traverse(o => { if (o.userData.wheel) wheels.push(o); if (o.userData.prop) props.push(o); });
    // ingombro del progetto, ruote comprese
    const pad = p => (p.kind === 'axle' ? 1.8 : 0);
    const bx = [Math.min(...parts.map(p => p.x)), Math.max(...parts.map(p => p.x + (p.kind === 'prop' ? 0.6 : p.w)))];
    const bz = [Math.min(...parts.map(p => p.z - pad(p))), Math.max(...parts.map(p => p.z + p.d + pad(p)))];

    let dirty = true, anims = [], current = 0, token = 0;
    const tween = (ms, delay, f) => new Promise(res => anims.push({ t0: performance.now() + delay, ms, f, res }));
    ctl.addEventListener('change', () => { dirty = true; });

    function view(i) {
      // inquadra solo ciò che c'è a questo passo
      const vis = project.steps.slice(0, i).flatMap(s => s.parts);
      const top = Math.max(2.4, ...vis.map(p => (p.y + HEIGHT[p.kind]) * U));
      const target = new THREE.Vector3((bx[0] + bx[1]) / 2, (top + lo - gap(i)) / 2, (bz[0] + bz[1]) / 2);
      const end = i === 0 || i > N, wide = sea && end ? 2.6 : 0;
      const s = i === 0 || i > N ? project.hero ?? { az: 38, el: 20 } : project.steps[i - 1];
      const a = THREE.MathUtils.degToRad(s.az), e = THREE.MathUtils.degToRad(s.el);
      const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), (Math.abs(s.az) > 90 ? -1 : 1) * Math.cos(a) * Math.cos(e));
      if (s.az < -30) dir.set(-Math.cos(a) * Math.cos(e) * 0.75, Math.sin(e), Math.sin(a) * Math.cos(e) * 1.1).normalize(); // da dietro a sinistra
      // distanza minima perché tutti gli angoli stiano nell'immagine
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right);
      const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), th = tv * cam.aspect; let dist = 0;
      for (const x of [bx[0] - wide, bx[1] + wide]) for (const y of [lo - gap(i), top + 0.4]) for (const z of [bz[0] - wide, bz[1] + wide]) {
        const v = new THREE.Vector3(x, y, z).sub(target), f = v.dot(dir);
        dist = Math.max(dist, Math.abs(v.dot(right)) / th + f, Math.abs(v.dot(up)) / tv + f);
      }
      return { target, pos: target.clone().addScaledVector(dir, dist * 1.09) };
    }
    function moveCam(i, now) {
      const v = view(i);
      if (now || calm.matches) { ctl.target.copy(v.target); cam.position.copy(v.pos); ctl.update(); dirty = true; return; }
      const t0 = ctl.target.clone(), a = new THREE.Spherical().setFromVector3(cam.position.clone().sub(t0)), b = new THREE.Spherical().setFromVector3(v.pos.clone().sub(v.target));
      let dt = b.theta - a.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
      tween(650, 0, k => {
        const e = k * k * (3 - 2 * k);
        ctl.target.lerpVectors(t0, v.target, e);
        cam.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dt * e)).add(ctl.target);
      });
    }
    function show(i, replay) {
      const first = token++ === 0, was = current; current = i;
      floor.position.y = lo - gap(i);
      anims.forEach(a => a.res()); anims = [];
      truck.position.set(0, 0, 0); truck.rotation.set(0, 0, 0); if (sea) { sea.visible = i === 0 || i > N; floor.visible = !sea.visible; } props.forEach(q => { q.rotation.x = 0; }); canvas.style.opacity = '';
      groups.forEach((gs, s) => gs.forEach((g, j) => {
        const isNew = s + 1 === i;
        g.visible = i === 0 || s + 1 <= i;
        g.position.y = g.userData.y;
        const o = g.userData.outline; if (o) o.material = isNew ? fresh : o.userData.base;
        if (isNew && !calm.matches && (replay || i > was || first)) {
          g.visible = false;
          const lift = g.userData.under ? -3.5 : 4.5;
          tween(420, 380 + j * 230, k => { g.visible = true; g.position.y = g.userData.y + lift * (1 - k) ** 3; });
        }
      }));
      moveCam(i === 0 ? LAST : i, first);
      dirty = true;
    }
    async function drive() {
      if (calm.matches) return;
      if (project.motion === 'sail') return tween(5200, 0, k => {
        const w = Math.sin(Math.PI * k) ** 0.7, t = k * Math.PI * 2;
        truck.position.set(2.2 * w * Math.sin(t), 0.16 * w * Math.sin(t * 4), 0);
        truck.rotation.set(0.07 * w * Math.sin(t * 3), 0, 0.05 * w * Math.cos(t * 4));
      });
      if (project.motion === 'hover') return tween(5600, 0, k => {
        const w = Math.sin(Math.PI * k) ** 0.6, t = k * Math.PI * 2;
        truck.position.set(4 * w * Math.sin(t), w * (2.2 + 0.35 * Math.sin(t * 5)), 0);
        truck.rotation.set(0.09 * w * Math.sin(t * 3), 0, 0.12 * w * Math.cos(t));
      });
      const run = (from, to, ms, ease) => tween(ms, 0, k => { const x = from + (to - from) * ease(k); wheels.forEach(w => { w.rotation.z = -x / WHEEL_R; }); truck.position.x = x;
        props.forEach(q => { q.rotation.x = -x * 1.7; });
        if (project.motion === 'fly') { const h = Math.max(0, Math.abs(x) - 1), c = x > 0 ? 0.09 : 0.03; truck.position.y = h * h * c; truck.rotation.z = x > 0 ? Math.min(0.42, h * 0.09) : -Math.min(0.12, h * 0.02); } });
      const t = token;
      await run(0, 34, 1900, k => k * k); if (t !== token) return;
      await run(-34, 0, 2300, k => 1 - (1 - k) ** 2.2);
    }
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix(); setLineResolution(w, h);
      moveCam(current === 0 ? LAST : current, true);
    }
    new ResizeObserver(resize).observe(stage); resize();
    r.setAnimationLoop(now => {
      if (anims.length) {
        const live = anims; anims = [];
        for (const a of live) {
          if (now < a.t0) { anims.push(a); continue; }
          const k = Math.min(1, (now - a.t0) / a.ms); a.f(k);
          k < 1 ? anims.push(a) : a.res();
        }
        dirty = true;
      }
      ctl.update();
      if (dirty) { dirty = false; r.render(sc, cam); }
    });
    $('#gira').onclick = () => {
      const o = cam.position.clone().sub(ctl.target), a = new THREE.Spherical().setFromVector3(o), t0 = a.theta;
      const turn = k => { a.theta = t0 + (Math.PI / 2) * k * k * (3 - 2 * k); cam.position.setFromSpherical(a).add(ctl.target); dirty = true; };
      calm.matches ? turn(1) : tween(450, 0, turn);
    };
    return { show, drive };
  }

  function engine() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t); o.frequency.exponentialRampToValueAtTime(105, t + 1.6); o.frequency.exponentialRampToValueAtTime(36, t + 4.2);
    f.type = 'lowpass'; f.frequency.value = 700;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.3); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.linearRampToValueAtTime(0.1, t + 3); g.gain.linearRampToValueAtTime(0, t + 4.3);
    o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + 4.3);
    return new Promise(res => setTimeout(() => { ac.close(); res(); }, 4500));
  }
  function foghorn() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), t0 = ac.currentTime + 0.05, f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 520; f.connect(ac.destination);
    for (const [at, len] of [[0, 0.7], [1.1, 1.9]]) for (const hz of [116.5, 146.8, 233]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.97, t); o.frequency.linearRampToValueAtTime(hz, t + 0.12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.08); g.gain.setValueAtTime(0.07, t + len - 0.15); g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(f); o.start(t); o.stop(t + len);
    }
    return new Promise(res => setTimeout(() => { ac.close(); res(); }, 3300));
  }
  // due fischi brevi e uno lungo, con le note un po' stonate di un fischietto a vapore
  function whistle() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), t0 = ac.currentTime + 0.05;
    for (const [at, len] of [[0, 0.3], [0.45, 0.3], [0.95, 1.4]]) for (const hz of [587, 698, 880]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at;
      o.type = 'triangle'; o.frequency.setValueAtTime(hz * 0.94, t); o.frequency.linearRampToValueAtTime(hz, t + 0.09);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.05); g.gain.setValueAtTime(0.06, t + len - 0.1); g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
    }
    return new Promise(res => setTimeout(() => { ac.close(); res(); }, 2600));
  }
  function sound() {
    if (project.sound === 'whistle') return whistle();
    if (project.sound === 'engine') return engine();
    if (project.sound === 'foghorn') return foghorn();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), t0 = ac.currentTime + 0.05, beat = 0.19;
    const horn = [[0, 65], [0, 69], [1, 65], [1, 69], [4, 65], [4, 69]], jingle = [[0, 76], [1, 79], [2, 84], [4, 83], [5, 79], [6, 81], [8, 77], [9, 81], [10, 86], [12, 84], [13, 81], [14, 79], [16, 76], [17, 77], [18, 79], [19, 83], [20, 84]];
    const notes = project.sound === 'horn' ? horn : jingle;
    for (const [b, n] of notes) for (const [mul, vol] of [[1, 0.12], [3, 0.025]]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + b * beat;
      o.type = 'sine'; o.frequency.value = 440 * 2 ** ((n - 69) / 12) * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.7);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.75);
    }
    return new Promise(res => setTimeout(() => { ac.close(); res(); }, 4700));
  }
}
