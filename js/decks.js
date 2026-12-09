/* Classeur YGO : decks, tests de main, terrain d'essai, combos (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Decks ---------- */
let decks=[];
const saveDecks=()=>{syncDecks();return dput('kv','decks',decks)};
const isExtra=c=>/fusion|synchro|xyz|link/.test(c?.ft||'');
const BAN={Forbidden:0,Limited:1,'Semi-Limited':2};
// Formats de deck : Fun (règles TCG indicatives), Compétitif (TCG actuel), Edison (cartes et banlist TCG de mars 2010), Goat (avril 2005)
const DFMT={fun:'Fun',comp:'Compétitif',edison:'Edison',goat:'Goat'};
const DFMT_INFO={fun:'Decks pour s\'amuser : les règles TCG sont indiquées, rien n\'est bloqué.',comp:'Format TCG actuel et sa banlist.',edison:'Format Edison : cartes sorties jusqu\'à mars 2010, banlist TCG de mars 2010.',goat:'Format Goat : cartes sorties jusqu\'à avril 2005, banlist d\'avril 2005.'};
const fmtOf=d=>DFMT[d?.fmt]?d.fmt:'comp';
// Banlist TCG de mars 2010 (Format Library), par code de carte : 0 interdite, 1 limitée, 2 semi-limitée
const EDISON_BL={72989439:0,82301904:0,34124316:0,69015963:0,40737112:0,56570271:0,78706415:0,34206604:0,31560081:0,21593977:0,8131171:0,33184167:0,34853266:0,44910027:0,78010363:0,3078576:0,63519819:0,32646477:0,69243953:0,57953380:0,4031928:0,17375316:0,53129443:0,44763025:0,23557835:0,79571449:0,18144507:0,85602018:0,46411259:0,41482598:0,83764719:0,74191942:0,55144522:0,70828912:0,12580477:0,45986603:0,42829885:0,57728570:0,17484499:0,61740673:0,28566710:0,83555667:0,35316708:0,7902349:1,44519536:1,70903634:1,8124921:1,2009101:1,85087012:1,9596126:1,65192027:1,40044918:1,33396948:1,41470137:1,44330098:1,95503687:1,31305911:1,92826944:1,96782886:1,33508719:1,4906301:1,28297833:1,80344569:1,16226786:1,33420078:1,14878871:1,26202165:1,84290642:1,23205979:1,423585:1,98777036:1,73580471:1,50321796:1,7391448:1,46052429:1,1475311:1,87910978:1,48976825:1,72892473:1,94886282:1,60682203:1,45809008:1,67723438:1,81439174:1,77565204:1,42703248:1,19613556:1,3136426:1,23171610:1,22046459:1,37520316:1,43040603:1,5318639:1,2295440:1,3659803:1,58577036:1,32807846:1,73915051:1,72302403:1,97077563:1,36468556:1,85742772:1,62279055:1,32723153:1,15800838:1,44095762:1,29843091:1,27174286:1,41420027:1,46652477:1,53582587:1,64697231:1,17078030:1,70095154:2,15341821:2,9411399:2,63665875:2,37742478:2,57774843:2,48686504:2,12538374:2,72426662:2,91351370:2,91623717:2,75500286:2,98494543:2,56747793:2,29401950:2,51452091:2,93016201:2,82732705:2,80604092:2};
// Limite d'exemplaires selon le format ; why='hors' : carte pas encore sortie dans ce format (fm : 1 Goat, 2 Edison ; absent avec une ancienne base = pas de blocage)
function ruleOf(c,f){if(!c)return {l:3};
 if(f==='goat'){if(c.fm!==undefined&&!(c.fm&1))return {l:0,why:'hors'};return {l:BAN[c.bg]??3}}
 if(f==='edison'){if(c.fm!==undefined&&!(c.fm&2))return {l:0,why:'hors'};let l=EDISON_BL[c.id];if(l===undefined)for(const i of c.im||[])if(EDISON_BL[i]!==undefined){l=EDISON_BL[i];break}return {l:l??3}}
 return {l:BAN[c.bl]??3}}
const limitOf=(c,f)=>ruleOf(c,f).l;
const banTxt=(c,f)=>{const r=ruleOf(c,f);return r.why==='hors'?'hors format '+DFMT[f]:r.l===0?'interdite':r.l===1?'limitée':r.l===2?'semi-limitée':''};
const SEC={main:'Main Deck',extra:'Extra Deck',side:'Side Deck'};
const SECMAX={main:60,extra:15,side:15};
const getDeck=id=>decks.find(d=>d.id===id);
const allIds=d=>d.main.concat(d.extra,d.side);
const countIn=(d,id)=>allIds(d).filter(x=>x===id).length;
function addToDeck(d,id,sec){const c=byId.get(+id);if(!c)return false;id=c.id;
 if(sec==='auto')sec=isExtra(c)?'extra':'main';if(sec==='main'&&isExtra(c))sec='extra';
 if(sec==='extra'&&!isExtra(c)){toast('Seuls les monstres Fusion, Synchro, Xyz et Lien vont dans l\'Extra Deck');return false}
 const f=fmtOf(d),r=ruleOf(c,f),lim=r.l,n=countIn(d,id);
 if(n>=lim){if(f!=='fun'){toast(r.why==='hors'?'Carte hors format '+DFMT[f]+' (sortie trop récente)':lim===0?'Carte interdite en '+DFMT[f]:'Maximum '+lim+' exemplaire'+(lim>1?'s':'')+' (Main + Extra + Side)');return false}
  if(n===lim)toast(lim===0?'Interdite en TCG : ajoutée quand même (deck fun)':'Au-delà de la limite TCG ('+lim+') : ajoutée quand même (deck fun)')}
 if(d[sec].length>=SECMAX[sec]){toast(SEC[sec]+' complet ('+SECMAX[sec]+' cartes max)');return false}
 d[sec].push(id);d.updated=new Date().toISOString();return true}
function removeFromDeck(d,id,sec){const i=d[sec].lastIndexOf(+id);if(i>=0){d[sec].splice(i,1);d.updated=new Date().toISOString()}}
function deckIssues(d){const out=[];if(d.main.length<40)out.push('Main Deck : '+d.main.length+' cartes, il en faut au moins 40');
 for(const k of ['main','extra','side'])if(d[k].length>SECMAX[k])out.push(SEC[k]+' : '+d[k].length+' cartes, maximum '+SECMAX[k]);
 const cnt=new Map();for(const id of allIds(d))cnt.set(id,(cnt.get(id)||0)+1);
 for(const [id,n] of cnt){const c=byId.get(id);if(!c)continue;const f=fmtOf(d),r=ruleOf(c,f),l=r.l;if(n>l)out.push(nameOf(c)+' : '+(r.why==='hors'?'hors format '+DFMT[f]+' (sortie trop récente)':n+' exemplaires, '+(l===0?'carte interdite':'limite '+l+' ('+({1:'Limitée',2:'Semi-limitée',3:'normale'}[l])+')')))}
 return out}
