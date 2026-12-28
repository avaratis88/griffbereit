// Anzeige der Rechner. Gerechnet wird in rechnen.js, das Aussehen steht in rechner.css.
// Eingaben gelten für den aktuellen Patienten, liegen nur im Arbeitsspeicher und verfallen nach PAUSE ohne Bedienung.
const Rechner = (() => {
  const R = Rechnen, PAUSE = 30 * 60e3, KG = 'Gewicht|kg', CM = 'Größe|cm';
  let RD = { dosis: [], lauf: [], wert: [], rechner: [] }, H, P, AUS = [], WERT = [], gemeldet = '';
  const leer = () => ({ v: {}, w: {}, s: {}, l: {}, seit: 0, zeit: Date.now() });
  P = leer();
  const benutzt = () => Object.values(P.v).some(Boolean) || Object.keys(P.s).length > 0 || Object.values(P.l).some(x => x.d || x.r) || !!P.w.sex;
  const esc = s => H.esc(s), txt = s => H.txt(s);

  // Bausteine: Feld, Auswahl, Ausgabe
  const wert = (k, g) => { const x = R.zahl(P.v[k]); return R.inGrenzen(x, g) ? x : NaN; };
  const kg = () => wert(KG, R.GRENZEN.kg), cm = () => wert(CM, R.GRENZEN.cm), ideal = () => isNaN(cm()) || !P.w.sex ? NaN : R.idealgewicht(cm(), P.w.sex);
  const feld = (l, e, g, platz = '') => { const k = l + '|' + e;
    return `<label class="rf"><span>${esc(l)}${e ? ` <small>${esc(e)}</small>` : ''}</span><input type="text" inputmode="decimal" autocomplete="off" data-wf="${esc(k)}" data-g="${g.join(' ')}" placeholder="${esc(platz)}" value="${esc(P.v[k] || '')}"><small class="rx" data-x="${esc(k)}" hidden>${R.fmt(g[0])} bis ${R.fmt(g[1])}</small></label>`; };
  const wahl = (k, l, o) => `<label class="rf"><span>${esc(l)}</span><select data-w="${esc(k)}">${o.map(([v, t]) => `<option value="${esc(v)}"${(P.w[k] ?? o[0][0]) === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const aus = f => `<div class="ra" data-a="${AUS.push(f) - 1}">${f()}</div>`;
  const fehlt = s => `<p class="rl">${s}</p>`, erg = (b, t = '') => `<p class="re"><b>${b}</b>${t ? ` ${t}` : ''}</p>`, weg = s => `<p class="rw2">${s}</p>`, warn = s => `<p class="rwa">${s}</p>`;
  const patient = (lang, nurKg) => `<div class="rg">${feld('Gewicht', 'kg', R.GRENZEN.kg)}${lang ? feld('Größe', 'cm', R.GRENZEN.cm) + (nurKg ? '' : wahl('sex', 'Geschlecht', [['', 'wählen'], ['w', 'weiblich'], ['m', 'männlich']])) : ''}</div>${aus(() => { const k = kg(); return k < 40 || k > 200 ? warn(`${R.fmt(k)} kg: Eingabe prüfen. Die Dosen gelten für Erwachsene.`) : ''; })}`;

  // Konzentration: Vorgaben aus der Inhaltsdatei oder eigene Eingabe
  const konzText = c => `${R.fmt(c.n)} ${c.e}/${c.ml === 1 ? '' : R.fmt(c.ml) + ' '}ml${c.t ? ` (${c.t})` : ''}`;
  const konzWahl = (id, l) => l.length ? `<div class="rg">${wahl('k' + id, 'Konzentration', [...l.map((c, i) => [String(i), konzText(c)]), ['x', 'andere …']])}<div class="rg" data-wenn="k${id}=x">${feld('Menge ' + id, l[0].e, [0.0001, 1e6])}${feld('Volumen ' + id, 'ml', [0.1, 5000])}</div></div>` : '';
  const konz = (id, l) => { const w = P.w['k' + id] ?? '0'; if (w !== 'x') return l[+w];
    const n = wert(`Menge ${id}|${l[0].e}`, [0.0001, 1e6]), ml = wert(`Volumen ${id}|ml`, [0.1, 5000]); return n && ml ? { n, e: l[0].e, ml, t: '' } : null; };
  const menge = (a, b, e) => e === 'µg' && a >= 1000 ? R.bereich(a / 1000, b / 1000) + ' mg' : R.bereich(a, b) + ' ' + e;
  const dText = d => `${R.bereich(d.a, d.b)} ${d.e}${d.kg ? '/kg' : ''}${d.zeit ? '/' + d.zeit : ''}`;

  const stufeText = (l, j) => j === 0 ? `&lt;${R.fmt(l[0].unter)} kg` : l[j].unter === Infinity ? `ab ${R.fmt(l[j - 1].unter)} kg` : `${R.fmt(l[j - 1].unter)} bis &lt;${R.fmt(l[j].unter)} kg`;

  // Einmaldosis nach Gewicht
  const dosisZeile = (x, i) => `<li class="rd"><h3>${esc(x.t)}</h3>${aus(() => {
    const g = x.ideal ? ideal() : kg(); if (isNaN(g)) return fehlt(`${x.stufen ? 'Feste Gewichtsstufen, ' + x.stufen.map((s, j) => `${stufeText(x.stufen, j)} ${dText(s.d)}`).join(', ') : dText(x.d)}: ${x.ideal ? 'Größe und Geschlecht' : 'Gewicht'} eingeben`);
    const c = x.konz.length ? konz('d' + i, x.konz) : null, j = x.stufen ? R.stufe(x.stufen, g) : -1, d = j < 0 ? x.d : x.stufen[j].d, r = R.dosis(d, g, x.max, c);
    return erg(menge(r.von, r.bis, x.d.e), r.ml ? `= ${R.bereich(...r.ml)} ml` : '')
      + weg(`${j < 0 ? '' : `Feste Stufe ${stufeText(x.stufen, j)}: `}${dText(d)}${d.kg ? ` × ${R.fmt(g)} kg ${x.ideal ? 'Idealgewicht' : 'Gesamtgewicht'}` : ''}${r.ml ? `, ${konzText(c)}` : ''}. ${x.max ? `Höchstdosis ${menge(x.max, x.max, x.d.e)}` : x.stufen && !x.stufen.at(-1).d.kg ? `Höchste Stufe ${dText(x.stufen.at(-1).d)}` : 'Keine Höchstdosis hinterlegt'}`)
      + (r.begrenzt ? warn('Auf die Höchstdosis begrenzt') : ''); })}${konzWahl('d' + i, x.konz)}<p class="rq">${x.info ? txt(x.info) + '. ' : ''}Quelle: ${txt(x.quelle)}</p></li>`;

  // Laufrate, Eingabe von beiden Seiten. Führend ist das zuletzt bearbeitete Feld, auch wenn sich das Gewicht ändert.
  const RATE = [0.01, 999], rate = x => x.d.e === 'ml' ? [0.01, 9999] : RATE;
  function laufRechnen(id, x) {
    const s = P.l[id] || {}, c = x.konz.length ? konz('l' + id, x.konz) : x.frei ? x.frei() : null, g = x.d.kg ? kg() : 1, ok = !isNaN(g) && (c || x.d.e === 'ml');
    let d = NaN, r = NaN;
    if (s.fuehrt === 'r') { r = R.zahl(s.r); if (!R.inGrenzen(r, rate(x))) r = NaN; d = ok ? R.zuDosis(r, x.d, g, c) : NaN; }
    else if (s.fuehrt === 'd') { d = R.zahl(s.d); if (!(d > 0)) d = NaN; r = ok ? R.zuMlh(d, x.d, g, c) : NaN; }
    return { s, c, g, ok, d, r };
  }
  const einheit = d => `${d.e}${d.kg ? '/kg' : ''}/${d.zeit}`, mlh = x => R.fmt(x, x < 1 ? 2 : 1);
  const laufFelder = (id, x) => { const s = P.l[id] || {}; LAUF[id] = x;
    return `<div class="rg"><label class="rf"><span>Dosis <small>${einheit(x.d)}</small></span><input type="text" inputmode="decimal" autocomplete="off" data-l="${id}" data-r="d" value="${esc(s.d || '')}"></label><label class="rf"><span>Laufrate <small>ml/h</small></span><input type="text" inputmode="decimal" autocomplete="off" data-l="${id}" data-r="r" value="${esc(s.r || '')}"></label></div>${aus(() => {
      const { c, g, ok, d, r, s } = laufRechnen(id, x); let h = '';
      if (!ok) return fehlt(isNaN(g) ? 'Gewicht eingeben' : 'Konzentration eingeben');
      if (x.d.a) h += weg(`Üblich ${dText(x.d)} = ${R.bereich(R.zuMlh(x.d.a, x.d, g, c), R.zuMlh(x.d.b, x.d, g, c), 1)} ml/h${x.maxAbs ? `, höchstens ${R.fmt(x.maxAbs)} ${x.d.e}/${x.d.zeit}` : ''}`);
      if ((s.fuehrt && s[s.fuehrt]) && isNaN(s.fuehrt === 'd' ? d : r)) return h + warn(s.fuehrt === 'r' ? 'Laufrate als Zahl eingeben, höchstens 999 ml/h' : 'Dosis als Zahl eingeben');
      if (isNaN(d) || isNaN(r)) return h;
      h = erg(`${R.fmt(d)} ${einheit(x.d)}`, `= ${mlh(r)} ml/h`) + h;
      if (x.d.e !== 'ml') h += weg(`ml/h = Dosis${x.d.kg ? ' × kg' : ''}${x.d.zeit === 'min' ? ' × 60' : x.d.zeit === '24 h' ? ' / 24' : ''} / Konzentration${x.d.kg ? `, ${R.fmt(g)} kg` : ''}, ${konzText(c)}`);
      if (x.maxAbs && d * (x.d.kg ? g : 1) > x.maxAbs * 1.0001) h += warn(`Über der Höchstdosis von ${R.fmt(x.maxAbs)} ${x.d.e}/${x.d.zeit}${c ? ` (${mlh(x.maxAbs / g / (R.zuDosis(1, x.d, g, c)))} ml/h)` : ''}`);
      if (x.max && d > x.max * 1.0001) h += warn(`Über der Höchstdosis von ${R.fmt(x.max)} ${einheit(x.d)}`);
      if (x.d.a && (d < x.d.a * 0.99 || d > x.d.b * 1.01)) h += warn('Außerhalb des üblichen Bereichs, Eingabe prüfen');
      if (r > 999) h += warn('Laufrate über 999 ml/h, Pumpe prüfen');
      return h; })}`; };
  let LAUF = {};
  const laufZeile = (x, i) => `<li class="rd"><h3>${esc(x.t)}</h3>${konzWahl('l' + i, x.konz)}${laufFelder(String(i), x)}<p class="rq">${x.info ? txt(x.info) + '. ' : ''}Quelle: ${txt(x.quelle)}</p></li>`;
  const FREI = ['µg/kg/min', 'µg/kg/h', 'mg/kg/h', 'µg/min', 'µg/h', 'mg/h', 'IE/kg/h', 'IE/h', 'mmol/h'];
  function perfusor() {
    const w = P.w.mittel ?? '', i = +w, x = w && w !== 'frei' ? RD.lauf[i] : null;
    const kopf = `${patient(false)}<div class="rg">${wahl('mittel', 'Wirkstoff', [['', 'wählen'], ...RD.lauf.map((x, i) => [String(i), x.t]).sort((a, b) => a[1].localeCompare(b[1], 'de')), ['frei', 'freie Eingabe']])}</div>`;
    if (x) return kopf + `<ul class="rds">${laufZeile(x, i)}</ul>`;
    if (w !== 'frei') return kopf;
    const m = /^(\S+?)(\/kg)?\/(\w+)$/.exec(P.w.freiE || FREI[0]), me = m[1] === 'µg' ? 'mg' : m[1];
    return kopf + `<div class="rg">${wahl('freiE', 'Dosiseinheit', FREI.map(e => [e, e]))}${feld('Wirkstoffmenge', me, [0.001, 1e6])}${feld('Spritzenvolumen', 'ml', [1, 5000], '50')}</div>`
      + laufFelder('frei' + FREI.indexOf(P.w.freiE || FREI[0]), { d: { a: 0, b: 0, e: m[1], kg: !!m[2], zeit: m[3] }, konz: [], frei: () => { const n = wert('Wirkstoffmenge|' + me, [0.001, 1e6]), ml = P.v['Spritzenvolumen|ml'] ? wert('Spritzenvolumen|ml', [1, 5000]) : 50; return n && ml ? { n, e: me, ml, t: '' } : null; } });
  }

  // Formelrechner
  const NA = ['Na+', 'mmol/l', [90, 190]], CL = ['Cl−', 'mmol/l', [60, 150]], HCO = ['HCO3−', 'mmol/l', [1, 50]], ALB = ['Albumin', 'g/l', [5, 60]], CO2 = ['PaCO2', 'mmHg', [10, 200]];
  const f = (x, p) => feld(...x, p), w = x => wert(x[0] + '|' + x[1], x[2]);
  const RECHNER = {
    tidalvolumen: { t: 'Idealgewicht und Tidalvolumen', h: () => patient(true) + aus(() => { const g = ideal(); if (isNaN(g)) return fehlt('Größe und Geschlecht eingeben');
      return erg(`Idealgewicht ${R.fmt(g, 1)} kg`) + erg(`${R.fmt(6 * g, 0)} ml`, 'bei 6 ml/kg (ARDS)') + erg(`${R.bereich(6 * g, 8 * g, 0)} ml`, 'bei 6–8 ml/kg (lungengesund)') + weg(`${P.w.sex === 'm' ? '50' : '45,5'} + 0,91 × (${R.fmt(cm())} − 152,4)`); }), q: 'ARDS Network, N Engl J Med 2000' },
    perfusor: { t: 'Perfusor: Dosis und Laufrate', h: () => `<div id="perf">${perfusor()}</div>`, q: 'Umrechnung über Gewicht und Konzentration, übliche Bereiche siehe Wirkstoff' },
    'saeure-basen': { t: 'Anionenlücke und erwartetes PaCO2', h: () => `<div class="rg">${f(NA)}${f(CL)}${f(HCO)}${f(ALB, '40')}${f(CO2)}</div>` + aus(() => {
      const na = w(NA), cl = w(CL), h = w(HCO), alb = w(ALB), co = w(CO2); let o = '';
      if (![na, cl, h].some(isNaN)) { const a = R.anionenluecke(na, cl, h, alb), x = a.korr;
        o += erg(`Anionenlücke ${R.fmt(x, 1)} mmol/l`, x > 16 ? 'erhöht (>16)' : x < 8 ? 'niedrig (<8), Messwerte prüfen' : 'normal (12 ± 4)')
          + weg(`Na − Cl − HCO3 = ${R.fmt(a.ag, 1)}${isNaN(alb) ? ', ohne Albuminkorrektur' : `, + 0,25 × (40 − ${R.fmt(alb)})`}. Ohne Kalium gerechnet, Laborgrenzen beachten`); }
      else o += fehlt('Für die Anionenlücke: Na+, Cl− und HCO3− eingeben');
      if (h < 22) { const e = R.winters(h); o += erg(`Erwartetes PaCO2 ${R.bereich(e - 2, e + 2, 1)} mmHg`, isNaN(co) ? '' : co > e + 2 ? 'gemessen höher: zusätzliche respiratorische Azidose' : co < e - 2 ? 'gemessen niedriger: zusätzliche respiratorische Alkalose' : 'gemessen passend: angemessen kompensiert') + weg(`Winters: 1,5 × ${R.fmt(h)} + 8 ± 2, nur bei metabolischer Azidose`); }
      else if (!isNaN(h)) o += weg('Erwartetes PaCO2 nach Winters nur bei metabolischer Azidose (HCO3 <22)');
      return o; }), q: 'Albuminkorrektur: Figge, Crit Care Med 1998; PaCO2: Albert, Ann Intern Med 1967' },
    'natrium-glukose': { t: 'Natrium bei Hyperglykämie', h: () => `<div class="rg">${f(NA)}${wahl('gluE', 'Glukose in', [['mg/dl', 'mg/dl'], ['mmol/l', 'mmol/l']])}<div data-wenn="gluE=mg/dl">${feld('Glukose', 'mg/dl', [10, 2000])}</div><div data-wenn="gluE=mmol/l">${feld('Glukose', 'mmol/l', [0.5, 111])}</div></div>` + aus(() => {
      const na = w(NA), g = P.w.gluE === 'mmol/l' ? wert('Glukose|mmol/l', [0.5, 111]) * R.MMOL_GLUKOSE : wert('Glukose|mg/dl', [10, 2000]);
      if (isNaN(na) || isNaN(g)) return fehlt('Na+ und Glukose eingeben'); if (g <= 100) return erg(`${R.fmt(na)} mmol/l`, 'keine Korrektur bei Glukose ≤100 mg/dl');
      return erg(`Korrigiertes Na+ ${R.fmt(R.natriumKorr(na, g, 1.6), 1)} mmol/l`, 'mit Faktor 1,6 (Katz)') + erg(`${R.fmt(R.natriumKorr(na, g, 2.4), 1)} mmol/l`, 'mit Faktor 2,4 (Hillier)') + weg(`Na + Faktor × (${R.fmt(g, 0)} − 100) / 100. Über 400 mg/dl unterschätzt 1,6 den Effekt`); }), q: 'Katz, N Engl J Med 1973; Hillier, Am J Med 1999' },
    'natrium-defizit': { t: 'Natriumdefizit und Korrekturrate', h: () => patient(false) + `<div class="rg">${f(NA)}${feld('Ziel-Na+', 'mmol/l', [110, 140], '130')}${wahl('kw', 'Körperwasser', [['', 'wählen'], ['0.6', 'Mann 60 %'], ['0.5', 'Frau oder älterer Mann 50 %'], ['0.45', 'ältere Frau 45 %']])}${wahl('grenze', 'Höchster Anstieg in 24 h', [['8', '8 mmol/l: >48 h oder unklar'], ['6', '6 mmol/l: Risiko für Demyelinisierung'], ['10', '10 mmol/l: sicher akut']])}</div>` + aus(() => {
      const na = w(NA), k = kg(), z = P.v['Ziel-Na+|mmol/l'] ? wert('Ziel-Na+|mmol/l', [110, 140]) : 130, a = +(P.w.kw || 0), gr = +(P.w.grenze || 8);
      if ([na, k, z].some(isNaN) || !a) return fehlt('Gewicht, Na+ und Körperwasser eingeben'); if (na >= 135) return fehlt('Na+ ab 135 mmol/l: keine Hyponatriämie'); if (na >= z) return fehlt('Ziel ist bereits erreicht');
      const r = R.natriumDefizit({ na, ziel: z, kg: k, anteil: a, grenze: gr });
      return erg(`Natriumdefizit ${R.fmt(r.defizit, 0)} mmol`, `bis ${R.fmt(z)} mmol/l`) + weg(`(${R.fmt(z)} − ${R.fmt(na)}) × ${R.fmt(k)} kg × ${R.fmt(a)}`)
        + erg(`Nach 24 h höchstens ${R.fmt(r.na24)} mmol/l`, r.delta > gr ? `Ziel frühestens nach ${R.fmt(r.stunden, 0)} h` : 'Ziel liegt innerhalb der Grenze')
        + erg(`NaCl 3 %: ${R.fmt(r.ml24, 0)} ml in 24 h = ${R.fmt(r.mlh, 1)} ml/h`, `für +${R.fmt(r.schritt)} mmol/l`) + weg(`1 l NaCl 3 % hebt um (513 − Na) / (Körperwasser + 1) = ${R.fmt(r.proLiter, 1)} mmol/l`)
        + warn('Nur Startwert: Der Anstieg ist oft schneller, vor allem bei Wasserdiurese und Kaliumgabe. Na+ engmaschig kontrollieren, bei schweren Symptomen Bolustherapie nach Schema.'); }), q: 'Adrogué & Madias, N Engl J Med 2000; Grenzen: Europäische Leitlinie Hyponatriämie 2014 (10 mmol/l am 1. Tag, dann 8/d), 6 mmol/l als vorsichtigere Grenze bei Risiko' }
  };
  // Scores
  const scoreH = id => { const S = R.SCORES[id], ja = S.z.some(z => !Array.isArray(z[1]));
    return `<div class="rs">${S.z.map(([l, o], i) => Array.isArray(o) ? `<fieldset><legend>${esc(l)}</legend>${o.map(([t, p], j) => `<button type="button" data-s="${id}" data-i="${i}" data-j="${j}"><span>${esc(t)}</span><b>${p}</b></button>`).join('')}</fieldset>` : `<button type="button" data-s="${id}" data-i="${i}"><span>${esc(l)}</span><b>${o > 0 ? '+' : ''}${R.fmt(o)}</b></button>`).join('')}</div>`
      + aus(() => { const r = R.score(id, P.s[id]); return P.s[id] ? erg(`${r.fertig ? '' : 'Bisher '}${R.fmt(r.summe)} Punkte`, r.fertig ? r.text : `noch ${r.offen} ${r.offen === 1 ? 'Zeile' : 'Zeilen'} offen`) : fehlt(ja ? 'Zutreffendes antippen' : 'In jeder Zeile einen Wert antippen'); })
      + `<p class="rk">${ja && S.z.every(z => !Array.isArray(z[1])) ? `<button type="button" data-null="${id}">Nichts trifft zu</button>` : ''}<button type="button" data-weg="${id}">Zurücksetzen</button></p>${S.h ? `<p class="rq">${esc(S.h)}</p>` : ''}`; };
  const titel = id => (RECHNER[id] || R.SCORES[id]).t;
  const klapp = (id, auf) => `<details class="rz" id="rz-${id}"${auf ? ' open' : ''}><summary>${esc(titel(id))}</summary><div class="ri">${RECHNER[id] ? RECHNER[id].h() : scoreH(id)}<p class="rq">Quelle: ${esc((RECHNER[id] || R.SCORES[id]).q)}</p></div></details>`;

  // Themenseite
  const zu = t => ({ d: RD.dosis.map((x, i) => [x, i]).filter(([x]) => x.ids.includes(t.id)), l: RD.lauf.map((x, i) => [x, i]).filter(([x]) => x.ids.includes(t.id)), r: RD.rechner.filter(x => x.ids.includes(t.id)).flatMap(x => x.r) });
  const hat = t => { const z = zu(t); return z.d.length + z.l.length + z.r.length > 0; };
  function block(t) { const { d, l, r } = zu(t); if (!hat(t)) return ''; const id = d.some(([x]) => x.ideal);
    return `<section class="sek" id="rz"><h2>Rechner</h2>${d.length || l.length ? patient(id) : ''}
      ${d.length ? `<ul class="rds">${d.map(([x, i]) => dosisZeile(x, i)).join('')}</ul>` : ''}${l.length ? `<h3 class="rh">Laufraten</h3><ul class="rds">${l.map(([x, i]) => laufZeile(x, i)).join('')}</ul>` : ''}
      ${r.map(id => klapp(id, r.length === 1 && !d.length && !l.length)).join('')}</section>`; }

  // Werte im Fließschema: in der Schemaansicht alle Felder des Schemas, im Schrittmodus nur die des Knotens
  function werte(schema, i, knoten) {
    const l = RD.wert.filter(x => x.f === schema && (!knoten || x.kn.id === knoten)); if (!l.length) return ''; const da = new Set;
    const fe = l.flatMap(x => x.felder).filter(x => { const k = x.score || x.l + '|' + x.e; return !da.has(k) && da.add(k); });
    const h = `<div class="rg">${fe.map(x => x.score ? `<button type="button" class="rb" data-auf="${x.score}">${esc(titel(x.score))} öffnen</button>` : feld(x.l, x.e, x.g, x.vor == null ? '' : R.fmt(x.vor))).join('')}</div>` + l.map(x => { WERT.push({ x, i });
      return aus(() => { const r = zweig(x); if (!r) return ''; const z = r.z !== '-' && schema.r.flat().find(n => n.id === r.z);
        return `<p class="rt">${knoten ? '' : `<span>${esc(x.kn.t)}</span> `}<b>${z ? esc(z.t) : esc(r.t)}</b>${z && r.t ? ` <span>${esc(r.t)}</span>` : ''}</p>`; }); }).join('');
    return knoten || fe.length < 5 ? `<div class="we">${h}</div>` : `<details class="we"><summary>Werte eintragen, passender Kasten wird markiert</summary>${h}</details>`;
  }
  const zweig = x => { const v = {}; for (const y of x.felder) { if (y.score) { const s = R.score(y.score, P.s[y.score]); if (s.fertig) v[y.v] = s.summe; } else { const k = y.l + '|' + y.e, z = wert(k, y.g); v[y.v] = !P.v[k] && y.vor != null ? y.vor : z; } }
    // Ohne jede eigene Eingabe oder mit einer ungültigen keine Aussage
    if (x.felder.some(y => v[y.v] === undefined || isNaN(v[y.v]))) return null; return R.zweig(x, v); };

  // Übersichtsseite #rechner, #rechner/perfusor
  function seite(offen) { const th = H.themen().filter(t => { const z = zu(t); return z.d.length + z.l.length; });
    return `<div class="seite"><h1>Rechner</h1><p class="meta">Eingaben bleiben nur für den aktuellen Patienten im Speicher. „Neuer Patient“, 30 Minuten Pause oder Schließen löschen sie.</p>
      ${R.FORMELN.map(id => klapp(id, id === offen)).join('')}<h2>Scores</h2>${Object.keys(R.SCORES).map(id => klapp(id, id === offen)).join('')}
      ${th.length ? `<h2>Dosis nach Gewicht</h2><ul class="tl">${th.map(t => `<li><a href="#t${t.id}/rz"><span>${esc(t.id)}</span><b>${esc(t.t)}</b><span>${zu(t).d.length + zu(t).l.length}</span></a></li>`).join('')}</ul>` : ''}</div>`; }
  const suche = passt => [...R.FORMELN, ...Object.keys(R.SCORES)].filter(id => passt('Rechner Score ' + titel(id))).map(id => ({ id, t: titel(id) }));

  // Ergebnisse, Hinweise und Markierungen nachführen. Eingabefelder bleiben stehen, damit der Fokus nicht springt.
  function nach() {
    const aktiv = document.activeElement;
    document.querySelectorAll('[data-wf]').forEach(e => { const k = e.dataset.wf, x = R.zahl(P.v[k]), falsch = !!P.v[k] && !R.inGrenzen(x, e.dataset.g.split(' ').map(Number)); if (e !== aktiv && e.value !== (P.v[k] || '')) e.value = P.v[k] || ''; e.setAttribute('aria-invalid', falsch); const h = e.parentNode.querySelector('.rx'); h.hidden = !falsch; });
    document.querySelectorAll('[data-w]').forEach(e => { const v = P.w[e.dataset.w] ?? e.options[0].value; if (e.value !== v) e.value = v; });
    document.querySelectorAll('[data-wenn]').forEach(e => { const [k, v] = e.dataset.wenn.split('='); e.hidden = (P.w[k] ?? (k === 'gluE' ? 'mg/dl' : '')) !== v; });
    document.querySelectorAll('[data-l]').forEach(e => { const id = e.dataset.l, a = e.dataset.r, s = P.l[id]; if (!s || !LAUF[id]) return; if (s.fuehrt !== a) { const r = laufRechnen(id, LAUF[id]); s[a] = a === 'd' ? (isNaN(r.d) ? '' : R.fmt(r.d)) : isNaN(r.r) ? '' : mlh(r.r); } if (e !== aktiv && e.value !== s[a]) e.value = s[a] || ''; });
    document.querySelectorAll('[data-s]').forEach(e => { const { s, i, j } = e.dataset, v = P.s[s]?.[i]; e.setAttribute('aria-pressed', j === undefined ? !!v : v === +j); });
    document.querySelectorAll('[data-a]').forEach(e => { const h = AUS[e.dataset.a]?.() ?? ''; if (e.innerHTML !== h) e.innerHTML = h; });
    // Ziel ist der Knoten (data-n) und der Pfeil dorthin (data-e = Index in f.e), im Schrittmodus die Antwort (data-b)
    document.querySelectorAll('.treffer').forEach(e => e.classList.remove('treffer')); document.querySelectorAll('[data-e].an').forEach(e => e.classList.remove('an'));
    for (const { x, i } of WERT) { const r = zweig(x), s = document.getElementById('a' + i); if (!r || r.z === '-' || !s) continue; const sf = s.querySelector('.sf');
      if (sf) { if (sf.querySelector(`[data-n="${x.kn.id}"]`)) sf.querySelectorAll(`[data-b="${r.z}"]`).forEach(e => e.classList.add('treffer')); continue; }
      s.querySelectorAll(`[data-n="${r.z}"]`).forEach(e => e.classList.add('treffer')); s.querySelectorAll(`[data-e="${x.f.e.findIndex(e => e.a === x.kn.id && e.b === r.z)}"]`).forEach(e => e.classList.add('an')); }
    leiste();
  }
  function leiste() { const e = document.getElementById('pat'), an = benutzt(), n = Object.entries(P.v).filter(([k, v]) => v && k !== KG && k !== CM).length + Object.keys(P.s).length;
    if (an) gemeldet = ''; if (an && !P.seit) P.seit = Date.now(); e.hidden = !an && !gemeldet; document.documentElement.classList.toggle('mitpat', !e.hidden);
    const h = an ? `<a href="#rechner/tidalvolumen"><b>${isNaN(kg()) ? 'Patient' : R.fmt(kg()) + ' kg'}</b>${isNaN(cm()) ? '' : `, ${R.fmt(cm())} cm`}${P.w.sex ? `, ${P.w.sex}` : ''}${n ? `, ${n} ${n === 1 ? 'Wert' : 'Werte'}` : ''}, seit ${new Date(P.seit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</a><button type="button" data-neu>Neuer Patient</button>` : gemeldet ? `<span>${gemeldet}</span><button type="button" data-ok>OK</button>` : '';
    const w = e.firstElementChild; if (w.innerHTML !== h) w.innerHTML = h; }
  function loeschen(meldung = '') { P = leer(); gemeldet = meldung; H.neu(); nach(); }
  const pruefen = () => { if (benutzt() && Date.now() - P.zeit > PAUSE) loeschen('Patientendaten nach 30 Minuten Pause gelöscht'); };

  function init(h) { H = h;
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { pruefen(); P.zeit = Date.now(); }, true);
    addEventListener('visibilitychange', () => { if (!document.hidden) pruefen(); }); addEventListener('pageshow', pruefen); setInterval(pruefen, 20000);
    document.addEventListener('input', e => { const d = e.target.dataset; if (!d) return;
      if (d.wf) P.v[d.wf] = e.target.value.trim(); else if (d.l) { const s = P.l[d.l] ??= {}; s[d.r] = e.target.value.trim(); s.fuehrt = d.r; if (!s[d.r]) P.l[d.l] = {}; }
      else return; nach(); });
    document.addEventListener('change', e => { const k = e.target.dataset?.w; if (!k) return; P.w[k] = e.target.value;
      if (k === 'mittel' || k === 'freiE') { document.getElementById('perf').innerHTML = perfusor(); document.querySelector(`[data-w="${k}"]`).focus(); } nach(); });
    document.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
      if (d.s) { const s = P.s[d.s] ??= {}; if (d.j === undefined) s[d.i] = !s[d.i]; else if (s[d.i] === +d.j) delete s[d.i]; else s[d.i] = +d.j; nach(); }
      else if (d.null) { P.s[d.null] = {}; nach(); } else if (d.weg) { delete P.s[d.weg]; nach(); }
      else if (d.auf) { const x = document.getElementById('rz-' + d.auf); if (x) { x.open = true; x.scrollIntoView(); x.querySelector('summary').focus({ preventScroll: true }); } else location.hash = '#rechner/' + d.auf; }
      else if ('neu' in d) loeschen(); else if ('ok' in d) { gemeldet = ''; leiste(); } }); }
  const beginn = () => { AUS = []; WERT = []; LAUF = {}; };
  const inhalte = D => { RD = R.daten(D); if (RD.fehler.length) console.warn('Rechner: ' + RD.fehler.join('; ')); P = leer(); };
  return { init, inhalte, beginn, nach, hat, block, werte, seite, suche };
})();
