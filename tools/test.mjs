// Vérifications avant publication (v63, demande du 08/12/2026 : « fais tout », piste « tests automatiques ») : lancé par le workflow
// à chaque passage, avant de publier ; un échec arrête la publication et garde la version en ligne. Node 20, sans dépendance.
//   node tools/test.mjs
// 1. Syntaxe de chaque script ; 2. pour chaque jeu, les scripts chargés ensemble (liste lue dans index.html) compilés d'un bloc :
//    un même nom déclaré deux fois (const, let, function) fait échouer ; 3. fichiers listés présents et repris dans le SHELL du
//    service worker ; 4. fonctions de core.js sur de petits exemples.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0, oks = 0;
const t = (name, fn) => { try { fn(); oks++; } catch (e) { fails++; console.error('ÉCHEC', name, '\n ', e.message.split('\n').slice(0, 4).join('\n  ')) } };

// 1. Syntaxe
const scripts = ['core.js', 'sw.js', ...readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f), ...readdirSync(path.join(ROOT, 'js/jeux')).map(f => 'js/jeux/' + f)];
for (const f of scripts) t('syntaxe ' + f, () => new vm.Script(rd(f), { filename: f }));
for (const f of ['tools/daily.mjs', 'tools/test.mjs']) t('syntaxe ' + f, () => execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }));

