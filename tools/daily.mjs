// Tâche quotidienne (GitHub Actions) : guide des prix Cardmarket relié aux versions, historique des prix,
// decks du top des tournois (YGOPRODeck), base de cartes complète, nouveautés et decks de la communauté par archétype. Les règles sont dans core.js, partagé avec l'appli.
// Usage : node tools/daily.mjs <dossier des données> [tout|nouveautes]   (Node 20 ou plus, sans dépendance)
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const YGO = createRequire(import.meta.url)('../core.js');
const OUT = path.resolve(process.argv[2] || 'data');
// « nouveautes » : seulement la base de cartes et les nouveautés (passages de 12 h, 18 h et minuit) ; « tout » (défaut) : tout
const LIGHT = process.argv[3] === 'nouveautes';
const HEADERS = { 'User-Agent': 'classeur-ygo (mise a jour quotidienne, 1 fois par jour)' };
const API = 'https://db.ygoprodeck.com/api/v7/';
const DECKS = 'https://ygoprodeck.com/api/decks/getDecks.php?format=Tournament%20Meta%20Decks&offset=';
const CM_GUIDE = 'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json';
const CM_CAT = 'https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json';
const KEEP_DECK_DAYS = 400;
const DECKS_BY_NAME = 'https://ygoprodeck.com/api/decks/getDecks.php?name=';
const COM_V = 2;
const COM_BATCH = 40;   // archétypes par passage (4 passages par jour : ~160 par jour)

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getJSON(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' sur ' + url);
      return await r.json();
    } catch (e) { if (i >= tries) throw e; console.warn('Nouvel essai', url, e.message); await sleep(5000 * i) }
  }
}
// Fichiers Cardmarket gardés en mémoire pendant le passage : l'étape des produits scellés reprend les guides des étapes précédentes
const CMC = new Map();
function cmJSON(url) { if (!CMC.has(url)) CMC.set(url, getJSON(url).catch(e => { CMC.delete(url); throw e })); return CMC.get(url) }
// Extensions Cardmarket → extensions de l'appli, par jeu (paires [idExpansion, extension] des cartes reliées), pour les produits scellés
const EXP = {};
async function readJSON(f, def) { try { return JSON.parse(await readFile(path.join(OUT, f), 'utf8')) } catch { return def } }
async function writeJSON(f, v) { const p = path.join(OUT, f); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(v)) }

const now = new Date().toISOString(), today = now.slice(0, 10);
const latest = await readJSON('latest.json', {});
const errors = []; let ok = 0;

// 1. Base de cartes YGOPRODeck : anglais (+ divers), extensions, puis noms et textes FR et noms DE/IT/PT (6 appels).
//    Publiée en entier dans base.json (l'appli la reprend si son empreinte change) ; nouveautés datées dans new.json.
let cards = null, sets = null;
try {
  const en = await getJSON(API + 'cardinfo.php?misc=yes'); await sleep(1000);
  const cs = await getJSON(API + 'cardsets.php');
  const frm = new Map(), oth = { de: new Map(), it: new Map(), pt: new Map() };
  try { await sleep(1000); for (const c of (await getJSON(API + 'cardinfo.php?language=fr')).data || []) frm.set(c.id, c) } catch (e) { errors.push('Noms FR : ' + e.message) }
  for (const l of ['de', 'it', 'pt']) try { await sleep(1000); for (const c of (await getJSON(API + 'cardinfo.php?language=' + l)).data || []) oth[l].set(c.id, c.name) } catch (e) { errors.push('Noms ' + l.toUpperCase() + ' : ' + e.message) }
  cards = (en.data || []).map(c => YGO.compactCard(c, frm.get(c.id), oth));
  sets = YGO.compactSets(cs);
  if (cards.length > 10000) {
    const hash = YGO.baseHash(cards, sets), old = latest.base || {};
    // Noms FR/DE/IT/PT manquants (appel raté) : on ne remplace pas une base complète par une incomplète
    const partial = !frm.size || !oth.de.size || !oth.it.size || !oth.pt.size;
    if (!partial && (hash !== old.hash || !old.date)) {
      await writeJSON('base.json', { date: now, cards, sets, meta: { date: now, cards: cards.length, sets: sets.length, fr: frm.size, de: oth.de.size, it: oth.it.size, pt: oth.pt.size } });
      latest.base = { hash, date: now, cards: cards.length, sets: sets.length };
      console.log('Base publiée :', hash);
    } else console.log('Base inchangée', partial ? '(noms incomplets, ancienne base gardée)' : '');
    const seen = YGO.trackNew(await readJSON('seen.json', null), cards, sets, today);
    await writeJSON('seen.json', seen);
    const nw = YGO.recentNew(seen, today, 60);
    await writeJSON('new.json', nw);
    latest.news = { day: today, cards: Object.keys(nw.c).length, sets: Object.keys(nw.s).length, ch: nw.ch.length, last: [...Object.values(nw.c), ...Object.values(nw.s), ...nw.ch.map(x => x.d)].sort().pop() || '' };
    console.log('Nouveautés (60 jours) :', latest.news); ok++;
  }
  YGO.attachPrints(cards, sets);
  console.log('Cartes :', cards.length, '· extensions :', sets.length);
} catch (e) { errors.push('YGOPRODeck : ' + e.message) }

