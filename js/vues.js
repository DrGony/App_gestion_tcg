/* Classeur YGO : vues des onglets, échanges, alertes de prix, statistiques, fiche carte, images françaises (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Vues ---------- */
function render(){const v=$('#view');document.querySelectorAll('#tabs a').forEach(a=>{if(a.dataset.v===S.view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const cur=$('#tabs a[aria-current]');$('#menucur').innerHTML=cur?cur.innerHTML:'Menu';newsDot();netPill();
 if(!cards.length&&S.view!=='reglages'){v.innerHTML=viewWelcome();return}
 v.innerHTML=({extensions:S.set?viewSet:viewSets,recherche:viewSearch,collection:viewCollection,'a-venir':viewUpcoming,reglages:viewSettings,decks:S.deck?viewDeck:viewDecks,achats:viewBuy,meta:viewMeta,archetypes:S.arch?viewArch:viewArchs,scanner:viewScanner,echange:viewEchange,draft:viewDraft,tournois:viewTournois,ensemble:tpEnsemble,scelle:tsView}[S.view]||viewSets)();hookImgs(v);if(S.view==='scanner')scanAttach();if(S.view==='reglages'){fillStorage();rgFold()}if(S.view==='collection')fillColHist();navSync();tpAfter()}

// Pourcentage de complétion : 100 % seulement si tout est possédé, « < 1 % » plutôt que 0 % dès la première version
const pcTxt=(h,t)=>!t?'':h>=t?'100 %':h&&h/t<.01?'< 1 %':Math.floor(h/t*100)+' %';
let autoBase=false; // premier lancement : base en cours de téléchargement automatique
function viewWelcome(){const cols=['#c4733a','#18917f','#a8336f','#7b4fa8','#1f5fa8'];return `<section class="hero"><div><h1>Votre collection Yu-Gi-Oh!, classée par extension</h1><p class="muted">L'application télécharge une fois la base complète des cartes (YGOPRODeck, noms en français quand ils existent) et l'enregistre sur cet appareil. Les images sont gardées en local au fur et à mesure, ou d'un coup par extension.</p><ul><li>Toutes les extensions TCG, carte par carte avec code et rareté</li><li>Votre collection : quantité, état, langue, édition, notes</li><li>Cartes mises en vente, avec votre prix</li><li>Recherche et filtres, extensions à venir</li></ul><button class="btn main" id="getbase"${autoBase?' disabled':''}>${autoBase?'Téléchargement en cours…':'Télécharger la base de cartes'}</button><p class="small muted" id="baseprog" style="margin-top:10px">${autoBase?'Téléchargement automatique de la base de cartes et des prix du jour, une seule fois.':'Environ 20 à 40 Mo de données, une seule fois.'}</p>${FIREBASE&&!SY.user?'<p class="small muted" style="margin-top:14px">Vous avez déjà un compte ? <button class="btn sm" id="login">Se connecter avec Google</button></p>':''}</div><div class="fan" aria-hidden="true">${cols.map((c,i)=>`<div style="background:linear-gradient(160deg,${c},#1b1626);transform:translateX(-50%) rotate(${(i-2)*11}deg)"></div>`).join('')}</div></section>`}

function setProgress(s){let have=0;for(const p of s.prints)if(ownedPrint.get(p.k))have++;return [have,s.prints.length]}
function setCardsProgress(s){const all=new Set(),own=new Set();for(const p of s.prints){all.add(p.c.id);if(ownedPrint.get(p.k))own.add(p.c.id)}return [own.size,all.size]}
// Image de la boîte ou du booster d'une extension (YGOPRODeck, ~100 × 157 px ; absente pour ~12 % des extensions : l'image disparaît)
const setImg=s=>'https://images.ygoprodeck.com/images/sets/'+encodeURIComponent(s.set_code)+'.jpg';
function viewSets(){const q=norm(S.setQ);let list=sets.filter(s=>s.prints.length&&(!q||norm(s.set_name+' '+(s.nf||'')+' '+s.set_code).includes(q)));
 if(S.setF==='started')list=list.filter(s=>setProgress(s)[0]>0);
 if(S.setF==='upcoming')list=list.filter(s=>s.tcg_date>ymd());
 const shown=list.slice(0,S.setN);
 return `<div class="head"><h1>Extensions</h1><span class="muted">${list.length.toLocaleString('fr-FR')} extensions · triées de la plus récente à la plus ancienne</span></div>
 <div class="bar"><input type="search" id="setq" placeholder="Nom français ou anglais, ou code (ex. LEDE, Cauchemar Fantôme)" value="${esc(S.setQ)}"><select id="setf"><option value="all">Toutes</option><option value="started"${S.setF==='started'?' selected':''}>Commencées</option><option value="upcoming"${S.setF==='upcoming'?' selected':''}>Pas encore sorties</option></select></div>
 <div class="sets">${shown.map(s=>{const [h,t]=setProgress(s);return `<button class="set yset" data-set="${esc(s.set_name)}"><span class="box"><img src="${esc(setImg(s))}" alt="" loading="lazy" onerror="this.remove()"></span><span class="code">${esc(s.set_code)}</span><span class="nm">${esc(setFr(s))}${s.nf?` <span class="small muted">· ${esc(s.set_name)}</span>`:''}</span><span class="small muted num">${fmtDate(s.tcg_date)}</span><span class="prog"><span class="meter"><i style="width:${t?h/t*100:0}%"></i></span><span class="num" title="versions possédées">${h}/${t}</span><b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></button>`}).join('')||'<div class="empty">Aucune extension ne correspond.</div>'}</div>
 ${list.length>S.setN?'<div class="more"><button class="btn" id="setmore">Afficher plus</button></div>':''}`}

function viewSet(){const s=setByName.get(S.set);if(!s){S.set=null;return viewSets()}const [h,t]=setProgress(s),[hc,tc]=setCardsProgress(s);let qty=0,val=0;
 const keys=new Set(s.prints.map(p=>p.k));for(const e of col)if(keys.has(pk(e.code,e.rarity))){qty+=e.qty;val+=entCM(e)*e.qty}
 const own=s.prints.filter(p=>ownedPrint.get(p.k)),miss=s.prints.filter(p=>!ownedPrint.get(p.k));const show=S.setShow||'all';
 const grid=l=>`<div class="grid">${l.map(p=>tile(p.c,p)).join('')}</div>`;
 let body;
// tri par prix (demande du 08/12/2026) : ordre de l'extension par défaut ; versions sans prix à la fin
 const pv=p=>cmOf(p.c.id,p.code,p.rar).v||0,srt=l=>S.setSort==='pd'||S.setSort==='pa'?[...l].sort((a,b)=>{const x=pv(a),y=pv(b);return !x-!y||(S.setSort==='pd'?y-x:x-y)}):l;
body=grid(srt(show==='own'?own:show==='miss'?miss:s.prints));
 return `<button class="btn sm" id="back">← Toutes les extensions</button>
 <div class="sethead"><div class="ysethd"><img class="ysetimg" src="${esc(setImg(s))}" alt="" onerror="this.remove()"><div><span class="muted">${esc(s.set_code)} · sortie TCG ${fmtDate(s.tcg_date)}</span><h1 style="font-size:clamp(28px,4.5vw,42px);margin-top:4px">${esc(setFr(s))}</h1>${s.nf?`<div class="muted">${esc(s.set_name)}</div>`:''}</div></div>
 <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center"><div><div class="big">${h}<span class="muted" style="font-size:22px">/${t}</span></div><span class="small muted">versions (carte + rareté) · <b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></div><div><div class="big">${hc}<span class="muted" style="font-size:22px">/${tc}</span></div><span class="small muted">cartes différentes · <b class="pc${tc&&hc>=tc?' full':''}">${pcTxt(hc,tc)}</b></span></div><div><div class="big">${qty}</div><span class="small muted">exemplaires</span></div><div><div class="big num" style="font-size:30px">${eur(val)}</div><span class="small muted">valeur Cardmarket de mes versions</span></div><button class="btn" id="setimgs">Enregistrer les images</button></div></div>
 <p class="small muted" style="margin:0">CM = prix tendance Cardmarket de la version. « ≈ » : rareté déduite (même carte en plusieurs raretés dans l\'extension). « dès » : version non reliée, prix minimum de la carte. ${cmg?'Guide du '+fmtDate(cmg.date.slice(0,10)):'Importez le guide des prix dans Réglages.'}</p>
 <div class="bar"><select id="setshow">${opt('all','Toutes les cartes de l\'extension',show)}${opt('own','Seulement mes versions',show)}${opt('miss','Seulement celles qui me manquent',show)}</select><select id="setsort" aria-label="Tri">${opt('',"Ordre de l'extension",S.setSort||'')}${opt('pd','Prix : du plus cher',S.setSort)}${opt('pa','Prix : du moins cher',S.setSort)}</select></div>
 ${body}`}

function searchResults(){const q=norm(S.q),qs=norm(S.inSet);let r=cards;
 // aussi les cartes des archétypes dont le nom (anglais ou traduit, ex. « marqué » → Branded) correspond à la recherche
 S.qArch=q?archMatch(S.q):[];const aids=new Set(S.qArch.flatMap(a=>(archMap().get(a)||[]).map(c=>c.id)));
 if(q)r=r.filter(c=>c.k.includes(q)||aids.has(c.id)||(S.inText&&norm(descOf(c)).includes(q)));
 if(S.cat)r=r.filter(c=>category(c)===S.cat);
 if(S.attr)r=r.filter(c=>c.at===S.attr);
 if(S.race)r=r.filter(c=>c.r===S.race);
 if(S.lvl)r=r.filter(c=>String(c.l)===S.lvl);
 if(S.rar)r=r.filter(c=>c.s.some(p=>p[2]===S.rar));
 if(qs)r=r.filter(c=>c.s.some(p=>norm(p[0]+' '+setFrN(p[0])+' '+p[1]).includes(qs)));
 if(S.owned)r=r.filter(c=>ownedCard.get(c.id));
 const so={name:(a,b)=>nameOf(a).localeCompare(nameOf(b),'fr'),atk:(a,b)=>(b.a??-1)-(a.a??-1),price:(a,b)=>b.p-a.p,date:(a,b)=>(b.dt||'').localeCompare(a.dt||'')}[S.sort];
 return [...r].sort(aids.size?((a,b)=>(aids.has(b.id)-aids.has(a.id))||(so?so(a,b):0)):so)} // cartes de l'archétype trouvé en tête
function opt(v,l,cur){return `<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`}
// Recherches récentes (8 dernières, gardées quand on ouvre une carte depuis Recherche)
function qRec(){try{return JSON.parse(localStorage.getItem('qrecent')||'[]')}catch(e){return []}}
function qRecAdd(q){q=(q||'').trim();if(q.length<2)return;const l=[q,...qRec().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,8);localStorage.setItem('qrecent',JSON.stringify(l))}
function viewSearch(){const r=searchResults();
 return `<div class="head"><h1>Recherche</h1><span class="muted" id="rcount">${r.length.toLocaleString('fr-FR')} cartes</span></div>
 <div class="bar"><input type="search" id="q" placeholder="Nom de carte : français, anglais, allemand, italien, espagnol, portugais" value="${esc(S.q)}" autocomplete="off"><label class="chk"><input type="checkbox" id="intext"${S.inText?' checked':''}> Chercher aussi dans le texte</label></div>
 ${!S.q.trim()&&qRec().length?`<div class="qrec"><span class="small muted">Recherches récentes :</span>${qRec().map(x=>`<button class="btn sm" data-qrec="${esc(x)}">${esc(x)}</button>`).join('')}<button class="btn sm" data-qrec="" title="Effacer les recherches récentes" aria-label="Effacer les recherches récentes">×</button></div>`:''}
 <div class="bar">
  <select id="fcat">${opt('','Toutes catégories',S.cat)}${opt('monster','Monstres (Main Deck)',S.cat)}${opt('extra','Monstres Extra Deck',S.cat)}${opt('spell','Magies',S.cat)}${opt('trap','Pièges',S.cat)}</select>
  <select id="fattr">${opt('','Tous attributs',S.attr)}${Object.entries(ATTR).map(([k,v])=>opt(k,v,S.attr)).join('')}</select>
  <select id="frace">${opt('','Tous types',S.race)}${[...races].sort((a,b)=>trRace(a).localeCompare(trRace(b),'fr')).map(x=>opt(x,trRace(x),S.race)).join('')}</select>
  <select id="flvl">${opt('','Niveau / Rang / Lien',S.lvl)}${Array.from({length:14},(_,i)=>opt(i,'Niveau '+i,S.lvl)).join('')}</select>
  <select id="frar">${opt('','Toutes raretés',S.rar)}${rarities.map(x=>opt(x,rarFr(x),S.rar)).join('')}</select>
  <input type="text" id="fset" placeholder="Extension ou code" value="${esc(S.inSet)}" style="width:190px">
  <select id="fsort">${opt('name','Tri : nom',S.sort)}${opt('date','Tri : plus récentes',S.sort)}${opt('price','Tri : prix',S.sort)}${opt('atk','Tri : ATK',S.sort)}</select>
  <label class="chk"><input type="checkbox" id="fowned"${S.owned?' checked':''}> Possédées</label>
  <button class="btn sm" id="freset">Effacer les filtres</button>
 </div>
 ${S.qArch?.length?`<p class="small muted">Avec toutes les cartes de l'archétype ${S.qArch.slice(0,4).map(a=>`<b>${esc(a)}</b>`).join(', ')}${S.qArch.length>4?'…':''} (nom anglais ou traduit).</p>`:''}
 <div class="grid" id="results">${r.slice(0,S.n).map(c=>tile(c)).join('')}</div>${r.length?'':'<div class="empty">Aucune carte trouvée.</div>'}
 ${r.length>S.n?'<div class="more"><button class="btn" id="smore">Afficher plus</button></div>':''}`}

// Emplacements physiques déjà utilisés (classeur, page, boîte…), triés « Classeur 2 » avant « Classeur 10 »
function locList(){return [...new Set(col.map(e=>e.loc).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}))}
function colRows(){const q=norm(S.cq);let r=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c);
 if(q)r=r.filter(x=>x.c.k.includes(q)||norm(x.e.code+' '+x.e.setName+' '+setFrN(x.e.setName)+' '+(x.e.note||'')+' '+(x.e.loc||'')).includes(q));
 if(S.cc)r=r.filter(x=>x.e.cond===S.cc);if(S.csale)r=r.filter(x=>x.e.sale);if(S.cloc)r=r.filter(x=>S.cloc==='-'?!x.e.loc:x.e.loc===S.cloc);
 const so={added:(a,b)=>(b.e.added||'').localeCompare(a.e.added||''),name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'),value:(a,b)=>entCM(b.e)*b.e.qty-entCM(a.e)*a.e.qty,set:(a,b)=>(a.e.code||'').localeCompare(b.e.code||'',undefined,{numeric:true}),loc:(a,b)=>(!a.e.loc-!b.e.loc)||(a.e.loc||'').localeCompare(b.e.loc||'','fr',{numeric:true})||(a.e.code||'').localeCompare(b.e.code||'',undefined,{numeric:true})}[S.csort];return r.sort(so)}
/* ---------- Échanges entre amis ---------- */
// Lien sans serveur : #echange=<JSON compressé (deflate-raw) en base64url>, avec seulement des ids de cartes et des quantités :
// h = cartes à échanger (exemplaires en vente + au-delà de 3 par carte), w = cartes voulues (liste de souhaits + manquantes des decks).
// Celui qui ouvre le lien voit ce que chacun peut donner à l'autre, calculé avec SA collection.
function xchMine(){const own=new Map(),sale=new Map();for(const e of col){own.set(e.cardId,(own.get(e.cardId)||0)+e.qty);if(e.sale)sale.set(e.cardId,(sale.get(e.cardId)||0)+Math.min(e.qty,e.saleQty||e.qty))}
 const h=new Map();for(const [id,n] of own){const q=Math.max(sale.get(id)||0,n-3);if(q>0)h.set(id,q)}
 const need=new Map();for(const d of decks){const cnt=new Map();for(const id of allIds(d))cnt.set(id,(cnt.get(id)||0)+1);for(const [id,n] of cnt)need.set(id,Math.max(need.get(id)||0,n))}
 for(const [k,n] of Object.entries(wish))need.set(+k,Math.max(need.get(+k)||0,n));const w=new Map();for(const [id,n] of need){const q=n-(own.get(id)||0);if(q>0)w.set(id,q)}return {h,w}}
const b64u=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function xchLink(){const {h,w}=xchMine();const flat=m=>{let p=0;return [...m].sort((a,b)=>a[0]-b[0]).flatMap(([id,q])=>{const d=id-p;p=id;return [d,q]})};const j=JSON.stringify({v:2,d:ymd(),h:flat(h),w:flat(w)});
 const z=new Uint8Array(await new Response(new Blob([j]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
 return {url:location.href.split('#')[0]+'#echange='+b64u(z),nh:h.size,nw:w.size}}
async function xchShare(){if(!col.length&&!Object.keys(wish).length&&!decks.length){toast('Ajoutez d\'abord des cartes, des decks ou une liste de souhaits');return}
 try{const {url,nh,nw}=await xchLink();const txt='Mes échanges Yu-Gi-Oh! : '+nh+' carte(s) à échanger, '+nw+' recherchée(s)';
  if(navigator.share){try{await navigator.share({title:'Échange Yu-Gi-Oh!',text:txt,url});return}catch(e){if(e.name==='AbortError')return}}
  await navigator.clipboard.writeText(url);toast('Lien d\'échange copié : envoyez-le à votre ami')}catch(e){toast('Lien impossible à créer ici')}}
async function xchRead(raw){const z=ub64u(raw);const j=JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
 const m=a=>{const r=new Map();let id=0;for(let i=0;i+1<(a||[]).length;i+=2){id=j.v>=2?id+(+a[i]):+a[i];if(byId.get(id))r.set(id,Math.max(1,a[i+1]|0))}return r};return {d:j.d||'',h:m(j.h),w:m(j.w)}}
function xchList(m,title,empty){const its=[...m].map(([id,q])=>({c:byId.get(id),q})).filter(x=>x.c).map(x=>({...x,v:cardUnit(x.c)})).sort((a,b)=>b.v-a.v);const tot=its.reduce((t,x)=>t+x.v*x.q,0);
 return `<div class="panel"><h2 style="margin:0 0 4px">${title}</h2><p class="small muted" style="margin:0 0 8px">${its.length?its.reduce((t,x)=>t+x.q,0)+' carte(s) · environ '+eur(tot):empty}</p>${its.length?`<ul class="xlist">${its.map(x=>`<li><div class="thumb"><img data-k="s${x.c.im[0]||x.c.id}" alt=""></div><button class="cn" data-open="${x.c.id}">${esc(nameOf(x.c))}</button><span class="num">${x.q>1?'×'+x.q:''}</span><span class="num muted small">${x.v?eur(x.v):'—'}</span></li>`).join('')}</ul>`:''}</div>`}
function viewEchange(){if(!S.xch){if(!S.xerr)xchRead(S.xraw||'').then(x=>{S.xch=x;render()},()=>{S.xerr=true;render()});
  return `<div class="head"><h1>Échange</h1></div>${S.xerr?'<div class="empty">Ce lien d\'échange est illisible (coupé ou modifié ?). Demandez à votre ami de le renvoyer.</div>':'<p class="muted">Lecture du lien…</p>'}`}
 if(!cards.length)return `<div class="head"><h1>Échange</h1></div><div class="empty">Téléchargez d'abord la base de cartes (Réglages).</div>`;
 const me=xchMine(),x=S.xch,give=new Map(),get=new Map();
 for(const [id,q] of x.h){const n=Math.min(q,me.w.get(id)||0);if(n)get.set(id,n)}for(const [id,q] of x.w){const n=Math.min(q,me.h.get(id)||0);if(n)give.set(id,n)}
 return `<div class="head"><h1>Échange avec un ami</h1><span class="muted">Lien créé le ${esc(fmtDate(x.d))} · comparé à votre collection, vos decks et votre liste de souhaits</span><button class="btn main" id="xshare">Envoyer mon lien en retour</button></div>
 <div class="xgrid">${xchList(get,'Ce que vous pouvez recevoir','Rien de ce que vous cherchez dans ses cartes à échanger.')}${xchList(give,'Ce que vous pouvez donner','Rien de ce qui est recherché parmi vos cartes à échanger (exemplaires en vente ou au-delà de 3).')}</div>
 <details class="panel" style="margin-top:14px"><summary>Toutes ses cartes à échanger (${x.h.size}) et recherchées (${x.w.size})</summary><div class="xgrid" style="margin-top:10px">${xchList(x.h,'À échanger','Aucune.')}${xchList(x.w,'Recherchées','Aucune.')}</div></details>
 <p class="small muted">Vos cartes à échanger : celles mises en vente et les exemplaires au-delà de 3 d'une même carte. Vos cartes recherchées : votre liste de souhaits et ce qui manque à vos decks. Les prix sont ceux de la version la moins chère.</p>`}

/* ---------- Alertes de prix ---------- */
// Versions possédées + liste de souhaits (version la moins chère) dont le prix tendance s'écarte de la moyenne des ventes
// (7 jours avec les données quotidiennes, sinon 30 jours) d'au moins settings.alertPct %. Cartes de moins de 1 € ignorées (bruit).
function priceMoves(){const th=settings.alertPct??20;if(!cmg?.map||!th)return null;const seen=new Map();
 for(const e of col){const k=pk(e.code,e.rarity),x=seen.get(k);if(x)x.q+=e.qty;else seen.set(k,{c:byId.get(e.cardId),code:e.code,rar:e.rarity,q:e.qty,w:false})}
 for(const id of Object.keys(wish)){const c=byId.get(+id),b=c&&cheapestPrint(c);if(b&&!seen.has(pk(b.code,b.rar)))seen.set(pk(b.code,b.rar),{c,code:b.code,rar:b.rar,q:0,w:true})}
 const up=[],down=[];let basis='30 j';for(const [k,x] of seen){const g=cmg.map[k];if(!x.c||!g||!(g[0]>=1))continue;const ref=g[5]>0?g[5]:g[2];if(g[5]>0)basis='7 j';if(!(ref>0))continue;
  const ch=(g[0]-ref)/ref*100;if(Math.abs(ch)<th||ref<.5||Math.abs(g[0]-ref)<.5)continue;(ch>0?up:down).push({...x,v:g[0],ref,ch})}
 up.sort((a,b)=>b.ch-a.ch);down.sort((a,b)=>a.ch-b.ch);return {up,down,th,basis}}
function alertsBlock(){const m=priceMoves(),h=wishHits(),mv=m&&(m.up.length+m.down.length);
 const hits=h.length?`<div class="panel" style="margin-bottom:14px;border-color:var(--ok)"><b>♥ ${h.length} souhait${h.length>1?'s':''} sous votre prix cible</b><ul class="xlist" style="margin-top:8px">${h.map(x=>`<li><div class="thumb"><img data-k="s${x.c.im[0]||x.c.id}" alt=""></div><button class="cn" data-open="${x.c.id}">${esc(nameOf(x.c))}</button><span class="small muted">cible ${eur(x.t)}</span><span class="num small okc">${eur(x.v)}</span></li>`).join('')}</ul><p class="small muted" style="margin:4px 0 0">Prix de la version la moins chère (tendance Cardmarket). Le prix cible se règle dans la fiche de la carte.</p></div>`:'';
 if(!mv)return hits;
 const li=x=>`<li><div class="thumb"><img data-k="s${x.c.im[0]||x.c.id}" alt=""></div><button class="cn" data-open="${x.c.id}" data-code="${esc(x.code)}" data-rar="${esc(x.rar)}">${x.w?'♥ ':''}${esc(nameOf(x.c))}</button><span class="chg ${chgCls(x.ch)}">${pct(x.ch)}</span><span class="num small">${eur(x.v)}</span></li>`;
 const col2=(t,a)=>`<div><h3 class="small muted" style="margin:0 0 4px">${t} (${a.length})</h3>${a.length?`<ul class="xlist">${a.slice(0,8).map(li).join('')}</ul>${a.length>8?`<p class="small muted">… et ${a.length-8} autre(s)</p>`:''}`:'<p class="small muted">Aucune.</p>'}</div>`;
 return hits+`<details class="panel" style="margin-bottom:14px"${S.alOpen?' open':''} id="alerts"><summary><b>Prix qui bougent</b> <span class="small muted">· ${m.up.length} en hausse, ${m.down.length} en baisse de plus de ${m.th} % (prix tendance comparé à la moyenne des ventes sur ${m.basis}) · ♥ = liste de souhaits</span></summary>
 <div class="xgrid" style="margin-top:10px">${col2('En hausse',m.up)}${col2('En baisse',m.down)}</div></details>`}

/* ---------- Statistiques de collection ---------- */
// Calculées seulement à l'ouverture du panneau (#cstats) : valeur par extension (+ complétion), versions les plus chères,
// répartition par rareté / langue / état / édition, exemplaires ajoutés par mois (12 derniers mois).
function barRows(rows,fmt=v=>v.toLocaleString('fr-FR')){const mx=Math.max(1,...rows.map(r=>r[1]));return `<table class="sbar">${rows.map(([l,v,extra])=>`<tr><td>${l}</td><td class="sbarc"><span style="width:${v?Math.max(1,v/mx*100):0}%"></span></td><td class="r num">${fmt(v)}${extra?` <span class="small muted">${extra}</span>`:''}</td></tr>`).join('')}</table>`}
function fillStats(){const el=$('#cstatsin');if(!el)return;if(!col.length){el.innerHTML='<p class="small muted">Aucune carte.</p>';return}
 const bySet=new Map(),cnt={rar:new Map(),lang:new Map(),cond:new Map(),ed:new Map()},month=new Map(),vers=new Map();
 const add=(m,k,q)=>m.set(k,(m.get(k)||0)+q);
 for(const e of col){const u=entCM(e),k=e.setName||'—',s=bySet.get(k)||{v:0,q:0};s.v+=u*e.qty;s.q+=e.qty;bySet.set(k,s);
  add(cnt.rar,rarFr(e.rarity||'—'),e.qty);add(cnt.lang,e.lang||'—',e.qty);add(cnt.cond,(CONDS.find(x=>x[0]===e.cond)||[0,e.cond||'—'])[1],e.qty);add(cnt.ed,(EDS.find(x=>x[0]===(e.ed||'unl'))||[0,'—'])[1],e.qty);
  if(e.added)add(month,e.added.slice(0,7),e.qty);const vk=pk(e.code,e.rarity);if(!vers.has(vk)&&u>0)vers.set(vk,{e,u})}
 const comp=new Map(sets.map(st=>[st.set_name,st]));
 const topSets=[...bySet].sort((a,b)=>b[1].v-a[1].v).slice(0,12).map(([n,s])=>{const st=comp.get(n);const own=st?st.prints.filter(p=>ownedPrint.get(p.k)).length:0;return [esc(setFrN(n)),s.v,st?Math.round(own/st.prints.length*100)+' % complète':'']});
 const topV=[...vers.values()].sort((a,b)=>b.u-a.u).slice(0,10);
 const now=new Date(),months=[];for(let i=11;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');months.push([d.toLocaleDateString('fr-FR',{month:'short',year:'2-digit'}),month.get(k)||0])}
 const top=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>[esc(k),v]);
 el.innerHTML=`<div class="sgrid"><div><h3>Valeur par extension</h3>${barRows(topSets,eur)}</div>
 <div><h3>Versions les plus chères</h3><ul class="xlist">${topV.map(({e,u})=>{const c=byId.get(e.cardId);return c?`<li><div class="thumb"><img data-k="s${c.im[0]||c.id}" alt=""></div><button class="cn" data-open="${c.id}" data-code="${esc(e.code)}" data-rar="${esc(e.rarity)}">${esc(nameOf(c))}</button><span class="small muted">${esc(e.code)} · ${esc(rarFr(e.rarity))}</span><span class="num">${eur(u)}</span></li>`:''}).join('')}</ul></div>
 <div><h3>Exemplaires ajoutés par mois</h3>${barRows(months)}</div>
 <div><h3>Raretés</h3>${barRows(top(cnt.rar))}</div><div><h3>Langues</h3>${barRows(top(cnt.lang))}</div><div><h3>États</h3>${barRows(top(cnt.cond))}</div><div><h3>Éditions</h3>${barRows(top(cnt.ed))}</div></div>`;hookImgs(el)}
document.addEventListener('toggle',e=>{if(e.target.id==='cstats'&&e.target.open)fillStats();if(e.target.id==='alerts')S.alOpen=e.target.open},true);

function viewCollection(){let n=0,val=0,valUsd=0,saleN=0,saleV=0;let paidN=0,paidS=0,paidV=0;for(const e of col){n+=e.qty;val+=entCM(e)*e.qty;if(e.paid!=null){paidN+=e.qty;paidS+=e.paid*e.qty;paidV+=entCM(e)*e.qty}valUsd+=entPrice(e)*e.qty;if(e.sale){const sq=e.saleQty||e.qty;saleN+=sq;saleV+=(+e.salePrice||0)*sq}}
 const rows=colRows();
 return `<div class="head"><h1>Ma collection</h1><span class="muted">Valeur Cardmarket version par version${cmg?' · guide du '+fmtDate(cmg.date.slice(0,10)):' · importez le guide des prix dans Réglages'}</span><button class="btn main" id="scanopen">Scanner des cartes</button><button class="btn" id="xshare" title="Un lien à envoyer à un ami : il verra ce que vous pouvez vous échanger">Échanger avec un ami</button></div>
 <div class="stats"><div class="stat"><b class="num">${n.toLocaleString('fr-FR')}</b><span>exemplaires</span></div><div class="stat"><b class="num">${ownedCard.size.toLocaleString('fr-FR')}</b><span>cartes différentes</span></div><div class="stat"><b class="num">${eur(val)}</b><span>valeur Cardmarket · ${usd(valUsd)} TCGplayer</span></div><div class="stat"><b class="num">${saleN}</b><span>en vente · ${eur(saleV)} demandés</span></div>${paidN?`<div class="stat"><b class="num ${paidV>=paidS?'gain':'loss'}">${paidV>=paidS?'+':'−'}${eur(Math.abs(paidV-paidS))}</b><span>plus-value · ${paidN} ex. payés ${eur(paidS)}</span></div>`:''}</div>
 ${alertsBlock()}${col.length?'<details class="panel" id="cstats" style="margin-bottom:14px"><summary><b>Statistiques</b> <span class="small muted">· valeur par extension, cartes les plus chères, raretés, langues, ajouts par mois</span></summary><div id="cstatsin" style="margin-top:10px"><p class="small muted">Calcul…</p></div></details>':''}
 <div class="bar"><input type="search" id="cq" placeholder="Filtrer : nom, code, extension, note" value="${esc(S.cq)}"><select id="cc">${opt('','Tous états',S.cc)}${CONDS.map(([k,l])=>opt(k,l,S.cc)).join('')}</select><select id="csort">${opt('added','Tri : ajout récent',S.csort)}${opt('name','Tri : nom',S.csort)}${opt('value','Tri : valeur',S.csort)}${opt('set','Tri : code d\'extension',S.csort)}${opt('loc','Tri : emplacement',S.csort)}</select>${locList().length?`<select id="cloc" aria-label="Emplacement">${opt('','Tous emplacements',S.cloc)}${opt('-','Sans emplacement',S.cloc)}${locList().map(l=>opt(l,l,S.cloc)).join('')}</select>`:''}<label class="chk"><input type="checkbox" id="csale"${S.csale?' checked':''}> En vente uniquement</label>${col.length?'<button class="btn sm" id="cselallb" title="Sélectionner toutes les entrées filtrées pour les modifier ensemble">Tout sélectionner</button>':''}</div>
 ${col.length&&canAuto()&&cmg?.auto?'<div class="panel viz" id="colhist" style="margin-bottom:14px"></div>':''}
 ${col.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="csel"><input type="checkbox" id="cselall" aria-label="Tout sélectionner (cartes filtrées)"${rows.length&&rows.every(x=>S.csel.has(x.e.id))?' checked':''}></th><th class="th"></th><th>Carte</th><th>Code · rareté</th><th>État</th><th>Langue · éd.</th><th class="r">Qté</th><th>Vente</th><th class="r">Cardmarket</th><th class="r">Valeur</th><th></th></tr></thead><tbody>${rows.slice(0,S.cn).map(({e,c})=>`<tr><td class="csel"><input type="checkbox" data-csel="${esc(e.id)}" aria-label="Sélectionner"${S.csel.has(e.id)?' checked':''}></td><td class="th"><div class="thumb"><img data-k="s${c.im[0]||c.id}" alt=""></div></td><td><button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button>${e.loc?`<div class="small"><span class="locp">${esc(e.loc)}</span></div>`:''}${e.note?`<div class="small muted">${esc(e.note)}</div>`:''}</td><td><span class="num">${esc(e.code||'—')}</span> <span class="small muted">${esc(rarFr(e.rarity))}</span></td><td>${esc((CONDS.find(x=>x[0]===e.cond)||['',''])[1])}</td><td>${esc(e.lang)} · ${esc((EDS.find(x=>x[0]===e.ed)||['',''])[1])}</td><td class="r num"><span class="cqty"><button class="qb" data-cqty="-${esc(e.id)}" aria-label="Un exemplaire de moins">−</button><b>${e.qty}</b><button class="qb" data-cqty="+${esc(e.id)}" aria-label="Un exemplaire de plus">+</button></span></td><td>${e.sale?`<span class="pill on">${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:'<span class="pill">Non</span>'}</td><td class="r num">${(()=>{const m=entCMinfo(e);return `<a class="cm${m.bold?'':' ap'}" href="${cmLink(e.cardId,e.code,e.rarity,e.lang)}" target="_blank" rel="noopener" style="text-decoration:none">${m.txt} ↗</a>`})()}<div class="small muted">${usdS(entPrice(e))}</div></td><td class="r num">${eur(entCM(e)*e.qty)}${e.paid!=null?(()=>{const g=(entCM(e)-e.paid)*e.qty;return `<div class="small ${g>=0?'gain':'loss'}" title="Payé ${eur(e.paid)} l'unité">${g>=0?'+':'−'}${eur(Math.abs(g))}</div>`})():''}</td><td><button class="btn sm" data-edit="${esc(e.id)}">Modifier</button></td></tr>`).join('')}</tbody></table></div>${rows.length>S.cn?`<div class="bar" style="justify-content:center;margin-top:10px"><button class="btn" id="cmore">Afficher ${Math.min(500,rows.length-S.cn)} de plus</button><span class="small muted">${S.cn.toLocaleString("fr-FR")} sur ${rows.length.toLocaleString("fr-FR")} entrées</span></div>`:""}<div id="cbulk" class="cbulk"${S.csel.size?'':' hidden'}>${bulkBar()}</div>${rows.length?'':'<div class="empty" style="margin-top:12px">Aucune entrée ne correspond aux filtres.</div>'}`:'<div class="empty">Votre collection est vide. Ouvrez une extension et touchez « + » sous une carte, ou ouvrez une carte pour l\'ajouter avec son état.</div>'}`}

// Sélection multiple (Collection) : état, langue, édition, vente ou suppression de plusieurs entrées d'un coup
function bulkBar(){const sel=col.filter(e=>S.csel.has(e.id)),n=sel.length;if(!n)return '';const ex=sel.reduce((a,e)=>a+e.qty,0);
 return `<b>${n} sélectionnée${n>1?'s':''}</b> <span class="small muted">${ex} ex.</span>
 <select data-bulk="cond" aria-label="Changer l'état">${opt('','État…','')}${CONDS.map(([k,l])=>opt(k,l,'')).join('')}</select>
 <select data-bulk="lang" aria-label="Changer la langue">${opt('','Langue…','')}${LANGS.map(l=>opt(l,l,'')).join('')}</select>
 <select data-bulk="ed" aria-label="Changer l'édition">${opt('','Édition…','')}${EDS.map(([k,l])=>opt(k,l,'')).join('')}</select>
 <select data-bulk="loc" aria-label="Changer l'emplacement">${opt('','Emplacement…','')}${locList().map(l=>opt(l,l,'')).join('')}${opt('+','Nouvel emplacement…','')}${opt('-','Retirer l\'emplacement','')}</select>
 <button class="btn sm" data-bulkdo="sale">Mettre en vente</button><button class="btn sm" data-bulkdo="unsale">Retirer de la vente</button><button class="btn sm danger" data-bulkdo="del">Supprimer</button><button class="btn sm" data-bulkdo="none">Désélectionner</button>`}
function bulkUI(){const b=$('#cbulk');if(!b)return;b.hidden=!S.csel.size;b.innerHTML=bulkBar();const all=$('#cselall');if(all){const ids=colRows().map(x=>x.e.id);all.checked=ids.length>0&&ids.every(i=>S.csel.has(i))}}
async function colChange(t){
 if(t.matches('[data-csel]')){if(t.checked)S.csel.add(t.dataset.csel);else S.csel.delete(t.dataset.csel);bulkUI();return true}
 if(t.id==='cselall'){const ids=colRows().map(x=>x.e.id);for(const i of ids)t.checked?S.csel.add(i):S.csel.delete(i);document.querySelectorAll('[data-csel]').forEach(c=>c.checked=S.csel.has(c.dataset.csel));bulkUI();return true}
 if(t.dataset.bulk==='loc'&&t.value){let v=t.value;if(v==='+'){v=(prompt('Nouvel emplacement (ex. Classeur 2 · p. 4) :')||'').trim();if(!v){t.value='';return true}localStorage.setItem('lastloc',v)}const list=col.filter(e=>S.csel.has(e.id)&&(e.loc||'')!==(v==='-'?'':v)).map(e=>{const x={...e};if(v==='-')delete x.loc;else x.loc=v;return x});await saveEntries(list);render();toast(list.length+' entrée'+(list.length>1?'s':'')+(v==='-'?' sans emplacement':' rangée'+(list.length>1?'s':'')+' : '+v));return true}
 if(t.dataset.bulk&&t.value){const k=t.dataset.bulk,v=t.value,list=col.filter(e=>S.csel.has(e.id)&&e[k]!==v).map(e=>({...e,[k]:v}));await saveEntries(list);render();toast(list.length+' entrée'+(list.length>1?'s':'')+' modifiée'+(list.length>1?'s':''));return true}
 return false}
async function colClick(t){
 const q=t.closest('[data-cqty]');if(q){const id=q.dataset.cqty.slice(1),e=col.find(x=>x.id===id);if(!e)return true;const n=e.qty+(q.dataset.cqty[0]==='+'?1:-1);if(n<1)await removeEntries([id]);else{await saveEntry({...e,qty:n});render()}return true}
 if(t.closest('#cmore')){S.cn+=500;render();return true}
 if(t.closest('#cselallb')){for(const x of colRows())S.csel.add(x.e.id);document.querySelectorAll('[data-csel]').forEach(c=>c.checked=true);bulkUI();$('#cbulk')?.scrollIntoView({block:'nearest'});return true}
 const b=t.closest('[data-bulkdo]');if(!b)return false;const a=b.dataset.bulkdo,sel=col.filter(e=>S.csel.has(e.id));
 if(a==='none'){S.csel.clear();render();return true}
 if(a==='del'){await removeEntries(sel.map(e=>e.id));return true}
 const list=sel.filter(e=>!!e.sale!==(a==='sale')).map(e=>({...e,sale:a==='sale'}));await saveEntries(list);render();toast(a==='sale'?list.length+' mise(s) en vente : prix à saisir dans chaque fiche si besoin':list.length+' retirée(s) de la vente');return true}
// Point rouge : nouvelles cartes ou extensions arrivées depuis la dernière visite de l'onglet À venir (settings.newsSeen = date de la plus récente vue)
function newsLast(){let m='';for(const d of [...Object.values(news?.c||{}),...Object.values(news?.s||{}),...(news?.ch||[]).map(x=>x.d)])if(d>m)m=d;return m}
function newsDot(){const last=newsLast(),seen=settings.newsSeen||'';
 if(S.view==='a-venir'&&last>seen){S.newsPrev=seen;settings.newsSeen=last;dput('kv','settings',settings)}
 const on=last>(settings.newsSeen||''),a=document.querySelector('#tabs a[data-v="a-venir"]');
 if(a){a.classList.toggle('newdot',on);a.title=on?'Nouvelles cartes annoncées':''}const mb=$('#menubtn');if(mb){mb.classList.toggle('newdot',on);mb.setAttribute('aria-label',on?'Menu des onglets (nouvelles cartes annoncées dans À venir)':'Menu des onglets')}}
// Nouveautés : cartes et extensions apparues dans la base (tâche quotidienne), par jour d'arrivée
// Banlist et rééditions (tâche quotidienne) : celles qui touchent vos decks, votre collection ou vos souhaits d'abord
const BLFR={Forbidden:'Interdite',Limited:'Limitée','Semi-Limited':'Semi-limitée','':'Illimitée'};
function newsMine(id){const r=[],ds=decks.filter(d=>allIds(d).includes(id)).map(d=>d.name);if(ds.length)r.push(ds.length>1?'dans '+ds.length+' de vos decks':'dans votre deck « '+ds[0]+' »');if(ownedCard.get(id))r.push('possédée ×'+ownedCard.get(id));if(wish[id])r.push('♥ souhaitée');return r}
function chBlock(){const ch=(news.ch||[]).filter(x=>byId.has(x.id));if(!ch.length)return '';
 const mineN=new Map(),mn=id=>{if(!mineN.has(id))mineN.set(id,newsMine(id));return mineN.get(id)},srt=(a,b)=>(mn(b.id).length-mn(a.id).length)||b.d.localeCompare(a.d);
 const bl=ch.filter(x=>x.t==='bl').sort(srt),rpBy=new Map();
 for(const x of ch)if(x.t==='rp'){if(!rpBy.has(x.id))rpBy.set(x.id,{id:x.id,d:x.d,sets:[]});const y=rpBy.get(x.id);y.sets.push(x.set);if(x.d>y.d)y.d=x.d}
 const rps=[...rpBy.values()].sort(srt),max=S.chAll?1e9:15;
 const row=(x,what)=>{const c=byId.get(x.id),m=mn(x.id);return `<li${m.length?' class="mine"':''}><button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button> ${what} <span class="small muted">· ${fmtDate(x.d)}</span>${m.length?' <span class="small"><b>'+esc(m.join(' · '))+'</b></span>':''}</li>`};
 return (bl.length?`<div class="card-set"><h2 style="font-size:24px">Banlist TCG · ${bl.length} changement${bl.length>1?'s':''}</h2><ul class="chlist">${bl.slice(0,max).map(x=>row(x,`<span class="chip">${BLFR[x.from]??esc(x.from)}</span> → <span class="chip gold">${BLFR[x.to]??esc(x.to)}</span>`)).join('')}</ul></div>`:'')
  +(rps.length?`<div class="card-set"><h2 style="font-size:24px">Rééditions · ${rps.length} carte${rps.length>1?'s':''}</h2><p class="small muted" style="margin:0 0 6px">Cartes déjà sorties qui reviennent dans une autre extension : leur prix baisse souvent.</p><ul class="chlist">${rps.slice(0,max).map(x=>row(x,'<span class="small">dans '+x.sets.map(esc).join(', ')+'</span>')).join('')}</ul></div>`:'')
  +(rps.length>15||bl.length>15?`<div class="bar"><button class="btn sm" id="chall">${S.chAll?'Réduire les listes':'Tout afficher'}</button></div>`:'')}
function newsBlock(){if(!news)return '';const byDay=new Map();for(const [id,d] of Object.entries(news.c||{})){const c=byId.get(+id);if(!c)continue;if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(c)}
 const ns=Object.entries(news.s||{}).sort((a,b)=>b[1].localeCompare(a[1]));const days=[...byDay].sort((a,b)=>b[0].localeCompare(a[0]));
 const head=`<div class="head" style="margin-top:0"><h1>Nouveautés</h1><span class="muted">Cartes ajoutées à la base, banlist et rééditions des 60 derniers jours, vérifiés 4 fois par jour (6 h, 12 h, 18 h, minuit)</span></div>`;
 if(!days.length&&!ns.length&&!(news.ch||[]).length)return head+`<p class="muted">Rien de nouveau pour l'instant. Le suivi a commencé le ${fmtDate(news.since)} : chaque carte ajoutée à la base ensuite apparaîtra ici, datée.</p>`;
 return head+chBlock()+(ns.length?`<p class="small">Nouvelles extensions : ${ns.map(([n,d])=>`<button class="btn sm" data-set="${esc(n)}">${esc(n)} <span class="muted">· ${fmtDate(d)}</span></button>`).join(' ')}</p>`:'')+
  days.map(([d,cs],i)=>{const all=S.newAll===d,max=i?12:24;cs.sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'fr'));return `<div class="card-set"><span class="muted">Ajoutées le ${fmtDate(d)} · ${cs.length} carte(s)</span>${S.newsPrev!==undefined&&d>S.newsPrev?' <span class="newtag">Nouveau</span>':''}<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${(all?cs:cs.slice(0,max)).map(c=>tile(c)).join('')}</div>${cs.length>max?`<div class="bar"><button class="btn sm" data-newall="${all?'':d}">${all?'Réduire':'Tout afficher ('+cs.length+')'}</button></div>`:''}</div>`}).join('')}
