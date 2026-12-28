// Zeichnet ein Fließschema als Linienplan. Jeder Knoten ist ein Halt auf einer senkrechten Linie, der Text steht rechts daneben.
// Enden mit kurzem Text werden Stichgleise am Halt davor. Verzweigungen laufen in Spalten nebeneinander, wenn die Breite reicht,
// sonst an den Halten vorbei auf Nebengleisen. Alle Anordnungen werden durchgerechnet, die kürzeste gewinnt, bei Nähe die mit Spalten.
// htm(text) liefert HTML mit Seitenverweisen, esc(text) nur maskierten Text.
function zeichne(box, f, htm, esc) {
  const W = box.clientWidth; if (!W) return;
  const alle = f.r.flat(), N = {}; alle.forEach((n, i) => { N[n.id] = { ...n, i }; });
  const E = f.e.map((e, i) => ({ ...e, i }));
  const aus = {}, ein = {}; for (const n of alle) { aus[n.id] = []; ein[n.id] = []; } for (const e of E) { aus[e.a].push(e); ein[e.b].push(e); }
  // Rückwege: Pfeile auf einen Halt, der gerade durchlaufen wird
  const farbe = {}, geh = id => { farbe[id] = 1; for (const e of aus[id]) { if (farbe[e.b] === 1) e.rueck = true; else if (!farbe[e.b]) geh(e.b); } farbe[id] = 2; };
  for (const n of alle) if (!ein[n.id].length || n === alle[0]) if (!farbe[n.id]) geh(n.id);
  for (const n of alle) if (!farbe[n.id]) geh(n.id);
  const vor = id => aus[id].filter(e => !e.rueck);
  const laenge = n => [n.t, ...n.d].join(' ').length;
  const stich = new Set(alle.filter(n => !aus[n.id].length && ein[n.id].length && ein[n.id].every(e => aus[e.a].length > 1) && (ein[n.id].length === 1 || laenge(n) < 110)).map(n => n.id));
  const halte = alle.filter(n => !stich.has(n.id)).map(n => n.id);
  const erreicht = (a, b, w = new Set()) => a === b || vor(a).some(e => !w.has(e.b) && (w.add(e.b), erreicht(e.b, b, w)));
  // Reihenfolge ohne Rückwege
  const topo = [], grad = {}; halte.forEach(h => { grad[h] = ein[h].filter(e => !e.rueck).length; });
  const los = halte.filter(h => !grad[h]); while (los.length) { const h = los.shift(); topo.push(h); for (const e of vor(h)) if (!stich.has(e.b) && !--grad[e.b]) los.push(e.b); }
  // Linienfarbe: n rot, w orange, o grün, sonst wie die Linie davor
  const KL = { n: 'n', w: 'w', o: 'o' }, lin = {};
  for (const h of topo) { const v = ein[h].filter(e => !e.rueck).map(e => lin[e.a]); lin[h] = KL[N[h].a] || (v.length && v.every(x => x === v[0]) && v[0] !== 'o' ? v[0] : 'b'); }
  const ef = e => stich.has(e.b) ? KL[N[e.b].a] || 'g' : KL[N[e.b].a] || (lin[e.a] === 'o' ? 'b' : lin[e.a]);

  // Halte in höchstens K Spalten verteilen
  const spalten = K => {
    const s = {}, vorschlag = {};
    for (const h of topo) {
      const v = vorschlag[h] || [];
      s[h] = v.length ? (v.find(x => x.l === lin[h]) || v[0]).s : 0;
      const z = vor(h).filter(e => !stich.has(e.b)), frei = z.filter(e => !z.some(x => x !== e && x.b !== e.b && erreicht(x.b, e.b)));
      frei.sort((x, y) => (N[x.b].a === 'n') - (N[y.b].a === 'n') || N[x.b].i - N[y.b].i);
      const ziele = [...new Set(frei.map(e => e.b))], andere = [...Array(K).keys()].filter(x => x !== s[h]).sort((x, y) => (x < s[h]) - (y < s[h]) || x - y);
      ziele.forEach((b, i) => (vorschlag[b] ??= []).push({ s: i ? andere[(i - 1) % andere.length] ?? s[h] : s[h], l: ef(frei.find(e => e.b === b)) }));
      for (const e of z) if (!ziele.includes(e.b)) (vorschlag[e.b] ??= []).push({ s: s[h], l: ef(e) });
    }
    return s;
  };

  const schild = (e, extra = '') => e.t ? `<b class="sd l${ef(e)}"${extra}>${esc(e.t)}</b>` : '';
  // steht die Beschriftung schon am Anfang des Titels, reicht sie einmal
  const ohne = (t, l) => l && t.startsWith(l + ': ') ? t.slice(l.length + 2) : t;
  const detail = n => n.d.length ? `<ul>${n.d.map(x => `<li>${htm(x)}</li>`).join('')}</ul>` : '';
  const sprung = (e, wort) => `<button class="zu" data-j="${e.b}">${wort} ${esc(N[e.b].t)}</button>`;

  const SEIT = 15, KOPF = 13;
  function lege(K, seiten, sprungE) {
    const sp = spalten(K), cw = W / K;
    const gx = c => c * cw + KOPF + seiten[c] * SEIT, tx = c => gx(c) + 21, tw = c => (c + 1) * cw - tx(c) - (c < K - 1 ? 8 : 0);
    if (K > 1 && Math.min(...seiten.map((_, c) => tw(c))) < 118) return null;
    const quer = e => sp[e.a] !== sp[e.b];
    let h = '';
    for (const id of topo) {
      const n = N[id], x = aus[id], st = x.filter(e => stich.has(e.b));
      const wege = x.filter(e => !stich.has(e.b) && (e.rueck || (!quer(e) && sprungE.has(e.i))));
      h += `<div class="ht l${lin[id]}" data-n="${id}" style="left:${tx(sp[id])}px"><b class="hn">${htm(n.t)}</b>${detail(n)}${st.map(e => `<div class="stg l${ef(e)}" data-e="${e.i}">${schild(e)}<b>${htm(ohne(N[e.b].t, e.t))}</b>${detail(N[e.b])}</div>`).join('')}${wege.map(e => `<div class="weg2" data-e="${e.i}">${schild(e)}${sprung(e, e.rueck ? 'zurück zu' : 'weiter zu')}</div>`).join('')}</div>`;
      for (const e of x) if (!stich.has(e.b) && !e.rueck && e.t && (quer(e) || !sprungE.has(e.i))) h += schild(e, ` data-e="${e.i}" data-frei`);
    }
    box.innerHTML = `<svg aria-hidden="true"></svg>${h}`;
    const el = {}, tag = {}; box.querySelectorAll('.ht').forEach(x => { el[x.dataset.n] = x; }); box.querySelectorAll('[data-frei]').forEach(x => { tag[x.dataset.e] = x; });
    const unten = Array(K).fill(0), Y = {}, ende = {}, yE = {}, folge = {}, letzter = Array(K).fill(null), offen = Array(K).fill(0);
    const rest = new Set(topo), fertigY = {}, da = {};
    let nr = 0;
    while (rest.size) {
      let best = null, wert = 1e9;
      for (const id of rest) {
        const v = ein[id].filter(e => !e.rueck); if (v.some(e => rest.has(e.a))) continue;
        const c = sp[id], y = Math.max(unten[c], ...v.map(e => fertigY[e.a] || 0)), kette = letzter[c] && v.some(e => e.a === letzter[c]);
        const w = y * (K > 1 ? 1 : 0) - (kette ? 60 : 0) - Math.max(0, ...v.map(e => da[e.a])) * .5 - (N[id].a === 'n' ? .3 : 0) + N[id].i * .001;
        if (w < wert) { wert = w; best = id; }
      }
      const id = best, c = sp[id], v = ein[id].filter(e => !e.rueck); rest.delete(id); da[id] = nr++;
      v.forEach(e => { if (quer(e)) offen[c]--; });
      const direkt = letzter[c] && v.some(e => e.a === letzter[c]); if (direkt) folge[letzter[c]] = id;
      const neben = v.some(e => quer(e) || e.a !== letzter[c]);
      let y = Math.max(unten[c], ...v.map(e => quer(e) ? yE[e.i] + 26 : 0)) + (letzter[c] || v.length ? (neben ? 30 : 14) : 4);
      // Breit stehen darf ein Halt, wenn rechts daneben nichts liegt und keine Linie wartet
      const wartet = j => offen[j] || (letzter[j] && vor(letzter[j]).some(e => rest.has(e.b) && sp[e.b] === j));
      let bis = c + 1; while (bis < K && unten[bis] <= y && !wartet(bis)) bis++;
      const x = el[id]; x.style.width = Math.min(bis * cw - tx(c) - (bis < K ? 8 : 0), 620) + 'px'; x.style.top = y + 'px';
      const hh = x.offsetHeight; let u = y + hh; Y[id] = y + 11; ende[id] = Y[id];
      x.querySelectorAll('.stg,.weg2').forEach(s => { const m = y + s.offsetTop + 13; yE[s.dataset.e] = m; ende[id] = Math.max(ende[id], m); });
      for (let j = c; j < bis; j++) unten[j] = u;
      for (const e of vor(id)) {
        if (stich.has(e.b) || !quer(e)) continue;
        const z = sp[e.b], a = Math.min(c, z), b = Math.max(c, z); let q = u + 6; for (let j = a; j < b; j++) q = Math.max(q, unten[j] + 6);
        const t = tag[e.i]; let th = 24;
        if (t) { const l = z > c ? tx(c) + 4 : gx(c) - seiten[c] * SEIT - 12, platz = cw - 62; t.style.maxWidth = platz + 'px'; t.style.top = q + 'px'; t.style.left = (z > c ? l : l - Math.min(t.offsetWidth, platz)) + 'px'; th = t.offsetHeight; }
        yE[e.i] = q + th / 2; u = q + th + 4; ende[id] = Math.max(ende[id], yE[e.i]); offen[z]++;
        for (let j = a; j < b; j++) unten[j] = u; unten[c] = u;
      }
      for (const e of vor(id)) {
        if (stich.has(e.b) || quer(e) || sprungE.has(e.i)) continue;
        const t = tag[e.i]; if (t) { t.style.maxWidth = tw(c) + 'px'; t.style.left = tx(c) - 4 + 'px'; t.style.top = u + 6 + 'px'; u += t.offsetHeight + 6; unten[c] = u; }
      }
      fertigY[id] = u; letzter[c] = id;
    }
    // Pfeile in derselben Spalte, zwischen denen ein anderer Halt liegt, brauchen einen Hinweis und ein Nebengleis
    const neu = E.filter(e => !e.rueck && !stich.has(e.b) && !quer(e) && folge[e.a] !== e.b && !sprungE.has(e.i)).map(e => e.i);
    if (neu.length) return { neu };
    // Gleise vergeben
    const haupt = Array.from({ length: K }, () => []), gleis = Array.from({ length: K }, () => []);
    for (const id of topo) haupt[sp[id]].push([Y[id], folge[id] ? Y[folge[id]] : ende[id]]);
    const seg = [];
    for (const e of E) {
      if (stich.has(e.b)) continue; const c = sp[e.b];
      if (e.rueck) { if (!quer(e)) seg.push({ e, c, a: Y[e.b], b: yE[e.i], z: 'r' + e.b }); continue; }
      if (!quer(e) && folge[e.a] === e.b) continue;
      seg.push({ e, c, a: yE[e.i], b: Y[e.b], z: e.b });
    }
    seg.sort((x, y) => (x.b - x.a) - (y.b - y.a));
    for (const s of seg) {
      if (!s.e.rueck && quer(s.e) && !haupt[s.c].some(([a, b]) => a < s.b - 1 && b > s.a - 12)) { s.g = 0; haupt[s.c].push([s.a, s.b]); continue; }
      let g = 0; while ((gleis[s.c][g] ??= []).some(x => x.z !== s.z && x.a < s.b + 10 && x.b > s.a - 10)) g++;
      gleis[s.c][g].push(s); s.g = g + 1;
    }
    const braucht = gleis.map(g => g.length);
    if (braucht.some((b, c) => b > seiten[c])) return { seiten: braucht.map((b, c) => Math.max(b, seiten[c])) };
    const hoehe = Math.max(...unten) + 6;
    return { hoehe, K, zeichnen() {
      box.style.height = hoehe + 'px';
      let d1 = '', d2 = '', d3 = '';
      const pf = (d, l, kl, i) => `<path class="${kl} l${l}"${i == null ? '' : ` data-e="${i}"`} d="${d}"/>`;
      for (const id of topo) {
        const x = gx(sp[id]); if (ende[id] > Y[id]) d2 += pf(`M${x} ${Y[id]}V${ende[id]}`, lin[id], 'h');
        if (folge[id]) { const e = aus[id].find(e => e.b === folge[id] && !e.rueck); d2 += pf(`M${x} ${ende[id]}V${Y[folge[id]]}`, ef(e), 'h', e.i); }
        for (const e of aus[id]) if (stich.has(e.b)) d2 += `<path class="s l${ef(e)}" data-e="${e.i}" d="M${x} ${yE[e.i]}h12"/><path class="p l${ef(e)}" d="M${x + 14} ${yE[e.i] - 9}v18"/>`;
          else if (e.rueck && quer(e)) d2 += `<path class="s lg" data-e="${e.i}" d="M${x} ${yE[e.i]}h15"/>`;
        d3 += `<circle class="${N[id].a === 'q' || N[id].a === 's' ? 'q' : 'a'} l${lin[id]}" cx="${x}" cy="${Y[id]}" r="${N[id].a === 'q' || N[id].a === 's' ? 9 : 7}"/>`;
      }
      // Linien mit gleichem Ziel gehören zusammen: der helle Rand trennt nur fremde Linien
      let heil = '', strich = '';
      seg.sort((x, y) => (x.z > y.z) - (x.z < y.z)).forEach(({ e, c, g, z: ziel }, i) => {
        let d; const x0 = gx(sp[e.a]), xm = gx(c), x = xm - g * SEIT, y = yE[e.i], z = Y[e.b];
        if (e.rueck) { d = `M${x0} ${y}H${x + 9}Q${x} ${y} ${x} ${y - 9}V${z + 9}Q${x} ${z} ${x + 9} ${z}H${xm - 14}`; strich += pf(d, ef(e), 'r', e.i) + `<path class="pf l${ef(e)}" d="M${xm - 9} ${z}l-8 -6v12z"/>`; }
        else if (quer(e)) { const r = x > x0 ? 12 : -12; d = `M${x0} ${y}H${x - r}Q${x} ${y} ${x} ${y + 12}`; } else d = `M${x0} ${y}H${x + 9}Q${x} ${y} ${x} ${y + 9}`;
        if (!e.rueck) { d += g ? `V${z - 30}C${x} ${z - 14} ${xm} ${z - 24} ${xm} ${z - 6}V${z}` : `V${z}`;
        strich += pf(d, ef(e), g ? 'n' : 'h', e.i); }
        heil += `<path class="hl" d="${d}"/>`;
        if (seg[i + 1]?.z !== ziel) { d1 += heil + strich; heil = strich = ''; }
      });
      const svg = box.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${W} ${hoehe}`); svg.innerHTML = d1 + d2 + d3;
    } };
  }
  const rechne = K => {
    let seiten = Array(K).fill(0); const sprungE = new Set();
    for (let i = 0; i < 40; i++) {
      const p = lege(K, seiten, sprungE); if (!p) return null;
      if (p.neu) p.neu.forEach(x => sprungE.add(x)); else if (p.seiten) seiten = p.seiten; else return p;
    }
    return null;
  };
  let wahl = 1, kosten = 1e9;
  for (let K = 1; K <= (W >= 860 ? 3 : 2); K++) { const p = rechne(K), k = p ? p.hoehe * (K > 1 ? .8 : 1) : 1e9; if (k < kosten) { kosten = k; wahl = K; } }
  const p = rechne(wahl); if (p) p.zeichnen(); box.dataset.k = wahl;
}
