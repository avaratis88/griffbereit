// node tests/format-check.js [inhalte.txt]
const assert = require('assert'), fs = require('fs'), { lesen } = require('../format.js');
const muster = `%% griffbereit 1
%% syn aa,bb
# 1 Kapitel
## 1.1 Thema @3-4 #wort
>> Ablauf @3 ?Hinweis
q f Frage? // eins ; zwei
o a Ziel A
+n b Ziel B
> f-a ja | f-b nein | b-f
=== Abschnitt @4
- Punkt S.3
! Achtung
| A | B
| 1 |
%% ende`;
const d = lesen(muster), t = d.th[0];
assert.deepStrictEqual([t.von, t.bis, t.g, t.f.length, t.a.length], [3, 4, ['wort'], 1, 2]);
assert.deepStrictEqual([t.f[0].r.map(r => r.length), t.f[0].e.length, t.f[0].h], [[1, 2], 3, 'Hinweis']);
assert.deepStrictEqual(t.a[1].i.map(x => x.k), ['-', '!', '|']);
for (const [von, nach] of [['f-a ja', 'f-x ja'], ['%% ende', ''], ['| 1 |', '| 1'], ['%% griffbereit 1', '#']]) assert.throws(() => lesen(muster.replace(von, nach)));
if (process.argv[2]) { const x = lesen(fs.readFileSync(process.argv[2], 'utf8')); console.log(`${x.th.length} Themen, ${x.th.reduce((n, t) => n + t.f.length, 0)} Schemata`); }
console.log('ok');
