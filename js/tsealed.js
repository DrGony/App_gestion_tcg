/* Produits scellés (v64, demande du 08/12/2026 : « j'aimerais rajouter les produits scellés sur les différents onglets »), commun aux six
   classeurs :
   - catalogue = liste Cardmarket des produits non unitaires du jeu (boosters, boîtes, decks, coffrets, tins…) avec le guide des prix,
     publiée par la tâche quotidienne dans data/sealed/<jeu>.json (YGO.sealedBuild), gardée dans kv « sealedcat » pour le hors ligne ;
   - mes produits = kv « sealed » [{id, pid (idProduct), n (nom), qty, paid (€ / unité), bought (date), note, added, up}], exportés et
     importés avec la sauvegarde JSON (« sealed ») ; pas synchronisés avec le compte Yu-Gi-Oh! ;
   - onglet « Scellé » (#scelle) : mes produits (cote, plus-value, courbe), catalogue (recherche, catégorie, tri) ;
   - page d'une extension : section « Produits scellés » (extension Cardmarket reliée par les cartes, sinon nom de l'extension dans
     le nom du produit) ;
   - courbe de la tendance : data/sealed/<jeu>/<idExpansion>.json (format de hist/).
   Pas d'images : Cardmarket n'en donne pas de libres. Chargé avant le script du jeu (fonctions appelées à l'exécution seulement). */
const TS={cat:null,busy:null,mine:null,fresh:false,q:'',c:'',sort:'new',n:60,open:null,hist:new Map(),set:new Map(),nm:null};
const TS_CM={ygo:'YuGiOh',pkm:'Pokemon',lor:'Lorcana',op:'OnePiece',rb:'Riftbound',dgm:'Digimon'}[TP_G]||'YuGiOh';
const tsLink=pid=>`https://www.cardmarket.com/fr/${TS_CM}/Products?idProduct=${+pid}`;
const tsNum=s=>' '+tpNorm(s).replace(/[^a-z0-9]+/g,' ').trim()+' ';
// Catalogue et mes produits : copie locale tout de suite, catalogue publié relu une fois par session
function tsLoad(){if(TS.cat&&TS.mine)return Promise.resolve();return TS.busy||(TS.busy=(async()=>{
 const [c,m]=await Promise.all([dget('kv','sealedcat').catch(()=>null),dget('kv','sealed').catch(()=>null)]);
 TS.mine=Array.isArray(m)?m:[];if(c&&Array.isArray(c.p)){tsSetCat(c);tsFresh()}else{tsSetCat(await tsFresh(true)||{p:[],cats:{},ex:{}})}TS.busy=null})())}
function tsSetCat(c){TS.cat=c;TS.by=new Map(c.p.map(r=>[r[0],r]));TS.set.clear();TS.nm=null;TS.maj=null}
async function tsFresh(wait){if(TS.fresh&&!wait)return null;TS.fresh=true;
 try{const r=await fetch(DATA+'sealed/'+TP_G+'.json',{cache:'no-cache'});if(!r.ok)return null;const j=await r.json();if(!j||!Array.isArray(j.p))return null;
  if(!TS.cat||TS.cat.date!==j.date||!TS.cat.p.length){dput('kv','sealedcat',j).catch(()=>{});if(!wait){tsSetCat(j);if(S.view==='scelle'||S.view==='extensions')render()}}return j}catch(e){return null}}
const tsSave=()=>{tpSum&&setTimeout(()=>tpSum(true),50);return dput('kv','sealed',TS.mine).catch(()=>toast('Enregistrement impossible'))};
const tsData=()=>TS.mine||undefined;
async function tsMerge(l){if(!Array.isArray(l))return;await tsLoad();for(const x of l)if(x&&x.id&&x.pid&&!TS.mine.some(y=>y.id===x.id))TS.mine.push(x);await tsSave()}
const tsUnit=r=>r?(r[5]||r[7]||r[8]||r[6]||0):0;
function tsValue(){if(!TS.mine||!TS.by)return null;let v=0;for(const e of TS.mine)v+=tsUnit(TS.by.get(e.pid))*(+e.qty||0);return Math.round(v*100)/100}

