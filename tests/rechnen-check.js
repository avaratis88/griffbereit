// node tests/rechnen-check.js [inhalte.txt]   Beispielwerte sind von Hand nachgerechnet
const assert = require('assert'), fs = require('fs'), { lesen } = require('../format.js'), R = require('../rechnen.js');
const nah = (a, b, e = 0.01) => assert(Math.abs(a - b) <= e, `${a} statt ${b}`);
// Zahlen
for (const [s, x] of [['1,5', 1.5], ['1.5', 1.5], [' 70 ', 70], ['0.125', 0.125], ['1500', 1500]]) assert.strictEqual(R.zahl(s), x);
for (const s of ['', 'abc', '1.500', '1,5,2', '7 0', '1e3', null]) assert(isNaN(R.zahl(s)), s);
assert.deepStrictEqual([R.fmt(1.5), R.fmt(1234.4), R.fmt(12345), R.fmt(0.05), R.fmt(-2)], ['1,5', '1234', '12\u202f345', '0,05', '−2']);
// Einmaldosis
const D = R.dosisLesen, K = R.konzLesen;
let d = R.dosis(D('2,5 mg/kg'), 72, 300, K('20 mg/60 ml')); nah(d.von, 180); nah(d.ml[0], 540); assert(!d.begrenzt);
d = R.dosis(D('2,5 mg/kg'), 130, 300, K('5,3 mg/ml')); nah(d.bis, 300); nah(d.ml[1], 56.6, 0.05); assert(d.begrenzt);
d = R.dosis(D('30–60 mg/kg'), 80, 4500, K('100 mg/ml')); assert.deepStrictEqual([d.von, d.bis, d.begrenzt], [2400, 4500, true]); nah(d.ml[1], 45);
d = R.dosis(D('0,3–0,4 µg/kg'), 80, 0, K('4 µg/ml')); nah(d.ml[0], 6); nah(d.ml[1], 8);
d = R.dosis(D('0,1 µg/kg'), 70, 0, K('0,05 mg/ml')); nah(d.ml[0], 0.14);
assert.strictEqual(R.dosis(D('1,5 ml/kg'), 60, 0, null).ml, null); assert.strictEqual(R.dosis(D('1 mg/kg'), 60, 0, null).ml, null);
for (const s of ['5 mg/pfund', 'mg/kg', '5–2 mg/kg', '0 mg/kg']) assert.strictEqual(D(s), null, s);
assert(isNaN(R.faktor('IE', 'mg')));
// Feste Gewichtsstufen, Grenze gehört zur oberen Stufe
const ST = R.stufenLesen('<60 kg 15 mg; <70 kg 17,5 mg; <80 kg 20 mg; <90 kg 22,5 mg; sonst 25 mg'), sd = (l, kg, k) => R.dosis(l[R.stufe(l, kg)].d, kg, 0, K(k));
for (const [kg, mg, ml] of [[45, 15, 3], [59.9, 15, 3], [60, 17.5, 3.5], [69.9, 17.5, 3.5], [70, 20, 4], [72, 20, 4], [80, 22.5, 4.5], [89.9, 22.5, 4.5], [90, 25, 5], [150, 25, 5]]) { d = sd(ST, kg, '5 mg/ml'); nah(d.bis, mg); nah(d.ml[0], ml); }
const SG = R.stufenLesen('<65 kg 0,75 mg/kg; sonst 50 mg'); nah(sd(SG, 60, '1 mg/ml').bis, 45); nah(sd(SG, 65, '1 mg/ml').bis, 50); nah(sd(SG, 100, '1 mg/ml').bis, 50);
for (const s of ['sonst 5 mg', '<60 kg 5 mg', '<70 kg 5 mg; <60 kg 6 mg; sonst 7 mg', '<60 kg 5 mg; sonst 7 µg', '<60 kg 5; sonst 7 mg', '<60 kg 5 mg; sonst 6 mg; sonst 7 mg']) assert.strictEqual(R.stufenLesen(s), null, s);
// Laufraten: Noradrenalin 0,1 µg/kg/min, 70 kg, 5 mg/50 ml = 0,1 × 70 × 60 / 100 = 4,2 ml/h
for (const [dos, x, kg, k, mlh] of [['1 µg/kg/min', 0.1, 70, '5 mg/50 ml', 4.2], ['1 µg/kg/min', 5, 80, '250 mg/50 ml', 4.8], ['1 mg/kg/h', 2, 75, '1000 mg/50 ml', 7.5], ['1 IE/kg/h', 0.1, 70, '50 IE/50 ml', 7], ['1 mg/kg/24 h', 5, 72, '20 mg/60 ml', 45], ['1 µg/kg/h', 0.7, 80, '200 µg/50 ml', 14], ['1 IE/h', 1000, NaN, '25000 IE/50 ml', 2], ['1 ml/kg/h', 0.5, 70, null, 35]]) {
  const e = D(dos), c = k && K(k); nah(R.zuMlh(x, e, kg, c), mlh, 1e-6); nah(R.zuDosis(mlh, e, kg, c), x, 1e-6); }