function deckMissing(d){const cnt=new Map();for(const id of allIds(d))cnt.set(id,(cnt.get(id)||0)+1);const out=[];
 for(const [id,n] of cnt){const c=byId.get(id);if(!c)continue;const own=ownedCard.get(id)||0;if(own<n)out.push({c,need:n-own,own,n})}
 return out.sort((a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'))}
// Prix d'une carte au moins cher : sa version la moins chère du guide Cardmarket (tendance), sinon le prix minimum YGOPRODeck (« dès »)
// Un autre produit Cardmarket de la même carte peut être moins cher que toutes ses versions reliées (réédition absente de YGOPRODeck, variante) : cmg.cmin
function cardUnit(c){const b=cheapestPrint(c),m=cmg?.cmin?.[c.id];if(m&&m[0]>0&&!(b&&b.v<=m[0]))return{v:m[0],b:{v:m[0],kind:'guide',code:'',rar:'',idp:m[1],exp:m[2]},kind:'guide'};return b?{v:b.v,b,kind:b.kind}:{v:c.p||0,b:null,kind:'min'}}
// Nom de l'extension Cardmarket d'un produit, d'après les versions reliées du guide
function cmExpName(exp){if(!exp||!cmg?.map)return'';if(cmExpName.g!==cmg){cmExpName.g=cmg;const m=cmExpName.m=new Map();for(const s of sets)for(const p of s.prints){const g=cmg.map[p.k];if(g&&g[7]&&!m.has(g[7]))m.set(g[7],setFr(s))}}return cmExpName.m.get(exp)||''}
// Version retenue par cardUnit : texte et lien Cardmarket
function unitTxt(b){if(!b)return'prix minimum toutes raretés';if(b.idp){const e=cmExpName(b.exp);return'autre version Cardmarket'+(e?' ('+e+')':'')}return b.code+' · '+rarFr(b.rar)}
function unitLink(c,b,lang){if(b?.idp){const L=CM_LANG[lang];return'https://www.cardmarket.com/fr/YuGiOh/Products?idProduct='+b.idp+(L?'&language='+L:'')}if(b)return cmLink(c.id,b.code,b.rar,lang);return'https://www.cardmarket.com/fr/YuGiOh/Products/Search?searchString='+encodeURIComponent(c.n)}
// Prix « à partir de » d'une carte (demande du 08/12/2026, coût des decks) : le prix le plus bas du guide Cardmarket (offre la moins chère du moment)
// sur toutes ses versions reliées et les autres produits de la même carte (cmg.cminL) ; un prix saisi à la main reste prioritaire pour sa version ;
// sans prix bas, la tendance de cardUnit
function cardFrom(c){let best=null;for(const p of c.s){const k=pk(p[1],p[2]),mv=cmv[k],v=mv>0?mv:(cmg?.map?.[k]?.[1]||0);if(v>0&&(!best||v<best.v))best={v,kind:mv>0?'manual':'low',code:p[1],rar:p[2]}}
 const m=cmg?.cminL?.[c.id];if(m&&m[0]>0&&!(best&&best.v<=m[0]))best={v:m[0],kind:'low',code:'',rar:'',idp:m[1],exp:m[2]};return best?{v:best.v,b:best,kind:best.kind}:cardUnit(c)}
// Coût d'un deck (Main + Extra + Side) et coût des cartes qui manquent dans la collection
function deckCost(d){const memo=new Map(),u=id=>{if(!memo.has(id)){const c=byId.get(id);memo.set(id,c?cardFrom(c):{v:0,kind:'min'})}return memo.get(id)};
 const per={main:0,extra:0,side:0};let noPrice=0,approx=0;
 for(const k of ['main','extra','side'])for(const id of d[k]){const x=u(id);per[k]+=x.v;if(!x.v)noPrice++;else if(x.kind==='est'||x.kind==='min')approx++}
 const total=per.main+per.extra+per.side;let miss=0,nMiss=0;for(const x of deckMissing(d)){miss+=u(x.c.id).v*x.need;nMiss+=x.need}
 return {per,total,miss,nMiss,owned:Math.max(0,Math.round((total-miss)*100)/100),noPrice,approx,u}}
function deckOwnedPct(d){const ids=allIds(d);if(!ids.length)return 0;const miss=deckMissing(d).reduce((t,x)=>t+x.need,0);return Math.round((ids.length-miss)/ids.length*100)}
const typeRank=c=>{const cat=category(c);return cat==='spell'?2:cat==='trap'?3:0};
function grouped(list){const m=new Map();for(const id of list)m.set(id,(m.get(id)||0)+1);return [...m].map(([id,n])=>({c:byId.get(id),n})).filter(x=>x.c).sort((a,b)=>typeRank(a.c)-typeRank(b.c)||(b.c.l??0)-(a.c.l??0)||nameOf(a.c).localeCompare(nameOf(b.c),'fr'))}
function newDeck(name,fmt){const d={id:uid(),name:name||'Nouveau deck',fmt:DFMT[fmt]?fmt:'comp',main:[],extra:[],side:[],note:'',updated:new Date().toISOString()};decks.unshift(d);return d}

function viewDecks(){const cnt={all:decks.length};for(const d of decks){const f=fmtOf(d);cnt[f]=(cnt[f]||0)+1}
 const list=S.dfmt==='all'?decks:decks.filter(d=>fmtOf(d)===S.dfmt);
 return `<div class="head"><h1>Mes decks</h1><div class="bar" style="margin:0"><button class="btn" id="ydkimport">Importer un .ydk</button><button class="btn" id="ydkeimport"${S.ydkeOpen?' aria-pressed="true"':''}>Importer un lien ydke</button><button class="btn main" id="newdeck">Nouveau deck${S.dfmt!=='all'?' '+DFMT[S.dfmt]:''}</button></div></div>
 ${S.ydkeOpen?`<div class="ydkebox"><label class="small muted" for="ydkein">Collez un lien ydke:// (EDOPro, Dueling Book, Discord…)${S.dfmt!=='all'?' : le deck sera classé en '+esc(DFMT[S.dfmt]):''}</label><div class="bar" style="margin:4px 0 0;flex-wrap:nowrap"><input id="ydkein" type="text" placeholder="ydke://…" autocomplete="off" spellcheck="false" style="flex:1;min-width:0"><button class="btn main" id="ydkego">Importer</button></div></div>`:''}
 <div class="periods dfmts" role="group" aria-label="Format des decks">${[['all','Tous'],...Object.entries(DFMT)].map(([k,l])=>`<button type="button" data-dfmt="${k}" aria-pressed="${k===S.dfmt}">${l}<b>${cnt[k]||0}</b></button>`).join('')}</div>
 ${S.dfmt!=='all'?`<p class="small muted" style="margin:8px 0 0">${esc(DFMT_INFO[S.dfmt])}</p>`:''}
 ${list.length?`<div class="decks" style="margin-top:16px">${list.map(d=>{const f=fmtOf(d),iss=deckIssues(d),pct=deckOwnedPct(d),cov=byId.get(d.main[0]||d.extra[0]),cost=deckCost(d);
  return `<button class="dk" data-deck="${esc(d.id)}"><div class="pic" style="--fc:${cov?frameColor(cov):'var(--line)'}">${cov?`<img data-k="s${cov.im[0]||cov.id}" alt="">`:''}</div><div><h3>${esc(d.name)}</h3><span class="chip">Main ${d.main.length}</span><span class="chip">Extra ${d.extra.length}</span><span class="chip">Side ${d.side.length}</span><br><span class="chip fmt">${DFMT[f]}</span><span class="chip ${iss.length?(f==='fun'?'':'bad'):'ok'}">${iss.length?iss.length+(f==='fun'?' écart'+(iss.length>1?'s':'')+' TCG':' problème'+(iss.length>1?'s':'')):f==='fun'?'Conforme TCG':'Valide '+DFMT[f]}</span><span class="chip ${pct===100?'gold':''}">${pct} % possédé</span>${(()=>{const s=resStats(d);return s.tot?`<span class="chip" title="${s.c.V} victoires, ${s.c.D} défaites">${s.pct} % de victoires</span>`:''})()}${cost.total?`<br><span class="chip">Deck ${eur(cost.total)}</span>${cost.miss?`<span class="chip">Pour compléter ${eur(cost.miss)}</span>`:''}`:''}</div></button>`}).join('')}</div>`
 :decks.length?'<div class="empty" style="margin-top:16px">Aucun deck '+esc(DFMT[S.dfmt])+' pour l\'instant : « Nouveau deck '+esc(DFMT[S.dfmt])+' » en crée un dans ce format.</div>'
 :'<div class="empty" style="margin-top:16px">Aucun deck pour l\'instant. Créez-en un, ou importez un fichier .ydk (format utilisé par YGOPRODeck, EDOPro, Master Duel Meta…).</div>'}`}

function dSearchResults(){const q=norm(S.dq);if(q.length<2)return null;return cards.filter(c=>c.k.includes(q)&&c.ft!=='token'&&c.ft!=='skill').sort((a,b)=>{const an=norm(nameOf(a)).startsWith(q)?0:1,bn=norm(nameOf(b)).startsWith(q)?0:1;return an-bn||(fav[b.id]?1:0)-(fav[a.id]?1:0)||nameOf(a).localeCompare(nameOf(b),'fr')}).slice(0,40)}
function viewDeck(){const d=getDeck(S.deck);if(!d){S.deck=null;return viewDecks()}if(S.dtest)return viewDeckTest(d);
 const f=fmtOf(d),FN=DFMT[f],iss=deckIssues(d),miss=deckMissing(d),res=dSearchResults();const hasBan=cards.some(c=>f==='goat'?'bg' in c:f==='edison'?'fm' in c:'bl' in c);
 const counts={monster:0,spell:0,trap:0};for(const id of d.main){const c=byId.get(id);if(!c)continue;const k=category(c);counts[k==='spell'?'spell':k==='trap'?'trap':'monster']++}
 const cost=deckCost(d),missCost=cost.miss;
 const sec=k=>{const g=grouped(d[k]);return `<section class="dsec"><h2>${SEC[k]} <span class="muted num" style="font-size:20px">${d[k].length}${k==='main'?' / 40–60':' / '+SECMAX[k]}</span></h2>${g.length?`<div class="dgrid">${g.map(({c,n})=>{const own=ownedCard.get(c.id)||0,need=countIn(d,c.id),l=limitOf(c,f),hors=ruleOf(c,f).why==='hors';
  return `<div class="dcard"><div class="pic" style="--fc:${frameColor(c)}" data-open="${c.id}" role="button" tabindex="0" aria-label="${esc(nameOf(c))}"><span class="ph">${esc(nameOf(c))}</span><img data-k="s${c.im[0]||c.id}" alt="">${l<3?`<span class="ban l${l}" title="${hors?'Hors format '+FN:l===0?'Interdite':l===1?'Limitée':'Semi-limitée'}">${hors?'✕':l}</span>`:''}<span class="badge">×${n}</span>${own<need?`<span class="need">manque ${need-own}</span>`:''}</div><span class="tname small">${esc(nameOf(c))}</span><div class="qa"><button data-drem="${c.id}" data-sec="${k}" aria-label="Retirer">−</button><button data-dadd="${c.id}" data-sec="${k}" aria-label="Ajouter">+</button>${k!=='side'?`<button data-dmove="${c.id}" data-sec="${k}" title="Passer en Side" aria-label="Passer en Side" style="font-size:12px">Side</button>`:`<button data-dmove="${c.id}" data-sec="side" title="Remettre dans le deck" aria-label="Remettre dans le deck" style="font-size:12px">${isExtra(c)?'Extra':'Main'}</button>`}</div></div>`}).join('')}</div>`:`<div class="empty small">${k==='side'?'Side Deck vide.':'Ajoutez des cartes avec la recherche.'}</div>`}</section>`};
 return `<button class="btn sm" id="deckback">← Mes decks</button>
 <div class="deditor" style="margin-top:12px"><div>
  <div class="dhead"><input id="dname" value="${esc(d.name)}" aria-label="Nom du deck"><div class="bar" style="margin:0"><select id="dfmt" aria-label="Format du deck">${Object.entries(DFMT).map(([k,l])=>opt(k,'Deck '+l,f)).join('')}</select><button class="btn sm" id="ydkexport">Exporter .ydk</button><button class="btn sm" id="ydkecopy">Copier le lien ydke</button><button class="btn sm" id="deckcopy">Copier la liste</button><button class="btn sm" id="deckdup">Dupliquer</button><button class="btn sm danger" id="deckdel">Supprimer</button></div></div>
  <div><span class="chip">${counts.monster} monstres</span><span class="chip">${counts.spell} magies</span><span class="chip">${counts.trap} pièges</span><span class="chip ${miss.length?'':'gold'}">${deckOwnedPct(d)} % dans ma collection</span></div>
  <div class="bar dtests"><button class="btn" id="dtesthand">Tester une main</button><button class="btn" id="dtestplay">Terrain d'essai</button><button class="btn" id="dtestguide">Guide : combos et vidéos</button><button class="btn" id="dtestcombo">Combos et probabilités${d.combos?.length?' <b class="num">'+d.combos.length+'</b>':''}</button><button class="btn" id="dtestres">Mes résultats${resBadge(d)}</button></div>
  ${allIds(d).length?`<div class="stats dcost"><div class="stat"><b class="num">${eur(cost.total)}</b><span>coût total du deck (${allIds(d).length} cartes)</span></div><div class="stat"><b class="num">${eur(cost.owned)}</b><span>déjà dans ma collection</span></div><div class="stat${cost.nMiss?' tocomplete':''}"><b class="num">${eur(cost.miss)}</b><span>${cost.nMiss?'pour compléter ('+cost.nMiss+' carte'+(cost.nMiss>1?'s':'')+' manquante'+(cost.nMiss>1?'s':'')+')':'rien à acheter, le deck est complet'}</span></div></div>
  <p class="small muted" style="margin-top:-6px">Main ${eur(cost.per.main)} · Extra ${eur(cost.per.extra)} · Side ${eur(cost.per.side)}. Chaque carte au prix « à partir de » de sa version la moins chère (offre la moins chère sur Cardmarket${cmg?' le '+fmtDate(cmg.date.slice(0,10)):''}, langue et état non précisés par le guide)${cost.approx?' ; '+cost.approx+' carte'+(cost.approx>1?'s':'')+' au prix estimé (« ≈ » ou « dès »)':''}${cost.noPrice?' ; '+cost.noPrice+' sans prix connu, non comptée'+(cost.noPrice>1?'s':''):''}.</p>`:''}
  <div class="issues ${iss.length&&f!=='fun'?'':'ok'}">${iss.length?`<b>${f==='fun'?'Deck fun : écarts aux règles TCG (pour information)':'Deck non valide en '+FN}</b><ul>${iss.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:`<b>${f==='fun'?'Deck fun conforme aux règles TCG':'Deck valide en '+FN}</b> : 40 à 60 cartes en Main, 15 max en Extra et Side, ${f==='goat'?'cartes sorties avant mai 2005, banlist Goat respectée.':f==='edison'?'cartes sorties avant avril 2010, banlist de mars 2010 respectée.':'banlist TCG respectée.'}`}${hasBan?'':`<p class="small muted" style="margin:6px 0 0">${f==='goat'||f==='edison'?'Cartes du format '+FN+' inconnues':'Banlist inconnue'} : mettez à jour la base (Réglages) pour les vérifier.</p>`}</div>
  ${sec('main')}${sec('extra')}${sec('side')}
  <section class="dsec"><h2>Cartes à obtenir <span class="muted" style="font-size:20px">${miss.reduce((t,x)=>t+x.need,0)}</span></h2>${miss.length?`<div class="scroll"><table class="tbl miss-t"><tbody>${miss.map(x=>`<tr><td><button class="cn" data-open="${x.c.id}">${esc(nameOf(x.c))}</button></td><td class="num">${x.need} à obtenir <span class="muted small">(${x.own} possédée${x.own>1?'s':''})</span></td><td class="r num">${(()=>{const p=cost.u(x.c.id);return p.v?`<span title="${esc(unitTxt(p.b))+(p.b?' : '+(p.kind==='low'?'à partir de ':'')+eur(p.v)+' l\'unité':'')}">${p.kind==='min'?'dès ':p.kind==='est'?'≈ ':''}${eur(p.v*x.need)}</span>`:'—'})()}</td><td>${(()=>{const b=cost.u(x.c.id).b;return `<a class="cmbtn${b?'':' ap'}" href="${unitLink(x.c,b,'FR')}" target="_blank" rel="noopener">CM ↗</a>`})()}</td></tr>`).join('')}<tr><td><b>Total estimé</b></td><td></td><td class="r num"><b>${eur(missCost)}</b></td><td><a class="btn sm" href="#achats">Achats ↗</a></td></tr></tbody></table></div><p class="small muted">Chaque carte au prix « à partir de » de sa version la moins chère (survolez un prix pour voir la version). CM ↗ ouvre cette version sur Cardmarket.</p>`:'<p class="muted">Vous avez toutes les cartes de ce deck.</p>'}</section>
  ${deckVsMeta(d)}
  <section class="dsec"><h2>Notes</h2><textarea id="dnote" placeholder="Combos, plan de jeu, choix de Side…">${esc(d.note||'')}</textarea></section>
 </div>
 <aside class="dsearch"><h2 style="font-size:24px;margin-bottom:8px">Ajouter des cartes</h2><input type="search" id="dq" placeholder="Nom de carte (FR ou EN)" value="${esc(S.dq)}" autocomplete="off" style="width:100%">
  <div class="bar" style="margin:8px 0 0"><select id="dsec" aria-label="Destination">${opt('auto','Vers Main / Extra (auto)',S.dsec)}${opt('side','Vers Side Deck',S.dsec)}</select></div>
  <div class="dres">${res===null?dFavList(d,f):res.length?res.map(c=>dRow(c,d,f)).join(''):'<p class="small muted">Aucune carte trouvée.</p>'}</div></aside></div>`}
// Ligne de résultat de l'éditeur (recherche ou favorites)
function dRow(c,d,f){const n=countIn(d,c.id),l=limitOf(c,f),bt=banTxt(c,f),own=ownedCard.get(c.id)||0;return `<div class="dr"><div class="thumb"><img data-k="s${c.im[0]||c.id}" alt=""></div><div><button class="nm" data-open="${c.id}">${esc(nameOf(c))}</button><div class="small muted">${esc(category(c)==='spell'?'Magie':category(c)==='trap'?'Piège':isExtra(c)?'Extra Deck':'Monstre')}${bt?' · '+bt:''} · possédée ×${own}${n?' · dans le deck ×'+n:''}</div></div><div class="ad">${favBtn(c.id,1)}<button class="btn sm" data-dadd="${c.id}" data-sec="${S.dsec}" aria-label="Ajouter au deck"${n>=l&&f!=='fun'?' disabled':''}>+</button></div></div>`}
// Champ vide : les cartes favorites, monstres puis Extra, magies, pièges
function dFavList(d,f){const cs=Object.keys(fav).map(k=>byId.get(+k)).filter(Boolean),ord=c=>isExtra(c)?1:category(c)==='spell'?2:category(c)==='trap'?3:0;
 if(!cs.length)return '<p class="small muted">Tapez au moins 2 lettres.</p><p class="small muted">Astuce : touchez ☆ sur une carte (ici ou dans sa fiche) pour la mettre en favorite ; vos favorites s\'affichent ici, prêtes à ajouter.</p>';
 cs.sort((a,b)=>ord(a)-ord(b)||nameOf(a).localeCompare(nameOf(b),'fr'));
 return `<p class="small muted" style="margin:0 0 6px">★ Mes favorites (${cs.length}) · tapez au moins 2 lettres pour chercher</p>`+cs.map(c=>dRow(c,d,f)).join('')}

// Lien ydke:// (EDOPro, Dueling Book, Discord…) : Main, Extra et Side en base64 d'entiers 32 bits petit-boutistes, séparés par « ! »
function ydkeOf(main,extra,side){const enc=a=>{const b=new Uint8Array(a.length*4),v=new DataView(b.buffer);a.forEach((id,i)=>v.setUint32(i*4,+id>>>0,true));let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s)};return 'ydke://'+enc(main)+'!'+enc(extra)+'!'+enc(side)+'!'}
function parseYdke(url,name,fmt){const m=String(url||'').trim().match(/ydke:\/\/([A-Za-z0-9+/=_-]*)!([A-Za-z0-9+/=_-]*)!([A-Za-z0-9+/=_-]*)!?/);if(!m)return null;
 const dec=s=>{const bin=atob(s.replace(/-/g,'+').replace(/_/g,'/'));const out=[];for(let i=0;i+3<bin.length;i+=4)out.push((bin.charCodeAt(i)|bin.charCodeAt(i+1)<<8|bin.charCodeAt(i+2)<<16|bin.charCodeAt(i+3)<<24)>>>0);return out};
 let l;try{l=[dec(m[1]),dec(m[2]),dec(m[3])]}catch(e){return null}if(!l[0].length&&!l[1].length&&!l[2].length)return null;
 return parseYdk(['#main',...l[0],'#extra',...l[1],'!side',...l[2]].join('\n'),name,fmt)}
async function copyText(txt,ok){try{await navigator.clipboard.writeText(txt);toast(ok)}catch(e){await ask('Copiez ce lien',txt,'Fermer')}}
async function importYdke(txt){if(!cards.length){toast('Téléchargez d\'abord la base de cartes');return}const r=parseYdke(txt,'Deck ydke',S.dfmt);if(!r){toast('Lien ydke:// non reconnu');return}const {d,unk}=r;await saveDecks();S.view='decks';S.deck=d.id;S.dtest=null;S.ydkeOpen=false;if(location.hash!=='#decks')location.hash='decks';render();scrollTo(0,0);setTimeout(()=>{const i=$('#dname');if(i){i.focus();i.select()}},50);toast(allIds(d).length+' cartes importées'+(unk?' · '+unk+' inconnues':'')+' : nommez le deck')}
function ydkText(d){return ['#created by Classeur YGO','#main',...d.main,'#extra',...d.extra,'!side',...d.side].join('\n')+'\n'}
function parseYdk(txt,name,fmt){const d=newDeck(name,fmt);let sec='main',unk=0;
 for(const raw of txt.split(/\r?\n/)){const l=raw.trim();if(!l)continue;if(/^#main/i.test(l)){sec='main';continue}if(/^#extra/i.test(l)){sec='extra';continue}if(/^!side/i.test(l)){sec='side';continue}if(l[0]==='#'||l[0]==='!')continue;
  const id=parseInt(l,10);if(!id)continue;let c=byId.get(id);if(!c)c=cards.find(x=>x.im.includes(id));if(!c){unk++;continue}d[sec==='main'&&isExtra(c)?'extra':sec].push(c.id)}
 return {d,unk}}
function saveFile(text,name,type){try{const f=new File([text],name,{type});if(typeof isStandalone==='function'&&isStandalone()&&navigator.canShare?.({files:[f]})){navigator.share({files:[f],title:name}).catch(()=>{});return}}catch(e){}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove()}
function deckListText(d){const part=k=>grouped(d[k]).map(({c,n})=>n+'x '+nameOf(c)).join('\n');return d.name+'\n\nMain Deck ('+d.main.length+')\n'+part('main')+'\n\nExtra Deck ('+d.extra.length+')\n'+part('extra')+'\n\nSide Deck ('+d.side.length+')\n'+part('side')}
async function deckAct(act,el){const d=getDeck(S.deck);
 if(act==='newdeck'){const n=newDeck('',S.dfmt);await saveDecks();S.deck=n.id;S.dq='';render();setTimeout(()=>{const i=$('#dname');if(i){i.focus();i.select()}},50);return true}
 if(act==='ydkimport'){$('#ydkFile').click();return true}
 if(act==='ydkeimport'){if(!S.ydkeOpen){try{const c=await navigator.clipboard.readText();if(/ydke:\/\//.test(c)){await importYdke(c);return true}}catch(e){}}S.ydkeOpen=!S.ydkeOpen;render();if(S.ydkeOpen)setTimeout(()=>$('#ydkein')?.focus(),30);return true}
 if(act==='ydkego'){await importYdke($('#ydkein')?.value);return true}
 if(act==='deckback'){S.deck=null;S.dtest=null;render();return true}
 if(!d)return false;
 if(await testBtn(act,d))return true;
 if(act==='ydkexport'){saveFile(ydkText(d),(d.name.replace(/[^\p{L}\p{N} _.-]/gu,'').trim()||'deck')+'.ydk','text/plain');toast('Fichier .ydk exporté');return true}
 if(act==='ydkecopy'){await copyText(ydkeOf(d.main,d.extra,d.side),'Lien ydke copié : collez-le dans EDOPro, Dueling Book…');return true}
 if(act==='deckcopy'){try{await navigator.clipboard.writeText(deckListText(d));toast('Liste copiée')}catch(e){toast('Copie impossible dans ce navigateur')}return true}
 if(act==='deckdup'){const c={...d,id:uid(),name:d.name+' (copie)',main:[...d.main],extra:[...d.extra],side:[...d.side],combos:JSON.parse(JSON.stringify(d.combos||[])),updated:new Date().toISOString()};decks.unshift(c);await saveDecks();S.deck=c.id;render();toast('Deck dupliqué');return true}
 if(act==='deckdel'){const at=decks.indexOf(d);decks=decks.filter(x=>x.id!==d.id);await saveDecks();S.deck=null;render();toastUndo('Deck « '+d.name+' » supprimé',async()=>{decks.splice(Math.min(at,decks.length),0,d);d.updated=Date.now();await saveDecks();render()});return true}
 return false}
async function deckCardAct(t){const a=t.closest('[data-dadd],[data-drem],[data-dmove]');if(!a)return false;const d=getDeck(a.dataset.deckid||S.deck);if(!d)return false;
 if(a.dataset.dadd){if(addToDeck(d,a.dataset.dadd,a.dataset.sec)){await saveDecks();if(a.dataset.deckid)toast('Ajoutée à « '+d.name+' »')}}
 else if(a.dataset.drem){removeFromDeck(d,a.dataset.drem,a.dataset.sec);await saveDecks()}
 else if(a.dataset.dmove){const id=+a.dataset.dmove,from=a.dataset.sec,c=byId.get(id);const to=from==='side'?(isExtra(c)?'extra':'main'):'side';
  if(d[to].length>=SECMAX[to]){toast(SEC[to]+' complet');return true}removeFromDeck(d,id,from);d[to].push(id);await saveDecks()}
 return true}

/* ---------- Test de deck : mains de départ et terrain d'essai ---------- */
// Loi hypergéométrique : probabilité d'avoir au moins m cartes parmi K dans une main de n cartes tirée de N
function comb(n,k){if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r}
function pAtLeast(N,K,n,m=1){if(!N||n>N)return K>=m?1:0;let p=0;for(let x=m;x<=Math.min(K,n);x++)p+=comb(K,x)*comb(N-K,n-x);return p/comb(N,n)}
const pctTxt=p=>(p*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';
function shuffleArr(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const isFieldSpell=c=>c?.ft==='spell'&&c.r==='Field';
const isMonster=c=>{const k=category(c);return k!=='spell'&&k!=='trap'};
// Main de départ (non enregistrée)
let HT=null;
function htDeal(d){const n=S.htFirst?5:6,lib=shuffleArr([...d.main]);HT={deck:d.id,hand:lib.slice(0,n),lib:lib.slice(n)}}
function testPic(c,attrs='',cls=''){return `<div class="pic ${cls}" style="--fc:${frameColor(c)}" ${attrs}><span class="ph">${esc(nameOf(c))}</span><img data-k="s${c.im[0]||c.id}" alt=""></div>`}
function viewHandTest(d){if(!HT||HT.deck!==d.id)htDeal(d);
 const N=d.main.length,st=new Set(d.starters||[]),K=d.main.filter(id=>st.has(id)).length,inHand=HT.hand.filter(id=>st.has(id)).length;
 return `<div class="bar" style="margin:12px 0 8px"><div class="periods" role="group" aria-label="Ordre du tour" style="margin:0"><button type="button" data-htfirst="1" aria-pressed="${!!S.htFirst}">Je commence<b>5 cartes</b></button><button type="button" data-htfirst="0" aria-pressed="${!S.htFirst}">Je suis second<b>6 cartes</b></button></div><button class="btn main" id="htnew">Nouvelle main</button><button class="btn" id="htdraw"${HT.lib.length?'':' disabled'}>Piocher une carte</button></div>
 <p class="small muted">Main de ${HT.hand.length} cartes · ${HT.lib.length} restantes dans le deck${K?' · <b style="color:'+(inHand?'var(--ok)':'var(--bad)')+'">'+(inHand?inHand+' carte'+(inHand>1?'s':'')+' de départ en main':'aucune carte de départ en main')+'</b>':''}</p>
 <div class="hand">${HT.hand.map(id=>{const c=byId.get(id);return c?testPic(c,`data-open="${c.id}" role="button" tabindex="0"`,st.has(id)?'starter':''):''}).join('')}</div>
 <section class="dsec"><h2>Probabilités en main de départ</h2>
 ${N<40?`<p class="small" style="color:var(--bad)">Main Deck de ${N} cartes (40 minimum) : probabilités calculées sur ${N} cartes.</p>`:''}
 <p class="small muted">Cochez vos cartes de départ (starters) : l'appli calcule la chance d'en avoir au moins une dès la main de départ. Calcul exact (loi hypergéométrique) sur ${N} cartes.</p>
 ${K?`<div class="stats"><div class="stat"><b class="num">${pctTxt(pAtLeast(N,K,5))}</b><span>au moins 1 carte de départ en commençant (5 cartes)</span></div><div class="stat"><b class="num">${pctTxt(pAtLeast(N,K,6))}</b><span>au moins 1 en étant second (6 cartes)</span></div><div class="stat"><b class="num">${pctTxt(pAtLeast(N,K,5,2))}</b><span>au moins 2 en commençant · ${K} carte${K>1?'s':''} de départ dans le deck</span></div></div>`:''}
 <div class="scroll"><table class="tbl"><thead><tr><th>Départ</th><th>Carte</th><th class="r">Ex.</th><th class="r">En 5 cartes</th><th class="r">En 6 cartes</th></tr></thead><tbody>
 ${grouped(d.main).map(({c,n})=>`<tr><td><input type="checkbox" data-starter="${c.id}" aria-label="Carte de départ : ${esc(nameOf(c))}"${st.has(c.id)?' checked':''}></td><td><button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button></td><td class="r num">${n}</td><td class="r num">${pctTxt(pAtLeast(N,n,5))}</td><td class="r num">${pctTxt(pAtLeast(N,n,6))}</td></tr>`).join('')}
 </tbody></table></div><p class="small muted">Probabilité d'avoir au moins un exemplaire de la carte dans la main de départ.</p></section>`}
// Combos : chaque combo = des conditions (« au moins m cartes parmi ces cartes »), toutes à réunir dans la main de départ.
// Calcul exact : on énumère les nombres d'exemplaires piochés de chaque carte concernée (loi hypergéométrique multivariée)
// et on vérifie qu'on peut répartir ces exemplaires entre les conditions (un exemplaire ne compte que pour une condition).
function comboFeasible(x,gs){const a=x.slice();
 const go=(g,j,need)=>{if(need<=0)return g+1>=gs.length||go(g+1,0,gs[g+1].min);const ix=gs[g].ix;if(j>=ix.length)return false;const k=ix[j];
  for(let t=Math.min(a[k],need);t>=0;t--){a[k]-=t;const ok=go(g,j+1,need-t);a[k]+=t;if(ok)return true}return false};
 return go(0,0,gs[0].min)}
function comboProb(d,cb,n){const N=d.main.length,gs0=(cb.groups||[]).filter(g=>g.ids.length&&g.min>0);if(!gs0.length||!N)return null;n=Math.min(n,N);
 const ids=[...new Set(gs0.flatMap(g=>g.ids))],K=ids.map(id=>d.main.filter(x=>x===id).length),rest=N-K.reduce((a,b)=>a+b,0);
 const gs=gs0.map(g=>({min:g.min,ix:g.ids.map(id=>ids.indexOf(id))}));const x=ids.map(()=>0);let p=0;
 const rec=(i,used,w)=>{if(i===ids.length){if(n-used<=rest&&comboFeasible(x,gs))p+=w*comb(rest,n-used);return}
  for(let v=0;v<=Math.min(K[i],n-used);v++){x[i]=v;rec(i+1,used+v,w*comb(K[i],v))}x[i]=0};
 rec(0,0,1);return p/comb(N,n)}
function viewComboTest(d){const N=d.main.length,cbs=d.combos||[],mainG=grouped(d.main);
 const C=S.calc||(S.calc={}),cN=C.N||N,cn=C.n||5,cK=Math.min(C.K??3,cN),cm=Math.min(C.m||1,cK||1);
 const exact=x=>cN&&cn<=cN?comb(cK,x)*comb(cN-cK,cn-x)/comb(cN,cn):0;
 const numIn=(id,v,lab,min,max)=>`<label class="cfield"><span class="small muted">${lab}</span><input type="number" id="${id}" value="${v}" min="${min}" max="${max}" inputmode="numeric"></label>`;
 const cardSel=(attrs,first)=>`<select ${attrs}><option value="">${first}</option>${mainG.map(({c,n})=>`<option value="${c.id}">${esc(nameOf(c))} (×${n})</option>`).join('')}</select>`;
 return `<section class="dsec"><h2>Combos <span class="muted num" style="font-size:20px">${cbs.length}</span></h2>
 <p class="small muted">Pour chaque combo, notez ses étapes et les cartes qu'il demande : une condition = « au moins N cartes parmi celles-ci » (par exemple 1 parmi vos 3 lanceurs). L'appli calcule la chance exacte d'avoir toutes les conditions réunies dans la main de départ, sur les ${N} cartes du Main Deck. Un même exemplaire ne compte que pour une condition.</p>
 <div class="combos">${cbs.map(cb=>{const p5=comboProb(d,cb,5),p6=comboProb(d,cb,6);
  return `<div class="combo"><div class="chead"><input data-cbname="${esc(cb.id)}" value="${esc(cb.name||'')}" placeholder="Nom du combo" aria-label="Nom du combo"><div class="cprob">${p5===null?'<span class="small muted">Ajoutez des cartes pour calculer</span>':`<span class="chip gold" title="En commençant (5 cartes)">5 cartes ${pctTxt(p5)}</span><span class="chip" title="En étant second (6 cartes)">6 cartes ${pctTxt(p6)}</span>`}</div><button class="btn sm danger" data-cbdel="${esc(cb.id)}">Supprimer</button></div>
   <div class="cgroups">${(cb.groups||[]).map((g,gi)=>`${gi?'<div class="cand small muted">et</div>':''}<div class="cgroup"><select data-cgmin="${esc(cb.id)}|${gi}" aria-label="Nombre minimum">${[1,2,3,4,5].map(v=>`<option value="${v}"${v===g.min?' selected':''}>Au moins ${v}</option>`).join('')}</select><span class="small muted">parmi</span>
    ${g.ids.map(id=>{const c=byId.get(id),k=d.main.filter(x=>x===id).length;return c?`<span class="cchip${k?'':' out'}" title="${k?k+' dans le Main Deck':'Absente du Main Deck'}"><button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button><span class="muted num">×${k}</span><button class="x" data-cgrem="${esc(cb.id)}|${gi}|${c.id}" aria-label="Retirer ${esc(nameOf(c))}">×</button></span>`:''}).join('')}
    ${cardSel(`data-cgadd="${esc(cb.id)}|${gi}" aria-label="Ajouter une carte à la condition"`,'+ carte…')}<button class="btn sm" data-cgdel="${esc(cb.id)}|${gi}" aria-label="Supprimer la condition">✕</button></div>`).join('')}
   <button class="btn sm" data-cgnew="${esc(cb.id)}">+ Condition</button></div>
   ${comboTrail(d,cb)}
   ${comboEnd(d,cb)}
   <textarea data-cbsteps="${esc(cb.id)}" placeholder="Notes du combo : choix, variantes, points de rupture…">${esc(cb.steps||'')}</textarea></div>`}).join('')}</div>
 <button class="btn main" id="cbnew" style="margin-top:10px">Nouveau combo</button>
 <details class="panel cbimp"${S.cbPrev?.d===d.id||S.cbText?' open':''}><summary><b>Importer un combo écrit</b> <span class="small muted">· copié d'un guide, d'une vidéo, d'un forum</span></summary>
  <p class="small muted">Collez le combo tel qu'il est écrit, en anglais ou en français : une étape par ligne, ou séparées par → , -> , « puis », « then ». Les cartes de ce deck sont reconnues par leur nom (complet ou abrégé : « Diabellstar », « Ash »), les actions par les mots usuels (Normal Summon, NS, search, Link Summon, envoie au cimetière…). Vous vérifiez le trajet avant de l'enregistrer.</p>
  <textarea id="cbtext" rows="5" placeholder="1. Normal Summon Mimighoul Master&#10;2. Activate its effect → search Mimighoul Room&#10;3. Link into …">${esc(S.cbText||'')}</textarea>
  <div class="bar" style="margin:6px 0 0"><button class="btn" id="cbparse">Lire le combo</button>${S.cbPrev?.d===d.id?'<button class="btn main" id="cbmake">Enregistrer ce combo</button><button class="btn" id="cbcancel">Annuler</button>':''}</div>
  ${S.cbPrev?.d===d.id?comboPreview(S.cbPrev):''}</details></section>
 <section class="dsec"><h2>Calculateur de probabilités</h2>
 <p class="small muted">Chance d'avoir au moins un certain nombre d'exemplaires d'une carte (ou d'un groupe de cartes) en piochant un nombre donné de cartes. Calcul exact (loi hypergéométrique).</p>
 <div class="calc">${numIn('calcN',cN,'Cartes dans le deck',1,60)}${numIn('calcn',cn,'Cartes piochées',1,cN)}${numIn('calcK',cK,'Exemplaires voulus dans le deck',0,cN)}${numIn('calcm',cm,'Au moins',1,Math.max(1,Math.min(cK,cn)))}
  <label class="cfield"><span class="small muted">Remplir depuis une carte du deck</span>${cardSel('id="calccard"','Choisir…')}</label></div>
 <div class="stats"><div class="stat"><b class="num">${pctTxt(cK&&cm<=cn?pAtLeast(cN,cK,cn,cm):0)}</b><span>au moins ${cm} sur ${cn} carte${cn>1?'s':''} piochée${cn>1?'s':''}</span></div><div class="stat"><b class="num">${pctTxt(exact(cm))}</b><span>exactement ${cm}</span></div><div class="stat"><b class="num">${pctTxt(exact(0))}</b><span>aucune</span></div></div>
 <div class="scroll"><table class="tbl"><thead><tr><th>Exemplaires piochés</th><th class="r">Exactement</th><th class="r">Au moins</th></tr></thead><tbody>${Array.from({length:Math.min(cK,cn)+1},(_,x)=>`<tr><td class="num">${x}</td><td class="r num">${pctTxt(exact(x))}</td><td class="r num">${pctTxt(x?pAtLeast(cN,cK,cn,x):1)}</td></tr>`).join('')}</tbody></table></div></section>`}
// Combo écrit (guide, vidéo, forum) → trajet : étapes séparées par lignes, flèches, « then », « puis » ; cartes du deck
// reconnues par leurs noms (toutes langues) ou une abréviation sans ambiguïté (« Diabellstar », « Ash ») ; ailleurs dans la base,
// seulement par le nom complet (≥ 8 lettres) ; action = mot-clé le plus proche avant la carte (CB_KW).
const cbN=s=>norm(s||'').replace(/[^a-z0-9]+/g,' ').trim();
const CB_STOP=new Set(['the','of','a','an','and','le','la','les','de','du','des','et','un','une','to','in','on','for','with','from','by','your','this','that','card','cards','carte','cartes','monster','spell','trap','dragon','link','xyz','fusion','synchro','summon','token','king','lord','queen','girl','knight','magician','warrior']);
const CB_KW=[['Invocation Lien',/\b(link summon\w*|link (?:into|climb\w*)|link off|invocation lien|invoque par lien)\b/g],['Invocation Xyz',/\b(xyz summon\w*|xyz into|rank up\w*|invocation xyz)\b/g],
 ['Invocation Synchro',/\b(synchro summon\w*|synch?ro? into|invocation synchro)\b/g],['Invocation Fusion',/\b(fusion summon\w*|fuse\w*|invocation fusion|fusionne\w*)\b/g],
 ['Invocation Rituelle',/\b(ritual summon\w*|invocation rituelle)\b/g],['Invocation Pendule',/\b(pendulum summon\w*|scale\w*|invocation pendule|echelle)\b/g],
 ['Invocation Normale',/\b(normal summon\w*|ns|invoque\w* normalement|invocation normale)\b/g],['Invocation Spéciale',/\b(special summon\w*|ss|summon\w*|revive\w*|invoque\w* specialement|invocation speciale|invoque\w*)\b/g],
 ['Cherche',/\b(search\w*|add\w*|tutor\w*|cherche\w*|ajoute\w*)\b/g],['Envoie au cimetière',/\b(send\w*|mill\w*|dump\w*|gy|graveyard|cimetiere|envoie\w*)\b/g],['Défausse',/\b(discard\w*|defausse\w*)\b/g],
 ['Bannit',/\b(banish\w*|bannit|bannis\w*)\b/g],['Libère',/\b(tribute\w*|libere\w*)\b/g],['Équipe',/\b(equip\w*)\b/g],['Pioche',/\b(draw\w*|pioche\w*)\b/g],['Pose',/\b(set|sets|pose\w*)\b/g],
 ['Matériel',/\b(using|material\w*|materiel\w*)\b/g],['Détruit',/\b(destroy\w*|detrui\w*)\b/g],['Négation',/\b(negate\w*|annule\w*)\b/g],['Active',/\b(activate\w*|activ\w*|use|uses|trigger\w*|effect|effet)\b/g]];
function cbAliases(d){const ids=[...new Set([...d.main,...d.extra,...d.side])],cs=ids.map(id=>byId.get(id)).filter(Boolean),full=new Map(),part=new Map();
 for(const c of cs)for(const nm of [c.n,c.nf,c.nd,c.ni,c.np,c.ne]){if(!nm)continue;const f=cbN(nm);if(f)full.set(f,c);
  const w=f.split(' '),cand=[cbN(nm.split(',')[0]),cbN(nm.split(' - ')[0]),w[0],w[w.length-1],w.slice(0,2).join(' ')];
  for(const a of cand){if(!a||a===f||a.length<3||CB_STOP.has(a)||CB_KW.some(([,r])=>{r.lastIndex=0;return r.test(a)}))continue;if(!part.has(a))part.set(a,new Set());part.get(a).add(c)}}
 const al=new Map(full);for(const [a,s] of part)if(s.size===1&&!al.has(a))al.set(a,[...s][0]);
 for(const c of cards)for(const nm of [c.n,c.nf]){const f=cbN(nm);if(f.length>=8&&!al.has(f))al.set(f,c)}
 return [...al].sort((p,q)=>q[0].length-p[0].length)}
function parseComboText(txt,d){const al=cbAliases(d),deckIds=new Set([...d.main,...d.extra,...d.side]),path=[],miss=[];
 const segs=String(txt||'').split(/\n+|→|->|=>|;|\bthen\b|\bpuis\b|\bensuite\b/i).map(s=>s.replace(/^\s*(\d+\s*[.):-]|[-•*>])\s*/,'').trim()).filter(Boolean);
 for(const seg of segs){const s=' '+cbN(seg)+' ',hits=[];
  for(const [a,c] of al){let i=s.indexOf(' '+a+' ');while(i>=0){const st=i+1,en=st+a.length;if(!hits.some(h=>st<h.en&&en>h.st))hits.push({st,en,c,a});i=s.indexOf(' '+a+' ',i+1)}}
  if(!hits.length){miss.push(seg);continue}
  hits.sort((p,q)=>p.st-q.st);let from=0;
  hits.forEach((h,k)=>{const win=s.slice(from,h.st);let act='',bE=-1,bL=0;for(const [lab,r] of CB_KW){r.lastIndex=0;let m;while((m=r.exec(win))){const e=m.index+m[0].length;if(e>bE||(e===bE&&m[0].length>bL)){bE=e;bL=m[0].length;act=lab}}}from=h.en;
   if(!act){const nx=hits[k+1],after=s.slice(h.en,nx?nx.st:s.length).trim(),pre=seg.includes(':')?cbN(seg.split(':')[0]):'';
    if(pre&&pre.endsWith(h.a)||/^(s )?(effect|effet|activ\w*|trigger\w*)\b/.test(after))act='Active';
    else{let bi=13;for(const [lab,r] of CB_KW){r.lastIndex=0;const m=r.exec(after);if(m&&m.index<bi&&lab!=='Matériel'){bi=m.index;act=lab}}}}
   const c=h.c,ft=c.ft||'',ex=isExtra(c),sp=ft.includes('link')?'Invocation Lien':ft.includes('xyz')?'Invocation Xyz':ft.includes('synchro')?'Invocation Synchro':ft.includes('fusion')?'Invocation Fusion':'';
   if(ex&&(!act||act==='Invocation Spéciale'||act==='Active'||act==='Cherche'))act=sp;
   if(!act)act=!path.length?(category(c)==='spell'?'Active':category(c)==='trap'?'Pose':(c.l||0)<=4?'Invocation Normale':'Main de départ'):'Autre';
   if(path.length&&path[path.length-1].c===c.id&&path[path.length-1].a===act)return;
   path.push({c:c.id,a:act,t:k?'':seg.slice(0,80),out:!deckIds.has(c.id)})})}
 return {d:d.id,path,miss,src:txt}}
function comboPreview(p){if(!p.path.length)return `<p class="small muted">Aucune carte reconnue.${p.miss.length?' Vérifiez l\'orthographe des noms, ou ajoutez les cartes au deck.':''}</p>`;
 return `<div class="small muted ctitle" style="margin-top:10px">Trajet lu : ${p.path.length} étape${p.path.length>1?'s':''} (actions modifiables après l'enregistrement)</div><ol class="ctrail">${p.path.map((s,i)=>{const c=byId.get(s.c);return `${i?'<li class="carr" aria-hidden="true">→</li>':''}<li class="cstep"><span class="cact">${esc(s.a)}</span>${c?testPic(c,`data-open="${c.id}" role="button" tabindex="0" aria-label="${esc(nameOf(c))}"`):''}<span class="tname small">${c?esc(nameOf(c)):''}</span>${s.out?'<span class="small muted">hors du deck</span>':''}${s.t?`<span class="small muted">${esc(s.t)}</span>`:''}</li>`}).join('')}</ol>
 ${p.miss.length?`<p class="small muted">Étapes sans carte reconnue (gardées dans les notes) : ${p.miss.map(x=>'« '+esc(x.slice(0,60))+' »').join(', ')}</p>`:''}`}
// Trajet du combo : suite de cartes reliées par des flèches, chaque carte avec l'action qui l'amène (« Cherche », « Invocation Synchro »…)
const CB_ACT=['Main de départ','Invocation Normale','Invocation Spéciale','Active','Pose','Cherche','Ajoute à la main','Pioche','Envoie au cimetière','Défausse','Bannit','Libère','Équipe','Matériel','Invocation Fusion','Invocation Synchro','Invocation Xyz','Invocation Lien','Invocation Rituelle','Invocation Pendule','Détruit','Négation','Autre'];
function comboTrail(d,cb){const path=cb.path||[],cid=esc(cb.id),ids=[...new Set([...d.main,...d.extra,...d.side])];
 const actSel=(attrs,v)=>`<select ${attrs}>${CB_ACT.map(a=>`<option${a===v?' selected':''}>${a}</option>`).join('')}</select>`;
 return `<div class="ctrailw"><div class="small muted ctitle">Trajet du combo</div>${path.length?`<ol class="ctrail">${path.map((s,i)=>{const c=byId.get(s.c);return `${i?'<li class="carr" aria-hidden="true">→</li>':''}<li class="cstep"><span class="cact">${esc(s.a||'')}</span>${c?testPic(c,`data-open="${c.id}" role="button" tabindex="0" aria-label="${esc(nameOf(c))}"`):'<div class="pic"></div>'}<span class="tname small">${c?esc(nameOf(c)):'Carte inconnue'}</span>
   ${actSel(`data-cpa="${cid}|${i}" aria-label="Action de l'étape ${i+1}"`,s.a)}<input data-cpt="${cid}|${i}" value="${esc(s.t||'')}" placeholder="Précision" aria-label="Précision de l'étape ${i+1}">
   <span class="cstepb"><button data-cpmv="${cid}|${i}|-1" aria-label="Avancer l'étape"${i?'':' disabled'}>‹</button><button data-cpdel="${cid}|${i}" aria-label="Supprimer l'étape">×</button><button data-cpmv="${cid}|${i}|1" aria-label="Reculer l'étape"${i<path.length-1?'':' disabled'}>›</button></span></li>`}).join('')}</ol>`:'<p class="small muted" style="margin:4px 0">Ajoutez les cartes dans l\'ordre où elles sont jouées : par exemple Main de départ → Cherche → Invocation Synchro.</p>'}
  <div class="bar" style="margin:6px 0 0">${actSel(`data-cpna="${cid}" aria-label="Action de la nouvelle étape"`,path.length?'Cherche':'Main de départ')}<select data-cpadd="${cid}" aria-label="Ajouter une carte au trajet"><option value="">+ carte au trajet…</option>${ids.map(id=>byId.get(id)).filter(Boolean).map(c=>`<option value="${c.id}">${esc(nameOf(c))}</option>`).join('')}</select></div></div>`}
// Terrain final d'un combo (1.0.2) : cb.end = {mz:[5], emz:[2], st:[5], fz:[1] (cases {c, p:'def', fd:1, m: matériels, t:1 jeton} ou null), hand, gy, ban: [cardId]}
const CE_Z={mz:'Zone Monstre',emz:'Zone Monstre Extra',st:'Zone Magie/Piège',fz:'Zone Terrain',hand:'Main',gy:'Cimetière',ban:'Bannies'};
const ceNew=()=>({mz:Array(5).fill(null),emz:[null,null],st:Array(5).fill(null),fz:[null],hand:[],gy:[],ban:[]});
const ceN=e=>e?['mz','emz','st','fz'].reduce((n,z)=>n+(e[z]||[]).filter(Boolean).length,0)+(e.hand||[]).length+(e.gy||[]).length+(e.ban||[]).length:0;
function ceAuto(c){if(!c)return 'mz';if(/Spell|Trap/.test(c.t||''))return c.r==='Field'?'fz':'st';return isExtra(c)?'emz':'mz'}
function cePut(e,z,id){if(['hand','gy','ban'].includes(z)){e[z].push(id);return true}
 let zs=z==='emz'?['emz','mz']:[z];for(const k of zs){const i=e[k].indexOf(null);if(i>=0){e[k][i]={c:id};return true}}return false}
function ceFromPT(){const e=ceNew(),sl=x=>x?{...(x.tok?{t:1}:{c:x.id}),...(x.pos==='def'?{p:'def'}:{}),...(x.fd?{fd:1}:{}),...(x.mat?.length?{m:x.mat.length}:{})}:null;
 for(const z of ['mz','emz','st','fz'])e[z]=PT[z].map(sl);for(const z of ['hand','gy','ban'])e[z]=PT[z].filter(x=>!x.tok).map(x=>x.id);return e}
function ceSlot(cid,z,i,x,edit){const lab={fz:'Terrain',st:'M/P',emz:'Extra'}[z]||'',c=x&&!x.t?byId.get(x.c):null;
 const face=!x?`<span>${lab}</span>`:x.fd?'<div class="pic back"></div>':x.t?'<div class="pic tok"><span class="ph">Jeton</span></div>':c?testPic(c,`data-open="${c.id}" role="button" tabindex="0" aria-label="${esc(nameOf(c))}"`):'<div class="pic"><span class="ph">?</span></div>';
 const tip=x?(x.t?'Jeton':c?nameOf(c):'')+(x.p==='def'?' · en défense':'')+(x.fd?' · face cachée':'')+(x.m?' · '+x.m+' matériel'+(x.m>1?'s':''):''):CE_Z[z];
 return `<div class="slot${z==='emz'?' ez':''}${x?.p==='def'?' def':''}" title="${esc(tip)}">${face}${x?.m?`<span class="n">${x.m}</span>`:''}${x&&edit?`<span class="ceb">${z==='mz'||z==='emz'?`<button data-cepos="${cid}|${z}|${i}" aria-label="Changer la position">⟳</button>`:''}<button data-cefd="${cid}|${z}|${i}" aria-label="Retourner face cachée ou face recto">◐</button><button data-cerm="${cid}|${z}|${i}" aria-label="Retirer du terrain final">×</button></span>`:''}</div>`}
function cePiles(cid,e,edit){return ['hand','gy','ban'].filter(z=>e[z]?.length).map(z=>`<div class="cepile"><span class="small muted">${CE_Z[z]} · ${e[z].length}</span><div class="cepics">${e[z].map((id,i)=>{const c=byId.get(id);return c?`<span class="cepc">${testPic(c,`data-open="${c.id}" role="button" tabindex="0" aria-label="${esc(nameOf(c))}"`)}${edit?`<button class="x" data-cerm="${cid}|${z}|${i}" aria-label="Retirer ${esc(nameOf(c))}">×</button>`:''}</span>`:''}).join('')}</div></div>`).join('')}
function ceBoard(cid,e,edit){const E='<div class="cell"></div>',s=(z,i)=>ceSlot(cid,z,i,e[z][i],edit);
 return `<div class="ceview${edit?" ceed":""}"><div class="board cboard">${E}${E}${s("emz",0)}${E}${s("emz",1)}${E}${s("fz",0)}${[0,1,2,3,4].map(i=>s("mz",i)).join("")}${E}${[0,1,2,3,4].map(i=>s("st",i)).join("")}</div>${cePiles(cid,e,edit)}</div>`}
function comboEnd(d,cb){const e=cb.end,n=ceN(e),cid=esc(cb.id),ids=[...new Set([...d.main,...d.extra,...d.side])],ptOk=PT&&PT.deck===d.id;
 return `<div class="cendw"><div class="small muted ctitle">Terrain final${n?` · ${n} carte${n>1?'s':''}`:''}</div>
  ${n?ceBoard(cid,e,false):'<p class="small muted" style="margin:4px 0">Ajoutez les cartes présentes à la fin du combo, ou jouez le combo dans le Terrain d\'essai puis reprenez-le ici.</p>'}
  <details class="cedit"${n?'':' open'}><summary class="small">Modifier le terrain final</summary>
   ${n?ceBoard(cid,e,true):''}
   <div class="bar" style="margin:6px 0 0"><select data-ceaz="${cid}" aria-label="Zone"><option value="">Zone : automatique</option>${Object.entries(CE_Z).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><select data-ceadd="${cid}" aria-label="Ajouter une carte au terrain final"><option value="">+ carte au terrain final…</option>${ids.map(id=>byId.get(id)).filter(Boolean).map(c=>`<option value="${c.id}">${esc(nameOf(c))}</option>`).join('')}</select>
   <button class="btn sm" data-cefrom="${cid}"${ptOk?'':' disabled title="Jouez d\'abord le combo dans le Terrain d\'essai"'}>Reprendre le terrain d'essai</button>${n?`<button class="btn sm danger" data-ceclr="${cid}">Vider</button>`:''}</div></details></div>`}
async function comboEndAct(t,d){const a=t.closest('[data-cepos],[data-cefd],[data-cerm],[data-cefrom],[data-ceclr]');if(!a)return false;const ds=a.dataset,[cid,z,i]=(ds.cepos||ds.cefd||ds.cerm||ds.cefrom||ds.ceclr).split('|'),cb=(d.combos||[]).find(x=>x.id===cid);if(!cb)return true;
 if(ds.cefrom){if(!PT||PT.deck!==d.id)return true;if(ceN(cb.end)&&!await ask('Remplacer le terrain final ?','Le terrain final de ce combo sera remplacé par la situation actuelle du Terrain d\'essai.','Remplacer'))return true;cb.end=ceFromPT();toast(ceN(cb.end)?'Terrain final repris du Terrain d\'essai':'Le Terrain d\'essai est vide')}
 else if(ds.ceclr){const old=cb.end;cb.end=null;toastUndo('Terrain final vidé',async()=>{cb.end=old;d.updated=new Date().toISOString();await saveDecks();render()})}
 else{const e=cb.end;if(!e)return true;if(ds.cerm){if(['hand','gy','ban'].includes(z))e[z].splice(+i,1);else e[z][+i]=null}else{const x=e[z]?.[+i];if(!x)return true;if(ds.cepos){if(x.p)delete x.p;else x.p='def'}else{if(x.fd)delete x.fd;else x.fd=1}}}
 d.updated=new Date().toISOString();await saveDecks();render();$(`[data-cbname="${CSS.escape(cid)}"]`)?.closest('.combo')?.querySelector('.cedit')?.setAttribute('open','');return true}
async function comboPathAct(t,d){const a=t.closest('[data-cpmv],[data-cpdel]');if(!a)return false;const [cid,i,dir]=(a.dataset.cpmv||a.dataset.cpdel).split('|'),cb=(d.combos||[]).find(x=>x.id===cid),p=cb?.path;if(!p)return true;
 if(a.dataset.cpdel)p.splice(+i,1);else{const j=+i+(+dir);if(j<0||j>=p.length)return true;[p[+i],p[j]]=[p[j],p[+i]]}
 d.updated=new Date().toISOString();await saveDecks();render();return true}
async function comboAct(t,d){if(await comboPathAct(t,d)||await comboEndAct(t,d))return true;const a=t.closest('[data-cbdel],[data-cgnew],[data-cgdel],[data-cgrem]');if(!a)return false;const ds=a.dataset,cbs=d.combos||(d.combos=[]);
 const [cid,gi,cardId]=(ds.cbdel||ds.cgnew||ds.cgdel||ds.cgrem).split('|'),cb=cbs.find(x=>x.id===cid);if(!cb)return true;
 if(ds.cbdel){const at=cbs.indexOf(cb);d.combos=cbs.filter(x=>x!==cb);toastUndo('Combo « '+(cb.name||'sans nom')+' » supprimé',async()=>{d.combos=d.combos||[];d.combos.splice(Math.min(at,d.combos.length),0,cb);d.updated=Date.now();await saveDecks();render()})}
 else if(ds.cgnew)cb.groups.push({ids:[],min:1});
 else if(ds.cgdel)cb.groups.splice(+gi,1);
 else if(ds.cgrem){const g=cb.groups[+gi];if(g){g.ids=g.ids.filter(x=>x!==+cardId);g.min=Math.min(g.min,Math.max(1,g.ids.length))}}
 d.updated=new Date().toISOString();await saveDecks();render();return true}
async function comboChange(t){if(S.view==='decks'&&t.id==='ptcbend'){const d=getDeck(S.deck),cb=d?.combos?.find(x=>x.id===t.value);if(cb&&PT){if(ceN(cb.end)&&!await ask('Remplacer le terrain final ?','Le terrain final du combo « '+(cb.name||'sans nom')+' » sera remplacé par cette situation.','Remplacer')){t.value='';return true}cb.end=ceFromPT();d.updated=new Date().toISOString();await saveDecks();toast('Terrain final de « '+(cb.name||'sans nom')+' » enregistré')}t.value='';return true}
 if(S.view!=='decks'||S.dtest!=='combo')return false;const d=getDeck(S.deck);if(!d)return false;const ds=t.dataset;
 if(/^calc[NnKm]$/.test(t.id)){const C=S.calc||(S.calc={});C[t.id.slice(4)]=Math.max(t.id==='calcK'?0:1,parseInt(t.value,10)||0);render();return true}
 if(t.id==='calccard'){const id=+t.value;if(id){const C=S.calc||(S.calc={});C.N=d.main.length;C.K=d.main.filter(x=>x===id).length}render();return true}
 if(ds.cpa||ds.cpt||ds.cpadd){const [pid,pi]=(ds.cpa||ds.cpt||ds.cpadd).split('|'),pcb=(d.combos||[]).find(x=>x.id===pid);if(!pcb)return true;const path=pcb.path||(pcb.path=[]);
  if(ds.cpa){if(path[+pi])path[+pi].a=t.value}
  else if(ds.cpt){if(path[+pi])path[+pi].t=t.value.trim()}
  else{const id=+t.value;if(!id)return true;path.push({c:id,a:t.closest('.ctrailw')?.querySelector('[data-cpna]')?.value||''})}
  d.updated=new Date().toISOString();await saveDecks();if(!ds.cpt)render();return true}
 if(ds.ceadd){const id=+t.value,cb=(d.combos||[]).find(x=>x.id===ds.ceadd);if(!id||!cb)return true;const e=cb.end||(cb.end=ceNew()),z=t.closest('.bar')?.querySelector('[data-ceaz]')?.value||ceAuto(byId.get(id));
  if(!cePut(e,z,id)){toast(CE_Z[z]+' : plus de place');t.value='';return true}d.updated=new Date().toISOString();await saveDecks();render();$(`[data-cbname="${CSS.escape(cb.id)}"]`)?.closest('.combo')?.querySelector('.cedit')?.setAttribute('open','');return true}
 const key=ds.cbname||ds.cbsteps||ds.cgmin||ds.cgadd;if(!key)return false;const [cid,gi]=key.split('|'),cb=(d.combos||[]).find(x=>x.id===cid);if(!cb)return true;
 if(ds.cbname!==undefined)cb.name=t.value.trim();
 else if(ds.cbsteps!==undefined)cb.steps=t.value;
 else if(ds.cgmin){cb.groups[+gi].min=+t.value}
 else if(ds.cgadd){const id=+t.value,g=cb.groups[+gi];if(id&&g&&!g.ids.includes(id))g.ids.push(id)}
 d.updated=new Date().toISOString();await saveDecks();if(!ds.cbname&&!ds.cbsteps)render();return true}
// Terrain d'essai : partie solo, sans effets automatiques (bac à sable). Non synchronisé ; une situation par deck peut être sauvegardée sur l'appareil.
let PT=null,ptU=0,PTU=[],PTSAVE,ptDrag=null,ptNoClick=0;
const PH_FR=['Pioche','Préparation','Phase Principale 1','Phase de Combat','Phase Principale 2','Fin'];
const PH_AB=['DP','SP','M1','BP','M2','EP'];
const SLOTS=['mz','emz','st','fz','omz','ost','ofz'];
const MONZ=['mz','emz','omz'];
const PZ={hand:'Main',gy:'Cimetière',ban:'Bannies',extra:'Extra Deck',lib:'Deck',mz:'Zone Monstre',emz:'Zone Monstre Extra',st:'Zone Magie/Piège',fz:'Zone Terrain',omz:'Zone Monstre adverse',ost:'Zone Magie/Piège adverse',ofz:'Zone Terrain adverse',ogy:'Cimetière adverse',oban:'Bannies adverses'};
const ptInst=(id,o={})=>({u:++ptU,id,pos:'atk',fd:false,mat:[],cnt:0,am:0,dm:0,own:0,...o});
function ptNew(d){PT={deck:d.id,lib:shuffleArr(d.main.map(id=>ptInst(id))),extra:d.extra.map(id=>ptInst(id)),hand:[],mz:Array(5).fill(null),emz:[null,null],st:Array(5).fill(null),fz:[null],gy:[],ban:[],omz:Array(5).fill(null),ost:Array(5).fill(null),ofz:[null],ogy:[],oban:[],lp:[8000,8000],turn:1,phase:2,sel:null,open:'',log:[],attach:null};PTU=[];ptDraw(S.htFirst?5:6,true);ptLog('Nouvelle partie : main de '+PT.hand.length+' cartes')}
function ptLog(t){PT.log.unshift('T'+PT.turn+' '+PH_AB[PT.phase]+' · '+t);PT.log.length=Math.min(PT.log.length,60)}
function ptSnap(){PTU.push(JSON.stringify({...PT,sel:null,attach:null}));if(PTU.length>80)PTU.shift()}
function ptUndo(){if(!PTU.length){toast('Rien à annuler');return}const open=PT.open;PT=JSON.parse(PTU.pop());PT.open=open;toast('Action annulée');render()}
function ptDraw(n=1,quiet){let k=0;for(let i=0;i<n&&PT.lib.length;i++){PT.hand.push(PT.lib.pop());k++}if(!quiet)ptLog(k?'Pioche '+k+' carte'+(k>1?'s':''):'Deck vide : pioche impossible');return k}
const ptGet=(z,i)=>PT[z]?.[i]||null;
function ptTake(z,i){if(SLOTS.includes(z)){const x=PT[z][i];PT[z][i]=null;return x}return PT[z].splice(i,1)[0]}
const ptFree=z=>PT[z].findIndex(x=>!x);
const ptCard=x=>x&&!x.tok?byId.get(x.id):null;
const ptName=x=>x?.tok?'Jeton':(ptCard(x)?nameOf(ptCard(x)):'?');
const ptIsMon=x=>x?.tok||isMonster(ptCard(x));
const ptIsExtra=x=>!x?.tok&&isExtra(ptCard(x));
const isSel=(z,i)=>PT.sel&&PT.sel.z===z&&PT.sel.i===i;
function ptStats(x){if(x.tok)return {a:(x.ba||0)+x.am,d:(x.bd||0)+x.dm};const c=ptCard(x);if(!c||!isMonster(c))return null;const link=(c.ft||'').includes('link');return {a:(c.a??0)+x.am,d:link?null:(c.f??0)+x.dm}}
// Range une carte qui quitte le terrain : ses matériels vont au Cimetière de leur propriétaire, un jeton disparaît
function ptLeave(x){for(const m of x.mat||[]){m.pos='atk';m.fd=false;(m.own?PT.ogy:PT.gy).push(m)}x.mat=[];x.cnt=0;x.am=0;x.dm=0;x.pos='atk'}
// Déplace la carte sélectionnée vers une zone ; opt : i (emplacement), pos, fd, verb (texte du journal)
function ptMove(to,opt={}){const s=PT.sel;if(!s)return false;const x=ptGet(s.z,s.i);if(!x)return false;let z=to,i=opt.i;
 if((z==='gy'||z==='ban')&&x.own)z='o'+z;
 if(z==='extra'&&!ptIsExtra(x))z='libtop';
 if(x.own&&['hand','libtop','libbot','extra'].includes(z)){toast('Carte de l\'adversaire : envoyez-la au Cimetière, bannissez-la ou retirez-la');return false}
 if(SLOTS.includes(z)){if(i===undefined)i=ptFree(z);if(i<0){toast(PZ[z]+' pleine');return false}if(PT[z][i]){toast('Cet emplacement est occupé');return false}}
 ptSnap();const from=s.z,onField=SLOTS.includes(from);ptTake(s.z,s.i);
 if(onField&&!SLOTS.includes(z))ptLeave(x);
 if(x.tok&&!SLOTS.includes(z)){ptLog('Jeton retiré du terrain');PT.sel=null;return true}
 if(SLOTS.includes(z)){x.pos=opt.pos||(onField?x.pos:'atk');x.fd=opt.fd??(onField?x.fd:false);if(!MONZ.includes(z))x.pos='atk';PT[z][i]=x}
 else{x.pos='atk';x.fd=!!opt.fd;if(z==='libtop')PT.lib.push(x);else if(z==='libbot')PT.lib.unshift(x);else PT[z].push(x)}
 const nm=(x.fd&&(SLOTS.includes(z)||z.endsWith('ban'))&&from==='hand')?'une carte face verso':ptName(x);
 ptLog((opt.verb||{hand:'Ajoutée à la main',gy:'Envoyée au Cimetière',ogy:'Envoyée au Cimetière adverse',ban:x.fd?'Bannie face verso':'Bannie',oban:'Bannie (adversaire)',libtop:'Remise sur le deck',libbot:'Remise sous le deck',extra:'Remise dans l\'Extra Deck'}[z]||PZ[z])+' : '+nm);PT.sel=null;return true}
function ptAttach(tz,ti){const s=PT.sel,x=s&&ptGet(s.z,s.i),t=ptGet(tz,ti);if(!x||!t||x===t)return false;if(x.tok){toast('Un jeton ne peut pas devenir un matériel');return false}
 ptSnap();ptTake(s.z,s.i);const extra=x.mat||[];ptLeave(x);x.mat=[];x.fd=false;x.pos='atk';t.mat.push(x,...extra);ptLog('Attachée comme matériel à '+ptName(t)+' : '+ptName(x));PT.sel=null;PT.attach=null;return true}
function ptFace(x,sel){const s=sel?' sel':'';if(x.fd)return `<div class="pic back${s}"></div>`;if(x.tok)return `<div class="pic tok${s}"><span class="ph">Jeton</span></div>`;const c=ptCard(x);return c?testPic(c,'',s.trim()):`<div class="pic${s}"><span class="ph">?</span></div>`}
function ptSlot(z,i,cls=''){const x=PT[z][i],sel=isSel(z,i),lab={fz:'Terrain',ofz:'Terrain',st:'M/P',ost:'M/P',emz:'Extra'}[z]||'';
 if(!x)return `<div class="slot ${cls}${PT.sel?' can':''}" data-drop="${z}" data-pz="${z}" data-pi="${i}" role="button" tabindex="0" aria-label="${PZ[z]} vide"><span>${lab}</span></div>`;
 const st=!x.fd&&MONZ.includes(z)?ptStats(x):null,tgt=PT.attach&&MONZ.includes(z)&&!sel;
 return `<div class="slot ${cls}${x.pos==='def'?' def':''}${tgt?' target':''}" data-drop="${z}" data-pz="${z}" data-pi="${i}" data-card="1" role="button" tabindex="0" aria-label="${esc(x.fd?'Carte face verso':ptName(x))}${x.pos==='def'?' en défense':''}">${ptFace(x,sel)}${x.mat.length?`<span class="mat" title="${x.mat.length} matériel${x.mat.length>1?'s':''}">${x.mat.length}</span>`:''}${x.cnt?`<span class="cnt" title="Compteurs">● ${x.cnt}</span>`:''}${st?`<span class="atk${x.am||x.dm?' mod':''}">${st.a}${st.d!=null?' / '+st.d:''}</span>`:''}</div>`}
function ptPile(z,label){const a=PT[z],top=a[a.length-1],hidden=z==='lib'||z==='extra'||(top&&top.fd);return `<div class="slot pile${PT.open===z?' open':''}" data-pile="${z}" data-drop="${z}" role="button" tabindex="0" aria-label="${label} : ${a.length} carte${a.length>1?'s':''}">${top?(hidden?'<div class="pic back"></div>':ptFace(top)):''}<span class="plab">${label}</span><span class="n">${a.length}</span></div>`}
function ptInfo(x){if(!x)return '<p class="small muted">Touchez une carte pour voir son texte et ce que vous pouvez en faire. Avec une souris : glissez les cartes, clic droit pour les actions, Ctrl+Z pour annuler.</p>';
 const c=ptCard(x),st=ptStats(x);
 return `<h3 style="margin:0 0 4px">${esc(ptName(x))}</h3>${c?`<span class="dtype" style="--fc:${frameColor(c)}">${esc(typeLine(c))}</span>`:'<span class="dtype">Jeton</span>'}
 <div class="kv small">${c&&c.l!=null&&isMonster(c)?`<span>${(c.ft||'').includes('link')?'Lien':(c.ft||'').includes('xyz')?'Rang':'Niveau'} <b>${c.l}</b></span>`:''}${st?`<span>ATK <b>${st.a}</b>${x.am?` <span class="muted">(${x.am>0?'+':''}${x.am})</span>`:''}</span>${st.d!=null?`<span>DEF <b>${st.d}</b>${x.dm?` <span class="muted">(${x.dm>0?'+':''}${x.dm})</span>`:''}</span>`:''}`:''}${x.cnt?`<span>Compteurs <b>${x.cnt}</b></span>`:''}${x.own?'<span>Carte adverse</span>':''}</div>
 ${x.mat.length?`<p class="small" style="margin:6px 0"><b>Matériels :</b> ${x.mat.map(m=>esc(ptName(m))).join(', ')}</p>`:''}
 ${c?`<p class="small ptext">${esc((settings.lang==='fr'&&c.df?c.df:c.d)||'')}</p>`:''}`}
function ptActions(){const s=PT.sel;if(!s)return '';const x=ptGet(s.z,s.i);if(!x){PT.sel=null;return ''}
 const z=s.z,onField=SLOTS.includes(z),mon=ptIsMon(x),ex=ptIsExtra(x),mine=!x.own,b=(a,l,main)=>`<button class="btn sm${main?' main':''}" data-pa="${a}">${l}</button>`,out=[];
 if(PT.attach){return `<div class="ptbar" role="toolbar" aria-label="Attacher"><span class="small"><b>${esc(ptName(x))}</b> : touchez le monstre auquel l'attacher comme matériel.</span><div class="bar" style="margin:0">${b('unsel','Annuler')}</div></div>`}
 if(z!=='lib'&&z!=='extra'&&!x.tok){
  if(onField&&x.fd&&!mon)out.push(b('flipact','Activer',1)); // magie/piège posée
  else out.push(b('effect','Activer l\'effet',onField||z.endsWith('gy')||z.endsWith('ban')));
 }
 if(!onField){
  if(mon){out.push(b('summon',ex?'Invocation Spéciale':(z==='hand'?'Invocation Normale':'Invocation Spéciale'),1));if(!ex)out.push(b('setmon','Poser'));out.push(b('summondef','En défense'))}
  else{const c=ptCard(x);out.push(b('activate',isFieldSpell(c)?'Activer (Terrain)':'Activer',1),b('set','Poser'))}
  if(z==='hand')out.push(b('reveal','Révéler'));
 }else{
  if(mon&&MONZ.includes(z))out.push(b('pos',x.pos==='atk'?'Défense':'Attaque'));
  out.push(b('flip',x.fd?'Face recto':'Face verso'));
  if(mon&&MONZ.includes(z)&&!x.fd)out.push(b('atk+','ATK +'),b('atk-','ATK −'),b('def+','DEF +'),b('def-','DEF −'));
  out.push(b('cnt+','Compteur +'));if(x.cnt)out.push(b('cnt-','Compteur −'));
  if(x.mat.length)out.push(b('detach','Détacher un matériel'));
  out.push(b('side',z[0]==='o'?'Vers mon terrain':'Vers l\'adversaire'));
 }
 if(!x.tok){if(z!=='hand'&&mine)out.push(b('hand','Main'));if(!z.endsWith('gy'))out.push(b('gy','Cimetière'));if(!z.endsWith('ban')||x.fd)out.push(b('ban','Bannir'));if(!x.fd||!z.endsWith('ban'))out.push(b('banfd','Bannir face verso'));
  if(mine){if(ex){if(z!=='extra')out.push(b('extra','Extra Deck'))}else{out.push(b('libtop','Dessus du deck'),b('libbot','Dessous du deck'))}}
  if(z!=='lib'&&z!=='extra')out.push(b('attach','Attacher comme matériel'))}
 if(x.tok||x.own)out.push(b('remove','Retirer de la partie'));
 if(!x.tok)out.push(b('view','Fiche'));out.push(b('unsel','Fermer'));
 return `<div class="ptbar" role="toolbar" aria-label="Actions sur la carte"><div class="ptbh"><span class="small"><b>${esc(x.fd&&z==='hand'?ptName(x):(x.fd&&!mine?'Carte face verso':ptName(x)))}</b> <span class="muted">· ${PZ[z]}</span></span>${onField&&mon&&MONZ.includes(z)?`<label class="small muted">Montant <input id="statamt" type="number" inputmode="numeric" step="100" value="${S.statamt||500}"></label>`:''}</div><div class="bar" style="margin:0">${out.join('')}</div><details class="ptxt"><summary class="small">Texte de la carte</summary>${ptInfo(x)}</details></div>`}
function ptList(){const z=PT.open;if(!z)return '';const list=PT[z],q=norm(S.ptlq||''),rev=z==='lib';
 let items=list.map((x,i)=>({x,i}));if(rev)items.reverse();if(q.length>=2)items=items.filter(({x})=>norm(ptName(x)).includes(q));
 return `<section class="dsec ptlist"><h2>${PZ[z]} <span class="muted" style="font-size:20px">${list.length}</span> <button class="btn sm" data-pile="${z}" style="float:right">Fermer</button></h2>
 ${z==='lib'?'<p class="small muted">Du dessus vers le dessous. Ne regardez votre deck que si un effet vous le permet ; il est mélangé quand vous le fermez si vous l\'avez fouillé.</p>':''}
 ${list.length>6?`<input type="search" id="ptlq" placeholder="Chercher une carte" value="${esc(S.ptlq||'')}" autocomplete="off" style="width:100%;margin-bottom:8px">`:''}
 ${items.length?`<div class="hand" data-drop="${z}">${items.map(({x,i})=>`<div class="hc" data-pz="${z}" data-pi="${i}" data-card="1" role="button" tabindex="0" aria-label="${esc(ptName(x))}">${ptFace({...x,fd:false},isSel(z,i))}</div>`).join('')}</div>`:'<p class="muted">Vide.</p>'}</section>`}
function ptAddSearch(){const q=norm(S.ptq||'');if(q.length<2)return '';const res=cards.filter(c=>c.k.includes(q)&&c.ft!=='skill').sort((a,b)=>(norm(nameOf(a)).startsWith(q)?0:1)-(norm(nameOf(b)).startsWith(q)?0:1)||nameOf(a).localeCompare(nameOf(b),'fr')).slice(0,8);
 return res.length?`<div class="ptadd">${res.map(c=>`<div class="dr"><div class="thumb"><img data-k="s${c.im[0]||c.id}" alt=""></div><div><b class="small">${esc(nameOf(c))}</b><div class="small muted">${esc(typeLine(c))}</div></div><div class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn sm" data-padd="${c.id}|o">Adversaire</button><button class="btn sm" data-padd="${c.id}|h">Ma main</button></div></div>`).join('')}</div>`:'<p class="small muted">Aucune carte trouvée.</p>'}
function viewPlayTest(d){if(!PT||PT.deck!==d.id)ptNew(d);if(PTSAVE===undefined){PTSAVE=null;dget('kv','ptsaves').then(v=>{PTSAVE=v||{};if(S.dtest==='play')render()}).catch(()=>{PTSAVE={}})}
 const E='<div class="cell"></div>',opp=S.ptOpp||[...PT.omz,...PT.ost,...PT.ofz].some(Boolean)||PT.ogy.length||PT.oban.length,sv=PTSAVE&&PTSAVE[d.id];
 const selX=PT.sel?ptGet(PT.sel.z,PT.sel.i):null;
 return `<div class="ptop">
  <div class="lpbox"><div><span class="small muted">Vous</span><b class="num">${PT.lp[0]}</b></div><div><span class="small muted">Adversaire</span><b class="num">${PT.lp[1]}</b></div>
   <input id="lpamt" type="number" inputmode="numeric" min="0" step="100" value="${S.lpamt||1000}" aria-label="Montant de PV"><div class="bar" style="margin:0"><button class="btn sm" data-lp="0|-1">− Vous</button><button class="btn sm" data-lp="0|1">+ Vous</button><button class="btn sm" data-lp="1|-1">− Adv.</button><button class="btn sm" data-lp="1|1">+ Adv.</button></div></div>
  <div class="bar" style="margin:0"><button class="btn sm" id="ptundo"${PTU.length?'':' disabled'} title="Ctrl+Z">↶ Annuler</button><button class="btn sm" id="ptsave">Sauvegarder la situation</button>${d.combos?.length?`<select id="ptcbend" aria-label="Enregistrer comme terrain final d'un combo"><option value="">Enregistrer comme fin de combo…</option>${d.combos.map(cb=>`<option value="${esc(cb.id)}">${esc(cb.name||'Combo sans nom')}</option>`).join('')}</select>`:''}${sv?`<button class="btn sm" id="ptload" title="Sauvegardée le ${new Date(sv.t).toLocaleString('fr-FR')}">Reprendre la situation</button>`:''}<button class="btn sm danger" id="ptnew">Nouvelle partie</button></div></div>
 <div class="phases" role="group" aria-label="Phase"><span class="chip">Tour ${PT.turn}</span>${PH_FR.map((p,i)=>`<button type="button" data-ph="${i}" aria-pressed="${PT.phase===i}" title="${p}"><b>${PH_AB[i]}</b><span>${p}</span></button>`).join('')}<button class="btn sm main" id="ptnext">Tour suivant</button></div>
 ${PT.chain?.length?`<div class="ptchain" role="status"><b>Chaîne</b><ol>${PT.chain.map((n,i)=>`<li><span class="num">${i+1}</span>${esc(n)}</li>`).join('')}</ol><button class="btn sm main" id="ptchainok">Résoudre</button></div>`:''}
 <div class="ptwrap"><div>
 <div class="board${opp?' wopp':''}">
  ${opp?`${E}${[4,3,2,1,0].map(i=>ptSlot('ost',i,'opp')).join('')}${ptPile('oban','Bannies adv.')}
  ${ptSlot('ofz',0,'opp')}${[4,3,2,1,0].map(i=>ptSlot('omz',i,'opp')).join('')}${ptPile('ogy','Cimetière adv.')}
  <div class="oppline">Adversaire ▲ · Vous ▼</div>`:''}
  ${E}${E}${ptSlot('emz',0,'ez')}${E}${ptSlot('emz',1,'ez')}${E}${ptPile('ban','Bannies')}
  ${ptSlot('fz',0)}${[0,1,2,3,4].map(i=>ptSlot('mz',i)).join('')}${ptPile('gy','Cimetière')}
  ${ptPile('extra','Extra')}${[0,1,2,3,4].map(i=>ptSlot('st',i)).join('')}${ptPile('lib','Deck')}
 </div>
 <div class="bar pttools"><button class="btn sm" id="ptdraw"${PT.lib.length?'':' disabled'}>Piocher</button><button class="btn sm" id="ptmill"${PT.lib.length?'':' disabled'}>Défausser du deck</button><button class="btn sm" id="ptsearch">Chercher dans le deck</button><button class="btn sm" id="ptshuffle">Mélanger le deck</button><button class="btn sm" id="pthshuffle">Mélanger la main</button><button class="btn sm" data-tok="0">Jeton</button><button class="btn sm" data-tok="1">Jeton adverse</button><button class="btn sm" id="ptopp" aria-pressed="${!!opp}">${opp?'Masquer':'Afficher'} l'adversaire</button><button class="btn sm" id="ptcoin">Pile ou face</button><button class="btn sm" id="ptdice">Dé</button></div>
 ${ptList()}
 <section class="dsec"><h2>Main <span class="muted" style="font-size:20px">${PT.hand.length}</span></h2><div class="hand handzone" data-drop="hand">${PT.hand.length?PT.hand.map((x,i)=>`<div class="hc" data-pz="hand" data-pi="${i}" data-card="1" role="button" tabindex="0" aria-label="${esc(ptName(x))}">${ptFace({...x,fd:false},isSel('hand',i))}</div>`).join(''):'<p class="muted">Main vide.</p>'}</div></section>
 <section class="dsec"><h2>Ajouter une carte</h2><p class="small muted">Pour recréer le terrain de l'adversaire, ou une carte que vous obtenez par un effet.</p><input type="search" id="ptq" placeholder="Nom de carte (FR ou EN)" value="${esc(S.ptq||'')}" autocomplete="off" style="width:100%">${ptAddSearch()}</section>
 </div><aside class="ptinfo">${ptInfo(selX)}<h3 style="margin:14px 0 4px">Journal</h3><ol class="ptlog small">${PT.log.slice(0,25).map(t=>`<li>${esc(t)}</li>`).join('')}</ol></aside></div>
 ${ptActions()}`}
function viewDeckTest(d){return `<div class="bar" style="margin:0 0 8px"><button class="btn sm" id="dtestback">← ${esc(d.name)}</button><div class="periods" role="group" aria-label="Test du deck" style="margin:0"><button type="button" id="dtesthand" aria-pressed="${S.dtest==='hand'}">Main de départ</button><button type="button" id="dtestplay" aria-pressed="${S.dtest==='play'}">Terrain d'essai</button><button type="button" id="dtestcombo" aria-pressed="${S.dtest==='combo'}">Combos</button><button type="button" id="dtestguide" aria-pressed="${S.dtest==='guide'}">Guide</button><button type="button" id="dtestres" aria-pressed="${S.dtest==='res'}">Résultats</button></div></div>
 ${S.dtest==='res'?viewResults(d):S.dtest==='guide'?viewGuide(d):d.main.length?(S.dtest==='hand'?viewHandTest(d):S.dtest==='combo'?viewComboTest(d):viewPlayTest(d)):'<div class="empty">Ajoutez des cartes au Main Deck pour le tester.</div>'}`}
function ptSelectEl(el){const z=el.dataset.pz,i=+el.dataset.pi;PT.sel=isSel(z,i)?null:{z,i};PT.attach=null;render();if(PT.sel&&!matchMedia('(min-width:1001px)').matches)setTimeout(()=>$('.ptbar')?.scrollIntoView({behavior:'smooth',block:'nearest'}),30)}
// Dépose la carte sélectionnée sur une zone (glisser-déposer ou toucher un emplacement libre)
function ptDropOn(el){const z=el.dataset.drop||el.dataset.pz,i=el.dataset.pi!==undefined?+el.dataset.pi:undefined,s=PT.sel;if(!s||!z)return false;const x=ptGet(s.z,s.i);if(!x)return false;
 if(z===s.z&&(i===s.i||!SLOTS.includes(z)))return false;
 if(SLOTS.includes(z)){const t=PT[z][i];if(t){if(MONZ.includes(z))return ptAttach(z,i);toast('Cet emplacement est occupé');return false}
  const fromField=SLOTS.includes(s.z),mz=MONZ.includes(z);return ptMove(z,{i,pos:fromField?x.pos:'atk',fd:fromField?x.fd:false,verb:fromField?'Déplacée':mz?(s.z==='hand'&&!ptIsExtra(x)?'Invocation':'Invocation Spéciale'):'Activation'})}
 if(z==='lib')return ptMove('libtop');
 if(z==='hand'&&s.z==='hand')return false;
 return ptMove(z)}
async function testAct(t){const d=getDeck(S.deck);if(!d||S.view!=='decks'||!S.dtest)return false;if(S.dtest==='res'&&await resAct(t,d))return true;
 const hf=t.closest('[data-htfirst]');if(hf){S.htFirst=hf.dataset.htfirst==='1';htDeal(d);render();return true}
 if(S.dtest==='combo')return comboAct(t,d);
 if(S.dtest!=='play'||!PT)return false;
 if(Date.now()-ptNoClick<450)return true;
 const lp=t.closest('[data-lp]');if(lp){const [p,sg]=lp.dataset.lp.split('|').map(Number),v=Math.abs(parseInt($('#lpamt')?.value,10)||0);if(!v)return true;S.lpamt=v;ptSnap();PT.lp[p]=Math.max(0,PT.lp[p]+sg*v);ptLog((p?'Adversaire':'Vous')+' '+(sg<0?'perd ':'gagne ')+v+' PV ('+PT.lp[p]+')');render();if(!PT.lp[p])toast((p?'L\'adversaire tombe':'Vous tombez')+' à 0 PV');return true}
 const ph=t.closest('[data-ph]');if(ph){ptSnap();PT.phase=+ph.dataset.ph;PT.chain=[];ptLog(PH_FR[PT.phase]);render();return true}
 if(t.closest('#ptchainok')){ptSnap();const n=(PT.chain||[]).length;PT.chain=[];ptLog('Chaîne résolue ('+n+' maillon'+(n>1?'s':'')+', du dernier au premier)');render();return true}
 const tk=t.closest('[data-tok]');if(tk){const o=+tk.dataset.tok,z=o?'omz':'mz',i=ptFree(z);if(i<0){toast(PZ[z]+' pleine');return true}ptSnap();PT[z][i]=ptInst(0,{tok:true,own:o,pos:'def'});if(o)S.ptOpp=true;ptLog('Jeton'+(o?' adverse':'')+' en défense');render();return true}
 const ad=t.closest('[data-padd]');if(ad){const [id,w]=ad.dataset.padd.split('|'),c=byId.get(+id);if(!c)return true;
  if(w==='h'){ptSnap();PT.hand.push(ptInst(c.id));ptLog('Ajoutée à la main : '+nameOf(c));toast('Ajoutée à votre main')}
  else{const z=isMonster(c)?'omz':isFieldSpell(c)?'ofz':'ost',i=ptFree(z);if(i<0){toast(PZ[z]+' pleine');return true}ptSnap();PT[z][i]=ptInst(c.id,{own:1});S.ptOpp=true;ptLog('Carte adverse : '+nameOf(c));toast('Placée chez l\'adversaire')}
  render();return true}
 const pile=t.closest('[data-pile]');if(pile){const z=pile.dataset.pile;
  if(PT.sel&&!t.closest('.ptlist')&&!(PT.sel.z===z)){if(ptDropOn(pile))render();return true}
  if(PT.open==='lib'&&PT.searched){shuffleArr(PT.lib);PT.searched=false;ptLog('Deck mélangé après la recherche')}
  PT.open=PT.open===z?'':z;S.ptlq='';PT.sel=null;if(PT.open==='lib')PT.searched=true;render();if(PT.open)setTimeout(()=>$('.ptlist')?.scrollIntoView({behavior:'smooth',block:'nearest'}),30);return true}
 const pa=t.closest('[data-pa]');if(pa){const a=pa.dataset.pa,s=PT.sel;if(!s)return true;const x=ptGet(s.z,s.i);if(!x)return true;const c=ptCard(x);
  const amt=()=>{const v=Math.abs(parseInt($('#statamt')?.value,10)||0);S.statamt=v||500;return v};
  if(a==='unsel'){PT.sel=null;PT.attach=null}
  else if(a==='view'){if(c)openCard(c.id);return true}
  else if(a==='summon'){const ez=ptIsExtra(x)&&ptFree('emz')>=0;ptMove(ez?'emz':'mz',{pos:'atk',fd:false,verb:s.z==='hand'?'Invocation Normale':'Invocation Spéciale'})}
  else if(a==='summondef')ptMove(ptIsExtra(x)&&ptFree('emz')>=0?'emz':'mz',{pos:'def',fd:false,verb:'Invocation Spéciale en défense'});
  else if(a==='setmon')ptMove('mz',{pos:'def',fd:true,verb:'Pose'});
  else if(a==='set')ptMove(isFieldSpell(c)?'fz':'st',{fd:true,verb:'Pose'});
  else if(a==='activate'){ptMove(isFieldSpell(c)?'fz':'st',{fd:false,verb:'Activation'});(PT.chain||(PT.chain=[])).push(ptName(x))}
  else if(a==='reveal'){ptLog('Révèle '+ptName(x));toast('Révélée : '+ptName(x))}
  else if(a==='effect'||a==='flipact'){ptSnap();if(a==='flipact')x.fd=false;const ch=PT.chain||(PT.chain=[]);ch.push(ptName(x));
   ptLog((ch.length>1?'Maillon '+ch.length+' : ':'')+(a==='flipact'?'Activation : ':'Effet activé : ')+ptName(x)+(s.z==='hand'?' (depuis la main)':s.z.endsWith('gy')?' (depuis le cimetière)':s.z.endsWith('ban')?' (bannie)':''));
   render();const el=document.querySelector(`[data-pz="${s.z}"][data-pi="${s.i}"]`);if(el){el.classList.remove('fxflash');void el.offsetWidth;el.classList.add('fxflash')}return true}
  else if(a==='pos'){ptSnap();x.pos=x.pos==='atk'?'def':'atk';ptLog(ptName(x)+' en '+(x.pos==='atk'?'attaque':'défense'))}
  else if(a==='flip'){ptSnap();x.fd=!x.fd;ptLog(x.fd?'Retournée face verso : '+ptName(x):'Retournée face recto : '+ptName(x))}
  else if(/^(atk|def)[+-]$/.test(a)){const v=amt();if(!v)return true;ptSnap();const k=a[0]==='a'?'am':'dm',sg=a.endsWith('+')?1:-1;x[k]+=sg*v;const st=ptStats(x);ptLog(ptName(x)+' : '+(k==='am'?'ATK ':'DEF ')+(sg>0?'+':'−')+v+' ('+(k==='am'?st.a:st.d)+')')}
  else if(a==='cnt+'||a==='cnt-'){ptSnap();x.cnt=Math.max(0,x.cnt+(a==='cnt+'?1:-1));ptLog(ptName(x)+' : '+x.cnt+' compteur'+(x.cnt>1?'s':''))}
  else if(a==='detach'){ptSnap();const m=x.mat.shift();(m.own?PT.ogy:PT.gy).push(m);ptLog('Matériel détaché de '+ptName(x)+' : '+ptName(m))}
  else if(a==='side'){const to=s.z[0]==='o'?s.z.slice(1):'o'+(s.z==='emz'?'mz':s.z);const i=ptFree(to);if(i<0){toast(PZ[to]+' pleine');return true}ptSnap();ptTake(s.z,s.i);PT[to][i]=x;if(to[0]==='o')S.ptOpp=true;ptLog(ptName(x)+' passe '+(to[0]==='o'?'chez l\'adversaire':'de votre côté'));PT.sel=null}
  else if(a==='attach'){PT.attach=true;render();toast('Touchez le monstre auquel attacher la carte');return true}
  else if(a==='remove'){ptSnap();const onF=SLOTS.includes(s.z);ptTake(s.z,s.i);if(onF)ptLeave(x);ptLog('Retirée de la partie : '+ptName(x));PT.sel=null}
  else if(a==='banfd')ptMove('ban',{fd:true});
  else ptMove(a);
  render();return true}
 const pz=t.closest('[data-pz]');if(pz){const z=pz.dataset.pz,i=+pz.dataset.pi,x=ptGet(z,i);
  if(PT.attach&&PT.sel&&x&&MONZ.includes(z)&&!isSel(z,i)){ptAttach(z,i);render();return true}
  if(x){ptSelectEl(pz);return true}
  if(PT.sel){if(ptDropOn(pz))render();return true}
  return true}
 const hz=t.closest('[data-drop="hand"]');if(hz&&PT.sel&&PT.sel.z!=='hand'){if(ptDropOn(hz))render();return true}
 return false}
async function testBtn(id,d){
 if(id==='dtesthand'||id==='dtestplay'||id==='dtestcombo'||id==='dtestguide'||id==='dtestres'){S.dtest=id.slice(5);render();scrollTo(0,0);return true}
 if(id==='cbnew'){(d.combos||(d.combos=[])).push({id:uid(),name:'',steps:'',groups:[{ids:[],min:1}]});d.updated=new Date().toISOString();await saveDecks();render();const i=[...document.querySelectorAll('[data-cbname]')].pop();if(i)i.focus();return true}
 if(id==='cbparse'){S.cbText=$('#cbtext')?.value||'';S.cbPrev=parseComboText(S.cbText,d);if(!S.cbText.trim())S.cbPrev=null;render();$('.cbimp')?.scrollIntoView({block:'nearest'});return true}
 if(id==='cbcancel'){S.cbPrev=null;S.cbText='';render();return true}
 if(id==='cbmake'&&S.cbPrev?.d===d.id){const p=S.cbPrev,first=p.path.find(x=>d.main.includes(x.c));
  (d.combos||(d.combos=[])).push({id:uid(),name:'Combo : '+nameOf(byId.get(p.path[0].c)),steps:p.src.trim(),groups:[{ids:first?[first.c]:[],min:1}],path:p.path.map(({c,a,t})=>({c,a,t}))});
  d.updated=new Date().toISOString();await saveDecks();S.cbPrev=null;S.cbText='';toast('Combo enregistré : chances calculées sur la 1re carte du Main Deck, ajoutez des conditions si besoin');render();return true}
 if(id==='dtestback'){S.dtest=null;render();scrollTo(0,0);return true}
 if(id==='htnew'){htDeal(d);render();return true}
 if(id==='htdraw'){if(HT?.lib.length)HT.hand.push(HT.lib.shift());render();return true}
 if(!PT||S.dtest!=='play')return false;
 const go=(f,msg)=>{ptSnap();f();if(msg)ptLog(msg);render();return true};
 if(id==='ptnew'){if(await ask('Nouvelle partie ?','Le terrain est remis à zéro et le deck mélangé.','Nouvelle partie')){ptNew(d);render()}return true}
 if(id==='ptundo'){ptUndo();return true}
 if(id==='ptdraw')return go(()=>ptDraw(1));
 if(id==='ptmill'){if(!PT.lib.length)return true;return go(()=>{const x=PT.lib.pop();PT.gy.push(x);ptLog('Défaussée du deck : '+ptName(x))})}
 if(id==='ptsearch'){PT.open='lib';PT.searched=true;PT.sel=null;S.ptlq='';render();setTimeout(()=>{$('.ptlist')?.scrollIntoView({behavior:'smooth',block:'nearest'});$('#ptlq')?.focus()},30);return true}
 if(id==='ptnext')return go(()=>{PT.turn++;PT.phase=0;PT.sel=null;PT.chain=[];ptLog('Début du tour');ptDraw(1)});
 if(id==='ptshuffle'){toast('Deck mélangé');return go(()=>shuffleArr(PT.lib),'Deck mélangé')}
 if(id==='pthshuffle')return go(()=>shuffleArr(PT.hand),'Main mélangée');
 if(id==='ptopp'){const has=[...PT.omz,...PT.ost,...PT.ofz].some(Boolean)||PT.ogy.length>0||PT.oban.length>0;if(has){toast('Retirez d\'abord les cartes adverses pour masquer son côté');return true}S.ptOpp=!S.ptOpp;render();return true}
 if(id==='ptcoin'){const r=Math.random()<.5?'Pile':'Face';toast(r);return go(()=>{},'Pile ou face : '+r)}
 if(id==='ptdice'){const r=1+Math.floor(Math.random()*6);toast('Dé : '+r);return go(()=>{},'Dé : '+r)}
 if(id==='ptsave'){PTSAVE=PTSAVE||{};PTSAVE[d.id]={t:Date.now(),s:JSON.stringify({...PT,sel:null,attach:null,open:''})};await dput('kv','ptsaves',PTSAVE);toast('Situation sauvegardée sur cet appareil');render();return true}
 if(id==='ptload'){const sv=PTSAVE?.[d.id];if(!sv)return true;if(!await ask('Reprendre la situation ?','La partie en cours sera remplacée par celle sauvegardée le '+new Date(sv.t).toLocaleString('fr-FR')+'.','Reprendre'))return true;ptSnap();PT=JSON.parse(sv.s);ptU=Math.max(ptU,...['lib','extra','hand','gy','ban','ogy','oban',...SLOTS].flatMap(z=>(PT[z]||[]).filter(Boolean).map(x=>x.u)));toast('Situation reprise');render();return true}
 return false}
// Comparer un deck aux decks du top de son archétype (déduit des cartes, modifiable) : cœur qui manque, cartes peu jouées
function deckVsMeta(d){if(!metaData||!allIds(d).length)return '';
 const y=ymd(new Date(Date.now()-365*864e5)),year=metaData.decks.filter(x=>x.d>=y),st=YGO.metaStats(year);if(!st.length)return '';
 const guess=YGO.deckArchetype(d.main,d.extra,id=>cardOf(id)?.ar,''),a=S.dcmpA&&st.some(x=>x.a===S.dcmpA)?S.dcmpA:st.some(x=>x.a===guess)?guess:'';
 const head=`<section class="dsec" id="dcmp"><h2>Comparer aux decks du top</h2>`;
 if(!S.dcmp)return head+`<p class="small muted" style="margin:0 0 8px">Cartes jouées par la plupart des decks du top${a?' '+esc(a):' du même archétype'} qui manquent au vôtre, et vos cartes que presque personne ne joue.</p><button class="btn" id="dcmpgo">Comparer${a?' à '+esc(a):''}</button></section>`;
 const sel=`<div class="bar"><select id="dcmpa" aria-label="Archétype comparé"><option value="">Choisir un archétype…</option>${st.map(x=>opt(x.a,x.a+' · '+x.n+' liste'+(x.n>1?'s':''),a)).join('')}</select><button class="btn sm" id="dcmpgo">Fermer</button></div>`;
 if(!a)return head+sel+`<p class="small muted">${guess?'Aucun deck du top « '+esc(guess)+' » sur 12 mois. ':''}Choisissez l'archétype à comparer.</p></section>`;
 let ds=year.filter(x=>x.a===a),per='12 derniers mois';const d90=ymd(new Date(Date.now()-90*864e5)),rec=ds.filter(x=>x.d>=d90);if(rec.length>=5){ds=rec;per='3 derniers mois'}
 const u=YGO.cardUsage(ds,canonId),top=[...u.m,...u.e],byU=new Map(top.map(x=>[x.id,x]));
 const mine=new Map();for(const id of d.main.concat(d.extra))mine.set(id,(mine.get(id)||0)+1);
 let w=0,got=0;for(const x of top){const n=Math.max(1,Math.round(x.avg));w+=x.pct*n;got+=x.pct*Math.min(n,mine.get(x.id)||0)}const sim=w?Math.round(got/w*100):0;
 const missing=top.filter(x=>x.pct>=.5&&(mine.get(x.id)||0)<Math.round(x.avg));
 const rare=[...mine.keys()].map(id=>byU.get(id)||{id,decks:0,copies:0,dist:[0,0,0,0],pct:0,avg:0}).filter(x=>x.pct<.15).sort((p,q)=>p.pct-q.pct);
 const last=x=>{const n=mine.get(x.id)||0;return `<span class="num">${n}</span> <button class="btn sm" data-dadd="${x.id}" data-sec="auto" aria-label="Ajouter au deck">+</button>`};
 return head+sel+`<p style="margin:4px 0 8px"><span class="chip gold">${sim} % de ressemblance</span> <span class="small muted">avec ${ds.length} liste${ds.length>1?'s':''} ${esc(a)} du top (${per}), pondéré par la part des listes qui jouent chaque carte (Main et Extra).</span></p>
 <h3 style="margin:14px 0 4px">Jouées par la plupart des listes, absentes ou en moins chez vous · ${missing.length}</h3>${missing.length?usageTable(usageRows(missing,last),'','Votre deck'):'<p class="small muted">Rien : votre deck contient tout le cœur du top.</p>'}
 <h3 style="margin:14px 0 4px">Vos cartes rarement jouées au top (moins de 15 % des listes) · ${rare.length}</h3>${rare.length?usageTable(usageRows(rare,x=>`<span class="num">${mine.get(x.id)}</span>`),'','Votre deck'):'<p class="small muted">Aucune.</p>'}
 <p class="small muted">Le Side n'est pas comparé. « + » ajoute un exemplaire au Main ou à l'Extra.</p></section>`}

/* ---------- Guide du deck : combos déduits, explications et vidéos ---------- */
// Combos : uniquement des combos publiés et vérifiés par des joueurs (vidéos, guides). Il n'existe pas de base de combos
// lisible par l'appli : les combos ne sont pas déduits du texte des cartes (essayé, pas fiable : coûts, conditions, une fois par tour).
const ytSearch=(q,lab)=>`<a class="btn sm" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener" style="text-decoration:none">${lab} ↗</a>`;
const webSearch=(q,lab)=>`<a class="btn sm" href="https://www.google.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener" style="text-decoration:none">${lab} ↗</a>`;
function viewGuide(d){
 const guess=YGO.deckArchetype(d.main,d.extra,id=>cardOf(id)?.ar,''),all=[...archMap().keys()].sort((p,q)=>p.localeCompare(q));
 const a=S.gArch&&archMap().has(S.gArch)?S.gArch:guess&&archMap().has(guess)?guess:'';
 const com=a?comCache.get(a):null;if(a&&!com)comDecks(a).then(()=>{if(S.dtest==='guide'&&S.deck===d.id)render()});
 const vids=(com?.decks||[]).filter(x=>x.yt),texts=(com?.decks||[]).filter(x=>x.x&&x.x.length>=80);
 const q=a||d.name;
 return `<div class="panel"><div class="bar" style="margin:0"><label class="small">Archétype du deck <select id="garch"><option value="">—</option>${all.map(x=>opt(x,x,a)).join('')}</select></label>${guess&&a!==guess?`<span class="small muted">déduit des cartes : ${esc(guess)}</span>`:''}</div></div>
 <h2 style="font-size:26px;margin:18px 0 6px">Combos publiés</h2>
 <p class="small muted" style="margin:0 0 8px">Combos montrés et testés par des joueurs, sur YouTube et dans les guides en ligne. L'appli n'invente pas de combo : une fois un combo vérifié, recopiez-le dans l'onglet Combos et probabilités pour calculer ses chances de l'avoir en main.</p>
 <div class="bar">${ytSearch(q+' combo','Combos en vidéo')}${ytSearch(q+' combo fr','Combos en français')}${ytSearch(q+' 1 card combo','Combos à 1 carte')}${webSearch(q+' combo guide site:ygoprodeck.com','Guides YGOPRODeck')}${webSearch('"'+q+'" combo guide','Guides de combos (web)')}</div>
 <h2 style="font-size:26px;margin:18px 0 6px">Vidéos YouTube</h2>
 <div class="bar">${ytSearch(q+' deck gameplay','Gameplay')}${ytSearch(q+' deck guide how to play','Explication')}${ytSearch(q+' deck profile','Deck profile')}${ytSearch(q+' deck explication fr','Explication en français')}</div>
 <p class="small muted" style="margin:4px 0 10px">Les boutons ouvrent une recherche YouTube ou Google pour cet archétype.</p>
 ${vids.length?`<div class="vgrid">${vids.map(x=>`<figure class="vid"><div class="vbox"><iframe src="https://www.youtube-nocookie.com/embed/${esc(x.yt)}" title="${esc(x.n)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><figcaption class="small">${esc(x.n)} <span class="muted">· vidéo jointe au deck sur YGOPRODeck</span> · <a href="https://www.youtube.com/watch?v=${esc(x.yt)}" target="_blank" rel="noopener">Ouvrir sur YouTube ↗</a></figcaption></figure>`).join('')}</div>`:a?`<p class="small muted">${com?'Aucune vidéo jointe aux decks publiés de cet archétype.':'Recherche des vidéos jointes aux decks publiés…'}</p>`:''}
 <h2 style="font-size:26px;margin:18px 0 6px">Explications des joueurs</h2>
 ${texts.length?`<p class="small muted" style="margin:0 0 8px">Descriptions des decks ${esc(a)} les plus vus sur YGOPRODeck (en anglais le plus souvent) : plan de jeu, choix des cartes.</p>${texts.map(x=>`<details class="panel" style="margin-bottom:8px"><summary><b>${esc(x.n)}</b> <span class="small muted">· ${esc(x.f)} · ${x.v.toLocaleString('fr-FR')} vues${x.u?` · <a href="https://ygoprodeck.com/deck/${encodeURIComponent(x.u)}" target="_blank" rel="noopener">voir le deck ↗</a>`:''}</span></summary><div class="dtext">${esc(x.x)}</div></details>`).join('')}`:`<p class="small muted">${!a?'Choisissez l\'archétype du deck.':!com?'Chargement…':com.state==='ok'?'Aucune description détaillée dans les decks publiés de cet archétype.':'Les decks publiés de cet archétype ne sont pas encore récupérés (tâche quotidienne) ou l\'appli n\'est pas ouverte depuis son adresse en ligne.'}</p>`}`}

/* ---------- Draft ---------- */
// Réserves de draft (demande du 08/12/2026) : les cartes du draft sont aussi dans la collection, et l'appli se souvient desquelles en font partie,
// sans avoir à les garder de côté. drafts = [{id, name, cards: {"cardId|code|rareté": qté}, up}], kv.drafts, synchronisé avec data/prix.
let drafts=[];
const drKey=(id,code,rar)=>id+'|'+(code||'')+'|'+(rar||'');
function drCur(){let d=drafts.find(x=>x.id===S.draft)||drafts[0];if(!d){d={id:uid(),name:'Mon draft',cards:{},up:Date.now()};drafts.push(d)}S.draft=d.id;return d}
async function drSave(){await dput('kv','drafts',drafts);syncPrix()}
function drItems(d){return Object.entries(d.cards||{}).filter(([,q])=>q>0).map(([k,q])=>{const [id,code,rar]=k.split('|');return {k,c:byId.get(+id),code,rar,q}}).filter(x=>x.c)}
// Ajoute au draft ; toCol : ajoute aussi l'exemplaire à la collection (NM, français, comme le + des extensions)
async function drAdd(id,code,rar,n=1,toCol=true,dId){const d=dId?drafts.find(x=>x.id===dId):drCur();if(!d)return;const k=drKey(id,code,rar);d.cards[k]=(d.cards[k]||0)+n;d.up=Date.now();if(toCol)for(let i=0;i<n;i++)await quickAdd(id,code,rar);await drSave()}
function drSearch(){const q=norm(S.drq||'');if(q.length<2)return null;return cards.filter(c=>c.k.includes(q)&&c.ft!=='token'&&c.ft!=='skill'&&c.s.length).sort((a,b)=>(norm(nameOf(a)).startsWith(q)?0:1)-(norm(nameOf(b)).startsWith(q)?0:1)||nameOf(a).localeCompare(nameOf(b),'fr')).slice(0,30)}
function drGroup(c){return isExtra(c)?'extra':(c.ft||'').startsWith('spell')?'spell':(c.ft||'').startsWith('trap')?'trap':'monster'}
function viewDraft(){const d=drCur(),it=drItems(d),n=it.reduce((a,x)=>a+x.q,0);let val=0,miss=0;
 for(const x of it){val+=entCM({cardId:x.c.id,code:x.code,rarity:x.rar,lang:'FR'})*x.q;const o=ownedPrint.get(pk(x.code,x.rar))||0;if(o<x.q)miss+=x.q-o}
 const res=drSearch(),G=[['monster','Monstres'],['extra','Extra Deck'],['spell','Magies'],['trap','Pièges']];
 const row=x=>{const o=ownedPrint.get(pk(x.code,x.rar))||0;return `<div class="drrow"><div class="thumb"><img data-k="s${x.c.im[0]||x.c.id}" alt=""></div><div class="drn"><button class="cn" data-open="${x.c.id}" data-code="${esc(x.code)}" data-rar="${esc(x.rar)}">${esc(nameOf(x.c))}</button><div class="small muted"><span class="num">${esc(x.code)}</span> · ${esc(rarFr(x.rar))}${o<x.q?` · <span class="loss">collection : ${o} seulement</span>`:''}</div></div><span class="cqty"><button class="qb" data-drn="-${esc(x.k)}" aria-label="Retirer un exemplaire du draft">−</button><b>${x.q}</b><button class="qb" data-drn="+${esc(x.k)}" aria-label="Ajouter un exemplaire (draft et collection)">+</button></span></div>`};
 return `<div class="head"><h1>Draft</h1><span class="muted">Les cartes du draft sont aussi dans votre collection : rangez-les avec les autres, l'appli se souvient de celles qui en font partie.</span></div>
 <div class="periods dfmts" role="group" aria-label="Mes drafts">${drafts.map(x=>`<button type="button" data-drtab="${esc(x.id)}" aria-pressed="${x.id===d.id}">${esc(x.name)}<b>${drItems(x).reduce((a,y)=>a+y.q,0)}</b></button>`).join('')}<button type="button" id="drnew" title="Créer un autre draft">+ Nouveau draft</button></div>
 <div class="bar" style="margin-top:8px"><button class="btn sm" id="drren">Renommer « ${esc(d.name)} »</button><button class="btn sm danger" id="drdel">Supprimer ce draft</button></div>
 <div class="stats"><div class="stat"><b class="num">${n}</b><span>cartes · ${it.length} différentes</span></div>${G.map(([g,l])=>{const k=it.filter(x=>drGroup(x.c)===g).reduce((a,x)=>a+x.q,0);return k?`<div class="stat"><b class="num">${k}</b><span>${l}</span></div>`:''}).join('')}<div class="stat"><b class="num">${eur(val)}</b><span>valeur Cardmarket</span></div></div>
 ${miss?`<div class="panel small" style="margin-bottom:12px;border-color:var(--bad)">${miss} exemplaire${miss>1?'s':''} du draft ne ${miss>1?'sont':'est'} plus dans la collection (vendu${miss>1?'s':''} ou supprimé${miss>1?'s':''} ?).</div>`:''}
 <div class="panel" style="margin-bottom:14px"><label for="drq" class="small muted" style="display:block;margin-bottom:6px">Ajouter des cartes : elles entrent aussi dans la collection</label><div class="bar" style="margin:0"><input type="search" id="drq" placeholder="Nom de carte (français, anglais…)" value="${esc(S.drq||'')}" autocomplete="off"></div>
 <p class="small muted" style="margin:6px 0 0">Ou avec le Scanner : choisissez ce draft dans « Ajouter aussi au draft » de la confirmation.</p>
 ${res?res.length?`<div class="drres">${res.map(c=>`<div class="drrow"><div class="thumb"><img data-k="s${c.im[0]||c.id}" alt=""></div><div class="drn"><button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button><select data-drv="${c.id}" aria-label="Version">${c.s.filter(p=>!YGO.NOT_RAR.test(p[2]||'')).sort((a,b)=>(ownedPrint.get(pk(b[1],b[2]))||0)-(ownedPrint.get(pk(a[1],a[2]))||0)).map(p=>opt(p[1]+'|'+p[2],p[1]+' · '+rarFr(p[2])+' · '+p[0]+((ownedPrint.get(pk(p[1],p[2]))||0)?' · possédée':''),'')).join('')}</select></div><button class="btn sm main" data-dradd="${c.id}">Ajouter</button></div>`).join('')}</div>`:'<p class="small muted">Aucune carte trouvée.</p>':''}</div>
 ${it.length?G.map(([g,l])=>{const xs=it.filter(x=>drGroup(x.c)===g).sort((a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'));return xs.length?`<div class="card-set"><h2>${l} <span class="small muted">${xs.reduce((a,x)=>a+x.q,0)}</span></h2><div class="drlist">${xs.map(row).join('')}</div></div>`:''}).join('')+`<div class="bar"><button class="btn" id="drydk">Exporter en .ydk</button><button class="btn" id="drcopy">Copier la liste</button><button class="btn" id="drdeck">Créer un deck avec ces cartes</button></div>`:'<div class="empty">Ce draft est vide : cherchez une carte ci-dessus ou scannez-les.</div>'}`}
function drFlat(d){const main=[],extra=[];for(const x of drItems(d))for(let i=0;i<x.q;i++)(isExtra(x.c)?extra:main).push(x.c.id);return {main,extra}}
async function draftAct(t){
 const a=t.closest('[data-dradd]');if(a){const id=+a.dataset.dradd,sel=a.parentElement.querySelector(`[data-drv="${id}"]`),[code,rar]=(sel?.value||'|').split('|');await drAdd(id,code,rar);toast(nameOf(byId.get(id))+' : ajoutée au draft et à la collection');render();return true}
 const m=t.closest('[data-drn]');if(m){const d=drCur(),k=m.dataset.drn.slice(1),[id,code,rar]=k.split('|');if(m.dataset.drn[0]==='+'){await drAdd(+id,code,rar)}else{const was=d.cards[k]||0;if(was<=1)delete d.cards[k];else d.cards[k]=was-1;d.up=Date.now();await drSave();if(was<=1)toastUndo('Retirée du draft (toujours dans la collection)',async()=>{d.cards[k]=1;d.up=Date.now();await drSave();render()})}render();return true}
 const tb=t.closest('[data-drtab]');if(tb){S.draft=tb.dataset.drtab;S.drq='';render();return true}
 const id=t.closest('button')?.id;if(!id||!id.startsWith('dr'))return false;const d=drCur();
 if(id==='drnew'){const name=(prompt('Nom du nouveau draft :','Draft '+(drafts.length+1))||'').trim();if(!name)return true;const nd={id:uid(),name,cards:{},up:Date.now()};drafts.push(nd);S.draft=nd.id;await drSave();render()}
 else if(id==='drren'){const name=(prompt('Nouveau nom :',d.name)||'').trim();if(name){d.name=name;d.up=Date.now();await drSave();render()}}
 else if(id==='drdel'){const at=drafts.indexOf(d);drafts=drafts.filter(x=>x!==d);S.draft=drafts[0]?.id||null;await drSave();render();toastUndo('Draft « '+d.name+' » supprimé (les cartes restent dans la collection)',async()=>{drafts.splice(Math.min(at,drafts.length),0,d);d.up=Date.now();S.draft=d.id;await drSave();render()})}
 else if(id==='drydk'){const f=drFlat(d);saveFile(ydkText({main:f.main,extra:f.extra,side:[]}),(d.name.replace(/[^\p{L}\p{N} _.-]/gu,'').trim()||'draft')+'.ydk','text/plain');toast('Fichier .ydk exporté')}
 else if(id==='drcopy'){const txt=drItems(d).map(x=>x.q+'x '+nameOf(x.c)+' ('+x.code+' · '+rarFr(x.rar)+')').join('\n');try{await navigator.clipboard.writeText(txt);toast('Liste copiée')}catch(e){saveFile(txt,'draft.txt','text/plain')}}
 else if(id==='drdeck'){const f=drFlat(d),nd={id:uid(),name:d.name,fmt:'fun',main:f.main,extra:f.extra,side:[],note:'Créé depuis le draft « '+d.name+' »',updated:Date.now()};decks.push(nd);await saveDecks();S.view='decks';S.deck=nd.id;S.dtest=null;location.hash='decks';render();toast('Deck créé (format Fun, pas de limite de taille vérifiée)')}
 else return false;return true}
async function draftChange(t){return false}

/* ---------- Résultats du deck ---------- */
// Historique de vos propres résultats (demande du 08/12/2026) : duels (V/D/N, en premier ou en second, deck adverse) et tournois (classement, bilan V-D-N).
// d.res = [{id, k: 'duel'|'tournoi', dt (AAAA-MM-JJ), opp, r (V|D|N), go (1|2|''), ev, np, pl, w, l, n, note}], dans le deck donc synchronisé avec lui.
const RES_R={V:'Victoire',D:'Défaite',N:'Nul'};
function resStats(d){const R=d.res||[],du=R.filter(x=>x.k==='duel'),to=R.filter(x=>x.k==='tournoi');const c={V:0,D:0,N:0};for(const x of du)c[x.r]=(c[x.r]||0)+1;
 for(const x of to){c.V+=+x.w||0;c.D+=+x.l||0;c.N+=+x.n||0}const tot=c.V+c.D+c.N;return {du,to,c,tot,pct:tot?Math.round(c.V*100/tot):null}}
function resBadge(d){const s=resStats(d);return s.tot?` <b class="num">${s.pct} %</b>`:(d.res?.length?' <b class="num">'+d.res.length+'</b>':'')}
function viewResults(d){const s=resStats(d),k=S.resK||'duel',today=ymd(),opps=[...new Set([...(d.res||[]).map(x=>x.opp).filter(Boolean),...[...archMap().keys()]])].slice(0,1500);
 const wr=(v,dd,n)=>{const t=v+dd+n;return t?`${v}-${dd}${n?'-'+n:''} · ${Math.round(v*100/t)} %`:'—'};
 const by=(f)=>{const m=new Map();for(const x of s.du){const key=f(x);if(!key)continue;const o=m.get(key)||{V:0,D:0,N:0};o[x.r]++;m.set(key,o)}return [...m].sort((a,b)=>(b[1].V+b[1].D+b[1].N)-(a[1].V+a[1].D+a[1].N))};
 const opp=by(x=>x.opp),go=by(x=>x.go==='1'?'En premier':x.go==='2'?'En second':'');
 const list=[...(d.res||[])].sort((a,b)=>(b.dt||'').localeCompare(a.dt||'')||(b.id>a.id?1:-1));
 return `<div class="stats"><div class="stat"><b class="num">${s.pct==null?'—':s.pct+' %'}</b><span>de victoires · ${s.c.V} V · ${s.c.D} D${s.c.N?' · '+s.c.N+' N':''}</span></div><div class="stat"><b class="num">${s.du.length}</b><span>duel${s.du.length>1?'s':''} enregistré${s.du.length>1?'s':''}</span></div><div class="stat"><b class="num">${s.to.length}</b><span>tournoi${s.to.length>1?'s':''}${s.to.some(x=>+x.pl)?' · meilleur classement : '+Math.min(...s.to.filter(x=>+x.pl).map(x=>+x.pl))+'e':''}</span></div></div>
 <div class="panel" style="margin-bottom:14px"><div class="periods" role="group" aria-label="Type de résultat" style="margin:0 0 10px"><button type="button" data-resk="duel" aria-pressed="${k==='duel'}">Duel</button><button type="button" data-resk="tournoi" aria-pressed="${k==='tournoi'}">Tournoi</button></div>
 <datalist id="resopps">${opps.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>
 <div class="form">${k==='duel'?`
  <label class="field">Date<input type="date" id="rdt" value="${today}"></label>
  <label class="field">Deck adverse<input id="ropp" list="resopps" placeholder="ex. Snake-Eye" autocomplete="off"></label>
  <label class="field">Résultat<select id="rr">${opt('V','Victoire','V')}${opt('D','Défaite','')}${opt('N','Nul','')}</select></label>
  <label class="field">Vous jouiez<select id="rgo">${opt('','—','')}${opt('1','En premier','')}${opt('2','En second','')}</select></label>
  <label class="field full">Note<input id="rnote" placeholder="ex. main morte, Ash sur mon Branded Fusion…" autocomplete="off"></label>`:`
  <label class="field full">Tournoi<input id="rev" placeholder="ex. Locale du samedi, boutique X" autocomplete="off"></label>
  <label class="field">Date<input type="date" id="rdt" value="${today}"></label>
  <label class="field">Joueurs<input type="number" id="rnp" min="2" inputmode="numeric"></label>
  <label class="field">Classement<input type="number" id="rpl" min="1" inputmode="numeric" placeholder="ex. 3"></label>
  <label class="field">Victoires<input type="number" id="rw" min="0" inputmode="numeric" value="0"></label>
  <label class="field">Défaites<input type="number" id="rl" min="0" inputmode="numeric" value="0"></label>
  <label class="field">Nuls<input type="number" id="rn" min="0" inputmode="numeric" value="0"></label>
  <label class="field full">Note<input id="rnote" placeholder="ex. perdu en top 4 contre Yubel" autocomplete="off"></label>`}
  <div class="bar full" style="justify-content:flex-end;margin:0"><button class="btn main" id="resadd">Enregistrer ${k==='duel'?'le duel':'le tournoi'}</button></div></div></div>
 ${opp.length||go.length?`<div class="card-set"><h2>Par adversaire</h2><table class="tbl"><tbody>${go.map(([n,o])=>`<tr><td><b>${esc(n)}</b></td><td class="r num">${wr(o.V,o.D,o.N)}</td></tr>`).join('')}${opp.map(([n,o])=>`<tr><td>${esc(n)}</td><td class="r num">${wr(o.V,o.D,o.N)}</td></tr>`).join('')}</tbody></table></div>`:''}
 ${list.length?`<div class="card-set"><h2>Historique <span class="small muted">${list.length}</span></h2><div class="scroll"><table class="tbl"><thead><tr><th>Date</th><th>Type</th><th>Détail</th><th>Résultat</th><th></th></tr></thead><tbody>${list.map(x=>`<tr><td class="num">${esc(fmtDate(x.dt||''))}</td><td>${x.k==='duel'?'Duel':'Tournoi'}</td><td>${x.k==='duel'?(x.opp?'contre '+esc(x.opp):'—')+(x.go?` <span class="small muted">· ${x.go==='1'?'en premier':'en second'}</span>`:''):esc(x.ev||'Tournoi')+(x.np?` <span class="small muted">· ${+x.np} joueurs</span>`:'')}${x.note?`<div class="small muted">${esc(x.note)}</div>`:''}</td><td>${x.k==='duel'?`<span class="${x.r==='V'?'gain':x.r==='D'?'loss':''}"><b>${RES_R[x.r]||''}</b></span>`:`<b>${x.pl?+x.pl+'e':'—'}</b> <span class="small muted num">${+x.w||0}-${+x.l||0}${+x.n?'-'+(+x.n):''}</span>`}</td><td><button class="btn sm" data-resdel="${esc(x.id)}" aria-label="Supprimer ce résultat">×</button></td></tr>`).join('')}</tbody></table></div></div>`:'<div class="empty">Aucun résultat enregistré pour ce deck.</div>'}`}
async function resAct(t,d){
 const kb=t.closest('[data-resk]');if(kb){S.resK=kb.dataset.resk;render();return true}
 const del=t.closest('[data-resdel]');if(del){const at=d.res.findIndex(x=>x.id===del.dataset.resdel);if(at<0)return true;const [x]=d.res.splice(at,1);d.updated=Date.now();await saveDecks();render();toastUndo('Résultat supprimé',async()=>{d.res.splice(at,0,x);d.updated=Date.now();await saveDecks();render()});return true}
 if(!t.closest('#resadd'))return false;const v=i=>($('#'+i)?.value||'').trim(),k=S.resK||'duel';
 const x={id:uid(),k,dt:v('rdt')||ymd(),note:v('rnote')};
 if(k==='duel')Object.assign(x,{opp:v('ropp'),r:v('rr')||'V',go:v('rgo')});else{Object.assign(x,{ev:v('rev'),np:+v('rnp')||0,pl:+v('rpl')||0,w:+v('rw')||0,l:+v('rl')||0,n:+v('rn')||0});if(!x.w&&!x.l&&!x.n&&!x.pl){toast('Indiquez au moins le classement ou le bilan');return true}}
 (d.res||(d.res=[])).push(x);d.updated=Date.now();await saveDecks();render();toast(k==='duel'?'Duel enregistré : '+RES_R[x.r].toLowerCase():'Tournoi enregistré');return true}
