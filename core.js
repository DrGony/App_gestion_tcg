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
    // produits de chaque carte Cardmarket (idMetacard), pour trouver sa version la moins chère
    const metaOf = new Map(), metaProds = new Map(), nameOfP = new Map();
    for (const pr of cat.products || []) {
      const n = nn(pr.name); if (!n) continue; expOf.set(pr.idProduct, pr.idExpansion);
      if (pr.idMetacard) { metaOf.set(pr.idProduct, pr.idMetacard); nameOfP.set(pr.idProduct, n); if (!metaProds.has(pr.idMetacard)) metaProds.set(pr.idMetacard, []); metaProds.get(pr.idMetacard).push(pr.idProduct) }
      let e = byExp.get(pr.idExpansion); if (!e) { e = new Map(); byExp.set(pr.idExpansion, e) }
      if (!e.has(n)) e.set(n, []); e.get(n).push(pr.idProduct);
      if (!expsByName.has(n)) expsByName.set(n, new Set()); expsByName.get(n).add(pr.idExpansion);
      first.set(pr.idExpansion, Math.min(first.get(pr.idExpansion) ?? Infinity, pr.idProduct));
      const d = Date.parse((pr.dateAdded || '').slice(0, 10)); if (d) added.set(pr.idExpansion, Math.min(added.get(pr.idExpansion) ?? Infinity, d))
    }
    const map = {}; let exact = 0, est = 0, setsLinked = 0, setsTotal = 0;
    const lowL = new Map(), lowB = new Map(), metaC = new Map(), usedExp = new Set(); // carte → tendance de sa version reliée la moins chère, et son produit de référence
    const put = (v, id, how) => {
      const g = price.get(id); map[v.k] = [g[0], g[1], g[2], how, id, g[3], g[4], expOf.get(id)]; how === 1 ? exact++ : est++;
      const cid = v.c.id; if (g[0] > 0 && !(lowL.get(cid) <= g[0])) lowL.set(cid, g[0]); if (g[1] > 0 && !(lowB.get(cid) <= g[1])) lowB.set(cid, g[1]); if (metaOf.has(id) && (how === 1 || !metaC.has(cid))) metaC.set(cid, id);
    };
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
      if (!best || bs < 0.5) continue; setsLinked++; usedExp.add(best); const E = byExp.get(best);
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
    // cmin[id carte] = [tendance, idProduct, idExpansion] : un autre produit de la même carte (même idMetacard, même nom)
    // moins cher que toutes ses versions reliées, pris seulement dans une extension Cardmarket reliée à une extension TCG
    // (variante d'édition ou de rareté non reliée, réédition) ; les extensions jamais reliées sont surtout des produits OCG
    // ou asiatiques, aux noms traduits autrement (« Spatial Trunade »), non jouables en TCG
    // cminL : même chose avec le prix le plus bas (« à partir de »), utilisé pour le coût des decks
    const cmin = {}, cminL = {}; let cheaper = 0;
    for (const [cid, ref] of metaC) {
      let m = null, l = null;
      for (const id of metaProds.get(metaOf.get(ref)) || []) {
        const g = price.get(id); if (!g || !usedExp.has(expOf.get(id)) || nameOfP.get(id) !== nameOfP.get(ref)) continue;
        if (g[0] > 0 && (!m || g[0] < m[0])) m = [g[0], id]; if (g[1] > 0 && (!l || g[1] < l[0])) l = [g[1], id];
      }
      if (m && m[0] < (lowL.get(cid) ?? Infinity)) { cmin[cid] = [m[0], m[1], expOf.get(m[1])]; cheaper++ }
      if (l && l[0] < (lowB.get(cid) ?? Infinity)) cminL[cid] = [l[0], l[1], expOf.get(l[1])];
    }
    return { date: guide.createdAt || new Date().toISOString(), map, cmin, cminL, stats: { exact, est, setsLinked, setsTotal, cheaper } }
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
  /* ---------- One Piece (Classeur OP) et Riftbound (Classeur RB), demande du 08/12/2026 ----------
     Même format de carte que Lorcana (voir plus haut) : {id, s, l (numéro imprimé), n, nf, r, t, co (couleurs EN séparées par « - »),
     ct (coût), tx/te (texte FR/EN), v (1 normale, 2 brillante), …} ; les champs propres à chaque jeu sont décrits avec leur fonction.
     Prix : map[id] = [idProduct, tendance, tendance brillante, moy30, moy30 br., bas, bas br., moy1, moy7, moy1 br., moy7 br., 1 = produit déduit (≈)]. */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#039': "'", '#39': "'" };
  const unEnt = s => String(s || '').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => ENT[k.toLowerCase()] ?? (k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1)) : m));
  const htmlTxt = s => unEnt(String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
  function guideRow(pg, id, approx) {
    const p = pg.get(id); if (!p) return null; const n = v => +v > 0 ? Math.round(+v * 100) / 100 : 0;
    const r = [id, n(p.trend) || n(p.avg), n(p['trend-foil']) || n(p['avg-foil']), n(p.avg30), n(p['avg30-foil']), n(p.low), n(p['low-foil']), n(p.avg1), n(p.avg7), n(p['avg1-foil']), n(p['avg7-foil'])];
    if (approx) r.push(1); return r;
  }
  // Relie des groupes de cartes (même nom ou même code, dans l'ordre : version de base puis variantes) aux produits Cardmarket.
  // groups : [{set, key, cards: [ids dans l'ordre]}] ; prods : [{idProduct, idExpansion, key}]. Extension Cardmarket de chaque extension
  // = celle qui contient le plus de ses clés ; dans un groupe, les produits sont pris du moins cher au plus cher (la version de base est la moins chère).
  function linkByKey(groups, prods, guide) {
    const pg = new Map((guide.priceGuides || []).map(p => [p.idProduct, p])), tr = id => +(pg.get(id)?.trend || pg.get(id)?.avg || pg.get(id)?.['trend-foil']) || 1e9;
    const byKey = new Map(); for (const p of prods) { if (!p.key) continue; const l = byKey.get(p.key) || []; l.push(p); byKey.set(p.key, l) }
    const exp = new Map(), score = new Map();
    for (const g of groups) for (const p of byKey.get(g.key) || []) { const k = g.set + '|' + p.idExpansion; score.set(k, (score.get(k) || 0) + 1) }
    for (const [k, n] of score) { const [s, e] = k.split('|'); if (!exp.has(s) || n > exp.get(s)[1]) exp.set(s, [+e, n]) }
    const used = new Set(), map = {}, put = (g, cands, approx) => {
      cands = cands.filter(p => !used.has(p.idProduct)).sort((a, b) => tr(a.idProduct) - tr(b.idProduct) || a.idProduct - b.idProduct);
      const ids = g.cards.filter(id => !map[id]);
      for (let i = 0; i < ids.length && i < cands.length; i++) { const r = guideRow(pg, cands[i].idProduct, approx || cands.length > 1); used.add(cands[i].idProduct); if (r) map[ids[i]] = r }
    };
    for (const g of groups) { const e = exp.get(g.set)?.[0]; if (e != null) put(g, (byKey.get(g.key) || []).filter(p => p.idExpansion === e), false) }
    for (const g of groups) if (g.cards.some(id => !map[id])) put(g, byKey.get(g.key) || [], true);
    return { date: guide.createdAt || new Date().toISOString(), map, stats: { cards: groups.reduce((a, g) => a + g.cards.length, 0), priced: Object.keys(map).length, approx: Object.values(map).filter(r => r[11]).length, exp: Object.fromEntries([...exp].map(([s, e]) => [s, e[0]])) } };
  }
  /* One Piece : pages « cardlist » du site officiel (en. et fr.onepiece-cardgame.com, une page par produit, pas de CORS).
     Champs propres : pa (n° de version parallèle, absent = version de base), lf (vie d'un Leader), pw (puissance), cn (contre),
     at (attribut EN), sb (types), tr (déclencheur), bk (bloc). Images : Limitless (anglais), celles de Bandai sont refusées hors de leur site. */
  const OP_IMG = 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/one-piece/';
  function opSeries(html) {
    const out = []; for (const m of String(html).matchAll(/<option value="(\d+)"[^>]*>([^<]*)/g)) { const t = unEnt(unEnt(m[2])).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (+m[1] > 100000) out.push({ sid: m[1], label: t }) }
    const seen = new Set(); return out.filter(x => !seen.has(x.sid) && seen.add(x.sid));
  }
  function opSetInfo(label) {
    const code = (label.match(/\[([^\]]+)\]\s*$/) || [])[1] || (/promo/i.test(label) ? 'P' : /other/i.test(label) ? 'AUTRES' : label);
    const name = (label.match(/-(.+?)-\s*(?:\[[^\]]*\])?\s*$/) || [])[1] || label.replace(/\[[^\]]*\]/, '').trim();
    const ty = /promo/i.test(label) ? 'promo' : /other|autre/i.test(label) ? 'other' : /starter|ultra deck|deck de d/i.test(label) ? 'starter' : /extra|premium/i.test(label) ? 'extra' : 'booster';
    return { code: code.replace(/^OP(\d+)-EB\d+$/, 'OP-$1'), raw: code, name: name.trim(), ty };
  }
  function opParse(html) {
    const out = [], f = (b, cls) => { const m = b.match(new RegExp('<div class="' + cls + '">(?:<h3>[\\s\\S]*?</h3>)?([\\s\\S]*?)</div>')); return m ? htmlTxt(m[1]) : '' };
    for (const m of String(html).matchAll(/<dl class="modalCol" id="([^"]+)">([\s\S]*?)<\/dl>/g)) {
      const b = m[2], info = [...(b.match(/<div class="infoCol">([\s\S]*?)<\/div>/) || ['', ''])[1].matchAll(/<span>([^<]*)<\/span>/g)].map(x => unEnt(x[1]).trim());
      const at = [...(b.match(/<div class="attribute">([\s\S]*?)<\/div>\s*<\/div>/) || ['', ''])[1].matchAll(/<i>([^<]*)<\/i>/g)].map(x => x[1].trim()).join('/');
      const costH = (b.match(/<div class="cost"><h3>([^<]*)<\/h3>/) || [])[1] || '';
      const gi = f(b, 'getInfo').split('\n')[0].replace(/\s+/g, ' ').trim();
      out.push({ id: m[1], code: info[0] || m[1].replace(/_.*/, ''), r: info[1] || '', t: info[2] || '', name: htmlTxt((b.match(/<div class="cardName">([\s\S]*?)<\/div>/) || [])[1]),
        cost: f(b, 'cost'), life: /life|vie/i.test(costH), at, pw: f(b, 'power'), cn: f(b, 'counter'), co: f(b, 'color'), bk: f(b, 'block'), sb: f(b, 'feature'), tx: f(b, 'text'), tr: f(b, 'trigger'), gi });
    }
    return out;
  }
  // pages : [{label (libellé du produit EN), cards (opParse EN), fr (opParse FR ou null), frLabel}] ; d = dates d'arrivée déjà connues {code: date}
  function opBuild(pages, known) {
    const out = new Map(), sets = [], num = v => v === '' || v === '-' || isNaN(+v) ? undefined : +v;
    for (const pg of pages) {
      const si = opSetInfo(pg.label), fr = new Map((pg.fr || []).map(c => [c.id, c])), mine = [];
      for (const e of pg.cards) {
        const own = e.gi.includes('[' + si.raw + ']') || (si.code === 'P' && /promo/i.test(e.gi));
        if (out.has(e.id) && !own) continue;
        const f = fr.get(e.id) || {}, p = e.id.match(/_p(\d+)$/), o = { id: e.id, s: si.code, l: e.code, n: e.name, r: e.r, t: e.t, co: e.co.replace(/\//g, '-') };
        if (p) o.pa = +p[1]; else if (/_r\d+$/.test(e.id)) o.pa = 9;
        if (f.name && f.name !== e.name) o.nf = f.name;
        const c = num(e.cost); if (c != null) { if (e.life) o.lf = c; else o.ct = c }
        for (const k of ['pw', 'cn', 'bk']) { const v = num(e[k]); if (v != null) o[k] = v }
        if (e.at) o.at = e.at; if (e.sb) o.sb = e.sb; if (f.sb && f.sb !== e.sb) o.sf = f.sb;
        if (e.tx && e.tx !== '-') o.te = e.tx; if (f.tx && f.tx !== '-') o.tx = f.tx;
        if (e.tr) o.tr = e.tr; if (f.tr) o.trf = f.tr;
        o.v = 1; out.set(e.id, o); mine.push(o);
      }
      const frl = pg.frLabel ? opSetInfo(pg.frLabel).name : '';
      const s = { id: si.code, n: si.name, ty: si.ty, tot: 0, all: 1, d: known?.[si.code] || '' }; if (frl && frl.toLowerCase() !== si.name.toLowerCase()) s.nf = frl;
      if (!sets.find(x => x.id === s.id)) sets.push(s);
    }
    const cards = [...out.values()];
    for (const s of sets) s.tot = cards.filter(c => c.s === s.id).length;
    return { cards, sets: sets.filter(s => s.tot) };
  }
  function opPrices(guide, products, base) {
    const prods = (products.products || products).map(p => ({ idProduct: p.idProduct, idExpansion: p.idExpansion, key: (String(p.name).match(/\(\s*([A-Z]+\d*-\d+)\s*\)\s*$/) || [])[1] || '' }));
    const g = new Map(); for (const c of base.cards) { const k = c.s + '|' + c.l; const x = g.get(k) || { set: c.s, key: c.l, cards: [] }; x.cards.push(c); g.set(k, x) }
    const groups = [...g.values()].map(x => ({ set: x.set, key: x.key, cards: x.cards.sort((a, b) => (a.pa || 0) - (b.pa || 0)).map(c => c.id) }));
    return linkByKey(groups, prods, guide);
  }
  /* Riftbound : galerie officielle (playriftbound.com/<langue>/card-gallery/, données __NEXT_DATA__, pas de CORS).
     Les cartes n'existent qu'en anglais ; la page française ne donne que les noms français des extensions.
     Champs propres : sp (sur-type : champion, signature, token…), mt (puissance « might »), pw (coût en essence runique), tg (tags),
     il (illustrateur), im (fichier d'image après RB_IMG), lg (1 = carte en largeur : champs de bataille). */
  const RB_IMG = 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/';
  const rbItems = html => { const m = String(html).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) throw new Error('galerie Riftbound illisible'); const j = JSON.parse(m[1]); const b = (j.props?.pageProps?.page?.blades || []).find(x => x.cards?.items); if (!b) throw new Error('cartes Riftbound introuvables'); return b.cards.items };
  // Nom affiché : « Ahri, Alluring » ; une légende prend son champion devant (« Ahri, Nine-Tailed Fox », comme Cardmarket),
  // un sort ou équipement signature garde son seul nom (« Fox-Fire », le champion est dans les tags)
  const rbName = e => { const sp = (e.cardType?.superType || []).map(x => x.id), ty = (e.cardType?.type || []).map(x => x.id), tg = e.tags?.tags?.[0];
    if (ty.includes('legend') && tg && !e.subtitle && !String(e.name).startsWith(tg)) return tg + ', ' + e.name;
    return e.name + (e.subtitle && !sp.includes('signature') ? ', ' + e.subtitle : '') };
  function rbBuild(enHtml, frHtml, known) {
    const en = rbItems(enHtml), fr = frHtml ? rbItems(frHtml) : [], setFr = new Map(fr.map(c => [c.set?.value?.id, c.set?.value?.label])), all = new Map();
    for (const c of [...fr, ...en]) all.set(c.id, c);
    const cards = [], sets = new Map(), printed = new Map();
    for (const e of all.values()) {
      const sid = e.set?.value?.id || '?', r = e.rarity?.value?.id || '', pc = String(e.publicCode || ''), tot = (pc.match(/\/(\d+)$/) || [])[1];
      const o = { id: e.id, s: sid, l: pc.replace(/^[A-Z]+-/, '') || String(e.collectorNumber || ''), n: rbName(e), r, t: (e.cardType?.type || []).map(x => x.id).join('-') };
      const sp = (e.cardType?.superType || []).map(x => x.id).join('-'); if (sp) o.sp = sp;
      o.co = (e.domain?.values || []).map(x => x.id).join('-');
      if (e.energy?.value?.id != null) o.ct = +e.energy.value.id; if (e.might?.value?.id != null) o.mt = +e.might.value.id; if (e.power?.value?.id != null) o.pw = +e.power.value.id;
      const tx = htmlTxt(e.text?.richText?.body); if (tx) o.te = tx; const ef = htmlTxt(e.effect?.richText?.body); if (ef) o.te = (o.te ? o.te + '\n' : '') + ef;
      if (e.tags?.tags?.length) o.tg = e.tags.tags.join(', '); const il = (e.illustrator?.values || []).map(x => x.label).join(', '); if (il) o.il = il;
      const im = String(e.cardImage?.url || '').split('?')[0]; if (im.startsWith(RB_IMG)) o.im = im.slice(RB_IMG.length);
      if (e.orientation === 'landscape') o.lg = 1;
      o.v = r === 'common' || r === 'uncommon' ? 3 : 2;
      if (tot) { const m = printed.get(sid) || new Map(); m.set(tot, (m.get(tot) || 0) + 1); printed.set(sid, m) }
      if (!sets.has(sid)) { const lab = String(e.set?.value?.label || sid); sets.set(sid, { id: sid, n: lab, ty: 'expansion', tot: 0, all: 1, d: known?.[sid] || '' }) }
      cards.push(o);
    }
    for (const s of sets.values()) { const f = setFr.get(s.id); if (f && f !== s.n) s.nf = f; s.tot = cards.filter(c => c.s === s.id).length; const pt = [...(printed.get(s.id) || [])].sort((a, b) => b[1] - a[1])[0]; if (pt) s.pt = +pt[0]; if (s.tot < 40) s.ty = 'starter' }
    cards.sort((a, b) => a.s.localeCompare(b.s) || a.l.localeCompare(b.l, 'en', { numeric: true }));
    return { cards, sets: [...sets.values()] };
  }
  function rbPrices(guide, products, base) {
    const key = s => norm(String(s).replace(/\s*\([^)]*\)\s*$/, '')).replace(/[^a-z0-9]+/g, ' ').trim();
    const prods = (products.products || products).map(p => ({ idProduct: p.idProduct, idExpansion: p.idExpansion, key: key(p.name) }));
    // ordre des versions d'une même carte : base, illustration alternative (« a »), signée (« star »), autres
    const rank = id => /-star-/.test(id) ? 2 : /\d[a-z]-\d+$|\d[a-z]$/.test(id) ? 1 : /-sp\d/.test(id) ? 3 : 0;
    const g = new Map(); for (const c of base.cards) { const k = c.s + '|' + key(c.n); const x = g.get(k) || { set: c.s, key: key(c.n), cards: [] }; x.cards.push(c.id); g.set(k, x) }
    const groups = [...g.values()].map(x => ({ ...x, cards: x.cards.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)) }));
    return linkByKey(groups, prods, guide);
  }
  /* Digimon (Classeur DGM, demande du 08/12/2026 : « un onglet pour Digimon sur la base Poké ») : API publique de digimoncard.io
     (search?series=Digimon Card Game, toutes les cartes en une requête, CORS ouvert), cartes en anglais seulement (le jeu n'est pas
     imprimé en français). Extension = préfixe du code (BT1-084 → BT1), nom tiré de « set_name » (« BT-01: Booster New Evolution »).
     Champs propres : lv (niveau), dp, ec (coût de digivolution), ecol (couleur de digivolution), elv (niveau de digivolution), at (attribut),
     sb (types), fm (forme), ih (effet hérité), sc (effet de sécurité), il (illustrateur). Images : digimoncard.io (petites) et le site
     officiel Bandai (grandes). Prix : guide Cardmarket du jeu 17, produits « Nom (BT1-084) » ; plusieurs produits par code (illustrations
     alternatives, sans nom qui les distingue) : le moins cher = version normale, le suivant = « parallèle » (champs « brillante » du prix). */
  const DG_IMG = 'https://images.digimoncard.io/images/cards/', DG_BIG = 'https://world.digimoncard.com/images/cardlist/card/';
  const dgCanon = s => { const m = /^([A-Z]+)-?0*(\d*)/.exec(String(s).toUpperCase().replace(/\s+/g, '')); return m ? m[1] + m[2] : '' };
  const dgTitle = s => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s:(\-&])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b[ivx]+\b/gi, w => w.toUpperCase()).replace(/\b(Of|The|And|In|To)\b/g, (w, x, i) => i ? w.toLowerCase() : w) : s;
  const DG_TY = { BT: 'booster', EX: 'extra', RB: 'extra', AD: 'extra', ST: 'starter', SD: 'starter', ED: 'starter', BD: 'starter', P: 'promo', LM: 'other' };
  const DG_NAME = { P: 'Cartes promo', LM: 'Limited Card Packs' };
  function dgBuild(list, known) {
    const cards = [], names = new Map(), n = v => v == null || v === '' || isNaN(+v) ? undefined : +v;
    for (const e of list || []) {
      if (!e?.id || !e.name) continue; const sid = e.id.replace(/-.*$/, '').toUpperCase(), sc = dgCanon(sid);
      const r = String(e.rarity || '').toUpperCase(), o = { id: e.id, s: sid, l: e.id, n: e.name, r: r === 'UNKNOWN' ? '' : r, t: e.type || '' };
      o.co = [e.color, e.color2].filter(Boolean).join('-');
      const ct = n(e.play_cost); if (ct != null) o.ct = ct; for (const [k, f] of [['lv', 'level'], ['dp', 'dp'], ['ec', 'evolution_cost'], ['elv', 'evolution_level']]) { const v = n(e[f]); if (v != null) o[k] = v }
      if (e.evolution_color) o.ecol = e.evolution_color; if (e.attribute) o.at = e.attribute;
      const sb = [e.digi_type, e.digi_type2, e.digi_type3, e.digi_type4, e.digi_type5].filter(Boolean).join(' / '); if (sb) o.sb = sb;
      if (e.form && e.form !== 'Unknown') o.fm = e.form; if (e.main_effect) o.te = String(e.main_effect).replace(/\r\n?/g, '\n').trim();
      if (e.source_effect) o.ih = String(e.source_effect).replace(/\r\n?/g, '\n').trim(); if (e.alt_effect) o.sc = String(e.alt_effect).replace(/\r\n?/g, '\n').trim();
      if (e.artist) o.il = e.artist; o.v = 1; cards.push(o);
      const m = names.get(sid) || new Map(); names.set(sid, m);
      for (const x of e.set_name || []) { const i = String(x).indexOf(':'), k = i > 0 ? dgCanon(String(x).slice(0, i)) : ''; m.set(x, (m.get(x) || 0) + (k && k === sc ? 1000 : 1)) }
    }
    const sets = [...names].map(([sid, m]) => {
      const best = [...m].sort((a, b) => b[1] - a[1])[0], pre = sid.replace(/\d+$/, ''), own = best && best[1] >= 1000;
      let nm = DG_NAME[sid] || (best ? String(best[0]) : sid); if (own) nm = nm.slice(nm.indexOf(':') + 1).trim();
      return { id: sid, n: dgTitle(nm), ty: DG_TY[pre] || 'other', tot: cards.filter(c => c.s === sid).length, all: 1, d: known?.[sid] || '' };
    });
    cards.sort((a, b) => a.s.localeCompare(b.s, 'en', { numeric: true }) || a.l.localeCompare(b.l, 'en', { numeric: true }));
    return { cards, sets };
  }
  function dgPrices(guide, products, base) {
    const pg = new Map((guide.priceGuides || []).map(p => [p.idProduct, p])), tr = id => +(pg.get(id)?.trend || pg.get(id)?.avg) || 1e9;
    const prods = (products.products || products).map(p => ({ idProduct: p.idProduct, idExpansion: p.idExpansion, key: dgCanon(((String(p.name).match(/\(\s*([A-Z]+\d*-\d+)\s*\)\s*$/) || [])[1] || '').replace(/-.*/, '')) + '-' + +(((String(p.name).match(/-(\d+)\s*\)\s*$/) || [])[1]) || 0) }));
    const key = id => dgCanon(id.replace(/-.*/, '')) + '-' + +(id.split('-')[1] || 0);
    const groups = base.cards.map(c => ({ set: c.s, key: key(c.l), cards: [c.id] }));
    const r = linkByKey(groups, prods, guide), byKey = new Map();
    for (const p of prods) { if (!p.key.endsWith('-0')) { const l = byKey.get(p.key) || []; l.push(p); byKey.set(p.key, l) } }
    // version parallèle : le produit suivant du même code (le moins cher après celui de la version normale)
    let par = 0; for (const c of base.cards) { const row = r.map[c.id]; if (!row) continue; const alt = (byKey.get(key(c.l)) || []).filter(p => p.idProduct !== row[0]).sort((a, b) => tr(a.idProduct) - tr(b.idProduct))[0]; const g = alt && pg.get(alt.idProduct); if (!g) continue;
      const n = v => +v > 0 ? Math.round(+v * 100) / 100 : 0; row[2] = n(g.trend) || n(g.avg); row[4] = n(g.avg30); row[6] = n(g.low); row[9] = n(g.avg1); row[10] = n(g.avg7); row[12] = alt.idProduct; if (row[11] == null) row[11] = 0; par++ }
    r.stats.par = par; return r;
  }
  // Date d'arrivée des extensions (One Piece, Riftbound) : celle déjà connue, sinon aujourd'hui (rien au premier passage)
  function arrivals(prev, sets, today) { const d = { ...(prev || {}) }, first = !prev; for (const s of sets) if (!(s.id in d)) d[s.id] = first ? '' : today; return d }
  // Produits scellés (demande du 08/12/2026 : « rajouter les produits scellés sur les différents onglets ») : liste Cardmarket
  // products_nonsingles_<jeu> (boosters, boîtes, decks, coffrets, tins…) et prix du guide du même jeu.
  // ex = {idExpansion Cardmarket: extension de l'appli}, déduit des cartes reliées (sealedExp). Le jeu est retiré du nom de catégorie.
  // p : [idProduct, nom, idCatégorie, idExpansion, date d'ajout AAAA-MM-JJ, tendance, bas, moy30, moy7, moy1]
  function sealedBuild(guide, ns, ex) {
    const pg = new Map(); for (const g of guide.priceGuides || []) pg.set(g.idProduct, g);
    const r2 = v => v > 0 ? Math.round(v * 100) / 100 : 0, cats = {}, p = [];
    for (const x of ns.products || []) {
      if (!x || !x.idProduct || !x.name) continue;
      cats[x.idCategory] = String(x.categoryName || '').replace(/^(Yu-?gi-?oh!?|Pok[ée]mon|PCG|Lorcana|One Piece|Riftbound|RB|Digimon)\s*(Riftbound\s+)?/i, '') || String(x.categoryName || '');
      const g = pg.get(x.idProduct) || {};
      p.push([x.idProduct, String(x.name).replace(/""/g, '"'), x.idCategory || 0, x.idExpansion || 0, String(x.dateAdded || '').slice(0, 10), r2(g.trend), r2(g.low), r2(g.avg30), r2(g.avg7), r2(g.avg1)]);
    }
    return { date: guide.createdAt || ns.createdAt || '', cats, p, ex: ex || {} };
  }
  // pairs : [[idExpansion, extension de l'appli]…] (une paire par carte reliée) → extension la plus fréquente de chaque idExpansion
  function sealedExp(pairs) {
    const m = new Map();
    for (const [e, s] of pairs) { if (!e || s == null || s === '') continue; const c = m.get(e) || new Map(); c.set(s, (c.get(s) || 0) + 1); m.set(e, c) }
    const out = {}; for (const [e, c] of m) out[e] = [...c].sort((a, b) => b[1] - a[1])[0][0];
    return out;
  }

  // Images des produits scellés (demande du 08/12/2026 : « je veux des images ») : catalogue TCGplayer publié par tcgcsv.com
  // (produits sans numéro de carte, photos sur tcgplayer-cdn.tcgplayer.com). tp = [[productId TCGplayer, nom]…] ;
  // rend {idProduct Cardmarket: productId TCGplayer} quand les noms se ressemblent nettement (Dice des mots ≥ 0,78, même région, même type de produit, sans ex aequo).
  const SN_REG = ['ocg', 'id', 'th', 'japanese', 'japan', 'korean', 'chinese', 'asia', 'asian', 'thai', 'indonesian', 'jp', 'kr', 'cn', 'tc', 'sc', 'nonenglish'];
  const SN_STOP = new Set(['the', 'of', 'and', 'a', 'exclusive', 'cards', 'card', 'tcg', 'edition', '1st', 'unlimited', 'set', 'display', 'north', 'american', 'english', 'worldwide', 'version', 'international']);
  // Mots du type de produit : ils doivent être les mêmes des deux côtés (une boîte n'est pas un booster seul)
  const SN_KIND = ['booster', 'full', 'coin', 'pin', 'sleeve', 'binder', 'playmat', 'empty', 'box', 'case', 'deck', 'bundle', 'tin', 'blister', 'kit', 'trove', 'collection', 'stadium', 'sleeved', 'premium', 'elite'];
  function sealedWords(s) {
    s = norm(String(s || '').replace(/[\[(][A-Z]{1,4}-?\d{1,3}[^\])]*[\])]/g, ' ').replace(/\(sealed promotional bundle\)/ig, ' ').replace(/non-english/ig, 'nonenglish').replace(/&/g, ' and ')).replace(/^(disney lorcana|pokemon( tcg)?|yu ?gi ?oh!?( tcg)?|one piece( card game)?|digimon( card game)?|riftbound( league of legends)?( tcg)?)\s*[:\-–]\s*/, '');
    s = s.replace(/[^a-z0-9]+/g, ' ').replace(/\bbooster pack\b/g, 'booster').replace(/\b(single|1) pack\b/g, '1pack').replace(/\b(\d+) pack\b/g, '$1pack').replace(/\bbooster display\b/g, 'booster box').replace(/\bcollection box\b/g, 'collection').replace(/\b0+(\d)/g, '$1');
    // « JP », « Japan », « Japanese » désignent la même région (v67)
    const SN_ALIAS = { jp: 'japanese', japan: 'japanese', kr: 'korean', cn: 'chinese', tc: 'chinese', sc: 'chinese', asian: 'asia' };
    return [...new Set(s.split(' ').filter(w => w && !SN_STOP.has(w)).map(w => SN_ALIAS[w] || (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)))];
  }
  function sealedImages(p, tp) {
    const T = tp.filter(t => t && t[0] && !/^(code card|don!! card)/i.test(t[1])).map(t => ({ id: t[0], n: String(t[1]), w: sealedWords(t[1]) })), idx = new Map();
    for (const t of T) for (const w of t.w) { const l = idx.get(w) || []; l.push(t); idx.set(w, l) }
    const reg = w => SN_REG.filter(x => w.includes(x)).sort().join(','), kind = w => SN_KIND.filter(x => w.includes(x)).sort().join(','), out = {};
    for (const r of p) {
      const w = sealedWords(r[1]); if (w.length < 2) continue;
      const rare = w.filter(x => idx.has(x)).sort((a, b) => idx.get(a).length - idx.get(b).length).slice(0, 2); if (!rare.length) continue;
      const rg = reg(w), kg = kind(w), cand = new Set(rare.flatMap(x => idx.get(x)));
      let best = null, bs = 0, bk = '', second = 0;
      for (const t of cand) {
        if (reg(t.w) !== rg) continue;
        // deux produits TCGplayer aux mêmes mots (1st Edition / Unlimited) ne sont pas des ex aequo : même photo
        const inter = t.w.filter(x => w.includes(x)).length, sc = 2 * inter / (t.w.length + w.length), k = [...t.w].sort().join(' ');
        // même type de produit ; seule exception (v67) : Cardmarket écrit « Event Pack 2 Booster » pour un paquet, TCGplayer « Event Pack 2 » —
        // le mot « booster » en trop côté Cardmarket est toléré (≥ 0,85) si le produit TCGplayer n'est pas une boîte, un display, un lot…
        if (kind(t.w) !== kg && !(sc >= 0.85 && kg === [...kind(t.w) ? kind(t.w).split(',') : [], 'booster'].sort().join(',') && !/\b(display|box|case|bundle|portfolio|set of \d+)\b/i.test(t.n))) continue;
        if (sc > bs) { if (k !== bk) second = bs; bs = sc; best = t; bk = k } else if (sc > second && k !== bk) second = sc;
      }
      if (best && bs >= 0.78 && bs > second) out[r[0]] = best.id;
    }
    return out;
  }

  return { opSeries, sealedBuild, sealedExp, sealedImages, sealedWords, opParse, opBuild, opPrices, OP_IMG, rbBuild, rbPrices, RB_IMG, dgBuild, dgPrices, DG_IMG, DG_BIG, arrivals, linkByKey, lorBuild, lorHash, lorPrices, LOR_IMG, norm, pk, DAY, RAR, rarInfo, attachPrints, compactCard, compactSets, baseHash, trackNew, recentNew, GREEK, nn, NOT_RAR, nameSim, linkGuide, KEEP_DAILY, addHistoryDay, historySeries, changeOver, deckDate, deckArchetype, compactDeck, mergeDecks, metaStats, placeRank, cardUsage, archSlug, compactComDeck, comFormatOk, mergeComDecks, ytId, deckText };
})();
if (typeof module !== 'undefined') module.exports = YGO;