function viewUpcoming(){const t=ymd(),d90=ymd(new Date(Date.now()-90*864e5));const up=sets.filter(s=>s.tcg_date>t).sort((a,b)=>a.tcg_date.localeCompare(b.tcg_date));const rec=sets.filter(s=>s.tcg_date&&s.tcg_date<=t&&s.tcg_date>=d90);
 const block=s=>`<div class="card-set"><span class="muted">${esc(s.set_code)} · ${fmtDate(s.tcg_date)} · ${s.prints.length?s.prints.length+' cartes connues':'liste des cartes pas encore publiée'}</span><h2>${esc(setFr(s))}${s.nf?` <span class="small muted" style="font-weight:400">· ${esc(s.set_name)}</span>`:''}</h2>${s.prints.length?`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${s.prints.slice(0,8).map(p=>tile(p.c)).join('')}</div><div class="bar"><button class="btn sm" data-set="${esc(s.set_name)}">Voir toute l'extension</button></div>`:''}</div>`;
 return newsBlock()+`<div class="head"><h1>Prochaines extensions</h1><span class="muted">Dates de sortie TCG connues de la base au ${fmtDate(meta?.date?.slice(0,10))}</span></div>
 ${up.length?up.map(block).join(''):'<div class="empty" style="margin-top:12px">Aucune sortie future n\'est encore répertoriée. Mettez la base à jour dans Réglages pour récupérer les dernières annonces.</div>'}
 <h2 style="font-size:30px;margin:32px 0 6px">Sorties des 90 derniers jours</h2>${rec.map(block).join('')||'<p class="muted">Aucune.</p>'}`}

