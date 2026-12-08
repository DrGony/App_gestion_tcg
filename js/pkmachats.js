/* Classeur PKMN : achats et objectifs de revente (onglet #achats).
   Un achat est une entrée de collection qui porte un prix payé (paid, € / unité), une date d'achat (bought, AAAA-MM-JJ)
   et éventuellement un prix de revente visé (sellAt, € / unité). L'objectif est atteint quand le prix Cardmarket tendance
   de la variante (entVal) arrive au prix visé : message dans l'appli et notification du téléphone si elle est autorisée.
   Pas de serveur : la vérification se fait quand l'appli relit les prix (au démarrage, au retour après 3 h, à l'ouverture
   d'une fiche ou d'une extension). Chargé avant pkm.js : rien n'est exécuté au chargement qui en dépende. */
let sellSeen={}; // {id d'entrée: objectif déjà signalé}, kv.sellseen ; réarmé si l'objectif change ou si le prix repasse dessous
const AS={q:'',pick:null,sort:'goal'};
const sellHits=()=>col.filter(e=>e.sellAt>0&&entVal(e)>=e.sellAt);
async function sellCheck(){if(!cards.length)return;let ch=false;
 for(const id of Object.keys(sellSeen)){const e=col.find(x=>x.id===id);if(!e||!(e.sellAt>0)||sellSeen[id]!==e.sellAt||entVal(e)<e.sellAt){delete sellSeen[id];ch=true}}
 const fresh=sellHits().filter(e=>!sellSeen[e.id]);for(const e of fresh){sellSeen[e.id]=e.sellAt;ch=true}
 if(ch)await dput('kv','sellseen',sellSeen).catch(()=>{});if(!fresh.length)return;
 const t=fresh.length>1?fresh.length+' cartes ont atteint votre prix de revente':nameOf(byId.get(fresh[0].cardId))+' a atteint votre prix de revente : '+eur(entVal(fresh[0]));
 toast('💰 '+t);sellNotify(t,fresh);if(['achats','collection'].includes(S.view))softRender()}
async function sellNotify(t,list){if(!('Notification' in window)||Notification.permission!=='granted')return;
 const body=list.slice(0,4).map(e=>nameOf(byId.get(e.cardId))+' : '+eur(entVal(e))+' (visé '+eur(e.sellAt)+')').join('\n')+(list.length>4?'\n…':'');
 const o={body,icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:PFX+'revente',data:{url:'./#achats'}};
 try{const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.showNotification(t,o);return}}catch(e){}
 try{new Notification(t,o)}catch(e){}}
async function sellAsk(){if(!('Notification' in window)){toast('Notifications indisponibles sur ce navigateur');return}
 const p=await Notification.requestPermission();toast(p==='granted'?'Notifications activées':'Notifications refusées : autorisez-les dans les réglages du navigateur');render()}
function sellPanel(){const h=sellHits();return h.length?`<div class="panel" style="margin-bottom:14px"><b>💰 ${h.length} carte${h.length>1?'s ont':' a'} atteint votre prix de revente</b> <a href="#achats">Voir les achats</a></div>`:''}

/* ---------- Vue ---------- */
const acRows=()=>col.filter(e=>e.paid!=null||e.sellAt>0).map(e=>({e,c:byId.get(e.cardId),u:entVal(e)})).filter(x=>x.c);
function acSort(rows){const g=x=>x.e.sellAt>0&&x.u>0?x.u/x.e.sellAt:-1;const f={goal:(a,b)=>g(b)-g(a),gain:(a,b)=>((b.u-(b.e.paid||0))*b.e.qty)-((a.u-(a.e.paid||0))*a.e.qty),date:(a,b)=>(b.e.bought||b.e.added||'').localeCompare(a.e.bought||a.e.added||''),name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr')}[AS.sort]||(()=>0);return rows.sort(f)}
function acResults(){const q=norm(AS.q).trim();if(q.length<2)return '<p class="small muted">Tapez au moins 2 lettres du nom (français ou anglais), ou un numéro comme 136/189.</p>';
 const num=/^(\w+)\s*\/\s*(\d+)$/.exec(q),l=[];for(const c of cards){if(num?(norm(c.l).replace(/^0+/,'')===num[1].replace(/^0+/,'')&&String(setById.get(c.s)?.off)===num[2]):c.k.includes(q))l.push(c);if(l.length>=200)break}
 l.sort((a,b)=>(ownedCard.get(b.id)?1:0)-(ownedCard.get(a.id)?1:0)||(setById.get(b.s)?.d||'').localeCompare(setById.get(a.s)?.d||''));
 return l.length?`<div class="pspick">${l.slice(0,24).map(c=>`<button class="pspc${AS.pick===c.id?' on':''}" data-apick="${esc(c.id)}" title="${esc(nameOf(c)+' · '+setName(setById.get(c.s))+' · '+numOf(c))}"><span class="pic pk"><span class="ph">${esc(nameOf(c))}</span>${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy" onerror="this.remove()">`:''}</span><span class="small">${esc(nameOf(c))}<br><span class="muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))}</span></span></button>`).join('')}</div>${l.length>24?`<p class="small muted">${l.length>=200?'Plus de 200':l.length} cartes : précisez la recherche (nom + numéro).</p>`:''}`:'<p class="small muted">Aucune carte trouvée.</p>'}
