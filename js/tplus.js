/* Commun à tous les classeurs (v63, demande du 08/12/2026 : « que peut-on faire pour améliorer le tout », puis « fais tout ») :
   - rappel de sauvegarde (Collection, toutes les 2 semaines tant qu'aucune sauvegarde n'a été exportée) ;
   - résumé de chaque collection (localStorage « tcg-sum », valeur jour par jour dans « tcg-sumh »), mis à jour à chaque passage ;
   - page « Toutes mes collections » (#ensemble, bouton Σ des onglets de jeu) : valeur et progression des six jeux, courbe de la valeur
     totale, recherche d'une carte dans tous les jeux (bases lues dans les IndexedDB des autres classeurs) ;
   - ouverture d'une carte par lien (#carte=<id>), utilisée par cette recherche pour passer d'un jeu à l'autre ;
   - decks pour Pokémon, Lorcana, One Piece, Riftbound et Digimon (#decks, kv « tdecks ») : règles de taille et d'exemplaires,
     possédées, coût pour compléter, import et copie d'une liste.
   Chargé avant le script du jeu : rien ici ne s'exécute au chargement en dépendant de lui (fonctions appelées à l'exécution). */
const TP_G=typeof GAME!=='undefined'?GAME:'ygo';
const TP_GAMES=[['ygo','Yu-Gi-Oh!'],['pkm','Pokémon'],['lor','Disney Lorcana'],['op','One Piece'],['rb','Riftbound'],['dgm','Digimon']];
const TP_SC=['scelle','Scellé','<path d="M3 8l9-4 9 4-9 4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 12v8"/>'];
const TP_TABS=TP_G==='ygo'?[]:[['decks','Decks','<rect x="6" y="3" width="13" height="17" rx="1.5"/><path d="M3.5 6.5v13A1.5 1.5 0 0 0 5 21h10"/>'],TP_SC];
const tpLS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const tpNorm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

/* ---------- Résumé de la collection (pour la page d'ensemble) ---------- */
function tpVal(e){try{return typeof entVal==='function'?entVal(e)||0:typeof cmOf==='function'?cmOf(e.cardId,e.code,e.rarity).v||0:0}catch(x){return 0}}
let tpSumT=0;
function tpSum(force){if(!cards.length||(!force&&Date.now()-tpSumT<20000))return;tpSumT=Date.now();
 let q=0,v=0;const ids=new Set();for(const e of col){const n=+e.qty||0;q+=n;v+=tpVal(e)*n;ids.add(String(e.cardId))}
 const all=tpLS.get('tcg-sum',{}),prevSv=all[TP_G]?.sv;all[TP_G]={e:col.length,q,c:ids.size,t:cards.length,v:Math.round(v*100)/100,d:new Date().toISOString()};const sv=typeof tsValue==='function'?tsValue():null;if(sv!=null)all[TP_G].sv=sv;else if(prevSv!=null)all[TP_G].sv=prevSv;tpLS.set('tcg-sum',all);
 const h=tpLS.get('tcg-sumh',{}),m=h[TP_G]||(h[TP_G]={}),day=new Date().toISOString().slice(0,10);
 if(col.length||Object.keys(m).length){m[day]=Math.round((all[TP_G].v+(all[TP_G].sv||0))*100)/100;const ks=Object.keys(m).sort();while(ks.length>3700)delete m[ks.shift()];tpLS.set('tcg-sumh',h)}}

/* ---------- Rappel de sauvegarde ---------- */
// Sans compte synchronisé, la collection n'existe que sur l'appareil : un rappel dans Collection toutes les 2 semaines
const tpExported=()=>tpLS.set(TP_G+'-lastexp',Date.now());
function tpBackup(){if(S.view!=='collection'||!col.length)return;if(TP_G==='ygo'&&typeof settings!=='undefined'&&settings.owner)return;
 const last=+tpLS.get(TP_G+'-lastexp',0),now=Date.now();if(now-last<14*864e5||now<+tpLS.get(TP_G+'-snooze',0))return;
 const v=$('#view');if(!v||v.querySelector('.tpsave'))return;
 v.insertAdjacentHTML('afterbegin',`<div class="tpsave" role="status"><div><b>💾 Pensez à sauvegarder votre collection</b><br><span class="small">${last?'Dernière sauvegarde exportée il y a '+Math.floor((now-last)/864e5)+' jours.':'Aucune sauvegarde exportée sur cet appareil.'} Votre collection n'est enregistrée que dans ce navigateur : un fichier de sauvegarde la protège si le téléphone efface ses données ou si vous changez d'appareil.</span></div><div class="bar" style="margin:0"><button class="btn sm gold" data-tp="save">Exporter maintenant</button><button class="btn sm" data-tp="later">Dans une semaine</button></div></div>`)}