/* ---------- Extension de l'appli d'un produit ---------- */
const tsHasSet=id=>TP_G==='ygo'?setByName.has(id):setById.has(id);
function tsNames(){if(TS.nm)return TS.nm;
 TS.nm=sets.map(s=>[TP_G==='ygo'?s.set_name:s.id,[...new Set([s.set_name,s.en,s.n,s.ne].filter(x=>x&&String(x).length>=4).map(tsNum))]]).filter(x=>x[1].length);return TS.nm}
// Le nom de l'extension écrit dans le nom du produit (le plus long) passe d'abord : une extension Cardmarket peut regrouper l'originale
// et sa réédition (LOB et LOB 25e anniversaire ont les mêmes codes) ; sinon l'extension reliée par les cartes.
// En dernier recours, l'extension la plus fréquente parmi les autres produits de la même extension Cardmarket reconnus par leur nom.
function tsByName(r){const k=tsNum(r[1]);let id=null,bl=0;for(const [sid,ns] of tsNames())for(const n of ns)if(n.length>bl&&k.includes(n)){id=sid;bl=n.length}return id}
function tsExpMaj(){if(TS.maj)return TS.maj;const c=new Map();for(const r of TS.cat.p){const s=tsByName(r);if(s==null)continue;const m=c.get(r[3])||new Map();m.set(s,(m.get(s)||0)+1);c.set(r[3],m)}
 TS.maj=new Map([...c].map(([e,m])=>[e,[...m].sort((a,b)=>b[1]-a[1])[0][0]]));return TS.maj}
function tsSet(r){if(TS.set.has(r[0]))return TS.set.get(r[0]);let id=tsByName(r);
 if(id==null){const e=TS.cat.ex?.[r[3]];if(e!=null&&tsHasSet(e))id=e}
 if(id==null&&r[3])id=tsExpMaj().get(r[3])??null;
 TS.set.set(r[0],id);return id}
function tsSetLbl(id){if(id==null)return '';if(TP_G==='ygo'){const s=setByName.get(id);return s?(typeof setFr==='function'?setFr(s):s.set_name):''}const s=setById.get(id);return s?(s.nf||s.n||s.en||id):''}
const tsSetBtn=id=>id==null?'':TP_G==='ygo'?`<button class="tslnk" data-set="${esc(id)}">${esc(tsSetLbl(id))}</button>`:`<a class="tslnk" href="#extensions=${encodeURIComponent(id)}">${esc(tsSetLbl(id))}</a>`;

/* ---------- Onglet Scellé ---------- */
function tsRow(r,mine){const v=tsUnit(r),cat=TS.cat.cats?.[r[2]]||'',own=TS.mine.filter(e=>e.pid===r[0]).reduce((a,e)=>a+(+e.qty||0),0);
 return `<div class="tsrow${own?' own':''}"><div class="tsmain"><button class="tsname" data-tsopen="${r[0]}">${esc(r[1])}</button>
  <div class="small muted">${cat?`<span class="pill">${esc(cat)}</span> `:''}${tsSetBtn(tsSet(r))}${r[4]?` · sur Cardmarket depuis le ${fmtDate(r[4])}`:''}</div></div>
  <div class="tsprice num">${v?`<b>${eur(v)}</b>`:'<span class="muted">—</span>'}${r[6]?`<div class="small muted">dès ${eur(r[6])}</div>`:''}</div>
  <div class="tsact">${own?`<span class="pill on">×${own}</span>`:''}<button class="btn sm" data-tsadd="${r[0]}" title="Ajouter à mes produits scellés">+ Ajouter</button><a class="btn sm" href="${tsLink(r[0])}" target="_blank" rel="noopener" title="Voir sur Cardmarket">Cardmarket ↗</a></div>
  ${TS.open===r[0]?`<div class="tsdet" id="tsdet">${tsDetail(r)}</div>`:''}</div>`}
