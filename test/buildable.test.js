import test from 'node:test';
import assert from 'node:assert/strict';
import projects from '../src/projects/index.js';
import { HEIGHT, COLORS, key, tally } from '../src/parts.js';

for (const pr of projects) {
  const all = pr.steps.flatMap((s, i) => s.parts.map(p => ({ ...p, step: i + 1 })));
  const cells = p => { const o = []; for (let x = p.x; x < p.x + p.w; x++) for (let z = p.z; z < p.z + p.d; z++) o.push(`${x},${z}`); return o; };
  const name = p => `passo ${p.step}: ${key(p)} @${p.x},${p.z},${p.y}`;
  const noStuds = new Set(['eye', 'flower', 'light', 'prop']);
  const touch = (lo, hi) => !noStuds.has(lo.kind) && lo.y + HEIGHT[lo.kind] === hi.y && cells(lo).some(c => cells(hi).includes(c));

  test(`${pr.slug}: nessuna sovrapposizione`, () => {
    const seen = new Map();
    for (const p of all) for (const c of cells(p)) for (let y = p.y; y < p.y + HEIGHT[p.kind]; y++) {
      const k = `${c},${y}`; assert.ok(!seen.has(k), `${name(p)} urta ${seen.get(k)}`); seen.set(k, name(p));
    }
  });
  test(`${pr.slug}: ogni pezzo si aggancia a uno già messo sotto e si infila dall'alto`, () => {
    all.forEach((p, i) => {
      const before = all.slice(0, i), over = q => cells(q).some(c => cells(p).includes(c));
      if (p.kind === 'prop') {
        // il centro della croce sta sul bottoncino laterale, davanti; le pale (raggio 1.5) devono girare libere
        assert.ok(before.some(q => q.kind === 'snot' && q.x + 1 === p.x && q.z === p.z + 1 && q.y === p.y), `${name(p)} non è sul bottoncino laterale`);
        for (const q of all) assert.ok(q === p || q.x + q.w <= p.x, `${name(q)} blocca l'elica`);
      } else if (p.under) {
        assert.ok(before.some(q => touch(p, q)), `${name(p)} non si aggancia sopra`);
        for (const q of before) assert.ok(!(q.y + HEIGHT[q.kind] <= p.y && over(q)), `${name(p)} non entra da sotto: ${name(q)}`);
      } else {
        if (p.y > 0) assert.ok(before.some(q => touch(q, p)), `${name(p)} non poggia su nulla`);
        for (const q of before) assert.ok(!(q.y >= p.y + HEIGHT[p.kind] && over(q)), `${name(p)} è coperto da ${name(q)}`);
      }
    });
  });
  test(`${pr.slug}: le ruote girano libere`, () => {
    // ruota: raggio 1.5, centro a y=0.6, fuori dall'asse di circa 1.75 bottoncini per lato
    for (const a of all.filter(p => p.kind === 'axle')) for (const p of all) {
      if (p === a) continue;
      const cx = a.x + a.w / 2, side = p.z < a.z || p.z + p.d > a.z + a.d;
      const dx = Math.max(p.x - cx, cx - (p.x + p.w), 0), dy = Math.max(p.y * 0.4 - 0.6, 0);
      assert.ok(!side || Math.hypot(dx, dy) > 1.55, `${name(p)} tocca una ruota`);
    }
  });
  test(`${pr.slug}: tutto è un pezzo solo`, () => {
    const done = new Set([0]); const q = [0];
    const side = (a, c) => a.kind === 'snot' && c.kind === 'prop' && a.x + 1 === c.x && a.z === c.z + 1 && a.y === c.y;
    while (q.length) { const i = q.pop(); all.forEach((p, j) => { if (!done.has(j) && (touch(all[i], p) || touch(p, all[i]) || side(all[i], p))) { done.add(j); q.push(j); } }); }
    assert.equal(done.size, all.length);
  });
  for (const other of pr.together ?? []) test(`${pr.slug}: può stare montato insieme a ${other}`, () => {
    const o = projects.find(q => q.slug === other);
    for (const { k, n } of tally([...all, ...o.steps.flatMap(s => s.parts)])) assert.ok(Math.min(pr.seen[k] ?? 99, o.seen[k] ?? 99) >= n, `${k}: ne servono ${n} in tutto`);
  });
  test(`${pr.slug}: bastano i pezzi della foto`, () => {
    for (const { k, p, n } of tally(all)) { assert.ok(COLORS[p.color], p.color); assert.ok((pr.seen[k] ?? 0) >= n, `${k}: servono ${n}, visti ${pr.seen[k] ?? 0}`); }
    for (const k of Object.keys(pr.swaps)) assert.ok(tally(all).some(t => t.k === k), `sostituzione orfana ${k}`);
  });
}