function viewSettings(){return `<div class="head"><h1>Réglages</h1></div>
 <div class="card-set" id="installbox"${isStandalone()?' hidden':''}><h2>Installer sur le téléphone</h2>${installEvt?'<p>Ajoutez le classeur à votre écran d\'accueil : il s\'ouvre en plein écran et fonctionne hors ligne.</p><button class="btn main" id="install">Installer l\'application</button>':isIOS()?'<p>Sur iPhone : touchez <b>Partager</b> (carré avec une flèche) dans Safari, puis <b>Sur l\'écran d\'accueil</b>.</p>':'<p>Dans le menu du navigateur (⋮), choisissez <b>Installer l\'application</b> ou <b>Ajouter à l\'écran d\'accueil</b>.</p>'}</div>
 ${syncCard()}<div class="card-set"><h2>Base de cartes</h2><p class="small muted" style="margin:0 0 8px">Noms en 6 langues (anglais, français, allemand, italien, portugais : YGOPRODeck ; espagnol : Yugipedia). Archétypes complétés par Yugipedia (cartes membres oubliées, cartes liées et de soutien), vérifiés tous les 30 jours. <span id="ypstate">${esc(ypState.msg)}</span> <button class="btn sm" id="ypsync"${ypState.busy?' disabled':''}>Vérifier sur Yugipedia</button></p>${meta?`<p>${meta.cards.toLocaleString('fr-FR')} cartes (dont ${meta.fr.toLocaleString('fr-FR')} avec nom français) · ${meta.sets.toLocaleString('fr-FR')} extensions · mise à jour le ${new Date(meta.date).toLocaleString('fr-FR')}</p>`:'<p class="muted">Pas encore téléchargée.</p>'}<button class="btn main" id="getbase">${meta?'Mettre à jour la base':'Télécharger la base'}</button><p class="small muted" id="baseprog">Votre collection n'est pas touchée par une mise à jour. Les prix affichés sont ceux du jour de la mise à jour.</p></div>
 <div class="card-set"><h2>Mise à jour automatique</h2>${autoStatus()}<div class="bar"><button class="btn" id="syncnow"${canAuto()?'':' disabled'}>Vérifier maintenant</button></div></div>
 <div class="card-set"><h2>Prix Cardmarket</h2><p>${cmg?`Guide des prix du ${fmtDate(cmg.date.slice(0,10))} · ${cmg.stats.exact.toLocaleString('fr-FR')} versions reliées avec certitude, ${cmg.stats.est.toLocaleString('fr-FR')} avec rareté déduite (≈) · ${cmg.stats.setsLinked}/${cmg.stats.setsTotal} extensions reconnues`:'Pas encore importé : les prix affichés sont les prix minimum de chaque carte.'}</p>
 <p class="small muted">Cardmarket publie chaque jour un guide des prix gratuit, avec un prix par version. L'application relie chaque version à vos cartes en comparant le contenu des extensions. Quand une carte existe en plusieurs raretés dans une extension, la rareté est déduite du prix (la plus rare = la plus chère) et marquée « ≈ ».</p>
 <div class="bar"><button class="btn main" id="cmfetch">Mettre à jour les prix Cardmarket</button></div><p class="small" id="cmstat"></p>
 <div id="cmmanual" hidden><ol class="small"><li>Ouvrez et enregistrez (Ctrl+S) ces deux fichiers : <a href="${CM_GUIDE}" target="_blank" rel="noopener" style="color:inherit">price_guide_3.json</a> et <a href="${CM_CAT}" target="_blank" rel="noopener" style="color:inherit">products_singles_3.json</a></li><li>Sélectionnez les deux fichiers ensemble :</li></ol><button class="btn" id="cmimport">Importer les deux fichiers</button></div></div>
 <div class="card-set"><h2>Images</h2><p><span id="imgcount">${imgKeys.size.toLocaleString('fr-FR')}</span> images enregistrées sur cet appareil · <span id="storage">…</span></p>${swOn()?'<p class="small muted">Appli installée : chaque image affichée est gardée pour le hors ligne (jusqu\'à 500 images, les plus anciennes sont remplacées). Les boutons ci-dessous préparent une extension ou votre collection à l\'avance.</p>':corsBlocked?'<p style="color:var(--bad)">Le serveur d\'images de YGOPRODeck n\'autorise pas leur enregistrement depuis cette page : les images s\'affichent en ligne (avec le cache du navigateur), sans être stockées dans l\'application. <button class="btn sm" id="imgretry">Réessayer</button></p>':''}
 <label class="chk"${swOn()?' hidden':''}><input type="checkbox" id="autoimg"${settings.autoImg?' checked':''}> Enregistrer automatiquement chaque image affichée</label>
 <div class="bar">${swOn()?'':'<button class="btn" id="imgall">Enregistrer toutes les images (≈ 13 000, plusieurs centaines de Mo)</button>'}<button class="btn" id="imgown">Images de ma collection</button><button class="btn danger" id="imgclear">Effacer les images</button></div></div>
 <div class="card-set"><h2>Affichage</h2><label class="field" style="max-width:320px;margin-bottom:8px">Thème<select id="themesel">${opt('auto','Automatique (comme l\'appareil)',curTheme())}${opt('light','Clair',curTheme())}${opt('dark','Sombre',curTheme())}</select></label><label class="chk"><input type="checkbox" id="langfr"${settings.lang==='fr'?' checked':''}> Noms et textes en français quand ils existent</label><label class="chk"><input type="checkbox" id="zoomopt"${settings.zoom!==false?' checked':''}> Agrandir une carte au survol de la souris (ordinateur)</label><label class="chk"><input type="checkbox" id="frimgopt"${settings.frimg!==false?' checked':''}> Images des cartes en français quand elles existent (fiche carte et zoom, scans du wiki Yugipedia ; les listes gardent les images anglaises, plus légères)</label><label class="field" style="max-width:320px;margin-top:8px">Alertes de prix : variation à partir de<select id="alertpct">${[10,15,20,30,50].map(v=>opt(String(v),v+' %',String(settings.alertPct||20))).join('')}${opt('0','Jamais (désactivées)',String(settings.alertPct??20))}</select></label></div>
 <div class="card-set"><h2>Sauvegarde de la collection</h2><p class="muted">La collection est enregistrée dans ce navigateur. Exportez-la régulièrement, et importez le fichier sur un autre appareil (téléphone, autre PC) pour y retrouver vos cartes. Le fichier Excel sert à consulter, trier ou imprimer la liste : seul le .json se réimporte.</p><div class="bar"><button class="btn main" id="export">Exporter (fichier .json)</button><button class="btn" id="exportx" title="Liste de la collection, par extension, souhaits et decks, à ouvrir dans Excel, LibreOffice ou Google Sheets">Exporter en Excel (.xlsx)</button></div>
 <div class="bar"><select id="gsheet" aria-label="Feuille à copier">${['Collection','Par extension','Souhaits','Decks'].map(x=>`<option>${x}</option>`).join('')}</select><button class="btn" id="gscopy" title="Copie la feuille choisie : collez-la dans la case A1 d'un tableau Google Sheets">Copier pour Google Sheets</button></div>
 <p class="small muted" style="margin:4px 0 0">Google Sheets : créez un tableau vide (sheets.new), touchez la case A1 et collez. Ou ouvrez le fichier .xlsx dans Google Drive (Nouveau › Importer un fichier, puis « Ouvrir avec Google Sheets ») pour avoir les 4 feuilles d'un coup.</p><div class="bar" style="margin-top:10px"><button class="btn" id="import">Importer un fichier</button><button class="btn danger" id="wipe">Vider la collection</button></div></div>
 <p class="small muted">Données et images : <a href="https://ygoprodeck.com/api-guide/" style="color:inherit">YGOPRODeck</a>. Application non officielle, sans lien avec Konami.</p>`}