function tsDetail(r){if(S.tsp==null)S.tsp=0;const h=TS.hist.get(r[3]);if(h===undefined){tsHist(r[3]);return '<p class="small muted">Chargement de la courbe…</p>'}
 const a=h?.p?.[String(r[0])],pts=a?h.days.map((d,i)=>[d,a[i]==null?null:a[i]/100]).filter(p=>p[1]!=null):[];
 const kv=[['Tendance',r[5]],['Moyenne 30 j',r[7]],['Moyenne 7 j',r[8]],['Moyenne 1 j',r[9]],['Offre la plus basse',r[6]]].filter(x=>x[1]);
 const curve=pts.length<2?'<p class="small muted">La courbe se construit jour après jour depuis le premier passage de la mise à jour quotidienne.</p>':TP_G==='ygo'?histBlock(pts,'tsp','Tendance'):histBlock([{name:'Tendance',c:'var(--gold)',pts}],'tsp');
 return `<div class="tskv">${kv.map(([l,v])=>`<span><span class="small muted">${l}</span> <b>${eur(v)}</b></span>`).join('')||'<span class="small muted">Pas de prix au guide Cardmarket.</span>'}</div>${curve}`}
async function tsHist(e){TS.hist.set(e,null);try{const r=await fetch(DATA+'sealed/'+TP_G+'/'+e+'.json',{cache:'no-cache'});TS.hist.set(e,r.ok?await r.json():null)}catch(x){TS.hist.set(e,null)}
 const d=$('#tsdet'),r=TS.by.get(TS.open);if(d&&r&&r[3]===e)d.innerHTML=tsDetail(r)}
function tsList(){const q=tpNorm(TS.q).trim().split(/\s+/).filter(Boolean);let l=TS.cat.p.filter(r=>(!TS.c||String(r[2])===TS.c));
 if(q.length)l=l.filter(r=>{const k=tpNorm(r[1]+' '+tsSetLbl(tsSet(r))+' '+(TS.cat.cats?.[r[2]]||''));return q.every(w=>k.includes(w))});
 const s=TS.sort;l.sort(s==='pd'?(a,b)=>tsUnit(b)-tsUnit(a):s==='pa'?(a,b)=>(tsUnit(a)||1e9)-(tsUnit(b)||1e9):s==='nom'?(a,b)=>a[1].localeCompare(b[1],'fr'):(a,b)=>(b[4]||'').localeCompare(a[4]||'')||b[0]-a[0]);
 return `<p class="small muted">${l.length.toLocaleString('fr-FR')} produit${l.length>1?'s':''}</p>${l.slice(0,TS.n).map(r=>tsRow(r)).join('')||'<div class="empty">Aucun produit ne correspond.</div>'}${l.length>TS.n?`<div class="bar"><button class="btn" data-tsmore>Afficher 60 de plus</button></div>`:''}`}
function tsMineHtml(){if(!TS.mine.length)return '<p class="small muted">Aucun produit scellé pour l\'instant : ajoutez-en depuis la liste ci-dessous ou depuis la page d\'une extension.</p>';
 let q=0,v=0,pd=0,vp=0;const rows=TS.mine.slice().sort((a,b)=>(b.added||'').localeCompare(a.added||'')).map(e=>{const r=TS.by.get(e.pid),u=tsUnit(r),n=+e.qty||0;q+=n;v+=u*n;if(e.paid>0){pd+=e.paid*n;vp+=u*n}
  const pv=e.paid>0&&u?(u-e.paid)*n:null;
  return `<tr><td><button class="tsname" data-tsopen="${e.pid}" ${r?'':'disabled'}>${esc(r?r[1]:e.n||('Produit '+e.pid))}</button><div class="small muted">${r&&TS.cat.cats?.[r[2]]?esc(TS.cat.cats[r[2]])+' · ':''}${r?tsSetBtn(tsSet(r)):''}</div></td>
   <td class="num"><span class="qtyctl"><button class="btn sm" data-tsq="${esc(e.id)}|-1" aria-label="Un de moins">−</button> <b>${n}</b> <button class="btn sm" data-tsq="${esc(e.id)}|1" aria-label="Un de plus">+</button></span></td>
   <td><input type="number" min="0" step="0.01" inputmode="decimal" class="tspaid" data-tsf="${esc(e.id)}|paid" value="${e.paid>0?e.paid:''}" placeholder="€ / unité" aria-label="Prix payé par unité"></td>
   <td><input type="date" data-tsf="${esc(e.id)}|bought" value="${esc(e.bought||'')}" aria-label="Date d'achat"></td>
   <td class="num">${u?eur(u):'—'}<div class="small muted">${u&&n>1?eur(u*n):''}</div></td>
   <td class="num">${pv==null?'—':`<span class="chg ${pv>0?'up':pv<0?'down':'muted'}">${pv>0?'+':''}${eur(pv)}</span>`}</td>
   <td><a class="btn sm" href="${tsLink(e.pid)}" target="_blank" rel="noopener">↗</a> <button class="btn sm" data-tsdel="${esc(e.id)}" aria-label="Retirer">✕</button></td></tr>${TS.open===e.pid&&r?`<tr class="tsdetrow"><td colspan="7"><div class="tsdet" id="tsdet">${tsDetail(r)}</div></td></tr>`:''}`}).join('');
 return `<div class="stats"><div class="stat"><b>${q}</b><span>produit${q>1?'s':''}</span></div><div class="stat"><b>${eur(v)}</b><span>valeur (tendance)</span></div>${pd?`<div class="stat"><b>${eur(pd)}</b><span>payé</span></div><div class="stat"><b class="num chg ${vp-pd>0?'up':vp-pd<0?'down':''}">${vp-pd>0?'+':''}${eur(vp-pd)}</b><span>plus-value</span></div>`:''}</div>
 <div class="tablewrap"><table class="tbl stack tstbl"><thead><tr><th>Produit</th><th>Quantité</th><th>Payé / unité</th><th>Acheté le</th><th>Cote</th><th>Plus-value</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`}
