// Zeichnet die Pfeile eines Fließschemas anhand der gemessenen Knoten.
// Pfeile verlassen einen Knoten unten und kommen oben an. Waagerechte Stücke laufen zwischen den Reihen auf eigenen
// Spuren, senkrechte Stücke an übersprungenen Reihen vorbei durch freie Lücken. Nachbarn einer Reihe verbindet ein gerader Pfeil.
function zeichne(box, f, esc) {
  const rows = [...box.querySelectorAll('.rw')], svg = box.querySelector('svg');
  if (!rows.length || !box.clientWidth) return;
  const ort = {}; f.r.forEach((r, i) => r.forEach((n, j) => { ort[n.id] = { r: i, c: j }; }));
  const el = {}; box.querySelectorAll('[data-n]').forEach(e => { el[e.dataset.n] = e; });
  const mess = () => {
    const B = box.getBoundingClientRect(), p = {};
    for (const k in el) { const q = el[k].getBoundingClientRect(); p[k] = { l: q.left - B.left, r: q.right - B.left, t: q.top - B.top, b: q.bottom - B.top, x: (q.left + q.right) / 2 - B.left, y: (q.top + q.bottom) / 2 - B.top }; }
    return { p, w: B.width };
  };
  const nachbar = e => ort[e.a].r === ort[e.b].r && Math.abs(ort[e.a].c - ort[e.b].c) === 1;
  const E = f.e.map(e => ({ ...e, quer: nachbar(e) }));
  // beschriftete Querpfeile brauchen Platz zwischen den Knoten
  const c = document.createElement('canvas').getContext('2d'); c.font = '600 14px Archivo, sans-serif';
  const umbruch = (t, w) => { const o = ['']; for (const x of t.split(/(?<=[\s/])/)) { if (o.at(-1) && c.measureText(o.at(-1) + x.trimEnd()).width > w) o.push(x); else o[o.length - 1] += x; } return o.map(x => x.trim()); };
  rows.forEach((r, i) => {
    const q = E.filter(e => e.quer && ort[e.a].r === i);
    r.style.setProperty('--gp', q.length ? Math.max(30, ...q.map(e => Math.max(...umbruch(e.t, 60).map(t => c.measureText(t).width)) + 22)) + 'px' : '');
  });
  const oben = {}, unten = {};
  for (const e of E) if (!e.quer) { (unten[e.a] ??= []).push(e); (oben[e.b] ??= []).push(e); }
  let padL = 0, padR = 0, m, spuren, kopf;
  for (let runde = 0; runde < 12; runde++) {
    box.style.paddingLeft = padL + 'px'; box.style.paddingRight = padR + 'px';
    m = mess(); const P = m.p; let voll = false;
    for (const k in unten) {
      const l = unten[k], a = P[k];
      l.sort((x, y) => P[x.b].x - P[y.b].x);
      l.forEach((e, i) => {
        const b = P[e.b]; e.x1 = a.l + (a.r - a.l) * (i + 1) / (l.length + 1); e.x2 = b.x;
        if (l.length === 1 && b.x > a.l + 16 && b.x < a.r - 16) e.x1 = b.x;
        else if (oben[e.b].length === 1 && e.x1 > b.l + 18 && e.x1 < b.r - 18) e.x2 = e.x1;
      });
    }
    const belegt = [];
    for (const e of E) {
      if (e.quer) continue;
      const ra = ort[e.a].r, rb = ort[e.b].r; e.ka = ra; e.kb = rb - 1; e.xm = null;
      if (rb === ra + 1) continue;
      const von = Math.min(ra + 1, rb), bis = Math.max(rb - 1, ra);
      const zw = f.r.slice(von, bis + 1).flat().map(n => P[n.id]);
      let best = null, kosten = 1e9;
      for (let x = 5; x <= m.w - 5; x += 3) {
        if (zw.some(n => x > n.l - 7 && x < n.r + 7)) continue;
        if (belegt.some(b => Math.abs(b.x - x) < 11 && b.von <= bis && b.bis >= von && b.b !== e.b)) continue;
        const k = Math.abs(x - e.x1) + Math.abs(x - e.x2); if (k < kosten) { kosten = k; best = x; }
      }
      if (best === null) { voll = true; (e.x1 + e.x2) / 2 < m.w / 2 ? padL += 13 : padR += 13; break; }
      if (Math.abs(best - e.x1) < 4 && rb > ra) best = e.x1;
      e.xm = best; belegt.push({ x: best, von, bis, b: e.b });
    }
    if (voll) continue;
    // Spuren je Zwischenraum
    spuren = {}; kopf = {};
    const spur = (k, x1, x2, ziel) => {
      if (Math.abs(x1 - x2) < 2) return -1;
      const l = spuren[k] ??= [], a = Math.min(x1, x2) - 7, b = Math.max(x1, x2) + 7;
      let i = l.findIndex(s => s.every(t => t.b < a || t.a > b || t.z === ziel)); if (i < 0) i = l.push([]) - 1;
      l[i].push({ a, b, z: ziel }); return i;
    };
    const flach = E.filter(e => !e.quer).sort((x, y) => Math.abs((x.xm ?? x.x2) - x.x1) - Math.abs((y.xm ?? y.x2) - y.x1));
    for (const e of flach) {
      if (e.xm === null) { e.s1 = spur(e.ka, e.x1, e.x2, e.b); e.s2 = -1; }
      else { e.s1 = spur(e.ka, e.x1, e.xm, e.b); e.s2 = spur(e.kb, e.xm, e.x2, e.b); }
      const l = unten[e.a], i = l.indexOf(e), platz = (l[i + 1]?.x1 ?? m.w + 4) - e.x1 - 14;
      e.tl = e.t ? umbruch(e.t, Math.max(48, Math.min(platz, 190))) : [];
    }
    // Beschriftungen, die nebeneinander nicht passen, rutschen eine Zeile tiefer
    for (const k in unten) {
      const da = [];
      for (const e of unten[k]) {
        if (!e.tl.length) continue;
        const w = Math.max(...e.tl.map(t => c.measureText(t).width)); e.re = e.x1 + 9 + w > m.w && e.x1 - 9 - w > -4;
        const a = e.re ? e.x1 - 7 - w : e.x1 + 7, b = a + w; e.off = 0;
        while (da.some(d => a < d.b + 5 && b > d.a - 5 && e.off < d.u && e.off + e.tl.length > d.o)) e.off++;
        da.push({ a, b, o: e.off, u: e.off + e.tl.length });
        kopf[e.ka] = Math.max(kopf[e.ka] || 0, (e.off + e.tl.length) * 15 + 5);
      }
    }
    break;
  }
  const hoehe = k => Math.max(26, (kopf[k] || 0) + 10 + (spuren[k]?.length || 0) * 10 + 14);
  const zurueck = E.some(e => !e.quer && e.kb === -1);
  box.style.paddingTop = zurueck ? hoehe(-1) + 'px' : '';
  const letzte = rows.length - 1, unter = E.some(e => !e.quer && e.ka === letzte);
  rows.forEach((r, i) => { r.style.marginBottom = (i < letzte || unter ? hoehe(i) : 0) + 'px'; });
  m = mess(); const P = m.p;
  const boden = f.r.map(r => Math.max(...r.map(n => P[n.id].b)));
  const y = (k, s) => (k < 0 ? 0 : boden[k]) + (kopf[k] || 0) + 12 + s * 10;
  const spitze = (x, z, d) => `<polygon points="${(d === 'r' ? [x, z, x - 9, z - 5.5, x - 9, z + 5.5] : d === 'l' ? [x, z, x + 9, z - 5.5, x + 9, z + 5.5] : [x, z, x - 5.5, z - 9, x + 5.5, z - 9]).join(' ')}"/>`;
  let linien = '', texte = '', heil = '', strich = '';
  // Pfeile mit gleichem Ziel gehören zusammen: der helle Rand trennt nur fremde Linien
  E.sort((x, y) => (x.b > y.b) - (x.b < y.b)).forEach((e, i) => {
    const a = P[e.a], b = P[e.b]; let d, s;
    if (e.quer) {
      const re = b.x > a.x, g = E.some(z => z.quer && z.a === e.b && z.b === e.a), h = Math.min(Math.max(a.y, b.t + 14), b.b - 14) + (g ? (re ? -9 : 9) : 0);
      const x1 = re ? a.r : a.l, x2 = re ? b.l : b.r; d = `M${x1} ${h}H${x2 + (re ? -7 : 7)}`; s = spitze(x2, h, re ? 'r' : 'l');
      const l = umbruch(e.t, 60); if (e.t) l.forEach((t, i) => { texte += `<text x="${(x1 + x2) / 2 - (re ? 4 : -4)}" y="${h - 8 - (l.length - 1 - i) * 15}" text-anchor="middle">${esc(t)}</text>`; });
    } else {
      d = `M${e.x1} ${a.b}`;
      if (e.s1 >= 0) d += `V${y(e.ka, e.s1)}H${e.xm ?? e.x2}`;
      if (e.xm !== null && e.s2 >= 0) d += `V${y(e.kb, e.s2)}H${e.x2}`;
      d += `V${b.t - 7}`; s = spitze(e.x2, b.t);
      e.tl.forEach((t, i) => { texte += `<text x="${e.x1 + (e.re ? -7 : 7)}" y="${a.b + 15 + (e.off + i) * 15}"${e.re ? ' text-anchor="end"' : ''}>${esc(t)}</text>`; });
    }
    heil += `<path class="h" d="${d}"/>`; strich += `<path d="${d}"/>${s}`;
    if (E[i + 1]?.b !== e.b) { linien += heil + strich; heil = strich = ''; }
  });
  svg.innerHTML = linien + texte;
}