async function fillStorage(){if(swOn()){try{const n=(await (await caches.open('ygo-img')).keys()).length;const c=$('#imgcount');if(c)c.textContent=(imgKeys.size+n).toLocaleString('fr-FR')}catch(e){}}try{const e=await navigator.storage.estimate();const el=$('#storage');if(el)el.textContent=(e.usage/1048576).toFixed(0)+' Mo utilisés'}catch(e){const el=$('#storage');if(el)el.textContent='espace inconnu'}}

/* ---------- Fiche carte ---------- */
/* ---------- Cartes liées (onglet de la fiche) ---------- */
// Index des citations : les textes anglais citent les cartes et archétypes entre guillemets ("Dark Magician", "Branded").
// mentions : nom normalisé → cartes qui le citent ; byNm : nom normalisé → carte. Calculé une fois par base.
let mentMemo=null;
function mentIdx(){if(mentMemo?.cards===cards)return mentMemo;const mentions=new Map(),byNm=new Map(),cites=new Map();
 for(const c of cards)byNm.set(norm(c.n),c);
 for(const c of cards){const set=new Set();for(const m of String(c.d||'').matchAll(/"([^"]{2,80})"/g))set.add(norm(m[1]));cites.set(c.id,set);for(const k of set){if(!mentions.has(k))mentions.set(k,[]);mentions.get(k).push(c)}}
 return mentMemo={cards,mentions,byNm,cites}}
function cardLinks(c){const {mentions,byNm,cites}=mentIdx(),map=archMap(),canon=new Map([...map.keys()].map(a=>[norm(a),a]));
 const cited=[],citedArch=new Set();for(const k of cites.get(c.id)||[]){const x=byNm.get(k);if(x&&x!==c)cited.push(x);else if(canon.has(k))citedArch.add(canon.get(k))}
 const citedBy=(mentions.get(norm(c.n))||[]).filter(x=>x!==c);
 const own=archsOf(c);
 const rel=[...new Set([...(c.arel||[]).map(a=>canon.get(norm(a))).filter(Boolean),...citedArch])].filter(a=>!own.includes(a));
 const seen=new Set([c.id,...cited.map(x=>x.id),...citedBy.map(x=>x.id)]);
 const archs=own.map(a=>({a,cs:(map.get(a)||[]).filter(x=>!seen.has(x.id)),rel:(archMemo.rel.get(a)||[]).filter(x=>!seen.has(x.id))}));
 const n=new Set([...cited,...citedBy,...archs.flatMap(x=>[...x.cs,...x.rel])].map(x=>x.id)).size;
 return {cited,citedBy,archs,rel,n}}
function linksHtml(c){const L=cardLinks(c),srt=a=>[...a].sort((x,y)=>archRank(x)-archRank(y)||nameOf(x).localeCompare(nameOf(y),'fr'));
 const grid=(cs,max=24)=>`<div class="grid lgrid">${srt(cs).slice(0,max).map(x=>tile(x,{mark:true})).join('')}</div>${cs.length>max?`<p class="small muted">… et ${cs.length-max} autre(s)</p>`:''}`;
 const sec=(t,sub,body)=>`<div class="sec"><h3>${t}</h3>${sub?`<p class="small muted" style="margin:0 0 8px">${sub}</p>`:''}${body}</div>`;
 const out=[];
 if(L.cited.length)out.push(sec(`Citées dans son texte (${L.cited.length})`,'',grid(L.cited)));
 if(L.citedBy.length)out.push(sec(`Cartes qui la citent (${L.citedBy.length})`,'Leur texte mentionne « '+esc(c.n)+' » (aides, invocations, recherches…).',grid(L.citedBy)));
 for(const x of L.archs){out.push(sec(`Archétype ${esc(x.a)} (${x.cs.length})`,`<button class="btn sm" data-arch="${esc(x.a)}">Ouvrir la fiche de l'archétype</button>`,x.cs.length?grid(x.cs):'<p class="small muted">Aucune autre carte.</p>'));
  if(x.rel.length)out.push(sec(`Liées ou de soutien pour ${esc(x.a)} (${x.rel.length})`,'',grid(x.rel,12)))}
 if(L.rel.length)out.push(sec('Archétypes qu\'elle soutient ou mentionne',L.rel.map(a=>`<button class="btn sm" data-arch="${esc(a)}">${esc(a)} (${(archMap().get(a)||[]).length})</button>`).join(' '),''));
 return out.join('')||'<p class="muted" style="margin-top:12px">Aucune carte liée trouvée (ni citation, ni archétype).</p>'}

function openCard(id,code,editId,rar){const c=byId.get(+id);if(!c)return;cardCur={id:c.id,code:code||"",rar:rar||""};const d=$('#dlg');const ents=col.filter(e=>e.cardId===c.id);const ed=editId?col.find(e=>e.id===editId):null;
 const lk='l'+(c.im[0]||c.id);
 const pr=ed?.code||code||c.s[0]?.[1]||'';const prr=ed?ed.rarity:(rar||null);
 d.innerHTML=`<div class="dlg"><div><div class="pic" style="--fc:${frameColor(c)}"><span class="ph">${esc(nameOf(c))}</span><img id="bigimg" alt="${esc(nameOf(c))}"></div><div class="frcap small muted" id="frcap" role="status"></div><div class="cmbox"><div class="small muted" id="vername">Version sélectionnée</div><div class="cmbig num" id="cmprice">—</div><div class="small muted" id="cmnote"></div><div class="hist" id="hist"></div>
 <div class="langrows">${['EN','FR'].map(L=>`<div class="lrow"><span class="lname">${L==='EN'?'Anglais':'Français'}</span><label class="lfrom" title="Prix « à partir de » sur Cardmarket">dès<input type="number" id="from${L}" data-l="${L}" min="0" step="0.01" placeholder="—"></label><a class="btn sm" id="lnk${L}" target="_blank" rel="noopener" style="text-decoration:none">Offres ${L} ↗</a></div>`).join('')}</div>
 <div class="small muted" id="lnknote" style="margin-top:6px"></div>
 <div class="small muted" style="margin-top:8px">TCGplayer pour cette version : <span id="verprice">—</span><br>Prix minimum de la carte, toutes raretés : Cardmarket ${c.p?eur(c.p):'—'} · TCGplayer ${c.tp?usd(c.tp):'—'}</div></div></div>
 <div><button class="x" data-close aria-label="Fermer">×</button><h2 style="font-size:clamp(28px,4vw,38px)">${esc(nameOf(c))}</h2>${c.nf&&settings.lang==='fr'?`<div class="muted">${esc(c.n)}</div>`:''}${(()=>{const l=[['DE',c.nd],['IT',c.ni],['ES',c.ne],['PT',c.np]].filter(x=>x[1]);return l.length?`<div class="small muted" style="margin-top:2px">${l.map(([k,v])=>`<abbr title="${{DE:'allemand',IT:'italien',ES:'espagnol',PT:'portugais'}[k]}">${k}</abbr> ${esc(v)}`).join(' · ')}</div>`:''})()}<span class="dtype" style="--fc:${frameColor(c)}">${esc(typeLine(c))}</span>
 <div class="ctabs" role="tablist"><button class="btn sm" data-ctab="info" aria-pressed="true">Détails</button><button class="btn sm" data-ctab="links" aria-pressed="false">Cartes liées (${cardLinks(c).n})</button></div>
 <div id="ctinfo"><div class="kv">${c.l!=null?`<span>${c.ft?.includes('link')?'Lien':c.ft?.includes('xyz')?'Rang':'Niveau'} <b>${esc(c.l)}</b></span>`:''}${c.a!=null?`<span>ATK <b>${esc(c.a)}</b></span>`:''}${c.f!=null?`<span>DEF <b>${esc(c.f)}</b></span>`:''}${c.dt?`<span>1re sortie TCG <b>${fmtDate(c.dt)}</b></span>`:''}</div>
 ${(()=>{const l=archsOf(c);return l.length?`<div class="carch small"><span class="muted">${l.length>1?'Archétypes':'Archétype'}</span> ${l.map(a=>`<button class="btn sm" data-arch="${esc(a)}" title="Ouvrir la fiche de l'archétype">${esc(a)}</button>`).join(' ')}</div>`:''})()}
 <div class="desc">${esc(descOf(c))}</div>
 <div class="sec"><h3>Ma collection · ${ownedCard.get(c.id)||0} exemplaire(s)</h3>${wishBtns(c.id)}${ents.map(e=>`<div class="ent"><span><b class="num">${e.qty} ×</b> ${esc(e.code||'—')} · ${esc(e.rarity||'')} · ${esc(e.cond)} · ${esc(e.lang)} ${e.sale?`<span class="pill on">En vente ${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:''}${e.note?`<br><span class="small muted">${esc(e.note)}</span>`:''}</span><button class="btn sm" data-edit="${esc(e.id)}">Modifier</button></div>`).join('')||'<p class="muted">Pas encore dans votre collection.</p>'}</div>
 <div class="sec"><h3>${ed?'Modifier l\'entrée':'Ajouter à ma collection'}</h3><form id="entform" class="form">
  <label class="field full">Impression<select name="print">${c.s.map(p=>`<option value="${esc(p[1]+'|'+p[2])}"${p[1]===pr&&(!prr||p[2]===prr)?' selected':''}>${esc(p[1]+' · '+rarFr(p[2])+' · '+p[0])}</option>`).join('')||'<option value="|">Aucune impression connue</option>'}</select></label>
  <label class="field">État<select name="cond">${CONDS.map(([k,l])=>opt(k,l,ed?.cond||'NM')).join('')}</select></label>
  <label class="field">Langue<select name="lang">${LANGS.map(l=>opt(l,l,ed?.lang||'FR')).join('')}</select></label>
  <label class="field">Édition<select name="ed">${EDS.map(([k,l])=>opt(k,l,ed?.ed||'unl')).join('')}</select></label>
  <label class="field">Quantité<input type="number" name="qty" min="1" value="${ed?.qty||1}" required></label>
  <label class="field">Emplacement<input name="loc" list="loclist" value="${esc(ed?ed.loc||'':localStorage.getItem('lastloc')||'')}" placeholder="ex. Classeur 2 · p. 4" autocomplete="off"><datalist id="loclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
  <label class="field">Prix d'achat (€ / unité)<input type="number" name="paid" min="0" step="0.01" value="${ed?.paid??''}" placeholder="ex. 1,20"></label>
  <label class="chk full"><input type="checkbox" name="sale"${ed?.sale?' checked':''}> Mise en vente</label>
  <label class="field">Quantité en vente<input type="number" name="saleQty" min="1" value="${ed?.saleQty||ed?.qty||1}"></label>
  <label class="field">Prix demandé (€ / unité)<input type="number" name="salePrice" min="0" step="0.01" value="${ed?.salePrice??''}" placeholder="ex. 2,50"></label>
  <label class="field full">Notes<textarea name="note" placeholder="Classeur 2, page 4 · achetée en boutique…">${esc(ed?.note||'')}</textarea></label>
  <div class="bar full" style="justify-content:flex-end">${ed?`<button type="button" class="btn danger" data-del="${esc(ed.id)}">Supprimer</button><button type="button" class="btn" data-cancel>Annuler</button>`:''}<button class="btn main">${ed?'Enregistrer':'Ajouter'}</button></div></form></div>
 <div class="sec"><h3>Dans mes decks</h3>${decks.length?`<div class="bar" style="margin:0"><select id="cdeck" aria-label="Deck">${decks.map(x=>`<option value="${esc(x.id)}"${x.id===S.deck?' selected':''}>${esc(x.name)} (${countIn(x,c.id)})</option>`).join('')}</select><button class="btn sm" data-dadd="${c.id}" data-sec="auto" data-deckid="">+ ${isExtra(c)?'Extra':'Main'}</button><button class="btn sm" data-dadd="${c.id}" data-sec="side" data-deckid="">+ Side</button></div>${(()=>{const dk=getDeck(S.deck)||decks[0],f=dk?fmtOf(dk):'comp',g=f==='goat'||f==='edison',r=ruleOf(c,g?f:'comp'),l=r.l;return l<3?`<p class="small" style="color:var(--bad);margin:6px 0 0">${r.why==='hors'?'Hors format '+DFMT[f]+' (sortie trop récente)':'Banlist '+(g?DFMT[f]:'TCG')+' : '+(l===0?'interdite':l===1?'limitée à 1':'semi-limitée à 2')}</p>`:''})()}`:'<p class="muted small">Aucun deck. Créez-en un dans l\'onglet Decks.</p>'}</div>
 <div class="sec"><h3>Impressions (${c.s.length})</h3><div class="prints"><table>${c.s.map(p=>{const n=ownedPrint.get(pk(p[1],p[2]))||0,ri=rarInfo(p[2]);return `<tr class="${n?'own':''}"><td class="num">${esc(p[1])}</td><td><span class="rar inl" style="--rc:${ri.col}">${esc(ri.a)}</span> ${esc(rarFr(p[2]))}${n?` <b class="pill on">×${n}</b>`:''}<div class="small">${['EN','FR'].map(L=>{const f=langFrom(p[1],p[2],L);return `<a href="${cmLink(c.id,p[1],p[2],L)}" target="_blank" rel="noopener" style="color:inherit">${L}${f?' dès '+eur(f):''} ↗</a>`}).join(' · ')}</div></td><td><button class="cn" style="background:none;border:0;color:inherit;text-align:left;text-decoration:underline" data-set="${esc(p[0])}">${esc(setFrN(p[0]))}</button>${setFrN(p[0])!==p[0]?`<div class="small muted">${esc(p[0])}</div>`:''}</td><td class="num" style="text-align:right">${(()=>{const m=cmOf(c.id,p[1],p[2]);return m.exact?`<b>${eur(m.v)}</b><br>`:''})()}<span class="small muted">${p[3]?usd(p[3]):''}</span></td></tr>`}).join('')||'<tr><td>Aucune</td></tr>'}</table></div></div>
 </div><div id="ctlinks" hidden></div></div></div>`;
 if(!d.open)d.showModal();d.dataset.card=c.id;
 let enSrc='',frV=null,frEN=false;
 imgSrc(lk).then(u=>{const i=$('#bigimg');if(u){enSrc=u;if(i&&!i.dataset.fr)i.src=u}});
 // Image française de la version choisie (Yugipedia), si elle existe
 const frApply=()=>{const cap=$('#frcap'),i=$('#bigimg');if(!cap||!i||d.dataset.card!==String(c.id))return;if(!frOn()){cap.textContent='';return}
  if(frV===null){cap.textContent='Recherche de l\'image française…';return}
  const [cd,r]=($('#entform select[name=print]')?.value||'|').split('|'),p=friPick(frV,cd,r);
  if(!p){cap.textContent='Pas d\'image française connue pour cette carte.';delete i.dataset.fr;if(enSrc)i.src=enSrc;return}
  if(frEN){delete i.dataset.fr;if(enSrc)i.src=enSrc}else if(i.dataset.fr!==p.u){i.dataset.fr=p.u;const pre=new Image();pre.onload=()=>{if(i.dataset.fr===p.u)i.src=p.u};pre.src=p.u}
  cap.innerHTML=(frEN?'Image anglaise. ':'Image française'+(p.exact?'':p.same?' (autre rareté)':' (autre impression)')+' : '+esc(p.set)+' · '+esc(p.rar)+(p.ed?' · '+esc(ED_FR[p.ed]||p.ed):'')+' — Yugipedia. ')+`<button type="button" class="linkbtn" id="frswap">${frEN?'Voir en français':'Voir en anglais'}</button>`;
  $('#frswap').onclick=()=>{frEN=!frEN;frApply()}};
 if(frOn()){frApply();friFetch(c).then(v=>{frV=v||{l:[]};frApply()})}
 const ps=$('#entform select[name=print]');const upd=()=>{const [cd,r]=ps.value.split('|');const v=verPrice(c.id,cd,r);$('#verprice').textContent=v?usd(v):'—';const m=cmOf(c.id,cd,r);$('#vername').textContent='Cardmarket · '+cd+' · '+rarFr(r);$('#cmprice').textContent=cmTxt(m);$('#cmnote').textContent=CMKIND[m.kind]+(m.g?' · plus bas toutes langues '+eur(m.g[1])+' · moyenne 30 j '+eur(m.g[2]):'');for(const L of ['EN','FR']){$('#from'+L).value=langFrom(cd,r,L)||'';$('#lnk'+L).href=cmLink(c.id,cd,r,L)}loadHist(cd,r);const linked=!!cmg?.map?.[pk(cd,r)]?.[4];$('#lnknote').textContent=linked?'Les boutons ouvrent la page Cardmarket de cette version, filtrée sur la langue. Recopiez le prix « à partir de » affiché.':'Version pas encore reliée au guide des prix : les boutons ouvrent une recherche par nom. Importez le guide des prix dans Réglages.'};upd();ps.onchange=()=>{upd();frApply()};
 for(const L of ['EN','FR'])$('#from'+L).onchange=async ev=>{const [cd,r]=ps.value.split('|');const k=pk(cd,r);const v=+ev.target.value;const o={...(cml[k]||{})};if(v>0)o[L]=v;else delete o[L];if(Object.keys(o).length)cml[k]=o;else delete cml[k];await syncPrix();render();toast((L==='EN'?'Anglais':'Français')+' : à partir de '+(v>0?eur(v):'effacé')+' · '+cd+' '+r)};
 $('#entform').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const [cd,rar]=String(f.get('print')).split('|');const s=c.s.find(p=>p[1]===cd&&p[2]===rar);
  const e={id:ed?.id||uid(),cardId:c.id,code:cd,rarity:rar,setName:s?.[0]||'',cond:f.get('cond'),lang:f.get('lang'),ed:f.get('ed'),qty:Math.max(1,+f.get('qty')||1),sale:f.get('sale')==='on',saleQty:Math.max(1,+f.get('saleQty')||1),salePrice:+f.get('salePrice')||0,note:String(f.get('note')||'').trim(),added:ed?.added||new Date().toISOString()};
  const loc=String(f.get('loc')||'').trim(),paid=String(f.get('paid')??'').trim();if(loc)e.loc=loc;if(paid!=='')e.paid=Math.max(0,+paid.replace(',','.')||0);localStorage.setItem('lastloc',loc);
  if(e.saleQty>e.qty)e.saleQty=e.qty;await saveEntry(e);toast(ed?'Entrée modifiée':'Ajoutée à la collection');openCard(c.id,cd,null,rar);render()}}
$('#dlg').addEventListener('click',async e=>{const d=$('#dlg');if(e.target===d||e.target.closest('[data-close]')){d.close();return}
 {const tb=e.target.closest('[data-ctab]');if(tb){const links=tb.dataset.ctab==='links';d.querySelectorAll('[data-ctab]').forEach(b=>b.setAttribute('aria-pressed',b===tb));
  const li=$('#ctlinks');$('#ctinfo').hidden=links;li.hidden=!links;if(links&&!li.dataset.done){li.innerHTML=linksHtml(byId.get(+d.dataset.card));li.dataset.done='1';hookImgs(li)}return}}
 {const o=e.target.closest('#ctlinks [data-open]');if(o){openCard(o.dataset.open);d.querySelector('.dlg')?.scrollIntoView();return}}
 {const a=e.target.closest('#ctlinks [data-arch],#ctinfo [data-arch]');if(a){d.close();S.arch=a.dataset.arch;S.ashow='all';if(location.hash!=='#archetypes')location.hash='archetypes';else render();scrollTo(0,0);return}}
 {const fv=e.target.closest('[data-fav]');if(fv){const id=+fv.dataset.fav;await favToggle(id);const el=$('#wishrow');if(el)el.outerHTML=wishBtns(id);if(S.view==='decks')render();return}}
 {const w=e.target.closest('[data-wish],[data-wishq]');if(w){const id=+d.dataset.card;await wishSet(id,w.dataset.wish!==undefined?(wish[id]?0:1):(wish[id]||0)+(+w.dataset.wishq));const el=$('#wishrow');if(el)el.outerHTML=wishBtns(id);return}}
 const per=e.target.closest('[data-per]');if(per){const [k,v]=per.dataset.per.split('|');S[k]=perV(v);if(curHist&&$('#hist'))$('#hist').innerHTML=histHTML();return}
 if(await metaAct(e.target))return;
 const op=e.target.closest('[data-open]');if(op){openCard(op.dataset.open);return}
 const da=e.target.closest('[data-dadd]');if(da){da.dataset.deckid=$('#cdeck')?.value||'';await deckCardAct(da);openCard(d.dataset.card);if(S.view==='decks')render();return}
 const ed=e.target.closest('[data-edit]');if(ed){openCard(d.dataset.card,null,ed.dataset.edit);return}
 if(e.target.closest('[data-cancel]')){openCard(d.dataset.card);return}
 const del=e.target.closest('[data-del]');if(del){await removeEntries([del.dataset.del]);openCard(d.dataset.card);return}
 const st=e.target.closest('[data-set]');if(st){d.close();S.view='extensions';S.set=st.dataset.set;location.hash='extensions';render();scrollTo(0,0)}});

/* ---------- Ajout rapide ---------- */
async function quickAdd(id,code,rar){const c=byId.get(+id);const s=c.s.find(p=>p[1]===code&&p[2]===rar)||c.s.find(p=>p[1]===code);let e=col.find(x=>x.cardId===c.id&&x.code===code&&x.rarity===rar&&x.cond==='NM'&&x.lang==='FR'&&!x.sale);if(e)e={...e,qty:e.qty+1};else e={id:uid(),cardId:c.id,code,rarity:rar||s?.[2]||'',setName:s?.[0]||'',cond:'NM',lang:'FR',ed:'unl',qty:1,sale:false,saleQty:1,salePrice:0,note:'',added:new Date().toISOString()};await saveEntry(e);refreshTiles(code,rar)}
async function quickRemove(id,code,rar){const list=col.filter(x=>x.cardId===+id&&x.code===code&&x.rarity===rar).sort((a,b)=>(b.added||'').localeCompare(a.added||''));const e=list[0];if(!e)return;if(e.qty>1)await saveEntry({...e,qty:e.qty-1});else await removeEntry(e.id);refreshTiles(code,rar)}
function refreshTiles(code,rar){render();toast('×'+(ownedPrint.get(pk(code,rar))||0)+' · '+code+' · '+rarFr(rar))}

/* ---------- Images en français (Yugipedia) ---------- */
// Le wiki Yugipedia a des scans de nombreuses cartes françaises, nommés « NomAnglaisSansPonctuation-SET-FR-RARETÉ-ÉDITION.png ».
// Il ne fait pas de miniatures pour les autres sites (images ~1 Mo) : utilisées seulement dans la fiche carte et le zoom, pas dans les listes.
// Deux petites requêtes par carte (liste des fichiers, puis adresses des fichiers FR), à la demande, gardées 30 jours (kv « frimg »).
const YP='https://yugipedia.com/api.php?format=json&origin=*&';
const RAR_AB={'Common':'C','Short Print':'SP','Super Short Print':'SSP','Rare':'R','Super Rare':'SR','Ultra Rare':'UR','Secret Rare':'ScR','Ultimate Rare':'UtR','Ghost Rare':'GR','Gold Rare':'GUR','Premium Gold Rare':'PGR','Gold Secret Rare':'GScR','Ghost/Gold Rare':'GGR','Platinum Rare':'PlR','Platinum Secret Rare':'PlScR','Prismatic Secret Rare':'PScR','Starlight Rare':'StR',"Collector's Rare":'CR','Quarter Century Secret Rare':'QCScR','Starfoil Rare':'SFR','Shatterfoil Rare':'SHR','Mosaic Rare':'MSR','Parallel Rare':'PR','Extra Secret Rare':'EScR','Ultra Parallel Rare':'UPR','10000 Secret Rare':'10000ScR'};
const ED_FR={'1E':'1re édition',UE:'Illimitée',LE:'Édition limitée'};
let FRI=null,friT=0;const friWait={};
async function friDb(){if(!FRI)FRI=(await dget('kv','frimg').catch(()=>null))||{};return FRI}
function friCached(id){const v=FRI?.[id];return v&&Date.now()-v.t<30*864e5?v:null}
async function friFetch(c){await friDb();const hit=friCached(c.id);if(hit)return hit;if(friWait[c.id])return friWait[c.id];
 return friWait[c.id]=(async()=>{const pre=c.n.replace(/[^A-Za-z0-9]/g,''),names=[];let cont='';
  for(let p=0;p<4;p++){const r=await fetch(YP+'action=query&list=allimages&ailimit=500&aiprefix='+encodeURIComponent(pre+'-')+(cont?'&aicontinue='+encodeURIComponent(cont):'')).then(r=>r.json());
   for(const f of r.query?.allimages||[]){const m=/^[A-Za-z0-9]+-([A-Z0-9]+)-FR-([A-Za-z0-9]+)(?:-(1E|UE|LE))?(?:-[^.]*)?\.(?:png|jpe?g)$/.exec(f.name);if(m&&!/^(VG|SAMPLE)$/.test(m[2]))names.push([m[1],m[2],m[3]||'',f.name])}
   cont=r.continue?.aicontinue;if(!cont)break}
  const l=[];for(let i=0;i<names.length;i+=50){const part=names.slice(i,i+50),r=await fetch(YP+'action=query&prop=imageinfo&iiprop=url&titles='+encodeURIComponent(part.map(x=>'File:'+x[3]).join('|'))).then(r=>r.json()),url={};
   for(const pg of Object.values(r.query?.pages||{}))if(pg.imageinfo?.[0]?.url)url[pg.title.replace(/^File:/,'').replace(/ /g,'_')]=pg.imageinfo[0].url;
   for(const x of part){const u=url[x[3]];if(u)l.push([x[0],x[1],x[2],u])}}
  const v={t:Date.now(),l};FRI[c.id]=v;clearTimeout(friT);friT=setTimeout(()=>dput('kv','frimg',FRI).catch(()=>{}),800);return v})().catch(()=>null).finally(()=>{delete friWait[c.id]})}
// Image FR d'une version : même extension et même rareté si possible ; sinon une autre version française de la carte
function friPick(v,code,rar){if(!v?.l.length)return null;const set=(code||'').split('-')[0].toUpperCase(),ab=RAR_AB[rar];
 const sc=x=>(x[0]===set?4:0)+(ab&&x[1]===ab?2:0)+(x[2]==='1E'?.5:x[2]==='UE'?.3:0);let b=v.l[0];for(const x of v.l)if(sc(x)>sc(b))b=x;
 return {u:b[3],set:b[0],rar:b[1],ed:b[2],same:b[0]===set,exact:b[0]===set&&!!ab&&b[1]===ab}}
// Pour le zoom : la version française possédée si possible
function friBest(c){const v=friCached(c.id);if(!v?.l.length)return null;const e=col.find(x=>x.cardId===c.id&&x.lang==='FR')||col.find(x=>x.cardId===c.id);return friPick(v,e?.code||c.s[0]?.[1],e?.rarity||c.s[0]?.[2])}
const frOn=()=>settings.frimg!==false;

// Fiche carte : prix cible du souhait
$('#dlg').addEventListener('change',async e=>{if(e.target.id!=='wishp')return;const id=+$('#dlg').dataset.card,v=Math.round(parseFloat(String(e.target.value).replace(',','.'))*100)/100;
 if(v>0)wishp[id]=v;else delete wishp[id];await syncPrix();const el=$('#wishrow');if(el)el.outerHTML=wishBtns(id);toast(v>0?'Prix cible : '+eur(v)+' · signalé dans Collection quand la carte passe dessous':'Prix cible retiré')});

/* ---------- Fiche : carte précédente / suivante ---------- */
// Flèches gauche / droite du clavier, ou glisser le doigt sur la fiche : carte voisine dans la page ouverte derrière (extension, recherche, collection…)
let cardCur=null;
function cardStep(dir){if(!cardCur)return;const seen=new Set(),list=[];
 for(const b of document.querySelectorAll('#view [data-open]')){const k=b.dataset.open;if(seen.has(k))continue;seen.add(k);list.push({id:b.dataset.open,code:b.dataset.code||'',rar:b.dataset.rar||''})}
 const i=list.findIndex(x=>+x.id===cardCur.id);if(i<0)return;
 const n=list[i+dir];if(!n){toast(dir>0?'Dernière carte de la page':'Première carte de la page');return}openCard(n.id,n.code||null,null,n.rar||null)}
document.addEventListener('keydown',e=>{const d=$('#dlg');if(!d.open||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')||e.target.closest?.('input,select,textarea,[contenteditable]'))return;e.preventDefault();cardStep(e.key==='ArrowRight'?1:-1)});
{let tx=0,ty=0,ok=false;const d=$('#dlg');
 d.addEventListener('touchstart',e=>{const t=e.touches[0];ok=e.touches.length===1&&!e.target.closest('input,select,textarea,.chart,.scroll');tx=t.clientX;ty=t.clientY},{passive:true});
 d.addEventListener('touchend',e=>{if(!ok)return;const t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;if(Math.abs(dx)>70&&Math.abs(dy)<Math.abs(dx)*.5)cardStep(dx<0?1:-1)},{passive:true})}

/* ---------- Réglages en sections repliables ---------- */
// Chaque bloc .card-set de Réglages se replie sous son titre ; sections ouvertes gardées dans localStorage.rgopen
function rgOpen(){try{return new Set(JSON.parse(localStorage.getItem('rgopen')||'[]'))}catch(e){return new Set()}}
function rgFold(){const open=rgOpen();document.querySelectorAll('#view > .card-set').forEach(s=>{const h=s.querySelector(':scope > h2');if(!h)return;const k=h.textContent.trim(),o=open.has(k);s.classList.add('fold');s.classList.toggle('shut',!o);h.setAttribute('role','button');h.tabIndex=0;h.setAttribute('aria-expanded',o)})}
function rgToggle(h){const s=h.parentElement,k=h.textContent.trim(),open=rgOpen(),o=s.classList.toggle('shut')===false;if(o)open.add(k);else open.delete(k);localStorage.setItem('rgopen',JSON.stringify([...open]));h.setAttribute('aria-expanded',o)}