// Formeln
nah(R.idealgewicht(170, 'm'), 66.02); nah(R.idealgewicht(160, 'w'), 52.42); nah(6 * R.idealgewicht(180, 'm'), 450.7, 0.1);
let a = R.anionenluecke(140, 100, 10, 20); assert.deepStrictEqual([a.ag, a.korr], [30, 35]); assert.strictEqual(R.anionenluecke(140, 104, 24, NaN).korr, 12);
nah(R.winters(10), 23); nah(R.natriumKorr(130, 600, 1.6), 138); nah(R.natriumKorr(130, 600, 2.4), 142);
let n = R.natriumDefizit({ na: 115, ziel: 130, kg: 70, anteil: 0.6, grenze: 8 }); nah(n.defizit, 630); nah(n.na24, 123); nah(n.proLiter, 398 / 43); nah(n.ml24, 864.3, 0.1); nah(n.mlh, 36.01, 0.01); nah(n.stunden, 45);
nah(R.natriumDefizit({ na: 126, ziel: 130, kg: 70, anteil: 0.6, grenze: 8 }).na24, 130);
// Bedingungen
const w = (s, v) => R.ausdruck(s)(v);
assert.deepStrictEqual([w('K<6', { K: 5.9 }), w('K<6', { K: 6 }), w('K<6', {}), w('A>50 & D>0,01*A', { A: 80, D: 0.7 }), w('A>50 & D>0,01*A', { A: 80, D: 0.9 }), w('(A>=22)+(G<15)+(R<=100)>=2', { A: 24, G: 15, R: 95 })], [1, 0, null, 0, 1, 1]);
nah(w('150*2^((4-T)/4)', { T: 8 }), 75); nah(w('150*2^((4-T)/4)', { T: 12 }), 37.5); nah(w('10-3-2', {}), 5); nah(w('-(2)+5', {}), 3);
for (const s of ['K<', '(K<6', 'k<6', 'K<6)', 'alert(1)']) assert.throws(() => R.ausdruck(s), s);
// Scores
const S = (id, x) => { const r = R.score(id, x); return [r.summe, r.fertig, r.text]; };
assert.deepStrictEqual(S('gcs', { 0: 3, 1: 4, 2: 5 }), [3, true, 'schwere Bewusstseinsstörung (≤8)']); assert.strictEqual(S('gcs', { 0: 0, 1: 0, 2: 0 })[0], 15); assert.deepStrictEqual(S('gcs', { 0: 0 }), [4, false, '']); assert.strictEqual(S('gcs', undefined)[1], false);
assert.deepStrictEqual(S('wells-tvt', { 0: true, 9: true }), [-1, true, 'TVT unwahrscheinlich (<2)']); assert.strictEqual(S('wells-tvt', { 0: true, 1: true })[2], 'TVT wahrscheinlich (≥2)');
assert.strictEqual(S('wells-lae', { 0: true, 5: true })[2], 'LAE unwahrscheinlich (≤4), dreistufig: mittel'); assert.strictEqual(S('wells-lae', { 0: true, 2: true })[0], 4.5);
const max = id => R.SCORES[id].z.reduce((s, [, o]) => s + (Array.isArray(o) ? Math.max(...o.map(x => x[1])) : Math.max(0, o)), 0);
assert.deepStrictEqual(['gcs', 'wells-tvt', 'wells-lae', 'cha2ds2va', 'child-pugh', 'sofa', 'sofa2'].map(max), [15, 9, 12.5, 8, 15, 24, 24]);
assert.strictEqual(S('cha2ds2va', { 0: true, 2: 0 })[2], 'orale Antikoagulation erwägen (1)'); assert.strictEqual(S('cha2ds2va', { 2: 2 })[0], 2); assert.strictEqual(S('cha2ds2va', { 0: true })[1], false);
assert.strictEqual(S('child-pugh', { 0: 0, 1: 1, 2: 1, 3: 0, 4: 0 })[2], 'Child B (7–9)');
// %%-Zeilen
const T = z => R.daten(lesen(`%% griffbereit 1\n# 1 K\n## 1.1 T @3\n>> F @3\nq f Wert?\no a A\n+o b B\n> f-a | f-b\n${z}\n%% ende`));
let r = T('%% dosis 1.1 | X | 1–2 mg/kg | max 100 mg | konz 10 mg/ml; 5 mg/50 ml (y) | info i | quelle q\n%% lauf 1.1 | Y | 0,1 IE/kg/h | max 15 IE/h | konz 50 IE/50 ml | quelle q\n%% wert 1.1 | F | f | K: K+ [mmol/l] 1–12 | B: Alb [g/l] 5–60 =40 | K<6 & B>10 -> a h | sonst -> - nichts\n%% rechner 1.1 | gcs | perfusor');
assert.deepStrictEqual(r.fehler, []); assert.deepStrictEqual([r.dosis[0].max, r.dosis[0].konz[1].t, r.lauf[0].maxAbs, r.wert[0].felder[1].vor, R.zweig(r.wert[0], { K: 5, B: 40 }).z, R.zweig(r.wert[0], { K: 7, B: 40 }).t, R.zweig(r.wert[0], { B: 40 })], [100, 'y', 15, 40, 'a', 'nichts', null]);
assert.strictEqual(T('%% dosis 1.1 | X | stufen <60 kg 5 mg; sonst 7 mg | konz 5 mg/ml | quelle q').dosis[0].stufen.length, 2);
for (const z of ['dosis 1.1 | X | stufen <60 kg 5 mg | quelle q', 'dosis 9.9 | X | 1 mg/kg | quelle q', 'dosis 1.1 | X | 1 mg/kg', 'dosis 1.1 | X | 1 mg/h | quelle q', 'dosis 1.1 | X | 1 mg/kg | konz 5 IE/ml | quelle q', 'lauf 1.1 | X | 1 mg/kg/h | quelle q', 'wert 1.1 | G | f | K: K 1–2 | sonst -> a', 'wert 1.1 | F | f | K: K 1–2 | K<1 -> x', 'wert 1.1 | F | f | K: K 1–2 | L<1 -> a', 'wert 1.1 | F | a | K: K 1–2 | K<1 -> b', 'rechner 1.1 | nix']) assert.strictEqual(T('%% ' + z).fehler.length, 1, z);
if (process.argv[2]) { const x = R.daten(lesen(fs.readFileSync(process.argv[2], 'utf8'))); console.log(`${x.dosis.length} Dosen, ${x.lauf.length} Laufraten, ${x.wert.length} Wertabfragen, ${x.rechner.length} Zuordnungen`); if (x.fehler.length) { console.error(x.fehler.join('\n')); process.exit(1); } }
console.log('ok');