function acForm(){const c=AS.pick&&byId.get(AS.pick);if(!c)return '';const vs=varsOf(c),v=defVar(c),p=priceOf(c.id,v).v;
 return `<form id="aform" class="form" style="margin-top:12px"><div class="schitc full"><span class="pic pk" style="width:64px;flex:0 0 64px">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="">`:''}</span><div><b>${esc(nameOf(c))}</b><div class="small muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))}${p?' · cote actuelle '+eur(p):''}</div></div></div>
  <label class="field">Variante<select name="var">${typeof varOpts==='function'?varOpts(c,v):vs.map(x=>opt(x[0],x[1],v)).join('')}</select></label>
  <label class="field">Quantité<input type="number" name="qty" min="1" value="1" required></label>
  <label class="chk full"><input type="checkbox" name="each" checked> Suivre chaque exemplaire à part (une ligne par carte : prix de revente et mise en vente propres)</label>
  <label class="field">Prix payé (€ / unité)<input type="number" name="paid" min="0" step="0.01" required placeholder="ex. 12,50"></label>
  <label class="field">Date d'achat<input type="date" name="bought" value="${ymd()}"></label>
  <label class="field">Revendre à (€ / unité)<input type="number" name="sellAt" min="0" step="0.01" placeholder="ex. 25"></label>
  ${typeof feSet==='function'&&feSet(c)?'<label class="chk"><input type="checkbox" name="fe"> 1re édition</label>':''}
  <label class="field">État<select name="cond">${CONDS.map(([k,l])=>opt(k,k+' · '+l,'NM')).join('')}</select></label>
  <label class="field">Langue<select name="lang">${LANGS.map(l=>opt(l,l,settings.lang||'FR')).join('')}</select></label>
  <label class="field">Emplacement<input name="loc" list="aloclist" value="${esc(localStorage.getItem(PFX+'lastloc')||'')}" autocomplete="off"><datalist id="aloclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
  <label class="field full">Notes<input name="note" placeholder="Boutique, vendeur Cardmarket, lot…" autocomplete="off"></label>
  <div class="bar full" style="justify-content:flex-end"><button type="button" class="btn" id="acancel">Annuler</button><button class="btn main">Enregistrer l'achat</button></div></form>`}
