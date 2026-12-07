// Engangsretting 7.12.2026: kartdata v5 regner Nordhordlandsbrua sine pongtonger som sjø (bunnen under), men de skal
// fortsatt tegnes. Pongtongene hentes fra v4 (der de var land): celler som er land i v4, sjø i v5 og innen 35 m fra
// brua får merke 3 (pongtong) i v5. Senere utregninger merker dem selv (depth.mjs).
// Bruk: node pontong.mjs <v4-mappe> <v5-mappe>
import { readFile, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { distM } from '../../src/data/bru_nh.js';

const [V4, V5] = process.argv.slice(2);
const R = 6378137, ORIG = Math.PI * R, S = 256, M = S * S;
const tileOf = (z, lon, lat) => { const n = 2 ** z, la = lat * Math.PI / 180; return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n)]; };
let nT = 0, nP = 0;
for (const z of [12, 13, 14]) {
  const [x0, y0] = tileOf(z, 5.25, 60.535), [x1, y1] = tileOf(z, 5.28, 60.515);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const f4 = join(V4, String(z), String(x), y + '.bin.gz'), f5 = join(V5, String(z), String(x), y + '.bin.gz');
    try { await access(f4); await access(f5); } catch (e) { continue; }
    const a = gunzipSync(await readFile(f4)), b = gunzipSync(await readFile(f5));
    const d4 = new Uint16Array(a.buffer, a.byteOffset, M), d5 = new Uint16Array(b.buffer, b.byteOffset, M);
    const s = 2 * ORIG / 2 ** z, mx0 = -ORIG + x * s, my1 = ORIG - y * s, px = s / S;
    let n = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const p = j * S + i;
      if (d4[p] === 65535 && d5[p] !== 65535 && distM(mx0 + (i + 0.5) * px, my1 - (j + 0.5) * px) <= 35) { b[M * 3 + p] = 3; n++; }
    }
    if (n) { await writeFile(f5, gzipSync(b, { level: 9 })); nT++; nP += n; console.log(`${z}/${x}/${y}: ${n} pongtongceller`); }
  }
}
console.log(`ferdig: ${nT} fliser, ${nP} celler`);
if (!nP) process.exit(1);