// 2. Guide des prix Cardmarket relié aux versions + historique par extension Cardmarket
if (cards && !LIGHT) try {
  const [guide, cat] = await Promise.all([cmJSON(CM_GUIDE), cmJSON(CM_CAT)]);
  const linked = YGO.linkGuide(guide, cat, sets);
  const day = String(guide.createdAt || now).slice(0, 10);
  await writeJSON('prices.json', linked);
  EXP.ygo = []; for (const c of cards) for (const p of c.s || []) { const g = linked.map[YGO.pk(p[1], p[2])]; if (g && g[7]) EXP.ygo.push([g[7], p[0]]) }
  const byExp = new Map();
  for (const g of Object.values(linked.map)) { const id = g[4], exp = g[7]; if (!exp) continue; if (!byExp.has(exp)) byExp.set(exp, new Map()); byExp.get(exp).set(id, g[0]) }
  for (const [exp, vals] of byExp) { const f = 'hist/' + exp + '.json'; await writeJSON(f, YGO.addHistoryDay(await readJSON(f, null), day, vals)) }
  latest.prices = { date: linked.date, day, stats: linked.stats, built: now };
  console.log('Prix du', day, ':', linked.stats, '·', byExp.size, 'fichiers d\'historique');
  ok++;
} catch (e) { errors.push('Cardmarket : ' + e.message) }

// 3. Decks du top des tournois : nouvelles pages jusqu'à retrouver des decks connus (≈ 20 decks par page)
if (!LIGHT) try {
  const arch = new Map(); for (const c of cards || []) { if (!c.ar) continue; arch.set(c.id, c.ar); for (const i of c.im) arch.set(i, c.ar) }
  const meta = await readJSON('meta.json', { decks: [] });
  const known = new Set(meta.decks.map(d => d.id)), first = !meta.decks.length;
  const limit = new Date(Date.now() - KEEP_DECK_DAYS * YGO.DAY).toISOString().slice(0, 10);
  const fresh = [];
  // ≈ 200 decks par mois : 130 pages couvrent un an au premier passage, 10 pages suffisent ensuite
  for (let p = 0; p < (first ? 130 : 10); p++) {
    if (p) await sleep(1500);
    const page = await getJSON(DECKS + p * 20);
    if (!Array.isArray(page) || !page.length) break;
    const list = page.map(r => YGO.compactDeck(r, id => arch.get(id), now));
    fresh.push(...list);
    if ((!first && list.every(d => known.has(d.id))) || list.every(d => d.d < limit)) break;
  }
  meta.decks = YGO.mergeDecks(meta.decks, fresh, today, KEEP_DECK_DAYS);
  meta.updated = now;
  await writeJSON('meta.json', meta);
  latest.meta = { updated: now, count: meta.decks.length };
  console.log('Decks :', fresh.length, 'lus,', meta.decks.length, 'gardés');
  ok++;
} catch (e) { errors.push('Decks : ' + e.message) }