function tpDoExport(){if(typeof exportJson==='function')exportJson();else if(typeof exportCol==='function')exportCol();tpExported();document.querySelector('.tpsave')?.remove()}

/* ---------- Lien vers une carte : #carte=<id> ---------- */
function tpCarte(h){const m=/^carte=(.+)$/.exec(h);if(!m)return false;const raw=decodeURIComponent(m[1]),id=TP_G==='ygo'?+raw:raw;
 history.replaceState(history.state,'',location.pathname+location.search+'#extensions');S.view='extensions';if('set' in S)S.set=null;render();
 if(byId.has(id))setTimeout(()=>openCard(id),60);else toast('Carte introuvable dans ce classeur');return true}

/* ---------- Page « Toutes mes collections » ---------- */
const TP_DB={ygo:'classeur-ygo',pkm:'classeur-pkm',lor:'classeur-lor',op:'classeur-op',rb:'classeur-rb',dgm:'classeur-dgm'};
const tpIdx={};
// Base et collection d'un autre jeu, lues dans sa base IndexedDB (sans la créer si ce jeu n'a jamais été ouvert)
function tpRead(g){return new Promise(res=>{let r;try{r=indexedDB.open(TP_DB[g])}catch(e){res(null);return}
 r.onupgradeneeded=()=>{try{r.transaction.abort()}catch(e){}};r.onerror=()=>res(null);r.onblocked=()=>res(null);
 r.onsuccess=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv')||!d.objectStoreNames.contains('col')){d.close();res(null);return}
  const t=d.transaction(['kv','col']),a=t.objectStore('kv').get('cards'),b=t.objectStore('col').getAll();t.oncomplete=()=>{d.close();res({cards:a.result||[],col:b.result||[]})};t.onerror=()=>{d.close();res(null)}}})}
function tpLoad(g){if(tpIdx[g])return tpIdx[g];
 return tpIdx[g]=(g===TP_G?Promise.resolve({cards,col}):tpRead(g)).then(x=>{if(!x)return [];const own=new Map();for(const e of x.col)own.set(String(e.cardId),(own.get(String(e.cardId))||0)+(+e.qty||0));
  return x.cards.map(c=>{const nm=c.nf||c.n||'',det=g==='ygo'?(c.s?.[0]?.[1]||''):g==='pkm'?String(c.id).toUpperCase():(c.l||c.id);
   return {id:c.id,n:nm,en:c.nf&&c.n!==c.nf?c.n:'',x:det,k:tpNorm([c.n,c.nf,c.ne,c.nd,c.ni,c.np,det,c.id].filter(Boolean).join(' ')),o:own.get(String(c.id))||0}})})}
function tpEnsemble(){const all=tpLS.get('tcg-sum',{});let tv=0,tq=0;
 const rows=TP_GAMES.map(([g,l])=>{const s=all[g];if(s){tv+=(s.v||0)+(s.sv||0);tq+=s.q||0}
  return `<tr${g===TP_G?' class="tpcur"':''}><td><b>${esc(l)}</b>${g===TP_G?' <span class="pill on">ouvert</span>':''}</td>${s?`<td class="num">${(s.c||0).toLocaleString('fr-FR')} <span class="small muted">/ ${(s.t||0).toLocaleString('fr-FR')}</span><div class="meter" style="margin-top:4px"><i style="width:${s.t?Math.min(100,s.c/s.t*100):0}%"></i></div></td><td class="num">${(s.q||0).toLocaleString('fr-FR')}</td><td class="num"><b>${eur((s.v||0)+(s.sv||0))}</b>${s.sv?`<div class="small muted">dont scellé ${eur(s.sv)}</div>`:''}</td><td class="small muted">${new Date(s.d).toLocaleDateString('fr-FR')}</td>`:`<td colspan="4" class="small muted">Pas encore ouvert sur cet appareil</td>`}<td>${g===TP_G?'':`<button class="btn sm" data-tpgo="${g}">Ouvrir</button>`}</td></tr>`}).join('');
 return `<div class="head"><h1>Toutes mes collections</h1><span class="muted">Les six classeurs de cet appareil · chaque ligne est mise à jour quand vous ouvrez ce classeur</span></div>
 <div class="stats"><div class="stat"><b>${eur(tv)}</b><span>valeur totale</span></div><div class="stat"><b>${tq.toLocaleString('fr-FR')}</b><span>exemplaires</span></div></div>
 <div class="tablewrap"><table class="tbl stack"><thead><tr><th>Jeu</th><th>Cartes différentes</th><th>Exemplaires</th><th>Valeur</th><th>Mis à jour</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
 <h2 style="margin:18px 0 6px">Évolution de la valeur</h2><div id="tpch">${tpCurve()}</div>
 <h2 style="margin:18px 0 6px">Chercher une carte dans tous les jeux</h2><input id="tpq" type="search" placeholder="Nom ou numéro (ex. Dracaufeu, Dark Magician, OP01-016, BT1-084)" autocomplete="off" style="width:100%"><div id="tpres" class="small muted" style="margin-top:8px">Au moins 3 lettres. Les jeux jamais ouverts sur cet appareil ne sont pas cherchés (leur base n'y est pas).</div>`}
