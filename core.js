/* Classeur YGO : fonctions partagées par l'appli (index.html) et la tâche quotidienne (tools/daily.mjs).
   Script classique sans dépendance : dans le navigateur il définit `YGO`, dans Node il est chargé avec vm. */
var YGO = (function () {
  'use strict';
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pk = (code, rar) => (code || '') + '|' + (rar || '');
  const DAY = 864e5;

  /* ---------- Raretés ---------- */
  const RAR = [['Quarter Century Secret Rare', 'QCSR', '#8a5cf6'], ['Platinum Secret Rare', 'PlSR', '#8fa6bd'], ['Prismatic Secret Rare', 'PSR', '#c04fd6'], ['Ultimate Rare', 'UtR', '#a8782a'], ['Ghost Rare', 'GR', '#6f9fb3'], ['Starlight Rare', 'StR', '#d9a630'], ["Collector's Rare", 'CR', '#d66a3a'], ['Premium Gold Rare', 'PGR', '#c39a1f'], ['Gold Rare', 'GoR', '#b8901c'], ['Secret Rare', 'ScR', '#d6457a'], ['Ultra Rare', 'UR', '#c9971c'], ['Super Rare', 'SR', '#3c8fd6'], ['Short Print', 'SP', '#7a7a86'], ['Rare', 'R', '#8b93a3'], ['Common', 'C', '#6b6b75']];
  function rarInfo(n) { n = n || ''; const x = RAR.find(r => n === r[0]) || RAR.find(r => n.includes(r[0])); return x ? { a: x[1], col: x[2], rank: RAR.length - RAR.indexOf(x) } : { a: n.split(/\s+/).map(w => w[0] || '').join('') || '?', col: '#6b6b75', rank: 0 } }

  /* ---------- Versions par extension ---------- */
  // Rattache à chaque extension ses versions {c, code, rar, price, k, nv}. Crée les extensions absentes de cardsets.php.
  function attachPrints(cards, sets) {
    const setByName = new Map();
    for (const s of sets) { s.prints = []; setByName.set(s.set_name, s) }
    // Doublons repérés par une clé (avant : recherche dans la liste, quadratique) et tri par un Intl.Collator préparé :
    // ~1,2 s → quelques dizaines de ms sur 45 000 versions (mesuré le 08/12/2026)
    const seen = new Set(), coll = new Intl.Collator(undefined, { numeric: true }), rank = new Map();
    const rk = r => { let v = rank.get(r); if (v === undefined) { v = rarInfo(r).rank; rank.set(r, v) } return v };
    for (const c of cards) for (const p of c.s) {
      let s = setByName.get(p[0]);
      if (!s) { s = { set_name: p[0], set_code: (p[1] || '').split('-')[0], num_of_cards: 0, tcg_date: '', prints: [] }; sets.push(s); setByName.set(p[0], s) }
      const key = p[0] + '\u0001' + p[1] + '\u0001' + p[2] + '\u0001' + c.id;
      if (!seen.has(key)) { seen.add(key); s.prints.push({ c, code: p[1], rar: p[2], price: p[3], k: pk(p[1], p[2]), rr: rk(p[2]) }) }
    }
    for (const s of sets) {
      s.prints.sort((a, b) => coll.compare(a.code, b.code) || a.rr - b.rr);
      const nv = new Map(); for (const p of s.prints) nv.set(p.c.id, (nv.get(p.c.id) || 0) + 1); for (const p of s.prints) p.nv = nv.get(p.c.id)
    }
    return setByName
  }

  /* ---------- Guide des prix Cardmarket ---------- */
  // Noms comparés sans accents ni ponctuation ; Cardmarket écrit « Falchionβ », « Fiendish Engine Ω », « … (Skill) »,
  // YGOPRODeck « Falchion Beta », « Fiendish Engine Omega », « … (Skill Card) ».
  const GREEK = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ω': 'omega', 'Ω': 'omega' };
  const nn = s => norm(String(s || '').replace(/[αβγδωΩ]/g, m => ' ' + GREEK[m] + ' ').replace(/\s*\((skill card|skills?)\)\s*$/i, '')).replace(/[^a-z0-9]/g, '');
  // « raretés » YGOPRODeck qui n'en sont pas (doublons de la vraie version) : jamais reliées au guide
  const NOT_RAR = /^(new|new artwork|reprint|european debut|oceanian debut|european & oceanian debut|\d+|force-\w+)$/i;
  const bigrams = s => { const b = new Map(); for (let i = 0; i < s.length - 1; i++) { const x = s.slice(i, i + 2); b.set(x, (b.get(x) || 0) + 1) } return b };
  function nameSim(a, b) { if (a.length < 2 || b.length < 2) return 0; const A = bigrams(a), B = bigrams(b); let o = 0; for (const [k, v] of A) o += Math.min(v, B.get(k) || 0); return 2 * o / (a.length + b.length - 2) }
  const r2 = v => Math.round((+v || 0) * 100) / 100;

  // Relie chaque version (code + rareté) à un produit Cardmarket.
  // map[pk] = [tendance, bas, moy30, 1=certain|2=déduit, idProduct, moy7, moy1, idExpansion]
  function linkGuide(guide, cat, sets) {
    const price = new Map();
    for (const g of guide.priceGuides || []) { const v = g.trend ?? g.avg30 ?? g.avg ?? g.low; price.set(g.idProduct, [r2(v), r2(g.low), r2(g.avg30), r2(g.avg7), r2(g.avg1)]) }
    // produits Cardmarket par extension et par nom ; first = plus petit idProduct de l'extension, added = 1re date d'ajout
    const byExp = new Map(), expsByName = new Map(), first = new Map(), added = new Map(), expOf = new Map();
    for (const pr of cat.products || []) {
      const n = nn(pr.name); if (!n) continue; expOf.set(pr.idProduct, pr.idExpansion);
      let e = byExp.get(pr.idExpansion); if (!e) { e = new Map(); byExp.set(pr.idExpansion, e) }
      if (!e.has(n)) e.set(n, []); e.get(n).push(pr.idProduct);
      if (!expsByName.has(n)) expsByName.set(n, new Set()); expsByName.get(n).add(pr.idExpansion);
      first.set(pr.idExpansion, Math.min(first.get(pr.idExpansion) ?? Infinity, pr.idProduct));
      const d = Date.parse((pr.dateAdded || '').slice(0, 10)); if (d) added.set(pr.idExpansion, Math.min(added.get(pr.idExpansion) ?? Infinity, d))
    }
    const map = {}; let exact = 0, est = 0, setsLinked = 0, setsTotal = 0;
    const put = (v, id, how) => { const g = price.get(id); map[v.k] = [g[0], g[1], g[2], how, id, g[3], g[4], expOf.get(id)]; how === 1 ? exact++ : est++ };
    for (const s of sets) {
      if (!s.prints.length) continue; setsTotal++;
      const names = new Set(s.prints.map(p => nn(p.c.n))); const score = new Map();
      for (const n of names) for (const e of expsByName.get(n) || []) score.set(e, (score.get(e) || 0) + 1);
      // à égalité (rééditions qui reprennent toute la liste : LOB, MRD…), on garde l'extension la plus ancienne
      let best = null, bs = 0;
      for (const [e, ov] of score) { const d = 2 * ov / (names.size + byExp.get(e).size); if (d > bs + 1e-9 || (Math.abs(d - bs) < 1e-9 && first.get(e) < first.get(best))) { best = e; bs = d } }
      // sinon, petite réédition rangée par Cardmarket dans une extension plus grande (LOB 25th Anniversary, 14 cartes) :
      // toutes ses cartes y figurent et l'extension a été ajoutée à moins de 120 jours de la sortie TCG
      if (bs < 0.5 && names.size >= 8 && s.tcg_date) {
        const t = Date.parse(s.tcg_date); let bd = 120 * DAY;
        for (const [e, ov] of score) if (ov === names.size && added.has(e)) { const dd = Math.abs(added.get(e) - t); if (dd < bd) { bd = dd; best = e; bs = 1 } }
      }
      if (!best || bs < 0.5) continue; setsLinked++; const E = byExp.get(best);
      const byCard = new Map(); for (const p of s.prints) { if (NOT_RAR.test(p.rar)) continue; const n = nn(p.c.n); if (!byCard.has(n)) byCard.set(n, []); byCard.get(n).push(p) }
      // noms traduits autrement des deux côtés (« Quetzalcoatl » / « Quetzacoatl ») : on apparie les restes de l'extension par ressemblance
      const leftY = [...byCard.keys()].filter(n => !E.has(n)), leftC = [...E.keys()].filter(n => !byCard.has(n)), alias = new Map();
      for (const y of leftY) { let bn = null, bv = 0.6; for (const c of leftC) { const v = nameSim(y, c); if (v > bv) { bv = v; bn = c } } if (bn && !leftY.some(y2 => y2 !== y && nameSim(y2, bn) >= bv)) alias.set(y, bn) }
      for (const [n, vers] of byCard) {
        const prods = (E.get(alias.get(n) || n) || []).filter(id => price.has(id)); if (!prods.length) continue;
        // versions regroupées par rareté : un même produit Cardmarket couvre les codes régionaux (IOC-EN, IOC-E, IOC-)
        const byR = new Map(); for (const v of vers) { if (!byR.has(v.rar)) byR.set(v.rar, []); byR.get(v.rar).push(v) }
        const rs = [...byR.keys()].sort((a, b) => rarInfo(a).rank - rarInfo(b).rank), ps = [...prods].sort((a, b) => price.get(a)[0] - price.get(b)[0]);
        const putR = (r, id, how) => byR.get(r).forEach(v => put(v, id, how));
        if (rs.length === 1 && ps.length === 1) putR(rs[0], ps[0], alias.has(n) ? 2 : 1);
        else if (rs.length === ps.length) rs.forEach((r, i) => putR(r, ps[i], 2)); // la plus rare = la plus chère
        else if (rs.length === 1) putR(rs[0], ps[0], 2); // variantes Cardmarket (édition, couleur) d'une seule version : la moins chère
        else if (ps.length > rs.length) { putR(rs[0], ps[0], 2); putR(rs[rs.length - 1], ps[ps.length - 1], 2); for (let i = 1; i < rs.length - 1; i++) putR(rs[i], ps[i], 2) }
      }
    }
    return { date: guide.createdAt || new Date().toISOString(), map, stats: { exact, est, setsLinked, setsTotal } }
  }

  /* ---------- Historique des prix ---------- */
  // Un fichier par extension Cardmarket : {days:["2026-12-07",…], p:{idProduct:[centimes|null,…]}}.
  // Un point par jour pendant KEEP_DAILY jours, puis un par semaine (le lundi).
  const KEEP_DAILY = 92;
  function addHistoryDay(shard, day, values) {
    shard = shard && Array.isArray(shard.days) ? shard : { days: [], p: {} };
    let i = shard.days.indexOf(day);
    if (i < 0) {
      // insère la date à sa place (normalement à la fin)
      i = shard.days.findIndex(d => d > day); if (i < 0) i = shard.days.length;
      shard.days.splice(i, 0, day); for (const id in shard.p) shard.p[id].splice(i, 0, null)
    }
    for (const [id, v] of values) {
      let a = shard.p[id]; if (!a) { a = shard.p[id] = new Array(shard.days.length).fill(null) }
      a[i] = v > 0 ? Math.round(v * 100) : null
    }
    // au-delà de KEEP_DAILY jours, on ne garde que les lundis
    const limit = new Date(Date.parse(day) - KEEP_DAILY * DAY).toISOString().slice(0, 10);
    const keep = shard.days.map(d => d >= limit || new Date(d + 'T00:00:00Z').getUTCDay() === 1);
    if (keep.includes(false)) { shard.days = shard.days.filter((_, j) => keep[j]); for (const id in shard.p) shard.p[id] = shard.p[id].filter((_, j) => keep[j]) }
    for (const id in shard.p) if (shard.p[id].every(v => v == null)) delete shard.p[id];
    return shard
  }
  // Série [[date, euros]…] d'un produit, sans les trous
  function historySeries(shard, idProduct) {
    const a = shard?.p?.[idProduct]; if (!a) return [];
    const out = []; shard.days.forEach((d, i) => { if (a[i] != null) out.push([d, a[i] / 100]) }); return out
  }
  // Variation en % sur une fenêtre de `days` jours : dernier point comparé au point le plus proche du début de la fenêtre
  function changeOver(series, days) {
    if (series.length < 2) return null;
    const last = series[series.length - 1], from = new Date(Date.parse(last[0]) - days * DAY).toISOString().slice(0, 10);
    let base = null; for (const p of series) { if (p[0] <= from) base = p; else { if (!base) base = p; break } }
    if (!base || base === last || !(base[1] > 0)) return null;
    return { pct: (last[1] - base[1]) / base[1] * 100, from: base[0], to: last[0], a: base[1], b: last[1], partial: base[0] > from }
  }

  /* ---------- Decks du top des tournois (YGOPRODeck) ---------- */
  const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  // Date du tournoi : « Tournament: Reken WCQ Regional – December 5th 2026 » dans la description,
  // sinon la date relative « 2 weeks ago » comptée depuis `now`.
  function deckDate(raw, now) {
    const txt = String(raw.deck_description || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
    const m = txt.match(/Tournament:[^\n]*?\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i);
    if (m) return m[3] + '-' + String(MONTHS[m[1].toLowerCase()]).padStart(2, '0') + '-' + m[2].padStart(2, '0');
    const r = String(raw.submit_date || '').match(/(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago/i);
    const mult = { minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 };
    const t = Date.parse(now || new Date().toISOString()) - (r ? +r[1] * mult[r[2].toLowerCase()] : 0) * DAY;
    return new Date(t).toISOString().slice(0, 10)
  }
  const ids = v => { try { const a = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(a) ? a.map(x => parseInt(x, 10)).filter(x => x > 0) : [] } catch (e) { return [] } };
  // Archétype dominant : celui qui a le plus d'exemplaires dans le Main + Extra (les cartes génériques n'en ont pas)
  function deckArchetype(main, extra, archOf, fallback) {
    const n = new Map(); for (const id of main.concat(extra)) { const a = archOf(id); if (a) n.set(a, (n.get(a) || 0) + 1) }
    let best = '', bn = 0; for (const [a, k] of n) if (k > bn) { best = a; bn = k }
    return bn >= 3 ? best : (fallback || 'Autre')
  }
  const PLACE = { winner: 1, 'runner-up': 2, 'top 4': 4, 'top 8': 8, 'top 16': 16, 'top 32': 32, 'top 64': 64 };
  const placeRank = p => PLACE[String(p || '').toLowerCase()] || 99;
  // Deck compact : {id, n, a, t, pc, pl, d, u, m, e, s}
  function compactDeck(raw, archOf, now) {
    const m = ids(raw.main_deck), e = ids(raw.extra_deck), s = ids(raw.side_deck);
    return { id: +raw.deckNum, n: String(raw.deck_name || '').trim(), a: deckArchetype(m, e, archOf, String(raw.deck_name || '').trim()), t: String(raw.tournamentName || '').trim(), pc: +raw.tournamentPlayerCount || 0, pl: String(raw.tournamentPlacement || ''), d: deckDate(raw, now), u: String(raw.pretty_url || ''), m, e, s }
  }
  // Fusionne les nouveaux decks dans la liste connue, garde `keepDays` jours, du plus récent au plus ancien
  function mergeDecks(known, fresh, today, keepDays) {
    const byId = new Map((known || []).map(d => [d.id, d])); for (const d of fresh) if (d.id && d.m.length) byId.set(d.id, d);
    const limit = new Date(Date.parse(today) - (keepDays || 400) * DAY).toISOString().slice(0, 10);
    return [...byId.values()].filter(d => d.d >= limit).sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id)
  }
  // Statistiques par archétype sur une liste de decks
  function metaStats(list) {
    const by = new Map(); for (const d of list) { const x = by.get(d.a) || { a: d.a, n: 0, win: 0, top4: 0, decks: [] }; x.n++; if (placeRank(d.pl) === 1) x.win++; if (placeRank(d.pl) <= 4) x.top4++; x.decks.push(d); by.set(d.a, x) }
    return [...by.values()].sort((a, b) => b.n - a.n || b.win - a.win || a.a.localeCompare(b.a))
  }


  /* ---------- Base de cartes compacte (appli et tâche quotidienne) ---------- */
  // en : cardinfo.php?misc=yes ; frm : Map id → carte FR ; oth : {de, it, pt} Map id → nom
  function compactCard(c, f, oth) {
    const m = (c.misc_info || [])[0] || {}; oth = oth || {};
    return { id: c.id, n: c.name, nf: f?.name || '', t: c.type, ft: c.frameType, d: c.desc, df: f?.desc || '', a: c.atk, f: c.def, l: c.level ?? c.linkval, r: c.race, at: c.attribute || '', ar: c.archetype || '', s: (c.card_sets || []).map(p => [p.set_name, p.set_code, p.set_rarity, +p.set_price || 0]), im: (c.card_images || []).map(i => i.id), p: +(c.card_prices?.[0]?.cardmarket_price) || 0, tp: +(c.card_prices?.[0]?.tcgplayer_price) || 0, dt: m.tcg_date || '', bl: c.banlist_info?.ban_tcg || '', bg: c.banlist_info?.ban_goat || '', fm: (m.formats || []).reduce((b, x) => b | (x === 'GOAT' ? 1 : x === 'Edison' ? 2 : 0), 0), nd: oth.de?.get(c.id) || '', ni: oth.it?.get(c.id) || '', np: oth.pt?.get(c.id) || '' };
  }
  const compactSets = cs => (Array.isArray(cs) ? cs : []).map(s => ({ set_name: s.set_name, set_code: s.set_code, num_of_cards: s.num_of_cards, tcg_date: s.tcg_date || '' }));
  // Empreinte du contenu (sans les prix, qui bougent tous les jours) : la base n'est retéléchargée que si elle change
  function baseHash(cards, sets) {
    let h = 2166136261;
    const add = s => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } };
    for (const c of cards) add(JSON.stringify([c.id, c.n, c.nf, c.d, c.df, c.s.map(x => x.slice(0, 3)), c.im, c.dt, c.bl, c.bg, c.fm, c.nd, c.ni, c.np, c.ar, c.a, c.f, c.l]));
    for (const s of sets) add(s.set_name + '|' + s.set_code + '|' + s.num_of_cards + '|' + s.tcg_date);
    return (h >>> 0).toString(36) + '-' + cards.length + '-' + sets.length;
  }
  // Nouveautés : date d'arrivée dans la base des cartes et extensions apparues depuis le premier passage.
  // seen = {since, ids: [ids connus], c: {id: date}, sn: [noms d'extensions connus], s: {nom: date}, bl: {id: statut banlist TCG}, pr: ["id|extension"], ch: [{d, t: "bl" (banlist, from, to) | "rp" (réédition, set), id}]}
  function trackNew(seen, cards, sets, day) {
    const blOf = cs => Object.fromEntries(cs.filter(c => c.bl).map(c => [c.id, c.bl]));
    const prOf = cs => cs.flatMap(c => [...new Set(c.s.map(p => p[0]))].map(n => c.id + '|' + n));
    if (!seen || !Array.isArray(seen.ids)) return { since: day, ids: cards.map(c => c.id), c: {}, sn: sets.map(s => s.set_name), s: {}, bl: blOf(cards), pr: prOf(cards), ch: [] };
    const ids = new Set(seen.ids), sn = new Set(seen.sn || []), known = new Set(seen.ids);
    for (const c of cards) if (!ids.has(c.id)) { ids.add(c.id); seen.c[c.id] = day }
    for (const s of sets) if (!sn.has(s.set_name)) { sn.add(s.set_name); (seen.s = seen.s || {})[s.set_name] = day }
    seen.ch = seen.ch || [];
    // Banlist TCG : changement de statut (le premier passage avec ce suivi ne fait que noter l'état)
    const bl = blOf(cards);
    if (seen.bl) for (const c of cards) { const a = seen.bl[c.id] || '', b = bl[c.id] || ''; if (a !== b && known.has(c.id)) seen.ch.push({ d: day, t: 'bl', id: c.id, from: a, to: b }) }
    seen.bl = bl;
    // Rééditions : carte déjà connue qui apparaît dans une extension où elle n'était pas
    const pr = prOf(cards);
    if (Array.isArray(seen.pr)) { const old = new Set(seen.pr); for (const k of pr) if (!old.has(k)) { const i = k.indexOf('|'), id = +k.slice(0, i); if (known.has(id)) seen.ch.push({ d: day, t: 'rp', id, set: k.slice(i + 1) }) } }
    seen.pr = pr;
    // historique des changements : 60 jours
    const lim = new Date(Date.parse(day) - 60 * DAY).toISOString().slice(0, 10); seen.ch = seen.ch.filter(x => x.d >= lim);
    seen.ids = [...ids]; seen.sn = [...sn]; return seen;
  }
  // Ne garder que les arrivées et changements des `days` derniers jours
  function recentNew(seen, today, days) {
    const lim = new Date(Date.parse(today) - days * DAY).toISOString().slice(0, 10), pick = o => Object.fromEntries(Object.entries(o || {}).filter(([, d]) => d >= lim));
    return { since: seen?.since || today, c: pick(seen?.c), s: pick(seen?.s), ch: (seen?.ch || []).filter(x => x.d >= lim) };
  }
  // Cartes jouées par un groupe de decks (un archétype) : pour chaque section (m, e, s), chaque carte avec
  // decks (nombre de decks qui la jouent), pct (part des decks), avg (exemplaires moyens quand elle est jouée), dist [_, 1×, 2×, 3×+]
  // canon : id d'illustration → id de la carte (illustrations alternatives regroupées)
  function cardUsage(decks, canon) {
    canon = canon || (x => x);
    const secs = { m: new Map(), e: new Map(), s: new Map() };
    for (const d of decks) for (const k of ['m', 'e', 's']) {
      const cnt = new Map(); for (const id of d[k] || []) { const c = canon(id); cnt.set(c, (cnt.get(c) || 0) + 1) }
      for (const [c, n] of cnt) { const x = secs[k].get(c) || { id: c, decks: 0, copies: 0, dist: [0, 0, 0, 0] }; x.decks++; x.copies += n; x.dist[Math.min(n, 3)]++; secs[k].set(c, x) }
    }
    const out = { n: decks.length };
    for (const k in secs) out[k] = [...secs[k].values()].map(x => ({ ...x, pct: x.decks / (decks.length || 1), avg: x.copies / x.decks })).sort((a, b) => b.pct - a.pct || b.avg - a.avg);
    return out;
  }
  // Identifiant d'une vidéo YouTube (embed/ID, watch?v=ID, youtu.be/ID, shorts/ID)
  const ytId = u => { const m = String(u || '').match(/(?:embed\/|watch\?v=|youtu\.be\/|shorts\/|v=)([A-Za-z0-9_-]{11})/); return m ? m[1] : '' };
  // Description d'un deck en texte (paragraphes gardés), sans le texte générique de YGOPRODeck
  function deckText(html, max) {
    const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };
    let t = String(html || '').replace(/<\s*(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '')
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&([a-z]+);/gi, (m, k) => ent[k.toLowerCase()] ?? m);
    t = t.split('\n').map(l => l.trim()).filter(l => l && !/^(Category|Creator|Tournament Meta Decks are|These are curated)/i.test(l) && !/curated lists that cannot be uploaded/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n');
    return t.length > (max || 3000) ? t.slice(0, max || 3000).replace(/\s+\S*$/, '') + ' …' : t;
  }
  // Decks publiés par la communauté YGOPRODeck pour un archétype (recherche par nom de deck, tous formats)
  const archSlug = a => norm(a).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
  function compactComDeck(raw, now) {
    const m = ids(raw.main_deck), e = ids(raw.extra_deck), s = ids(raw.side_deck);
    return { id: +raw.deckNum, n: String(raw.deck_name || '').trim(), f: String(raw.format || '').trim(), v: +raw.deck_views || 0, r: +raw.rating || 0, d: deckDate({ submit_date: raw.submit_date }, now), u: String(raw.pretty_url || ''), t: String(raw.tournamentName || '').trim(), pl: String(raw.tournamentPlacement || ''), yt: ytId(raw.youtube_link), x: deckText(raw.deck_description, 3000), m, e, s };
  }
  // Formats sans rapport avec le TCG classique (Master Duel, Speed Duel, Rush, Genesys…) écartés
  const comFormatOk = f => !/master duel|speed duel|rush|genesys|duel links|ocg/i.test(f || '');
  // Fusionne et garde les `keep` decks les plus vus qui ont un Main complet
  function mergeComDecks(known, fresh, keep) {
    const by = new Map((known || []).map(d => [d.id, d])); for (const d of fresh) if (d.id && d.m.length >= 40 && comFormatOk(d.f)) by.set(d.id, d);
    return [...by.values()].sort((a, b) => b.v - a.v).slice(0, keep || 8);
  }
  /* ---------- Lorcana (Classeur LOR, demande du 08/12/2026) ----------
     Base : LorcanaJSON (lorcanajson.org, fichiers allCards.json français et anglais, pas de CORS d'où la tâche quotidienne).
     Carte : {id, s (extension ou groupe de promos), sc (extension de jeu d'une promo), l (numéro imprimé), n (nom EN), nf (nom FR),
     r (rareté EN), t (type EN), co (encre(s) EN), ct (coût), iw (1 = encrable), st (force), w (volonté), lo (éclat), mv (déplacement),
     sb (classifications FR), tx (texte FR), te (texte EN), fl (citation FR), il (illustrateur), sy (film FR), v (1 normale, 2 brillante),
     i [miniature FR, grande FR, miniature EN, grande EN] (chemins après LOR_IMG), cm (idProduct Cardmarket)} */
  const LOR_IMG = 'https://api.lorcana.ravensburger.com/images/';
  const LOR_PROMO = { P1: 'Promos · année 1', P2: 'Promos · année 2', P3: 'Promos · année 3', P4: 'Promos · année 4', C1: 'Disney Lorcana Challenge · 1', C2: 'Disney Lorcana Challenge · 2', CC1: 'Coffret collector', D23: 'D23 Expo', DIS: 'Disney (événements)', PD1: 'Promos · decks de démarrage', RPH: 'Ravensburger Play Hub' };
  function lorBuild(fr, en) {
    const frm = new Map((fr.cards || []).map(c => [c.id, c])), out = [], img = u => u ? String(u).replace(LOR_IMG, '') : '';
    const setDate = new Map(Object.entries(en.sets || {}).map(([k, s]) => [k, s.releaseDate || '']));
    const promo = new Map(), printed = new Map(); // total imprimé le plus fréquent par extension (« 30/204 » alors que LorcanaJSON compte 205 cartes)
    for (const e of en.cards || []) {
      const f = frm.get(e.id) || {}, fi = String(e.fullIdentifier || '').match(/^\s*(\w+)\s*\/\s*(\w+)/);
      const grp = e.promoGrouping || (fi && !/^\d+$/.test(fi[2]) ? fi[2] : '');
      const o = { id: String(e.id), s: grp || e.setCode, l: fi ? fi[1] : String(e.number ?? ''), n: e.fullName || e.name, r: e.rarity || '', t: e.type || '', co: e.color || '' };
      if (!grp && fi && /^\d+$/.test(fi[2])) { const m = printed.get(e.setCode) || new Map(); m.set(fi[2], (m.get(fi[2]) || 0) + 1); printed.set(e.setCode, m) }
      if (grp) { o.sc = e.setCode; const d = setDate.get(e.setCode) || ''; if (d > (promo.get(grp) || '')) promo.set(grp, d); else if (!promo.has(grp)) promo.set(grp, d) }
      if (f.fullName && f.fullName !== o.n) o.nf = f.fullName;
      if (e.cost != null) o.ct = e.cost; if (e.inkwell) o.iw = 1; if (e.strength != null) o.st = e.strength; if (e.willpower != null) o.w = e.willpower; if (e.lore != null) o.lo = e.lore; if (e.moveCost != null) o.mv = e.moveCost;
      const sb = f.subtypesText || e.subtypesText; if (sb) o.sb = sb;
      if (f.fullText) o.tx = f.fullText; if (e.fullText) o.te = e.fullText; if (f.flavorText || e.flavorText) o.fl = f.flavorText || e.flavorText;
      if (e.artistsText) o.il = e.artistsText; if (f.story || e.story) o.sy = f.story || e.story;
      const ft = e.foilTypes || [], plain = ft.includes('None'), foil = ft.some(x => x !== 'None');
      o.v = (plain || !foil ? 1 : 0) | (foil ? 2 : 0);
      o.i = [img(f.images?.thumbnail), img(f.images?.full), img(e.images?.thumbnail), img(e.images?.full)];
      const cm = e.externalLinks?.cardmarketId || f.externalLinks?.cardmarketId; if (cm) o.cm = cm;
      out.push(o);
    }
    const sets = Object.entries(en.sets || {}).map(([k, s]) => { const f = fr.sets?.[k] || {}; const o = { id: k, n: s.name, d: s.releaseDate || '', ty: s.type || 'expansion', tot: s.cardCounts?.base || 0, all: s.hasAllCards ? 1 : 0 }; if (f.name && f.name !== s.name) o.nf = f.name; if (s.prereleaseDate) o.pre = s.prereleaseDate; const pt = [...(printed.get(k) || [])].sort((a, b) => b[1] - a[1])[0]; if (pt && +pt[0] !== o.tot) o.pt = +pt[0]; if (s.number) o.num = s.number; return o });
    for (const [k, d] of promo) sets.push({ id: k, n: LOR_PROMO[k] || 'Promos ' + k, d, ty: 'promo', tot: 0, all: 1 });
    return { cards: out, sets };
  }
  // Empreinte de la base Lorcana (le contenu sans les prix)
  function lorHash(b) { let h = 2166136261; const s = JSON.stringify([b.cards, b.sets]); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) + '-' + b.cards.length + '-' + b.sets.length }
  // Prix : guide Cardmarket du jeu 19 (Lorcana) ; chaque carte LorcanaJSON donne son idProduct exact, rien à deviner.
  // map[id] = [idProduct, tendance, tendance brillante, moy30, moy30 brillante, bas, bas brillante, moy1, moy7, moy1 brillante, moy7 brillante] (euros)
  function lorPrices(guide, cards) {
    const pg = new Map((guide.priceGuides || []).map(p => [p.idProduct, p])), n = v => +v > 0 ? Math.round(+v * 100) / 100 : 0, map = {};
    let hit = 0;
    for (const c of cards) {
      const p = c.cm && pg.get(c.cm); if (!p) continue; hit++;
      map[c.id] = [c.cm, n(p.trend) || n(p.avg), n(p['trend-foil']) || n(p['avg-foil']), n(p.avg30), n(p['avg30-foil']), n(p.low), n(p['low-foil']), n(p.avg1), n(p.avg7), n(p['avg1-foil']), n(p['avg7-foil'])];
    }
    return { date: guide.createdAt || new Date().toISOString(), map, stats: { cards: cards.length, priced: hit } };
  }
  return { lorBuild, lorHash, lorPrices, LOR_IMG, norm, pk, DAY, RAR, rarInfo, attachPrints, compactCard, compactSets, baseHash, trackNew, recentNew, GREEK, nn, NOT_RAR, nameSim, linkGuide, KEEP_DAILY, addHistoryDay, historySeries, changeOver, deckDate, deckArchetype, compactDeck, mergeDecks, metaStats, placeRank, cardUsage, archSlug, compactComDeck, comFormatOk, mergeComDecks, ytId, deckText };
})();
if (typeof module !== 'undefined') module.exports = YGO;
