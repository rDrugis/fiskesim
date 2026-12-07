// Nordhordlandsbrua: pongtongene står som små «øyer» (land) i sjøkartet. Rundt land regnes dybden mot 0, så det
// ble grunner og kurver rundt hver pongtong, og tidligere ble pongtongene fylt med én dybdeklasse (flekker).
// Her gjøres land innen ca. 30 m fra pongtongrekka om til sjø med klassen fra nærmeste sjø (ingen flertallsfyll).
// Sjøkartets intervaller og loddskudd endres ikke – bunnen skal bare ikke regnes ut fra pongtongene.
// Bare denne brua (brukerens ønske 7.12.2026).
// Linja (Flatøy → Klauvskallen) er lest av kartet; midtpunktet stemmer med brua sitt offisielle koordinat.
export const BRU_NH = [[60.5301, 5.25697], [60.52735, 5.26005], [60.52643, 5.26108], [60.52554, 5.26211], [60.5247, 5.26322],
  [60.52389, 5.26447], [60.52312, 5.26584], [60.52242, 5.2673], [60.52176, 5.26886], [60.5211, 5.27062]];
const RM = 6378137, D2R = Math.PI / 180;
const BM = BRU_NH.map(([la, lo]) => [RM * lo * D2R, RM * Math.log(Math.tan(Math.PI / 4 + la * D2R / 2))]);
const COS = Math.cos(60.52 * D2R);
export const BRU_R = 30; // meter

export function distM(x, y) { // avstand i meter fra et punkt (web-mercator) til linja
  let best = Infinity;
  for (let k = 1; k < BM.length; k++) {
    const [ax, ay] = BM[k - 1], [bx, by] = BM[k], vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(x - ax - t * vx, y - ay - t * vy); if (d < best) best = d;
  }
  return best * COS;
}
/** Er boksen [x0, y0, x1, y1] (web-mercator) nær brua? */
export function nearBruNH(bb, r = BRU_R) {
  const m = r / COS + 1;
  return BM.some(([x, y]) => x > bb[0] - m - 1500 && x < bb[2] + m + 1500 && y > bb[1] - m - 1500 && y < bb[3] + m + 1500);
}
/**
 * Gjør bru-cellene om til sjø (og, med isCoarse, grove intervaller innen rC meter fra brua til nærmeste loddete klasse). cls: −1 = land, −2 = tørrfall, ellers klasse. bb = [x0, y0, x1, y1] i web-mercator for hele rutenettet (N × N).
 * Klassen hentes fra nærmeste sjøcelle (bredde-først fra kanten av bru-området), så kurvene går rett gjennom.
 * @returns {Uint8Array|null} merke: 1 = innen r fra brua, 3 = pongtong (var land, tegnes fortsatt); null hvis brua ikke er i nærheten
 */
export function openBruNH(cls, N, bb, r = BRU_R, isCoarse = null, rC = 150) {
  if (!nearBruNH(bb, Math.max(r, isCoarse ? rC : 0))) return null;
  const px = (bb[2] - bb[0]) / N, mark = new Uint8Array(N * N); let any = false;
  for (let j = 0; j < N; j++) { const y = bb[3] - (j + 0.5) * px;
    for (let i = 0; i < N; i++) { const d = distM(bb[0] + (i + 0.5) * px, y); if (d <= r) { mark[j * N + i] = 1; any = true; } else if (isCoarse && d <= rC) mark[j * N + i] = 2; } }
  if (!any) return null;
  // Sjøkartet har et grovt intervall (f.eks. 100–500 m, ikke loddet) i skyggen under brua. Det ble en grunn flekk rundt
  // pongtongene. Nær brua (rC) får slike celler klassen til nærmeste loddete sjø i stedet, så bunnen går jevnt under brua.
  const orig = new Map(); const todo = []; for (let p = 0; p < N * N; p++) if ((mark[p] === 1 && cls[p] === -1) || (mark[p] && isCoarse && cls[p] >= 0 && isCoarse(cls[p]))) { orig.set(p, cls[p]); cls[p] = -9; todo.push(p); }
  // bredde-først fra sjøen rundt: hver celle får klassen til nærmeste sjøcelle
  let front = []; for (const p of todo) { const i = p % N, j = (p / N) | 0;
    for (const q of [i > 0 ? p - 1 : -1, i < N - 1 ? p + 1 : -1, j > 0 ? p - N : -1, j < N - 1 ? p + N : -1]) if (q >= 0 && cls[q] >= 0 && !(isCoarse && isCoarse(cls[q]))) { front.push([p, cls[q]]); break; } }
  while (front.length) {
    const next = [];
    for (const [p, c] of front) { if (cls[p] !== -9) continue; cls[p] = c; }
    for (const [p] of front) { const i = p % N, j = (p / N) | 0, c = cls[p];
      for (const q of [i > 0 ? p - 1 : -1, i < N - 1 ? p + 1 : -1, j > 0 ? p - N : -1, j < N - 1 ? p + N : -1]) if (q >= 0 && cls[q] === -9) next.push([q, c]); }
    front = next;
  }
  // ikke nådd: pongtong blir land igjen (skal ikke skje), grovt intervall beholder sin klasse
  for (const p of todo) if (cls[p] === -9) cls[p] = mark[p] === 1 && orig.get(p) === -1 ? -1 : orig.get(p);
  // pongtongene (land i sjøkartet) merkes med 3, så de fortsatt kan tegnes – bunnen under er sjø
  for (const p of todo) if (orig.get(p) === -1 && cls[p] >= 0) mark[p] = 3;
  return mark;
}
/** Fjern punkter [i, j, dybde, …] (rutenett-koordinater) som ligger innen r fra brua. */
export function dropPtsBruNH(pts, N, bb, r = BRU_R) {
  if (!pts || !pts.length || !nearBruNH(bb, r)) return pts;
  const px = (bb[2] - bb[0]) / N, out = [];
  for (let k = 0; k < pts.length; k += 3) if (distM(bb[0] + (pts[k] + 0.5) * px, bb[3] - (pts[k + 1] + 0.5) * px) > r) out.push(pts[k], pts[k + 1], pts[k + 2]);
  return out;
}