function tpCurve(){const h=tpLS.get('tcg-sumh',{}),days=[...new Set(Object.values(h).flatMap(m=>Object.keys(m)))].sort();if(days.length<2||typeof lineChart!=='function')return '<p class="small muted">La courbe se trace jour après jour : la valeur de chaque collection est notée quand vous ouvrez son classeur.</p>';
 const last={},pts=days.map(d=>{for(const [g,m] of Object.entries(h))if(m[d]!=null)last[g]=m[d];return [d,Math.round(Object.values(last).reduce((a,b)=>a+b,0)*100)/100]});
 return lineChart([{name:'Valeur totale',c:'var(--gold)',pts}],{fmt:v=>eur(v),label:'Valeur totale des collections'})}
let tpQT=0;
async function tpSearch(q){const box=$('#tpres');if(!box)return;q=tpNorm(q).trim();if(q.length<3){box.innerHTML='Au moins 3 lettres.';return}box.textContent='Recherche…';
 const w=q.split(/\s+/),out=[];for(const [g,l] of TP_GAMES){const list=await tpLoad(g);const hit=list.filter(c=>w.every(x=>c.k.includes(x)));if(hit.length)out.push([g,l,hit])}
 if($('#tpq')&&tpNorm($('#tpq').value).trim()!==q)return;
 box.innerHTML=out.length?out.map(([g,l,hit])=>`<h3 style="margin:12px 0 4px">${esc(l)} <span class="small muted">· ${hit.length} carte${hit.length>1?'s':''}</span></h3><div class="tplist">${hit.sort((a,b)=>b.o-a.o||a.n.localeCompare(b.n,'fr')).slice(0,30).map(c=>`<button class="tprow" data-tpcard="${g}|${esc(String(c.id))}"><span>${esc(c.n)}${c.en?` <span class="small muted">· ${esc(c.en)}</span>`:''}</span><span class="small muted">${esc(String(c.x))}</span>${c.o?`<b class="pill on">×${c.o}</b>`:''}</button>`).join('')}${hit.length>30?`<p class="small muted">… et ${hit.length-30} autres : précisez la recherche.</p>`:''}</div>`).join(''):'<p class="small muted">Aucune carte trouvée.</p>'}

/* ---------- Decks (Pokémon, Lorcana, One Piece, Riftbound, Digimon) ---------- */
// n : cartes attendues ; max : exemplaires d'une même carte ; side(c) : cartes comptées à part (Leader, Digi-Œufs, légende…) ;
// free(c) : sans limite d'exemplaires (Énergies de base)
const TP_RULE={pkm:{n:60,max:4,free:c=>c.c==='E'&&!/special/i.test(c.et||''),lbl:'60 cartes exactement, 4 exemplaires d\'une même carte au plus (Énergies de base sans limite)'},
 lor:{n:60,min:1,max:4,lbl:'60 cartes au moins, 4 exemplaires d\'une même carte au plus, 2 encres au plus'},
 op:{n:50,max:4,side:c=>c.t==='LEADER',sideN:1,sideL:'Leader',lbl:'1 Leader et 50 cartes, 4 exemplaires d\'une même carte au plus'},
 rb:{n:40,min:1,max:3,side:c=>['legend','battlefield','rune'].includes(c.t),sideN:0,sideL:'Légende, champs de bataille et runes',lbl:'40 cartes au moins (hors légende, champs de bataille et runes), 3 exemplaires d\'une même carte au plus'},
 dgm:{n:50,max:4,side:c=>c.t==='Digi-Egg',sideN:5,sideMax:1,sideL:'Digi-Œufs',lbl:'50 cartes et jusqu\'à 5 Digi-Œufs, 4 exemplaires d\'une même carte au plus'}}[TP_G]||{n:60,max:4};
