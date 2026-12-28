// Liest den Inhaltstext. Wirft bei Formatfehlern einen Error mit .zeile.
function lesen(text) {
  const fehler = (n, m) => { throw Object.assign(Error(m), { zeile: n }); };
  const D = { stand: '', hinweis: '', syn: [], k: [], th: [], rz: [] };
  let K = null, T = null, A = null, F = null, tabelle = null;
  // @8-9 = Buchseite, @{ERC 2025} = andere Quelle, beides zusammen möglich
  const seite = s => { const q = /\s*@\{([^}]+)\}/.exec(s); if (q) s = s.replace(q[0], ''); const m = /\s*@(\d+(?:-\d+)?)/.exec(s); return m ? [s.replace(m[0], ''), m[1], q?.[1] || ''] : [s, '', q?.[1] || '']; };
  const tags = s => { const i = s.search(/\s#\S/); return i < 0 ? [s, []] : [s.slice(0, i), s.slice(i + 2).split(/,|\s#/).map(x => x.trim()).filter(Boolean)]; };
  const fertig = n => {
    if (!F) return;
    const ids = new Set(F.r.flat().map(x => x.id));
    if (!ids.size) fehler(n, 'Schema ohne Knoten');
    for (const e of F.e) if (!ids.has(e.a) || !ids.has(e.b)) fehler(n, `Pfeil ${e.a}-${e.b} ohne Knoten`);
    F = null;
  };
  const zeilen = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!/^%% griffbereit 1\b/.test(zeilen[0])) fehler(1, 'Kopfzeile fehlt');
  if (!zeilen.some(z => z.trim() === '%% ende')) fehler(zeilen.length, 'Ende fehlt');
  zeilen.forEach((roh, i) => {
    const n = i + 1, z = roh.trimEnd(); let m;
    if (!z.startsWith('|')) tabelle = null;
    if (!z) return;
    if (z.startsWith('%%')) {
      if (m = /^%% (dosis|lauf|wert|rechner) (.+)$/.exec(z)) D.rz.push({ art: m[1], t: m[2], n });  // ausgewertet in rechnen.js
      else if (m = /^%% (stand|hinweis|syn) (.+)$/.exec(z)) m[1] === 'syn' ? D.syn.push(m[2].split(',').map(x => x.trim())) : D[m[1]] = m[2];
      return;
    }
    if (m = /^# (\S+) (.+)$/.exec(z)) { fertig(n); K = { n: m[1], t: m[2], th: [] }; D.k.push(K); T = null; return; }
    if (m = /^## (\d+\.\d+[a-z]?) (.+)$/.exec(z)) {
      fertig(n); if (!K) fehler(n, 'Thema ohne Kapitel');
      const [r, g] = tags(m[2]), [t, s, q] = seite(r), [von, bis] = s.split('-').map(Number);
      if (!von && !q) fehler(n, 'Thema ohne Quelle');
      T = { id: m[1], t: t.trim(), s, q, von, bis: bis || von, g, k: K, a: [], f: [] }; K.th.push(T); D.th.push(T); A = null; return;
    }
    if (!T) fehler(n, 'Zeile ohne Thema');
    if (m = /^>> (.+)$/.exec(z)) {
      fertig(n); const [r, h] = m[1].split(/\s\?(?=\S)/), [r2] = tags(r), [t, s, q] = seite(r2);
      F = { t: t.trim(), s, q, h: h || '', r: [], e: [] }; T.a.push(F); T.f.push(F); A = null; return;
    }
    if (F && (m = /^(\+?)([sqanwo]) (\w+) (.+)$/.exec(z))) {
      const [t, d] = m[4].split(/\s*\/\/\s*/), x = { a: m[2], id: m[3], t, d: d ? d.split(/\s+;\s+/).filter(Boolean) : [] };
      if (F.r.flat().some(y => y.id === x.id)) fehler(n, `Knoten ${x.id} doppelt`);
      m[1] && F.r.length ? F.r.at(-1).push(x) : F.r.push([x]); return;
    }
    if (F && z.startsWith('> ')) {
      for (const p of z.slice(2).split('|')) {
        const e = /^\s*(\w+)-(\w+)(?:\s+(.+?))?\s*$/.exec(p); if (!e) fehler(n, 'Pfeil nicht lesbar');
        F.e.push({ a: e[1], b: e[2], t: e[3] || '' });
      }
      return;
    }
    fertig(n);
    if (m = /^=== (.+)$/.exec(z)) { const [r] = tags(m[1]), [t, s, q] = seite(r); A = { t: t.trim(), s, q, i: [] }; T.a.push(A); return; }
    if (!A) { A = { t: '', s: '', q: '', i: [] }; T.a.push(A); }
    if (z.startsWith('|')) {
      const c = z.slice(1).split('|').map(x => x.trim());
      if (!tabelle) A.i.push({ k: '|', z: tabelle = [] }); else if (c.length !== tabelle[0].length) fehler(n, 'Spaltenzahl');
      tabelle.push(c); return;
    }
    m = /^([-!?]) (.+)$/.exec(z); A.i.push(m ? { k: m[1], t: m[2] } : { k: 'p', t: z });
  });
  fertig(zeilen.length);
  if (!D.th.length) fehler(zeilen.length, 'keine Themen');
  return D;
}
if (typeof module !== 'undefined') module.exports = { lesen };