// 2. Scripts de chaque jeu, dans l'ordre de index.html, compilés ensemble
const html = rd('index.html'), loader = html.split('\n').find(l => l.includes('document.write(\'<script src='));
t('chargeur de index.html trouvé', () => assert.ok(loader));
const lists = [...(loader || '').matchAll(/\[('js\/[^\]]+|'core\.js'[^\]]*)\]/g)].map(m => m[1]);
t('trois listes de scripts (Pokémon, autres jeux, Yu-Gi-Oh!)', () => assert.equal(lists.length, 3));
const games = { pkm: lists[0], ygo: lists[2] }; for (const g of ['lor', 'op', 'rb', 'dgm']) games[g] = lists[1]?.replace(/'js\/jeux\/'\+GAME\+'\.js'/, `'js/jeux/${g}.js'`);
const sw = rd('sw.js'), shell = (sw.match(/const SHELL = \[([^\]]+)\]/) || [])[1] || '';
for (const [g, l] of Object.entries(games)) {
  const files = [...String(l).matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
  t(g + ' : fichiers présents et dans le SHELL du service worker', () => { assert.ok(files.length > 3); for (const f of files) { assert.ok(existsSync(path.join(ROOT, f)), f + ' manquant'); assert.ok(shell.includes("'" + f + "'"), f + ' absent du SHELL de sw.js') } });
  t(g + ' : pas de nom déclaré deux fois', () => new vm.Script(files.map(f => rd(f)).join('\n;\n'), { filename: g + '-ensemble.js' }));
}
t('version du service worker', () => assert.match(sw, /const VERSION = 'classeur-\d+\.\d+\.\d+'/));

// 4. core.js
const YGO = createRequire(import.meta.url)('../core.js');
t('norm', () => assert.equal(YGO.norm('Écrapince'), 'ecrapince'));
t('addHistoryDay ajoute un jour et garde les séries', () => {
  let h = YGO.addHistoryDay(null, '2026-12-01', new Map([['1', 2.5]]));
  h = YGO.addHistoryDay(h, '2026-12-02', new Map([['1', 3], ['2', 1]]));
  assert.deepEqual(h.days, ['2026-12-01', '2026-12-02']); assert.deepEqual(h.p['1'], [250, 300]); assert.equal(h.p['2'][1], 100);
});
t('linkByKey relie le produit de la bonne extension Cardmarket', () => {
  const r = YGO.linkByKey([{ set: 'A', key: 'K1', cards: ['a1'] }, { set: 'A', key: 'K2', cards: ['a2'] }],
    [{ idProduct: 1, idExpansion: 10, key: 'K1' }, { idProduct: 2, idExpansion: 10, key: 'K2' }, { idProduct: 3, idExpansion: 99, key: 'K1' }],
    { priceGuides: [{ idProduct: 1, trend: 1 }, { idProduct: 2, trend: 2 }, { idProduct: 3, trend: 0.5 }] });
  assert.equal(r.map.a1[0], 1); assert.equal(r.map.a2[0], 2);
});
t('Digimon : base et prix', () => {
  const b = YGO.dgBuild([{ id: 'BT1-084', name: 'Omnimon', type: 'Digimon', rarity: 'sr', color: 'White', level: 7, play_cost: 15, set_name: ['BT-01: Booster New Evolution'] },
    { id: 'P-001', name: 'Agumon', type: 'Digimon', rarity: 'p', color: 'Red', set_name: ['Promotion Card'] }]);
  assert.equal(b.cards.length, 2); assert.equal(b.sets.find(s => s.id === 'BT1').n, 'Booster New Evolution'); assert.equal(b.sets.find(s => s.id === 'P').ty, 'promo');
  const pr = YGO.dgPrices({ priceGuides: [{ idProduct: 10, trend: 3 }, { idProduct: 11, trend: 5 }] }, [{ idProduct: 10, idExpansion: 1, name: 'Omnimon (BT1-084)' }, { idProduct: 11, idExpansion: 2, name: 'Omnimon (BT1-084)' }], b);
  assert.equal(pr.map['BT1-084'][0], 10); assert.equal(pr.map['BT1-084'][2], 5);
});
t('empreinte de base stable', () => assert.equal(YGO.lorHash({ cards: [{ id: 1 }], sets: [] }), YGO.lorHash({ cards: [{ id: 1 }], sets: [] })));
t('produits scellés : liste et extensions', () => {
  const sd = YGO.sealedBuild({ createdAt: '2026-12-08', priceGuides: [{ idProduct: 5, trend: 99.999, low: 80 }] }, { products: [{ idProduct: 5, name: 'Set ""A"" Booster Box', idCategory: 7, categoryName: 'Yugioh Display', idExpansion: 9, dateAdded: '2020-01-02 00:00:00' }, { idProduct: 6, name: 'Tin', idCategory: 8, categoryName: 'Pokémon Tins', idExpansion: 0 }] }, { 9: 'LOB' });
  assert.deepEqual(sd.p[0], [5, 'Set "A" Booster Box', 7, 9, '2020-01-02', 100, 80, 0, 0, 0]);
  assert.equal(sd.cats[7], 'Display'); assert.equal(sd.cats[8], 'Tins'); assert.equal(sd.p[1][5], 0);
  assert.deepEqual(YGO.sealedExp([[9, 'A'], [9, 'B'], [9, 'B'], [3, 'C'], [0, 'D']]), { 9: 'B', 3: 'C' });
});
t('produits scellés : photos TCGplayer', () => {
  const p = [[1, 'The First Chapter Booster Box'], [2, 'The First Chapter Booster'], [3, 'Romance Dawn Booster Box'], [4, 'Phantom Nightmare (OCG) Booster Box'], [5, 'Starter Deck: Straw Hat Crew']];
  const tp = [[10, 'Disney Lorcana: The First Chapter Booster Box'], [11, 'Disney Lorcana: The First Chapter Booster Pack'], [12, 'Romance Dawn - Booster Pack'], [13, 'Phantom Nightmare Booster Box [1st Edition]'], [14, 'Starter Deck 1: Straw Hat Crew [ST-01]'], [15, 'Code Card - The First Chapter Booster Box']];
  // une boîte n'est jamais reliée à un booster seul, ni un produit OCG à un produit anglais
  assert.deepEqual(YGO.sealedImages(p, tp), { 1: 10, 2: 11, 5: 14 });
  // v67 : « Event Pack 2 Booster » (paquet) = « Event Pack 2 », mais jamais un display ; « JP » = « Japanese », sans prendre l'anglais
  assert.deepEqual(YGO.sealedImages([[1, 'Event Pack 2 Booster'], [2, 'Gift Collection 2023 Booster'], [3, 'Base Set JP Booster Box']],
    [[10, 'Event Pack 2'], [11, 'Gift Collection 2023 Display'], [12, 'Japanese Base Set Booster Box'], [13, 'Base Set Booster Box']]), { 1: 10, 3: 12 });
  // même produit en 1st Edition et Unlimited : pas un ex aequo ; « Non-English » reste à part ; « 01 » = « 1 »
  assert.deepEqual(YGO.sealedImages([[1, 'Rise of Destiny Booster'], [2, 'Two Legends Booster Box (Non-English)'], [3, 'Double Pack Set 02']],
    [[20, 'Rise of Destiny Booster Pack [1st Edition]'], [21, 'Rise of Destiny Booster Pack [Unlimited Edition]'], [22, 'Two Legends - Booster Box'], [23, 'Double Pack Set Vol. 2']]), { 1: 20, 3: 23 });
});

console.log(`${oks} vérifications réussies, ${fails} en échec`);
if (fails) process.exit(1);