const TPD={list:null,busy:null};
function tpDeckLoad(){if(TP_G==='ygo')return Promise.resolve([]);if(TPD.list)return Promise.resolve(TPD.list);return TPD.busy||(TPD.busy=dget('kv','tdecks').then(l=>{TPD.list=Array.isArray(l)?l:[];return TPD.list}).catch(()=>TPD.list=[]))}
const tpDeckSave=()=>dput('kv','tdecks',TPD.list).catch(()=>toast('Enregistrement impossible'));
const tpDeckData=()=>TPD.list||undefined;
async function tpDeckMerge(l){if(!Array.isArray(l))return;await tpDeckLoad();for(const d of l)if(d&&d.id&&d.cards&&!TPD.list.some(x=>x.id===d.id))TPD.list.push(d);await tpDeckSave()}
const tpCount=d=>Object.values(d.cards).reduce((a,b)=>a+b,0);
const tpName=c=>c?(c.nf||c.n):'';
const tpUnit=c=>{try{return cardMin(c)||0}catch(e){return 0}};
function tpDeckStats(d){let n=0,side=0,cost=0,miss=0,missCost=0;const bad=[];
 for(const [id,q] of Object.entries(d.cards)){const c=byId.get(id);if(!c)continue;const isSide=TP_RULE.side?.(c);if(isSide)side+=q;else n+=q;
  const u=tpUnit(c);cost+=u*q;const m=Math.max(0,q-(ownedCard.get(id)||0));miss+=m;missCost+=u*m;
  const lim=isSide&&TP_RULE.sideMax?Math.max(TP_RULE.max,0):TP_RULE.max;if(!TP_RULE.free?.(c)&&q>lim)bad.push(tpName(c)+' ×'+q)}
 const warn=[];if(TP_RULE.min?n<TP_RULE.n:n!==TP_RULE.n)warn.push((TP_RULE.min?'Au moins ':'')+TP_RULE.n+' cartes attendues ('+n+' actuellement)');
 if(TP_RULE.side&&TP_RULE.sideN!=null){if(TP_G==='op'&&side!==1)warn.push('Un Leader attendu ('+side+' actuellement)');if(TP_G==='dgm'&&side>5)warn.push('5 Digi-Œufs au plus ('+side+' actuellement)')}
 if(bad.length)warn.push('Trop d\'exemplaires : '+bad.join(', '));
 if(TP_G==='lor'){const ink=new Set();for(const id of Object.keys(d.cards))for(const x of String(byId.get(id)?.co||'').split('-').filter(Boolean))ink.add(x);if(ink.size>2)warn.push('Plus de 2 encres ('+ink.size+')')}
 return {n,side,cost,miss,missCost,warn}}
