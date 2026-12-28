// Rechenkern: Zahlen, Einheiten, Gewichtsdosen, Laufraten, Bedingungen, Formeln, Scores. Ohne Anzeige, siehe rechner-ui.js.
// Dosen stehen nicht hier, sondern als %%-Zeilen in der Inhaltsdatei. Format siehe README.
const Rechnen = (() => {
  // „1.500“ ist mehrdeutig (1,5 oder 1500) und gilt als ungültig
  const zahl = s => { const t = String(s ?? '').trim().replace('−', '-'); return /^[-+]?\d+([.,]\d+)?$/.test(t) && !/^[-+]?[1-9]\d{0,2}\.\d{3}$/.test(t) ? +t.replace(',', '.') : NaN; };
  const fmt = (x, n) => { if (!isFinite(x)) return '–'; const a = Math.abs(x); return x.toLocaleString('de-DE', { maximumFractionDigits: n ?? (a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3), useGrouping: a >= 10000 }).replace(/\./g, '\u202f').replace('-', '−'); };
  const bereich = (a, b, n) => fmt(a, n) === fmt(b, n) ? fmt(a, n) : `${fmt(a, n)}–${fmt(b, n)}`;
  // Grundeinheiten: mg, IE, mmol, ml
  const EINHEIT = { g: ['mg', 1000], mg: ['mg', 1], 'µg': ['mg', 0.001], IE: ['IE', 1], mmol: ['mmol', 1], ml: ['ml', 1] };
  const GRENZEN = { kg: [30, 300], cm: [120, 220] };
  const inGrenzen = (x, g) => isFinite(x) && x >= g[0] && x <= g[1];

  // „30–60 mg/kg“, „0,05–1 µg/kg/min“, „10 mg/kg/24 h“, „1000 IE/h“
  function dosisLesen(s) {
    const m = /^([\d,]+)(?:–([\d,]+))? (g|mg|µg|IE|mmol|ml)(\/kg)?(?:\/(min|h|24 h))?$/.exec(s.trim()); if (!m) return null;
    const a = zahl(m[1]), b = m[2] ? zahl(m[2]) : a; if (!(a > 0) || !(b >= a)) return null;
    return { a, b, e: m[3], kg: !!m[4], zeit: m[5] || '' };
  }
  // Feste Gewichtsstufen: „<60 kg 15 mg; <70 kg 17,5 mg; sonst 20 mg“, eine Stufe darf auch „0,75 mg/kg“ sein. Untere Grenze gehört zur Stufe.
  function stufenLesen(s) {
    const l = s.split(/;\s*/).map(x => { const m = /^(?:<([\d,]+) kg|(sonst)) (.+)$/.exec(x), d = m && dosisLesen(m[3]); return d && !d.zeit && d.a === d.b ? { unter: m[2] ? Infinity : zahl(m[1]), d } : null; });
    return l.length > 1 && l.every((x, i) => x && x.d.e === l[0].d.e && (i === l.length - 1) === (x.unter === Infinity) && (!i || x.unter > l[i - 1].unter)) ? l : null;
  }
  const stufe = (l, kg) => l.findIndex(x => kg < x.unter);
  // „100 mg/ml“, „5 mg/50 ml (Hinweis)“
  function konzLesen(s) {
    const m = /^([\d,]+) (g|mg|µg|IE|mmol)\/(?:([\d,]+) )?ml(?: \((.+)\))?$/.exec(s.trim()); if (!m) return null;
    const n = zahl(m[1]), ml = m[3] ? zahl(m[3]) : 1; return n > 0 && ml > 0 ? { n, e: m[2], ml, t: m[4] || '' } : null;
  }
  const faktor = (von, nach) => EINHEIT[von] && EINHEIT[nach] && EINHEIT[von][0] === EINHEIT[nach][0] ? EINHEIT[von][1] / EINHEIT[nach][1] : NaN;

  // Einmaldosis. d: {a,b,e}, max in der Einheit der Dosis
  function dosis(d, kg, max, konz) {
    const f = d.kg ? kg : 1, roh = [d.a * f, d.b * f], r = roh.map(x => max ? Math.min(x, max) : x), k = konz && konz.n * faktor(konz.e, d.e) / konz.ml;
    return { von: r[0], bis: r[1], begrenzt: !!max && roh[1] > max, ml: d.e === 'ml' ? null : k > 0 ? r.map(x => x / k) : null };
  }
  // Laufrate in beide Richtungen
  const ZEIT = { min: 60, h: 1, '24 h': 1 / 24 };
  const proMl = (d, kg, konz) => { const z = ZEIT[d.zeit] * (d.kg ? kg : 1); return d.e === 'ml' ? 1 / z : konz.n * faktor(konz.e, d.e) / konz.ml / z; };
  const zuMlh = (x, d, kg, konz) => x / proMl(d, kg, konz);
  const zuDosis = (mlh, d, kg, konz) => mlh * proMl(d, kg, konz);

  // Bedingungen: Zahlen, Variablen (A–Z), + − * / ^, Vergleiche (ergeben 1/0), & und Klammern. Fehlende Werte: null
  function ausdruck(s) {
    const t = s.match(/\d+(?:,\d+)?|[A-Z]|<=|>=|[-+*/^()<>&]/g) || []; if (t.join('') !== s.replace(/\s/g, '')) throw Error('Zeichen in „' + s + '“');
    let i = 0;
    const atom = () => { const x = t[i++]; if (x === '(') { const e = und(); if (t[i++] !== ')') throw Error('Klammer fehlt'); return e; } if (x === '-') { const e = atom(); return v => -e(v); }
      if (/^[A-Z]$/.test(x)) return v => v[x] ?? NaN; if (/^\d/.test(x)) { const n = zahl(x); return () => n; } throw Error('Ausdruck unvollständig'); };
    const kette = (unter, ops) => () => { let l = unter(); while (ops[t[i]]) { const f = ops[t[i++]], a = l, b = unter(); l = v => { const p = a(v), q = b(v); return isNaN(p) || isNaN(q) ? NaN : f(p, q); }; } return l; };
    const hoch = kette(atom, { '^': (a, b) => a ** b }), mal = kette(hoch, { '*': (a, b) => a * b, '/': (a, b) => a / b }), plus = kette(mal, { '+': (a, b) => a + b, '-': (a, b) => a - b });
    // Gleitkommarest (z. B. 0,1 + 0,2) darf keinen Grenzwert kippen
    const e = 1e-9, vgl = kette(plus, { '<': (a, b) => +(a < b - e), '>': (a, b) => +(a > b + e), '<=': (a, b) => +(a <= b + e), '>=': (a, b) => +(a >= b - e) }), und = kette(vgl, { '&': (a, b) => +!!(a && b) });
    const f = und(); if (i < t.length) throw Error('Rest in „' + s + '“'); return v => { const x = f(v); return isNaN(x) ? null : x; };
  }
  // Erste zutreffende Regel. null: es fehlt noch ein Wert
  const zweig = (w, v) => { for (const r of w.regeln) { const x = r.f ? r.f(v) : 1; if (x === null) return null; if (x) return r; } return null; };

  // %%-Zeilen der Inhaltsdatei. Fehlerhafte Zeilen und Verweise ins Leere werden übersprungen und in fehler gemeldet.
  function daten(D) {
    const R = { dosis: [], lauf: [], wert: [], rechner: [], fehler: [] };
    for (const z of D.rz || []) try {
      const p = z.t.split(' | ').map(x => x.trim()), ids = p[0].split(/,\s*/), themen = ids.map(id => D.th.find(t => t.id === id));
      if (themen.includes(undefined)) throw Error('Thema ' + ids[themen.indexOf(undefined)] + ' fehlt');
      if (z.art === 'dosis' || z.art === 'lauf') {
        const st = z.art === 'dosis' && /^stufen (.+)$/.exec(p[2] || ''), stufen = st ? stufenLesen(st[1]) : null;
        const x = { ids, t: p[1], stufen, d: st ? stufen && stufen[0].d : dosisLesen(p[2] || ''), konz: [], max: 0, maxAbs: 0, ideal: false, info: '', quelle: '' };
        if (!x.t || !x.d) throw Error('Dosis nicht lesbar');
        if (z.art === 'dosis' ? !stufen && !x.d.kg || x.d.zeit : !x.d.zeit) throw Error('Dosiseinheit passt nicht zu ' + z.art);
        for (const f of p.slice(3)) { const [, k, v] = /^(\S+) (.+)$/.exec(f) || [];
          if (k === 'max') { const m = dosisLesen(v), f = m && faktor(m.e, x.d.e); if (!f || (m.kg && z.art === 'dosis') || m.zeit !== x.d.zeit) throw Error('max nicht lesbar'); x[m.kg || !x.d.kg || z.art === 'dosis' ? 'max' : 'maxAbs'] = m.a * f; }
          else if (k === 'konz') x.konz = v.split(/;\s*/).map(s => { const c = konzLesen(s); if (!c || !(faktor(c.e, x.d.e) > 0)) throw Error('Konzentration „' + s + '“'); return c; });
          else if (k === 'gewicht' && /^(ideal|gesamt)$/.test(v)) x.ideal = v === 'ideal';
          else if (k === 'info' || k === 'quelle') x[k] = v; else throw Error('Feld „' + f + '“'); }
        if (!x.quelle) throw Error('Quelle fehlt');
        if (z.art === 'lauf' && x.d.e !== 'ml' && !x.konz.length) throw Error('Konzentration fehlt');
        R[z.art].push(x);
      } else if (z.art === 'rechner') { for (const id of p.slice(1)) if (!SCORES[id] && !FORMELN.includes(id)) throw Error('Rechner ' + id); R.rechner.push({ ids, r: p.slice(1) }); }
      else {
        const f = themen[0].f.find(f => f.t === p[1]); if (!f) throw Error('Schema „' + p[1] + '“ fehlt');
        const kn = f.r.flat().find(n => n.id === p[2]); if (!kn) throw Error('Knoten ' + p[2] + ' fehlt');
        const w = { id: ids[0], f, kn, felder: [], regeln: [] };
        for (const q of p.slice(3)) {
          let m = /^([A-Z]): (.+?)(?: \[(.+?)\])?(?: @([\w-]+)| ([\d,]+)–([\d,]+))(?: =([\d,]+))?$/.exec(q);
          if (m) { if (m[4] && !SCORES[m[4]]) throw Error('Score ' + m[4]); w.felder.push({ v: m[1], l: m[2], e: m[3] || '', score: m[4], g: [zahl(m[5]), zahl(m[6])], vor: m[7] ? zahl(m[7]) : null }); continue; }
          m = /^(.+?) -> (\w+|-)(?: (.+))?$/.exec(q); if (!m) throw Error('Regel „' + q + '“');
          if (m[2] !== '-' && !f.e.some(e => e.a === kn.id && e.b === m[2])) throw Error(`Pfeil ${kn.id}-${m[2]} fehlt`);
          if (m[2] === '-' && !m[3]) throw Error('Text fehlt'); const da = w.felder.map(x => x.v);
          if (m[1] !== 'sonst') for (const b of m[1].match(/[A-Z]/g) || []) if (!da.includes(b)) throw Error('Wert ' + b + ' fehlt');
          w.regeln.push({ f: m[1] === 'sonst' ? null : ausdruck(m[1]), wenn: m[1], z: m[2], t: m[3] || '' });
        }
        if (!w.felder.length || !w.regeln.length) throw Error('Werte oder Regeln fehlen');
        R.wert.push(w);
      }
    } catch (e) { R.fehler.push(`Zeile ${z.n}: ${e.message}`); }
    return R;
  }

  // Formeln
  const FORMELN = ['tidalvolumen', 'perfusor', 'saeure-basen', 'natrium-glukose', 'natrium-defizit'];
  const idealgewicht = (cm, sex) => (sex === 'm' ? 50 : 45.5) + 0.91 * (cm - 152.4);
  const anionenluecke = (na, cl, hco3, alb) => { const ag = na - cl - hco3; return { ag, korr: isFinite(alb) ? ag + 0.25 * (40 - alb) : ag }; };
  const winters = hco3 => 1.5 * hco3 + 8;
  const natriumKorr = (na, glu, f) => na + f * (glu - 100) / 100;          // Glukose in mg/dl
  const MMOL_GLUKOSE = 18.016;
  // Natriumdefizit und NaCl 3 % (513 mmol/l) mit Begrenzung auf den erlaubten Anstieg in 24 h
  function natriumDefizit({ na, ziel, kg, anteil, grenze }) {
    const kw = kg * anteil, delta = ziel - na, schritt = Math.min(delta, grenze), proLiter = (513 - na) / (kw + 1), ml = schritt / proLiter * 1000;
    return { kw, delta, defizit: delta * kw, schritt, na24: na + schritt, mmol24: schritt * kw, proLiter, ml24: ml, mlh: ml / 24, stunden: delta / grenze * 24 };
  }

  // Scores: Zeilen [Text, [[Auswahl, Punkte], …]]. Zeilen mit nur einer Zahl sind Ja/Nein-Kriterien.
  const SCORES = {
    gcs: { t: 'Glasgow Coma Scale', z: [
      ['Augen', [['spontan', 4], ['auf Ansprache', 3], ['auf Schmerz', 2], ['keine', 1]]],
      ['Sprache', [['orientiert', 5], ['desorientiert', 4], ['einzelne Worte', 3], ['Laute', 2], ['keine', 1]]],
      ['Motorik', [['auf Aufforderung', 6], ['gezielt auf Schmerz', 5], ['ungezielt auf Schmerz', 4], ['Beugen', 3], ['Strecken', 2], ['keine', 1]]]],
      aus: s => s <= 8 ? 'schwere Bewusstseinsstörung (≤8)' : s <= 12 ? 'mittelschwer (9–12)' : 'leicht oder keine (13–15)', q: 'Teasdale & Jennett, Lancet 1974' },
    'wells-tvt': { t: 'Wells-Score TVT', z: [['aktiver Krebs', 1], ['Lähmung, Parese oder Immobilisation (Gips) des Beins', 1], ['Bettruhe ≥3 Tage oder große OP <12 Wochen', 1], ['Schmerz entlang der tiefen Venen', 1], ['ganzes Bein geschwollen', 1], ['Unterschenkel >3 cm dicker als Gegenseite', 1], ['eindrückbares Ödem, nur betroffenes Bein', 1], ['oberflächliche Kollateralvenen (nicht varikös)', 1], ['frühere TVT', 1], ['Alternativdiagnose mindestens ebenso wahrscheinlich', -2]],
      aus: s => s >= 2 ? 'TVT wahrscheinlich (≥2)' : 'TVT unwahrscheinlich (<2)', q: 'Wells, N Engl J Med 2003' },
    'wells-lae': { t: 'Wells-Score Lungenembolie', z: [['klinische Zeichen einer TVT', 3], ['LAE wahrscheinlicher als Alternativdiagnose', 3], ['HF >100/min', 1.5], ['Immobilisation oder OP in den letzten 4 Wochen', 1.5], ['frühere TVT oder LAE', 1.5], ['Hämoptysen', 1], ['aktiver Krebs', 1]],
      aus: s => (s > 4 ? 'LAE wahrscheinlich (>4)' : 'LAE unwahrscheinlich (≤4)') + (s < 2 ? ', dreistufig: niedrig' : s <= 6 ? ', dreistufig: mittel' : ', dreistufig: hoch'), q: 'Wells, Thromb Haemost 2000' },
    cha2ds2va: { t: 'CHA2DS2-VA', z: [['Herzinsuffizienz (Klinik oder LVEF ≤40 %)', 1], ['Hypertonie', 1], ['Alter', [['<65', 0], ['65–74', 1], ['≥75', 2]]], ['Diabetes mellitus', 1], ['Schlaganfall, TIA oder arterielle Thromboembolie', 2], ['Gefäßerkrankung (KHK, pAVK, Aortenplaque)', 1]],
      aus: s => s >= 2 ? 'orale Antikoagulation empfohlen (≥2)' : s === 1 ? 'orale Antikoagulation erwägen (1)' : 'keine Antikoagulation allein wegen des Scores (0)', h: 'Ohne Geschlecht. Gilt nicht bei mechanischer Klappe oder mittel- bis hochgradiger Mitralstenose.', q: 'ESC-Leitlinie Vorhofflimmern 2024' },
    'child-pugh': { t: 'Child-Pugh', z: [
      ['Aszites', [['nein', 1], ['wenig', 2], ['mäßig oder viel', 3]]], ['Bilirubin mg/dl', [['<2', 1], ['2–3', 2], ['>3', 3]]], ['Albumin g/dl', [['>3,5', 1], ['2,8–3,5', 2], ['<2,8', 3]]],
      ['INR', [['<1,7', 1], ['1,7–2,3', 2], ['>2,3', 3]]], ['Enzephalopathie', [['keine', 1], ['Grad 1–2', 2], ['Grad 3–4', 3]]]],
      aus: s => s <= 6 ? 'Child A (5–6)' : s <= 9 ? 'Child B (7–9)' : 'Child C (10–15)', h: 'Bei PBC/PSC gelten andere Bilirubingrenzen.', q: 'Pugh, Br J Surg 1973, INR statt Prothrombinzeit' },
    sofa2: { t: 'SOFA-2 (2025)', z: [
      ['Gehirn (GCS)', [['15', 0], ['13–14 oder Delirmedikation', 1], ['9–12', 2], ['6–8', 3], ['3–5', 4]]],
      ['Atmung (PaO2/FiO2 mmHg)', [['>300', 0], ['≤300', 1], ['≤225', 2], ['≤150 + Atemunterstützung', 3], ['≤75 + Atemunterstützung oder ECMO', 4]]],
      ['Kreislauf (NA + Adrenalin µg/kg/min)', [['MAP ≥70', 0], ['MAP <70', 1], ['≤0,2 oder anderer Vasopressor/Inotropikum', 2], ['>0,2–0,4 oder ≤0,2 + anderes', 3], ['>0,4 oder >0,2–0,4 + anderes oder mechanisch', 4]]],
      ['Leber (Bilirubin mg/dl)', [['≤1,2', 0], ['≤3', 1], ['≤6', 2], ['≤12', 3], ['>12', 4]]],
      ['Niere (Krea mg/dl, Urin ml/kg/h)', [['≤1,2', 0], ['≤2 oder <0,5 für 6–12 h', 1], ['≤3,5 oder <0,5 für ≥12 h', 2], ['>3,5 oder <0,3 für ≥24 h oder Anurie ≥12 h', 3], ['Nierenersatz oder Kriterien dafür', 4]]],
      ['Gerinnung (Thrombozyten /nl)', [['>150', 0], ['≤150', 1], ['≤100', 2], ['≤80', 3], ['≤50', 4]]]],
      aus: s => `${s} von 24`, h: 'Schlechtester Wert in 24 h. Vasoaktiva zählen ab 1 h Dauerinfusion. Atemunterstützung: HFNC, CPAP, NIV oder invasiv. Sedierte: GCS vor Sedierung. Die Sepsis-3-Grenze (Anstieg ≥2) wurde mit dem SOFA von 1996 festgelegt.', q: 'Ranzani, JAMA 2025' },
    sofa: { t: 'SOFA (1996)', z: [
      ['Atmung (PaO2/FiO2 mmHg)', [['≥400', 0], ['<400', 1], ['<300', 2], ['<200 + Beatmung', 3], ['<100 + Beatmung', 4]]],
      ['Gerinnung (Thrombozyten /nl)', [['≥150', 0], ['<150', 1], ['<100', 2], ['<50', 3], ['<20', 4]]],
      ['Leber (Bilirubin mg/dl)', [['<1,2', 0], ['1,2–1,9', 1], ['2–5,9', 2], ['6–11,9', 3], ['≥12', 4]]],
      ['Kreislauf (Katecholamine µg/kg/min)', [['MAP ≥70', 0], ['MAP <70', 1], ['Dobutamin oder Dopamin ≤5', 2], ['NA/Adrenalin ≤0,1 oder Dopamin >5', 3], ['NA/Adrenalin >0,1 oder Dopamin >15', 4]]],
      ['ZNS (GCS)', [['15', 0], ['13–14', 1], ['10–12', 2], ['6–9', 3], ['<6', 4]]],
      ['Niere (Krea mg/dl, Urin)', [['<1,2', 0], ['1,2–1,9', 1], ['2–3,4', 2], ['3,5–4,9 oder <500 ml/d', 3], ['≥5 oder <200 ml/d', 4]]]],
      aus: s => `${s} von 24`, h: 'Sepsis-3: Infektion + Anstieg um ≥2 Punkte gegenüber dem Ausgangswert (unbekannt: 0).', q: 'Vincent, Intensive Care Med 1996; Sepsis-3, JAMA 2016' }
  };
  // wahl: je Zeile Index der Auswahl oder true/false. Ja/Nein-Kriterien zählen unangetippt als „nein“, sobald etwas angetippt oder bestätigt ist.
  function score(id, wahl) {
    const S = SCORES[id]; let s = 0, offen = 0;
    S.z.forEach(([, o], i) => { if (Array.isArray(o)) wahl?.[i] == null ? offen++ : s += o[wahl[i]][1]; else if (wahl?.[i]) s += o; });
    return { summe: s, offen, fertig: !!wahl && !offen, text: !!wahl && !offen ? S.aus(s) : '' };
  }
  return { zahl, fmt, bereich, inGrenzen, GRENZEN, dosisLesen, stufenLesen, stufe, konzLesen, faktor, dosis, zuMlh, zuDosis, ausdruck, zweig, daten, FORMELN, idealgewicht, anionenluecke, winters, natriumKorr, MMOL_GLUKOSE, natriumDefizit, SCORES, score };
})();
if (typeof module !== 'undefined') module.exports = Rechnen;