// 4. Decks de la communauté par archétype (YGOPRODeck, recherche par nom de deck) : à chaque passage, les COM_BATCH
//    archétypes vus le moins récemment (tous couverts en quelques jours) ; un fichier com/<archétype>.json, index com/index.json
if (cards) try {
  const archOf = new Map(), size = new Map();
  for (const c of cards) { if (!c.ar) continue; size.set(c.ar, (size.get(c.ar) || 0) + 1); archOf.set(c.id, c.ar); for (const i of c.im) archOf.set(i, c.ar) }
  const idx = await readJSON('com/index.json', {});
  // COM_V : version du contenu (2 = vidéo et description gardées) ; une entrée plus ancienne repasse en premier.
  // Beaucoup d'archétypes à (re)voir (premier passage, nouvelle version) : tous d'un coup (~20 min), sinon par lots
  const fresh_ = a => idx[a]?.v === COM_V ? idx[a].u : '';
  const all = [...size].filter(([, n]) => n >= 3).map(([a]) => a), stale = all.filter(a => !fresh_(a)).length;
  const todo = all.sort((a, b) => fresh_(a).localeCompare(fresh_(b)) || (size.get(b) - size.get(a))).slice(0, stale > 100 ? 2000 : COM_BATCH);
  let got = 0;
  for (const a of todo) {
    await sleep(1500);
    let page = [];
    try { page = await getJSON(DECKS_BY_NAME + encodeURIComponent(a) + '&offset=0', 2) } catch (e) { console.warn('Decks', a, e.message); continue }
    // garder les decks vraiment de l'archétype (au moins 3 de ses cartes dans le Main + Extra)
    const fresh = (Array.isArray(page) ? page : []).map(r => YGO.compactComDeck(r, now)).filter(d => d.m.concat(d.e).filter(id => archOf.get(id) === a).length >= 3);
    const k = YGO.archSlug(a), f = 'com/' + k + '.json';
    const list = YGO.mergeComDecks((await readJSON(f, null))?.decks, fresh, 8);
    await writeJSON(f, { a, u: today, decks: list });
    idx[a] = { k, u: today, n: list.length, v: COM_V }; got += fresh.length;
  }
  await writeJSON('com/index.json', idx);
  latest.com = { updated: now, archetypes: Object.values(idx).filter(x => x.n).length };
  console.log('Decks de la communauté :', todo.length, 'archétypes vus,', got, 'decks lus');
  ok++;
} catch (e) { errors.push('Decks de la communauté : ' + e.message) }
// 5. Lorcana (Classeur LOR) : base LorcanaJSON (français + anglais, ~20 Mo, pas de CORS) et guide des prix Cardmarket du jeu 19.
//    lor/base.json réécrit seulement si son empreinte change ; lor/prices.json à chaque passage ; lor/hist.json = tendance par jour
//    (clé id, et id + « f » pour la version brillante), même format que hist/ de Yu-Gi-Oh!.
try {
  const LJ = 'https://lorcanajson.org/files/current/', old = latest.lor || {};
  // LorcanaJSON change rarement : ses ~20 Mo ne sont retéléchargés que si sa date de génération change
  const ver = await Promise.all(['fr', 'en'].map(l => getJSON(LJ + l + '/metadata.json').then(m => m.generatedOn || '').catch(() => ''))).then(v => v.join('|'));
  let base = old.hash && ver === old.src && !/^\||\|$/.test(ver) ? await readJSON('lor/base.json', null) : null;
  if (!base) {
    const [fr, en] = await Promise.all([getJSON(LJ + 'fr/allCards.json'), getJSON(LJ + 'en/allCards.json')]);
    base = YGO.lorBuild(fr, en); const hash = YGO.lorHash(base);
    if (base.cards.length < 1000) throw new Error('base LorcanaJSON trop petite (' + base.cards.length + ' cartes)');
    if (hash !== old.hash) { await writeJSON('lor/base.json', { date: now, src: en.metadata?.generatedOn || '', ...base }); old.hash = hash; old.date = now }
    old.src = ver; old.cards = base.cards.length; old.sets = base.sets.length;
  }
  try {
    const guide = await cmJSON('https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_19.json');
    const pr = YGO.lorPrices(guide, base.cards), day = String(pr.date).slice(0, 10);
    await writeJSON('lor/prices.json', pr);
    try { const ps = await cmJSON('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_19.json'), ex = new Map((ps.products || []).map(x => [x.idProduct, x.idExpansion])), sOf = new Map(base.cards.map(c => [c.id, c.s]));
      EXP.lor = Object.entries(pr.map).map(([id, p]) => [ex.get(p[0]), sOf.get(id)]) } catch (e) { console.warn('Lorcana, extensions Cardmarket :', e.message) }
    const vals = new Map(); for (const [id, p] of Object.entries(pr.map)) { if (p[1]) vals.set(id, p[1]); if (p[2]) vals.set(id + 'f', p[2]) }
    await writeJSON('lor/hist.json', YGO.addHistoryDay(await readJSON('lor/hist.json', null), day, vals));
    old.prices = { date: pr.date, day, stats: pr.stats };
  } catch (e) { errors.push('Cardmarket Lorcana : ' + e.message) }
  latest.lor = old; console.log('Lorcana :', old); ok++;
} catch (e) { errors.push('Lorcana : ' + e.message) }