function tpGroup(c){if(TP_RULE.side?.(c))return TP_RULE.sideL;if(TP_G==='pkm')return {P:'Pokémon',T:'Dresseurs',E:'Énergies'}[c.c]||'Autres';return (typeof TYPE_FR!=='undefined'&&TYPE_FR[c.t])||c.t||'Autres'}
function tpDecks(){if(!TPD.list){tpDeckLoad().then(()=>{if(S.view==='decks')render()});return '<p class="muted">Chargement des decks…</p>'}
 const d=S.tpd&&TPD.list.find(x=>x.id===S.tpd);if(d)return tpDeckView(d);
 return `<div class="head"><h1>Decks</h1><span class="muted">${esc(TP_RULE.lbl)}</span></div>
 <div class="bar"><button class="btn gold" data-tp="dnew">+ Nouveau deck</button><button class="btn" data-tp="dimp">Importer une liste</button></div>
 <div id="tpimp" hidden><textarea id="tpimpt" rows="8" style="width:100%" placeholder="Une carte par ligne : « 4 Pikachu » ou « 3 OP01-016 » ou « 2 BT1-084 »"></textarea><div class="bar"><input id="tpimpn" type="text" placeholder="Nom du deck"><button class="btn gold" data-tp="dimpok">Créer le deck</button></div></div>
 ${TPD.list.length?`<div class="tplist">${TPD.list.slice().sort((a,b)=>(b.up||0)-(a.up||0)).map(x=>{const s=tpDeckStats(x),t=s.n+s.side;return `<button class="tprow tpdeck" data-tpd="${esc(x.id)}"><span><b>${esc(x.name)}</b><br><span class="small muted">${t} carte${t>1?'s':''}${s.warn.length?' · <span class="loss">à compléter</span>':' · valide'}</span></span><span class="small">${s.miss?`il manque ${s.miss} carte${s.miss>1?'s':''} · ${eur(s.missCost)}`:'<span class="gain">tout possédé</span>'}</span><span class="small muted">${eur(s.cost)}</span></button>`}).join('')}</div>`:'<div class="empty">Aucun deck pour l\'instant. Créez-en un, puis ajoutez des cartes avec la recherche du deck.</div>'}`}
function tpDeckView(d){if(typeof priceQueue==='function'){const need=Object.keys(d.cards).filter(id=>!prices[id]);if(need.length)priceQueue(need)}const s=tpDeckStats(d),g=new Map();
 for(const [id,q] of Object.entries(d.cards)){const c=byId.get(id);if(!c)continue;const k=tpGroup(c);if(!g.has(k))g.set(k,[]);g.get(k).push([c,q])}
 const line=([c,q])=>{const o=ownedCard.get(c.id)||0,u=tpUnit(c);return `<div class="tpline"><img src="${esc(imgUrl(c,'low'))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" data-open="${esc(c.id)}"><button class="linkbtn tpcn" data-open="${esc(c.id)}">${esc(tpName(c))}<br><span class="small muted">${esc(numOf(c))}</span></button><span class="small ${o>=q?'gain':'loss'}" title="possédés">${Math.min(o,q)}/${q}</span><span class="small muted">${u?eur(u):'—'}</span><span class="qty"><button class="btn sm" data-tpq="${esc(c.id)}|-1" aria-label="Retirer un">−</button><b>${q}</b><button class="btn sm" data-tpq="${esc(c.id)}|1" aria-label="Ajouter un">+</button></span></div>`};
 return `<div class="head"><button class="btn sm" data-tp="dback">← Decks</button><input id="tpdname" value="${esc(d.name)}" aria-label="Nom du deck" style="font-size:20px;font-weight:700;flex:1;min-width:0"></div>
 <div class="stats"><div class="stat"><b>${s.n}</b><span>cartes${TP_RULE.side?' + '+s.side+' '+esc(TP_RULE.sideL.toLowerCase()):''}</span></div><div class="stat"><b>${eur(s.cost)}</b><span>valeur du deck</span></div><div class="stat"><b>${s.miss}</b><span>manquantes · ${eur(s.missCost)}</span></div></div>
 ${s.warn.length?`<div class="tpwarn">${s.warn.map(w=>'⚠ '+esc(w)).join('<br>')}</div>`:'<p class="small gain">✓ Deck valide ('+esc(TP_RULE.lbl)+')</p>'}
 <div class="bar"><input id="tpdq" type="search" placeholder="Ajouter une carte : nom ou numéro" autocomplete="off" style="flex:1;min-width:0"><button class="btn" data-tp="dcopy">Copier la liste</button><button class="btn" data-tp="ddel">Supprimer</button></div>
 <div id="tpdres"></div>
 ${g.size?[...g].map(([k,l])=>`<h3 style="margin:14px 0 6px">${esc(k)} <span class="small muted">· ${l.reduce((a,x)=>a+x[1],0)}</span></h3>${l.sort((a,b)=>tpName(a[0]).localeCompare(tpName(b[0]),'fr')).map(line).join('')}`).join(''):'<div class="empty">Deck vide : cherchez une carte ci-dessus pour l\'ajouter.</div>'}
 <p class="small muted" style="margin-top:12px">Prix : variante la moins chère de chaque carte (tendance Cardmarket). « Possédés » compte toutes les variantes de votre collection.</p>`}
