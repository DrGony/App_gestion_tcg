// Tâche quotidienne (GitHub Actions) : guide des prix Cardmarket relié aux versions, historique des prix,
// decks du top des tournois (YGOPRODeck). Les règles sont dans core.js, partagé avec l'appli.
// Usage : node tools/daily.mjs <dossier des données>   (Node 20 ou plus, sans dépendance)
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const YGO = createRequire(import.meta.url)('../core.js');
const OUT = path.resolve(process.argv[2] || 'data');
const HEADERS = { 'User-Agent': 'classeur-ygo (mise a jour quotidienne, 1 fois par jour)' };
const API = 'https://db.ygoprodeck.com/api/v7/';
const DECKS = 'https://ygoprodeck.com/api/decks/getDecks.php?format=Tournament%20Meta%20Decks&offset=';
const CM_GUIDE = 'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json';
const CM_CAT = 'https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json';
const KEEP_DECK_DAYS = 400;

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
async function readJSON(f, def) { try { return JSON.parse(await readFile(path.join(OUT, f), 'utf8')) } catch { return def } }
async function writeJSON(f, v) { const p = path.join(OUT, f); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(v)) }

const now = new Date().toISOString(), today = now.slice(0, 10);
const latest = await readJSON('latest.json', {});
const errors = []; let ok = 0;

// 1. Base de cartes YGOPRODeck (2 appels)
let cards = null, sets = null;
try {
  const en = await getJSON(API + 'cardinfo.php?misc=yes'); await sleep(1000);
  const cs = await getJSON(API + 'cardsets.php');
  cards = (en.data || []).map(c => ({ id: c.id, n: c.name, ar: c.archetype || '', im: (c.card_images || []).map(i => i.id), s: (c.card_sets || []).map(p => [p.set_name, p.set_code, p.set_rarity, +p.set_price || 0]) }));
  sets = (Array.isArray(cs) ? cs : []).map(s => ({ set_name: s.set_name, set_code: s.set_code, num_of_cards: s.num_of_cards, tcg_date: s.tcg_date || '' }));
  YGO.attachPrints(cards, sets);
  console.log('Cartes :', cards.length, '· extensions :', sets.length);
} catch (e) { errors.push('YGOPRODeck : ' + e.message) }

// 2. Guide des prix Cardmarket relié aux versions + historique par extension Cardmarket
if (cards) try {
  const [guide, cat] = await Promise.all([getJSON(CM_GUIDE), getJSON(CM_CAT)]);
  const linked = YGO.linkGuide(guide, cat, sets);
  const day = String(guide.createdAt || now).slice(0, 10);
  await writeJSON('prices.json', linked);
  const byExp = new Map();
  for (const g of Object.values(linked.map)) { const id = g[4], exp = g[7]; if (!exp) continue; if (!byExp.has(exp)) byExp.set(exp, new Map()); byExp.get(exp).set(id, g[0]) }
  for (const [exp, vals] of byExp) { const f = 'hist/' + exp + '.json'; await writeJSON(f, YGO.addHistoryDay(await readJSON(f, null), day, vals)) }
  latest.prices = { date: linked.date, day, stats: linked.stats, built: now };
  console.log('Prix du', day, ':', linked.stats, '·', byExp.size, 'fichiers d\'historique');
  ok++;
} catch (e) { errors.push('Cardmarket : ' + e.message) }

// 3. Decks du top des tournois : nouvelles pages jusqu'à retrouver des decks connus (≈ 20 decks par page)
try {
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

latest.built = now; latest.errors = errors;
await writeJSON('latest.json', latest);
for (const e of errors) console.error('Erreur :', e);
if (!ok) process.exit(1);
