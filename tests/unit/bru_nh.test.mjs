import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBruNH, dropPtsBruNH } from '../../src/data/bru_nh.js';

const RM = 6378137, D2R = Math.PI / 180, mx = (lo) => RM * lo * D2R, my = (la) => RM * Math.log(Math.tan(Math.PI / 4 + la * D2R / 2));
test('pongtonger på Nordhordlandsbrua blir sjø med klassen rundt (ingen land igjen ved brua)', () => {
  const N = 200, cx = mx(5.26447), cy = my(60.52389), h = 300, bb = [cx - h, cy - h, cx + h, cy + h], px = (2 * h) / N;
  const cls = new Int16Array(N * N).fill(7);
  for (let j = 95; j < 105; j++) for (let i = 95; i < 105; i++) cls[j * N + i] = -1; // «pongtong» midt på brua
  for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) cls[j * N + i] = -1;     // ekte land langt unna brua
  const mk = openBruNH(cls, N, bb);
  assert.ok(mk);
  for (let j = 95; j < 105; j++) for (let i = 95; i < 105; i++) assert.equal(cls[j * N + i], 7);
  assert.equal(cls[5 * N + 5], -1, 'land langt unna røres ikke');
  const pts = dropPtsBruNH([100, 100, 0, 10, 10, 50], N, bb);
  assert.deepEqual(pts, [10, 10, 50]);
  assert.ok(px > 0);
});
test('andre steder røres ikke', () => {
  const N = 50, bb = [mx(5.0), my(60.0), mx(5.01), my(60.01)], cls = new Int16Array(N * N).fill(-1);
  assert.equal(openBruNH(cls, N, bb), null);
});