// 6 et 7. One Piece (Classeur OP) et Riftbound (Classeur RB) : base tirée des sites officiels (pages HTML, pas de CORS),
//    prix par les guides Cardmarket des jeux 18 et 22 reliés par code (One Piece) ou par nom (Riftbound), voir core.js.
//    Base relue au passage complet (« tout ») ou si elle manque ; prix et historique à chaque passage, comme Lorcana.
async function getText(url, tries = 3) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { headers: HEADERS }); if (!r.ok) throw new Error('HTTP ' + r.status + ' sur ' + url); return await r.text() }
    catch (e) { if (i >= tries) throw e; console.warn('Nouvel essai', url, e.message); await sleep(5000 * i) }
  }
}
async function tcgStep(key, label, game, build, link) {
  const old = latest[key] || {};
  let base = await readJSON(key + '/base.json', null);
  if (!base || !LIGHT) {
    const nb = await build(old);
    const arr = YGO.arrivals(old.arr, nb.sets, today); for (const s of nb.sets) s.d = arr[s.id] || '';
    const hash = YGO.lorHash(nb);
    if (hash !== old.hash || !base) { base = { date: now, ...nb }; await writeJSON(key + '/base.json', base); old.hash = hash; old.date = now }
    old.arr = arr; old.cards = nb.cards.length; old.sets = nb.sets.length;
  }
  try {
    const CM = 'https://downloads.s3.cardmarket.com/productCatalog/';
    const [guide, prods] = await Promise.all([cmJSON(CM + 'priceGuide/price_guide_' + game + '.json'), cmJSON(CM + 'productList/products_singles_' + game + '.json')]);
    const pr = link(guide, prods, base), day = String(pr.date).slice(0, 10);
    await writeJSON(key + '/prices.json', pr);
    { const ex = new Map((prods.products || []).map(x => [x.idProduct, x.idExpansion])), sOf = new Map(base.cards.map(c => [c.id, c.s])); EXP[key] = Object.entries(pr.map).map(([id, p]) => [ex.get(p[0]), sOf.get(id)]) }
    const vals = new Map(); for (const [id, p] of Object.entries(pr.map)) { if (p[1]) vals.set(id, p[1]); if (p[2]) vals.set(id + 'f', p[2]) }
    await writeJSON(key + '/hist.json', YGO.addHistoryDay(await readJSON(key + '/hist.json', null), day, vals));
    old.prices = { date: pr.date, day, stats: pr.stats };
  } catch (e) { errors.push('Cardmarket ' + label + ' : ' + e.message) }
  latest[key] = old; console.log(label + ' :', { ...old, arr: undefined }); ok++;
}
try {
  await tcgStep('op', 'One Piece', 18, async () => {
    const EN = 'https://en.onepiece-cardgame.com/cardlist/', FR = 'https://fr.onepiece-cardgame.com/cardlist/';
    const [enHome, frHome] = await Promise.all([getText(EN), getText(FR).catch(() => '')]);
    const frSer = new Map(); for (const s of YGO.opSeries(frHome)) { const c = (s.label.match(/\[([^\]]+)\]\s*$/) || [])[1] || (/promo/i.test(s.label) ? 'P' : ''); if (c) frSer.set(c, s.sid) }
    const pages = [];
    for (const s of YGO.opSeries(enHome).reverse()) {   // du plus ancien au plus récent
      const cards = YGO.opParse(await getText(EN + '?series=' + s.sid)); await sleep(800);
      const code = (s.label.match(/\[([^\]]+)\]\s*$/) || [])[1] || (/promo/i.test(s.label) ? 'P' : '');
      let fr = null, frLabel = '';
      if (frSer.has(code)) { try { const h = await getText(FR + '?series=' + frSer.get(code)); fr = YGO.opParse(h); frLabel = (fr.map(c => c.gi).find(g => g.includes('[' + code + ']')) || '').replace(/\s*\[[^\]]*\]\s*$/, ' [' + code + ']'); await sleep(800) } catch (e) { console.warn('One Piece FR', code, e.message) } }
      pages.push({ label: s.label, cards, fr, frLabel });
    }
    const b = YGO.opBuild(pages);
    if (b.cards.length < 3000) throw new Error('base One Piece trop petite (' + b.cards.length + ' cartes)');
    return b;
  }, (g, p, b) => YGO.opPrices(g, p, b));
} catch (e) { errors.push('One Piece : ' + e.message) }
try {
  await tcgStep('rb', 'Riftbound', 22, async () => {
    const G = 'https://playriftbound.com/', [en, fr] = await Promise.all([getText(G + 'en-us/card-gallery/'), getText(G + 'fr-fr/card-gallery/').catch(() => '')]);
    const b = YGO.rbBuild(en, fr);
    if (b.cards.length < 500) throw new Error('base Riftbound trop petite (' + b.cards.length + ' cartes)');
    return b;
  }, (g, p, b) => YGO.rbPrices(g, p, b));
} catch (e) { errors.push('Riftbound : ' + e.message) }