function tsView(){if(!TS.cat||!TS.mine){tsLoad().then(()=>{if(S.view==='scelle')render()});return '<div class="head"><h1>Produits scellés</h1></div><p class="muted">Chargement…</p>'}
 const head=`<div class="head"><h1>Produits scellés</h1><span class="muted">Boosters, boîtes, decks, coffrets… · prix du guide Cardmarket${TS.cat.date?' du '+fmtDate(String(TS.cat.date).slice(0,10)):''}</span></div>`;
 if(!TS.cat.p.length)return head+'<h2>Mes produits scellés</h2>'+tsMineHtml()+'<p class="muted" style="margin-top:14px">La liste des produits scellés n\'est pas encore publiée : elle arrive avec la prochaine mise à jour quotidienne complète (6 h). Elle n\'existe pas quand l\'appli est ouverte depuis un fichier.</p>';
 const cnt=new Map();for(const r of TS.cat.p)cnt.set(r[2],(cnt.get(r[2])||0)+1);
 const cats=[...cnt].sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<option value="${c}"${String(c)===TS.c?' selected':''}>${esc(TS.cat.cats?.[c]||'Autre')} (${n})</option>`).join('');
 return head+'<h2>Mes produits scellés</h2>'+tsMineHtml()+`<h2 style="margin-top:20px">Tous les produits</h2>
 <div class="bar tsbar"><input id="tsq" type="search" placeholder="Nom ou extension (ex. booster box, display, tin)" value="${esc(TS.q)}" autocomplete="off"><select id="tscat" aria-label="Catégorie"><option value="">Toutes les catégories</option>${cats}</select><select id="tssort" aria-label="Tri">${[['new','Plus récents'],['pd','Prix décroissant'],['pa','Prix croissant'],['nom','Nom']].map(([k,l])=>`<option value="${k}"${TS.sort===k?' selected':''}>${l}</option>`).join('')}</select></div>
 <div id="tslist">${tsList()}</div>`}

/* ---------- Section de la page d'une extension ---------- */
function tsAfter(){if(S.view!=='extensions'||!S.set)return;if(!TS.cat||!TS.mine){tsLoad().then(()=>{if(S.view==='extensions'&&S.set)tsAfter()});return}
 const v=$('#view');if(!v||v.querySelector('.tsset'))return;const l=TS.cat.p.filter(r=>tsSet(r)===S.set);if(!l.length)return;
 l.sort((a,b)=>tsUnit(b)-tsUnit(a));v.insertAdjacentHTML('beforeend',`<section class="tsset"><h2>Produits scellés <span class="small muted">· ${l.length}</span></h2>${l.slice(0,40).map(r=>tsRow(r)).join('')}${l.length>40?`<p class="small muted">${l.length-40} autres dans l'onglet <a href="#scelle">Scellé</a>.</p>`:''}</section>`)}

/* ---------- Actions ---------- */
const tsRefresh=()=>{const y=scrollY;if(S.view==='scelle')render();else{const el=$('#view')?.querySelector('.tsset');if(el){el.remove();tsAfter()}}scrollTo(0,y)};
function tsAdd(pid){const r=TS.by.get(pid);if(!r)return;const e=TS.mine.find(x=>x.pid===pid&&!(x.paid>0));const now=new Date().toISOString();
 if(e){e.qty=(+e.qty||0)+1;e.up=Date.now()}else TS.mine.push({id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),pid,n:r[1],qty:1,added:now,up:Date.now()});
 tsSave();toast('Ajouté : '+r[1]);tsRefresh()}
function tsClick(e){const t=e.target;let b;
 if(b=t.closest('[data-tsadd]'))return tsAdd(+b.dataset.tsadd);
 if(b=t.closest('[data-tsopen]')){const p=+b.dataset.tsopen;TS.open=TS.open===p?null:p;return tsRefresh()}
 if(t.closest('[data-tsmore]')){TS.n+=60;const l=$('#tslist');if(l)l.innerHTML=tsList();return}
 if(b=t.closest('[data-tsq]')){const [id,d]=b.dataset.tsq.split('|'),x=TS.mine.find(y=>y.id===id);if(!x)return;x.qty=(+x.qty||0)+(+d);x.up=Date.now();
  if(x.qty<=0){const i=TS.mine.indexOf(x);TS.mine.splice(i,1);tsSave();tsRefresh();typeof toastUndo==='function'?toastUndo('Produit retiré',()=>{x.qty=1;TS.mine.splice(i,0,x);tsSave();tsRefresh()}):toast('Produit retiré');return}
  tsSave();return tsRefresh()}
 if(b=t.closest('[data-tsdel]')){const i=TS.mine.findIndex(y=>y.id===b.dataset.tsdel);if(i<0)return;const [x]=TS.mine.splice(i,1);tsSave();tsRefresh();
  if(typeof toastUndo==='function')toastUndo('Produit retiré',()=>{TS.mine.splice(i,0,x);tsSave();tsRefresh()});else toast('Produit retiré')}}
let tsT=0;
document.addEventListener('click',e=>{if(e.target.closest?.('[data-tsadd],[data-tsopen],[data-tsmore],[data-tsq],[data-tsdel]')){e.stopPropagation();e.preventDefault();tsClick(e);return}
 const p=e.target.closest?.('[data-per^="tsp|"]');if(p){e.stopPropagation();e.preventDefault();S.tsp=perV(p.dataset.per.split('|')[1]);const d=$('#tsdet'),r=TS.by?.get(TS.open);if(d&&r)d.innerHTML=tsDetail(r)}},true);
document.addEventListener('input',e=>{if(e.target.id==='tsq'){e.stopPropagation();TS.q=e.target.value;TS.n=60;clearTimeout(tsT);tsT=setTimeout(()=>{const l=$('#tslist');if(l)l.innerHTML=tsList()},200)}
 else if(e.target.dataset?.tsf)e.stopPropagation()},true);
document.addEventListener('change',e=>{const t=e.target;if(t.id==='tscat'||t.id==='tssort'){e.stopPropagation();if(t.id==='tscat')TS.c=t.value;else TS.sort=t.value;TS.n=60;const l=$('#tslist');if(l)l.innerHTML=tsList();return}
 if(t.dataset?.tsf){e.stopPropagation();const [id,f]=t.dataset.tsf.split('|'),x=TS.mine.find(y=>y.id===id);if(!x)return;
  if(f==='paid'){const v=parseFloat(String(t.value).replace(',','.'));if(v>0)x.paid=Math.round(v*100)/100;else delete x.paid}else if(t.value)x[f]=t.value;else delete x[f];x.up=Date.now();tsSave();if(f==='paid')tsRefresh()}},true);