function viewAchats(){const rows=acSort(acRows()),hits=sellHits();let paid=0,val=0,n=0,goals=0;for(const x of rows){n+=x.e.qty;if(x.e.paid!=null){paid+=x.e.paid*x.e.qty;val+=x.u*x.e.qty}if(x.e.sellAt>0)goals++}
 const perm='Notification' in window?Notification.permission:'none',gain=val-paid;
 const grp=new Map();for(const x of [...rows].sort((a,b)=>(a.e.bought||a.e.added||'').localeCompare(b.e.bought||b.e.added||'')||(a.e.added||'').localeCompare(b.e.added||''))){const k=x.e.cardId+'|'+x.e.var;if(!grp.has(k))grp.set(k,[]);grp.get(k).push(x.e.id)}
 const nth=e=>{const l=grp.get(e.cardId+'|'+e.var);return l.length>1?' · <b>exemplaire '+(l.indexOf(e.id)+1)+' sur '+l.length+'</b>':''};
 return `<div class="head"><h1>Achats et revente</h1><span class="muted">Notez les cartes achetées et leur prix, fixez un prix de revente : l'appli vous prévient quand la cote Cardmarket l'atteint.</span></div>
 <div class="stats"><div class="stat"><b class="num">${n}</b><span>exemplaires achetés</span></div><div class="stat"><b class="num">${eur(paid)}</b><span>payé</span></div><div class="stat"><b class="num">${eur(val)}</b><span>cote actuelle</span></div><div class="stat"><b class="num ${gain>=0?'gain':'loss'}">${gain>=0?'+':'−'}${eur(Math.abs(gain))}</b><span>plus-value</span></div><div class="stat"><b class="num">${hits.length} / ${goals}</b><span>objectifs atteints</span></div></div>
 <div class="panel" style="margin:14px 0">${perm==='granted'?'🔔 Notifications activées sur cet appareil.':perm==='denied'?'🔕 Notifications bloquées : autorisez-les dans les réglages du navigateur pour ce site.':perm==='none'?'Notifications indisponibles sur ce navigateur : les alertes s\'affichent dans l\'appli.':'<button class="btn sm" id="anotif">Activer les notifications</button> pour être prévenu même quand l\'appli est en arrière-plan.'}
  <span class="small muted"> La cote est vérifiée quand l'appli relit les prix : à l'ouverture, au retour après 3 h, ou avec « Actualiser les prix ». Sur iPhone, les notifications demandent l'appli installée sur l'écran d'accueil.</span></div>
 <div class="card-set"><h2>Ajouter un achat</h2><input id="aq" type="search" placeholder="Nom de la carte (Dracaufeu, Charizard…) ou numéro (136/189)" value="${esc(AS.q)}" autocomplete="off" style="width:100%"><div id="ares">${AS.q?acResults():''}</div><div id="aformw">${acForm()}</div></div>
 ${rows.length?`<div class="bar" style="margin-top:16px"><h2 style="margin:0;flex:1">Mes achats (${rows.length})</h2><select id="asort" aria-label="Trier">${opt('goal','Plus proches de l\'objectif',AS.sort)}${opt('gain','Plus-value',AS.sort)}${opt('date','Date d\'achat',AS.sort)}${opt('name','Nom',AS.sort)}</select><button class="btn sm" id="arefresh">Actualiser les prix</button><span class="small muted pqstate"></span></div>
 <div class="scroll"><table class="tbl stack"><thead><tr><th>Carte</th><th>Qté</th><th>Payé</th><th>Cote</th><th>Plus-value</th><th>Revendre à</th><th>Objectif</th><th></th></tr></thead><tbody>${rows.map(({e,c,u})=>{const g=e.paid!=null&&u?(u-e.paid)*e.qty:null,ok=e.sellAt>0&&u>=e.sellAt,pc=e.sellAt>0&&u?Math.min(100,u/e.sellAt*100):0;
  return `<tr${ok?' class="hitrow"':''}><td data-l="Carte"><button class="lnk" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><div class="small muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))} · ${esc(varLbl(e))}${e.bought?' · acheté le '+esc(e.bought.split('-').reverse().join('/')):''}${nth(e)}</div>${e.qty>1?`<button class="btn sm" data-asplit="${esc(e.id)}" title="Une ligne par exemplaire, chacune avec son prix de revente">Suivre les ${e.qty} exemplaires à part</button>`:''}</td>
  <td data-l="Qté" class="num">${e.qty}</td><td data-l="Payé" class="num"><input class="ain" type="number" min="0" step="0.01" data-apaid="${esc(e.id)}" value="${e.paid??''}" aria-label="Prix payé par unité" placeholder="—"></td>
  <td data-l="Cote" class="num">${u?eur(u):pFresh(c.id)?'<span class="muted">—</span>':'<span class="muted">…</span>'}</td>
  <td data-l="Plus-value" class="num">${g==null?'<span class="muted">—</span>':`<span class="${g>=0?'gain':'loss'}">${g>=0?'+':'−'}${eur(Math.abs(g))}</span><div class="small">${pctTxt(u,e.paid)}</div>`}</td>
  <td data-l="Revendre à" class="num"><input class="ain" type="number" min="0" step="0.01" data-asell="${esc(e.id)}" value="${e.sellAt||''}" aria-label="Prix de revente visé par unité" placeholder="—"></td>
  <td data-l="Objectif">${e.sellAt>0?(ok?'<b class="gain">✓ Atteint</b>':`<div class="agoal"><i style="width:${pc.toFixed(0)}%"></i></div><span class="small muted">${pc.toFixed(0)} %</span>`):'<span class="small muted">sans objectif</span>'}</td>
  <td>${ok&&!e.sale?`<button class="btn sm" data-asale="${esc(e.id)}" title="Met l'entrée en vente au prix visé">Mettre en vente</button>`:e.sale?'<span class="small muted">en vente</span>':''}</td></tr>`}).join('')}</tbody></table></div>`
 :'<p class="muted" style="margin-top:16px">Aucun achat noté pour l\'instant. Les cartes de la collection qui ont un prix d\'achat (fiche de la carte) apparaissent aussi ici.</p>'}`}