function tpDeckSearch(q){const box=$('#tpdres');if(!box)return;q=tpNorm(q).trim();if(q.length<2){box.innerHTML='';return}const w=q.split(/\s+/);
 const r=cards.filter(c=>w.every(x=>c.k.includes(x))).sort((a,b)=>(ownedCard.get(b.id)?1:0)-(ownedCard.get(a.id)?1:0)).slice(0,24);
 box.innerHTML=r.length?`<div class="tplist">${r.map(c=>`<div class="tpline"><img src="${esc(imgUrl(c,'low'))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" data-open="${esc(c.id)}"><button class="linkbtn tpcn" data-open="${esc(c.id)}">${esc(tpName(c))}<br><span class="small muted">${esc(numOf(c))}</span></button><span class="small muted">${ownedCard.get(c.id)?'possédée ×'+ownedCard.get(c.id):''}</span><span></span><button class="btn sm gold" data-tpq="${esc(c.id)}|1">+ Ajouter</button></div>`).join('')}</div>`:'<p class="small muted">Aucune carte.</p>'}
// Ligne d'une liste importée : « 4 Pikachu », « 4x Pikachu », « Pikachu x4 », « 3 OP01-016 », « 2 Pikachu (SVI 025) »
function tpParseList(t){const out={},miss=[];const byNum=new Map(),byName=new Map();
 // par nom seul : l'impression possédée d'abord, sinon la plus récente (extension la plus récente)
 const sd=c=>(typeof setById!=='undefined'&&setById.get(c.s)?.d)||'',better=(a,b)=>{const oa=ownedCard.get(a.id)?1:0,ob=ownedCard.get(b.id)?1:0;if(oa!==ob)return oa>ob;return sd(a)>sd(b)};
 for(const c of cards){const nm=tpNorm(numOf(c)),short=nm.replace(/\/.*$/,'').trim();for(const k of [nm,short,short.replace(/(\D)0+(\d)/g,'$1$2'),tpNorm(c.l||''),tpNorm(c.id)])if(k&&!byNum.has(k))byNum.set(k,c);
  for(const n of [c.n,c.nf]){if(!n)continue;const k=tpNorm(n),o=byName.get(k);if(!o||better(c,o))byName.set(k,c)}}
 for(let l of String(t).split('\n')){l=l.trim();if(!l||/^(pok[eé]mon|trainer|dresseur|energy|[ée]nergie|total)\b.*:?\s*\d*$/i.test(l))continue;
  let q=1,m=/^(\d+)\s*x?\s+(.+)$/i.exec(l)||/^(.+?)\s+x\s*(\d+)$/i.exec(l);if(m){if(/^\d+$/.test(m[1])){q=+m[1];l=m[2]}else{q=+m[2];l=m[1]}}
  const paren=/\(([^)]+)\)\s*$/.exec(l),nm=l.replace(/\s*\([^)]*\)\s*$/,'').trim();
  // le numéro entre parenthèses n'est retenu que si son nom correspond à celui écrit
  const pn=paren&&byNum.get(tpNorm(paren[1])),same=pn&&[pn.n,pn.nf].some(x=>x&&tpNorm(x).includes(tpNorm(nm)));
  const c=(same?pn:null)||byNum.get(tpNorm(nm))||byName.get(tpNorm(nm))||cards.find(x=>x.k.includes(tpNorm(nm)))||pn;
  if(c)out[c.id]=(out[c.id]||0)+q;else miss.push(l)}
 return {cards:out,miss}}