// 9. Digimon (Classeur DGM, demande du 08/12/2026) : API publique de digimoncard.io, toutes les cartes en une requête (~4,7 Mo),
//    prix du guide Cardmarket du jeu 17 (produits « Nom (BT1-084) »).
try {
  await tcgStep('dgm', 'Digimon', 17, async () => {
    const list = await getJSON('https://digimoncard.io/api-public/search?series=' + encodeURIComponent('Digimon Card Game'));
    const b = YGO.dgBuild(list);
    if (b.cards.length < 3000) throw new Error('base Digimon trop petite (' + b.cards.length + ' cartes)');
    return b;
  }, (g, p, b) => YGO.dgPrices(g, p, b));
} catch (e) { errors.push('Digimon : ' + e.message) }

// 8. Pokémon (Classeur PKMN, demande du 08/12/2026 : une courbe dans la fiche de toutes les cartes) : l'appli lit ses prix chez TCGdex,
//    carte par carte ; seul l'historique vient d'ici. Guide Cardmarket du jeu 6, cartes seules (products_singles_6), tendance normale et
//    reverse (« -foil » chez Cardmarket, « -holo » chez TCGdex). Fichiers pkm/hist/<idProduct / 1000>.json, même format que hist/ ;
//    l'appli connaît l'idProduct d'une carte par ses prix TCGdex (pricing.cardmarket.idProduct).
try {
  const CM = 'https://downloads.s3.cardmarket.com/productCatalog/';
  const [guide, prods] = await Promise.all([cmJSON(CM + 'priceGuide/price_guide_6.json'), cmJSON(CM + 'productList/products_singles_6.json')]);
  const single = new Set((prods.products || []).map(p => p.idProduct)), day = String(guide.createdAt || now).slice(0, 10), byB = new Map();
  for (const g of guide.priceGuides || []) {
    if (!single.has(g.idProduct)) continue; const b = Math.floor(g.idProduct / 1000); if (!byB.has(b)) byB.set(b, new Map()); const m = byB.get(b);
    if (g.trend > 0) m.set(String(g.idProduct), g.trend); const r = g['trend-foil'] ?? g['trend-holo']; if (r > 0) m.set(g.idProduct + 'r', r);
  }
  let n = 0; for (const [b, vals] of byB) { const f = 'pkm/hist/' + b + '.json'; await writeJSON(f, YGO.addHistoryDay(await readJSON(f, null), day, vals)); n += vals.size }
  latest.pkm = { day, files: byB.size, series: n }; console.log('Pokémon, historique :', latest.pkm); ok++;
} catch (e) { errors.push('Pokémon (historique) : ' + e.message) }