// Renvoie true si l'événement a été traité
async function acClick(t){const pk=t.closest('[data-apick]');if(pk){AS.pick=pk.dataset.apick;priceQueue([AS.pick]);$('#ares').innerHTML=acResults();$('#aformw').innerHTML=acForm();$('#aform')?.scrollIntoView({block:'nearest',behavior:'smooth'});$('#aform [name=paid]')?.focus();return true}
 const sp=t.closest('[data-asplit]');if(sp){const e=col.find(x=>x.id===sp.dataset.asplit);if(e&&e.qty>1){const n=e.qty,sq=e.sale?Math.min(e.saleQty||n,n):0;await saveEntries(Array.from({length:n},(_,i)=>{const y={...e,id:i?uid():e.id,qty:1,saleQty:1};y.sale=i<sq;return y}));await sellCheck();render();toast(n+' exemplaires suivis à part')}return true}
 const sl=t.closest('[data-asale]');if(sl){const e=col.find(x=>x.id===sl.dataset.asale);if(e){await saveEntry({...e,sale:true,saleQty:e.qty,salePrice:e.sellAt});render();toast('Mise en vente à '+eur(e.sellAt))}return true}
 const id=t.closest('button')?.id;const a={anotif:sellAsk,acancel:()=>{AS.pick=null;$('#aformw').innerHTML='';$('#ares').innerHTML=acResults()},arefresh:()=>{priceQueue(acRows().map(x=>x.c.id),true);toast('Actualisation des prix de vos achats…')}}[id];
 if(a){await a();return true}return false}
async function acChange(t){if(t.id==='asort'){AS.sort=t.value;render();return true}
 const k=t.dataset.apaid?'paid':t.dataset.asell?'sellAt':'';if(!k)return false;const e=col.find(x=>x.id===(t.dataset.apaid||t.dataset.asell));if(!e)return true;
 const v=String(t.value).trim()===''?null:Math.max(0,+String(t.value).replace(',','.')||0),y={...e};if(v==null||(k==='sellAt'&&!v))delete y[k];else y[k]=v;await saveEntry(y);await sellCheck();render();return true}
async function acSubmit(f){const c=byId.get(AS.pick);if(!c)return;const g=k=>String(f.get(k)??'').trim(),num=k=>g(k)===''?null:Math.max(0,+g(k).replace(',','.')||0);
 const e={id:uid(),cardId:c.id,var:g('var')||defVar(c),cond:g('cond')||'NM',lang:g('lang')||'FR',qty:Math.max(1,+g('qty')||1),sale:false,saleQty:1,salePrice:0,note:g('note'),added:new Date().toISOString(),paid:num('paid')??0,bought:g('bought')||ymd()};
 const sa=num('sellAt');if(sa)e.sellAt=sa;if(f.get('fe')==='on')e.fe=1;const loc=g('loc');if(loc){e.loc=loc;localStorage.setItem(PFX+'lastloc',loc)}
 const n=e.qty;if(n>1&&f.get('each')==='on')await saveEntries(Array.from({length:n},()=>({...e,id:uid(),qty:1})));else await saveEntry(e);priceQueue([c.id]);AS.pick=null;AS.q='';render();toast('Achat enregistré : '+(n>1?n+' × ':'')+nameOf(c)+(sa?' · revente visée '+eur(sa):''));sellCheck()}
let acT=0;
document.addEventListener('input',e=>{if(e.target.id!=='aq')return;clearTimeout(acT);acT=setTimeout(()=>{AS.q=e.target.value;const r=$('#ares');if(r)r.innerHTML=acResults()},200)});
document.addEventListener('submit',e=>{if(e.target.id!=='aform')return;e.preventDefault();acSubmit(new FormData(e.target))});