async function tpClick(e){const t=e.target;
 const go=t.closest('[data-tpgo]');if(go){try{localStorage.setItem('game',go.dataset.tpgo)}catch(x){}location.replace(location.pathname);return true}
 const cd=t.closest('[data-tpcard]');if(cd){const [g,...r]=cd.dataset.tpcard.split('|'),id=r.join('|');if(g===TP_G){openCard(TP_G==='ygo'?+id:id);return true}try{localStorage.setItem('game',g)}catch(x){}location.replace(location.pathname+'#carte='+encodeURIComponent(id));return true}
 const b=t.closest('[data-tp]');const k=b?.dataset.tp;
 if(k==='save'){tpDoExport();return true}if(k==='later'){tpLS.set(TP_G+'-snooze',Date.now()+7*864e5);b.closest('.tpsave')?.remove();return true}
 if(TP_G==='ygo')return false;
 const dk=t.closest('[data-tpd]');if(dk){S.tpd=dk.dataset.tpd;render();scrollTo(0,0);return true}
 const tq=t.closest('[data-tpq]');if(tq){const [id,dlt]=tq.dataset.tpq.split('|'),d=TPD.list.find(x=>x.id===S.tpd);if(!d)return true;d.cards[id]=Math.max(0,(d.cards[id]||0)+ +dlt);if(!d.cards[id])delete d.cards[id];d.up=Date.now();await tpDeckSave();
  const q=$('#tpdq')?.value||'',y=scrollY;render();if(q){$('#tpdq').value=q;tpDeckSearch(q)}scrollTo(0,y);if(+dlt>0)toast('Ajoutée : '+tpName(byId.get(id)));return true}
 if(k==='dnew'){const d={id:'d'+Date.now().toString(36),name:'Nouveau deck',cards:{},up:Date.now()};TPD.list.push(d);await tpDeckSave();S.tpd=d.id;render();setTimeout(()=>$('#tpdq')?.focus(),50);return true}
 if(k==='dimp'){const p=$('#tpimp');if(p){p.hidden=!p.hidden;$('#tpimpt')?.focus()}return true}
 if(k==='dimpok'){const r=tpParseList($('#tpimpt').value);if(!Object.keys(r.cards).length){toast('Aucune carte reconnue');return true}const d={id:'d'+Date.now().toString(36),name:$('#tpimpn').value.trim()||'Deck importé',cards:r.cards,up:Date.now()};TPD.list.push(d);await tpDeckSave();S.tpd=d.id;render();toast(tpCount(d)+' cartes importées'+(r.miss.length?' · non reconnues : '+r.miss.slice(0,5).join(', ')+(r.miss.length>5?'…':''):''));return true}
 if(k==='dback'){S.tpd=null;render();return true}
 if(k==='dcopy'){const d=TPD.list.find(x=>x.id===S.tpd);if(!d)return true;const txt=Object.entries(d.cards).map(([id,q])=>{const c=byId.get(id);return c?q+' '+c.n+' ('+numOf(c)+')':''}).filter(Boolean).join('\n');try{await navigator.clipboard.writeText(txt);toast('Liste copiée')}catch(x){toast('Copie refusée par le navigateur')}return true}
 if(k==='ddel'){const i=TPD.list.findIndex(x=>x.id===S.tpd);if(i<0)return true;const [d]=TPD.list.splice(i,1);await tpDeckSave();S.tpd=null;render();
  if(typeof toastUndo==='function')toastUndo('Deck « '+d.name+' » supprimé',async()=>{TPD.list.push(d);await tpDeckSave();render()});return true}
 return false}
function tpInput(e){const t=e.target;if(t.id==='tpq'){clearTimeout(tpQT);tpQT=setTimeout(()=>tpSearch(t.value),250);return true}
 if(t.id==='tpdq'){clearTimeout(tpQT);tpQT=setTimeout(()=>tpDeckSearch(t.value),200);return true}return false}
async function tpChange(e){const t=e.target;if(t.id==='tpdname'){const d=TPD.list?.find(x=>x.id===S.tpd);if(d){d.name=t.value.trim()||'Deck';d.up=Date.now();await tpDeckSave();toast('Deck renommé')}return true}return false}
// Écouteurs en phase de capture : passent avant ceux du jeu, qui ne voient pas ces éléments
document.addEventListener('click',e=>{if(e.target.closest?.('[data-tp],[data-tpgo],[data-tpcard],[data-tpd],[data-tpq]')){e.stopPropagation();e.preventDefault();tpClick(e)}},true);
document.addEventListener('input',e=>{if(e.target.id==='tpq'||e.target.id==='tpdq'){e.stopPropagation();tpInput(e)}},true);
document.addEventListener('change',e=>{if(e.target.id==='tpdname'){e.stopPropagation();tpChange(e)}},true);
// Appelé à la fin de chaque rendu du jeu
let tpPersist=false;
function tpAfter(){if(!tpPersist){tpPersist=true;try{navigator.storage?.persist?.()}catch(e){}if(TP_G!=='ygo')tpDeckLoad();if(typeof tsLoad==='function')tsLoad()}
 tpSum();tpBackup();if(typeof tsAfter==='function')tsAfter()}
// Onglet Σ des jeux : page d'ensemble dans le classeur ouvert
function tpEnsGo(){if(location.hash==='#ensemble')render();else location.hash='ensemble'}