// 10. Produits scellés des six jeux (demande du 08/12/2026) : liste Cardmarket products_nonsingles_<jeu> et guide des prix du jeu
//    (déjà en mémoire). sealed/<jeu>.json (YGO.sealedBuild) et historique de la tendance sealed/<jeu>/<idExpansion>.json (format de hist/).
//    Au passage complet seulement (le guide Cardmarket change une fois par jour). Pokémon : pas d'extensions reliées ici (l'appli
//    rapproche les noms) ; un jeu dont l'étape a échoué garde les correspondances du fichier précédent.
// Photos : catalogue TCGplayer de tcgcsv.com (catégories 2, 3, 71, 68, 89, 63), produits sans numéro de carte, gardé dans
//    sealed/tp-<jeu>.json {g: {groupId: modifiedOn}, p: {groupId: [[productId, nom]…]}} ; seules les extensions TCGplayer modifiées
//    depuis le passage précédent sont relues (≈ 1 100 au premier passage, 0,1 s entre deux). YGO.sealedImages relie par les noms.
async function tpCatalog(key, cat) {
  const c = await readJSON('sealed/tp-' + key + '.json', null) || { g: {}, p: {} }, gs = await getJSON('https://tcgcsv.com/tcgplayer/' + cat + '/groups');
  let n = 0; const live = new Set();
  for (const g of gs.results || []) {
    live.add(String(g.groupId)); if (c.g[g.groupId] === g.modifiedOn && c.p[g.groupId]) continue;
    try {
      const pr = await getJSON('https://tcgcsv.com/tcgplayer/' + cat + '/' + g.groupId + '/products', 2); await sleep(100); n++;
      c.p[g.groupId] = (pr.results || []).filter(x => !(x.extendedData || []).some(e => e.name === 'Number')).map(x => [x.productId, x.name]);
      c.g[g.groupId] = g.modifiedOn;
    } catch (e) { console.warn('tcgcsv', cat, g.groupId, e.message) }
  }
  for (const k of Object.keys(c.g)) if (!live.has(k)) { delete c.g[k]; delete c.p[k] }
  await writeJSON('sealed/tp-' + key + '.json', c); console.log('TCGplayer', key, ':', n, 'extensions relues');
  return Object.values(c.p).flat();
}
const TP_CAT = { ygo: 2, pkm: 3, lor: 71, op: 68, rb: 89, dgm: 63 };
if (!LIGHT) for (const [key, game] of [['ygo', 3], ['pkm', 6], ['lor', 19], ['op', 18], ['rb', 22], ['dgm', 17]]) try {
  const CM = 'https://downloads.s3.cardmarket.com/productCatalog/';
  const [guide, ns] = await Promise.all([cmJSON(CM + 'priceGuide/price_guide_' + game + '.json'), getJSON(CM + 'productList/products_nonsingles_' + game + '.json')]);
  const old = EXP[key] ? null : await readJSON('sealed/' + key + '.json', null);
  const sd = YGO.sealedBuild(guide, ns, EXP[key] ? YGO.sealedExp(EXP[key]) : old?.ex);
  if (sd.p.length < 10) throw new Error('liste trop courte (' + sd.p.length + ' produits)');
  // r[10] = productId TCGplayer (photo) ; en cas d'échec de tcgcsv, les photos du fichier précédent sont gardées
  try {
    const tp = await tpCatalog(key, TP_CAT[key]);
    // Pokémon : la catégorie « Pokemon Japan » (85) de TCGplayer a les produits japonais, nommés sans mention de région : « Japanese » est ajouté (v67)
    //    Cardmarket nomme les produits japonais sans région (« Dragon Storm Booster Box ») : deuxième passage, seulement pour ceux sans photo, avec les noms bruts.
    let jp = []; if (key === 'pkm') try { jp = await tpCatalog('pkmjp', 85); for (const x of jp) tp.push([x[0], 'Japanese ' + x[1]]) } catch (e) { console.warn('Photos japonaises', e.message) }
    const im = YGO.sealedImages(sd.p, tp); if (jp.length) Object.assign(im, YGO.sealedImages(sd.p.filter(r => !im[r[0]]), jp));
    for (const r of sd.p) if (im[r[0]]) r[10] = im[r[0]]
  }
  catch (e) { const o = await readJSON('sealed/' + key + '.json', null), m = new Map((o?.p || []).map(r => [r[0], r[10]])); for (const r of sd.p) if (m.get(r[0])) r[10] = m.get(r[0]); console.warn('Photos', key, e.message) }
  const day = String(sd.date || now).slice(0, 10), byE = new Map();
  await writeJSON('sealed/' + key + '.json', sd);
  for (const r of sd.p) if (r[5] > 0) { const e = r[3] || 0; if (!byE.has(e)) byE.set(e, new Map()); byE.get(e).set(String(r[0]), r[5]) }
  for (const [e, vals] of byE) { const f = 'sealed/' + key + '/' + e + '.json'; await writeJSON(f, YGO.addHistoryDay(await readJSON(f, null), day, vals)) }
  (latest.sealed ||= {})[key] = { date: sd.date, day, n: sd.p.length, ex: Object.keys(sd.ex).length, img: sd.p.filter(r => r[10]).length };
  console.log('Scellé', key, ':', latest.sealed[key]); ok++;
} catch (e) { errors.push('Produits scellés ' + key + ' : ' + e.message) }

latest.built = now; latest.errors = errors;
await writeJSON('latest.json', latest);
for (const e of errors) console.error('Erreur :', e);
if (!ok) process.exit(1);
