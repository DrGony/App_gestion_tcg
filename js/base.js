/* Classeur YGO : constantes, stockage, état, prix, index de la collection, base de cartes, images, tuiles (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
const API='https://db.ygoprodeck.com/api/v7/';
const IMG='https://images.ygoprodeck.com/images/';
const CONDS=[['MT','Mint'],['NM','Near Mint'],['EX','Excellent'],['GD','Good'],['LP','Light Played'],['PL','Played'],['PO','Poor']];
const LANGS=['FR','EN','DE','IT','ES','PT','JP','KR'];
const EDS=[['1st','1re édition'],['unl','Illimitée'],['lim','Édition limitée']];
const ATTR={DARK:'TÉNÈBRES',LIGHT:'LUMIÈRE',EARTH:'TERRE',WATER:'EAU',FIRE:'FEU',WIND:'VENT',DIVINE:'DIVIN'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {norm,pk,rarInfo}=YGO; // core.js
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ymd=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmtDate=s=>{if(!s)return '—';const [y,m,d]=s.split('-');return d+'/'+m+'/'+y};
const eur=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const usd=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'USD'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- IndexedDB ---------- */
let idb=null;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('classeur-ygo'+(BETA?'-beta':''),1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');d.createObjectStore('img');d.createObjectStore('col',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function op(store,mode,fn){return new Promise((res,rej)=>{const t=idb.transaction(store,mode);const q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&'result' in q?q.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const dget=(s,k)=>op(s,'readonly',o=>o.get(k));
const dput=(s,k,v)=>op(s,'readwrite',o=>s==='col'?o.put(v):o.put(v,k)).then(r=>{if(s==='kv'&&k==='settings'&&typeof prefPush==='function')prefPush();return r});
const ddel=(s,k)=>op(s,'readwrite',o=>o.delete(k));
const dall=s=>op(s,'readonly',o=>o.getAll());
const dkeys=s=>op(s,'readonly',o=>o.getAllKeys());
const dclear=s=>op(s,'readwrite',o=>o.clear());

/* ---------- État ---------- */
let cards=[],byId=new Map(),sets=[],setByName=new Map(),meta=null,col=[];
let ownedCard=new Map(),ownedPrint=new Map(),saleCard=new Map(),salePrint=new Map();
function verPrice(cardId,code,rar){const c=byId.get(+cardId);const p=c&&(c.s.find(x=>x[1]===code&&x[2]===rar)||null);return p?+p[3]||0:0}
const entPrice=e=>verPrice(e.cardId,e.code,e.rarity);
const usdS=n=>n?usd(n):'—';
let cmv={};
let cmg=null; // guide des prix Cardmarket relié aux versions : {date,map:{pk:[tendance,bas,moy30,1=exact|2=estimé,idProduct]},stats}
function cmOf(cardId,code,rar){const k=pk(code,rar);const x=cmv[k];if(x>0)return{v:x,exact:true,kind:'manual'};const g=cmg?.map?.[k];if(g&&g[0]>0)return{v:g[0],exact:true,kind:g[3]===1?'guide':'est',g};const c=byId.get(+cardId);return{v:c?.p||0,exact:false,kind:'min'}}
const cmTxt=m=>m.v?({min:'dès ',est:'≈ '}[m.kind]||'')+eur(m.v):'—';
const CMKIND={manual:'Prix saisi par vous pour cette rareté',guide:'Guide des prix Cardmarket (tendance) pour cette version',est:'Guide des prix Cardmarket (tendance) : rareté déduite, à vérifier',min:'Prix minimum de la carte toutes raretés (version non reliée au guide)'};

/* ---------- Guide des prix Cardmarket ---------- */
const CM_GUIDE='https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json';
const CM_CAT='https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json';
function linkGuide(guide,cat){return YGO.linkGuide(guide,cat,sets)} // règles de correspondance : core.js
async function applyGuide(guide,cat){const st=$('#cmstat');if(st)st.textContent='Correspondance des cartes en cours…';await sleep(30);
 cmg=linkGuide(guide,cat);await dput('kv','cmguide',cmg);render();toast('Prix Cardmarket mis à jour : '+(cmg.stats.exact+cmg.stats.est).toLocaleString('fr-FR')+' versions')}
async function fetchGuide(){const st=$('#cmstat');if(st)st.textContent='Téléchargement du guide des prix Cardmarket…';
 try{const [g,c]=await Promise.all([fetch(CM_GUIDE).then(r=>{if(!r.ok)throw 0;return r.json()}),fetch(CM_CAT).then(r=>{if(!r.ok)throw 0;return r.json()})]);await applyGuide(g,c)}
 catch(e){const b=$('#cmmanual');if(b)b.hidden=false;if(st)st.innerHTML='<span style="color:var(--bad)">Cardmarket refuse le téléchargement direct depuis l\'application.</span> Récupérez les deux fichiers ci-dessous, puis importez-les.'}}
async function importGuideFiles(files){let g=null,c=null;for(const f of files){try{const j=JSON.parse(await f.text());if(j.priceGuides)g=j;else if(j.products)c=j}catch(e){}}
 if(!g||!c){toast(!g&&!c?'Fichiers non reconnus':'Il manque le fichier '+(g?'products_singles_3.json':'price_guide_3.json'));return}await applyGuide(g,c)}
let cml={}; // « à partir de » par langue saisi par l'utilisateur : {pk:{EN:x,FR:y}}
// Liste de souhaits : {cardId: exemplaires voulus (1–3)}, toutes versions confondues ; synchronisée avec les prix (users/{uid}/data/prix)
let wish={};
async function wishSet(id,n){n=Math.max(0,Math.min(3,n|0));if(n)wish[id]=n;else{delete wish[id];delete wishp[id]}await dput('kv','wish',wish);syncPrix();toast(n?'Liste de souhaits : '+nameOf(byId.get(id))+(n>1?' ×'+n:''):'Retirée de la liste de souhaits')}
function wishBtns(id){const n=wish[id]||0;return `<div class="bar" id="wishrow" style="margin:0 0 8px">${favBtn(id)}<button class="btn sm" data-wish aria-pressed="${!!n}">${n?'♥ Dans ma liste de souhaits'+(n>1?' (×'+n+')':''):'♡ Ajouter à ma liste de souhaits'}</button>${n?`<button class="btn sm" data-wishq="1"${n>=3?' disabled':''} aria-label="Un de plus">+1</button><button class="btn sm" data-wishq="-1" aria-label="Un de moins">−1</button>${wishpRow(id)}`:''}</div>`}
function wishpRow(id){const c=byId.get(id),v=c?wishNow(c):0,t=wishp[id];return `<label class="small wishp">Prix cible <input id="wishp" type="number" min="0" step="0.5" inputmode="decimal" value="${t??''}" placeholder="€" aria-label="Prix cible en euros"></label><span class="small ${t&&v&&v<=t?'okc':'muted'}">${v?'actuellement '+eur(v)+(t&&v<=t?' · ✓ sous votre prix':''):''}</span>`}
// Cartes favorites (ajout rapide aux decks) : {cardId: 1}, synchronisées avec les prix et souhaits
// Prix cible des souhaits {cardId: €} : signalé quand la version la moins chère passe dessous (synchronisé avec les prix)
let wishp={};
const wishNow=c=>{const u=cardUnit(c);return u.v||0};
function wishHits(){const r=[];for(const [k,t] of Object.entries(wishp)){const c=byId.get(+k);if(!c||!wish[k]||!(t>0))continue;const v=wishNow(c);if(v>0&&v<=t)r.push({c,v,t})}return r.sort((a,b)=>a.v/a.t-b.v/b.t)}
let fav={};
async function favToggle(id){if(fav[id])delete fav[id];else fav[id]=1;await dput('kv','fav',fav);syncPrix();toast(fav[id]?'★ Favorite : '+nameOf(byId.get(id)):'Retirée des favorites')}
function favBtn(id,sm){const on=!!fav[id];return `<button class="btn sm fav${on?' on':''}" data-fav="${id}" aria-pressed="${on}" title="${on?'Retirer des favorites':'Ajouter aux favorites'}" aria-label="${on?'Retirer des favorites':'Ajouter aux favorites'}">${on?'★':'☆'}${sm?'':on?' Favorite':' Mettre en favorite'}</button>`}
const CM_LANG={EN:1,FR:2,DE:3,ES:4,IT:5,JP:7,PT:8};
function cmLink(cardId,code,rar,lang){const g=cmg?.map?.[pk(code,rar)];const L=CM_LANG[lang];if(g&&g[4])return'https://www.cardmarket.com/fr/YuGiOh/Products?idProduct='+g[4]+(L?'&language='+L:'');const c=byId.get(+cardId);return'https://www.cardmarket.com/fr/YuGiOh/Products/Search?searchString='+encodeURIComponent(c?.n||'')}
const langFrom=(code,rar,lang)=>+(cml[pk(code,rar)]?.[lang])||0;
function entCMinfo(e){const lp=langFrom(e.code,e.rarity,e.lang);if(lp)return{v:lp,txt:e.lang+' dès '+eur(lp),bold:true};const m=cmOf(e.cardId,e.code,e.rarity);return{v:m.v,txt:cmTxt(m),bold:m.exact}}
const entCM=e=>entCMinfo(e).v;
let rarities=[],races=[];
let settings={autoImg:true,lang:'fr'};
const S={csel:new Set(),cn:200,cloc:'',draft:null,drq:'',tn:null,aq:'',arch:'',asort:'meta',aown:false,an:60,ashow:'all',hp:30,chp:30,mp:30,mpl:'all',mn:50,march:'',wantScope:'all',wantExp:false,buySrc:'all',buyMax:'',buyLang:'FR',buyQ:'',buyBudget:'',buyN:100,deck:null,dq:'',dsec:'auto',dfmt:'all',dtest:null,htFirst:true,lpamt:1000,view:'extensions',set:null,setQ:'',setF:'all',setN:120,q:'',cat:'',attr:'',race:'',lvl:'',rar:'',inSet:'',owned:false,inText:false,sort:'name',n:60,cq:'',cc:'',csale:false,csort:'added'};

/* ---------- Utilitaires d'affichage ---------- */
function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('act');e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2600)}
// Message avec bouton « Annuler » (6 s) : remplace les demandes de confirmation des suppressions
function toastUndo(t,undo){const e=$('#toast');e.innerHTML='';e.append(t);const b=document.createElement('button');b.className='tundo';b.textContent='Annuler';b.onclick=async()=>{e.classList.remove('on','act');clearTimeout(e._t);await undo();toast('Annulé')};e.append(b);e.classList.add('on','act');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on','act'),6000)}
function ask(title,text,okLabel='Confirmer',danger=false){return new Promise(res=>{const d=$('#ask');d.innerHTML=`<div class="in"><h2 style="font-size:28px;margin-bottom:8px">${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="bar" style="justify-content:flex-end"><button class="btn" data-r="0">Annuler</button><button class="btn ${danger?'danger':'main'}" data-r="1">${esc(okLabel)}</button></div></div>`;d.onclick=e=>{const b=e.target.closest('[data-r]');if(b){d.close();res(b.dataset.r==='1')}};d.oncancel=()=>res(false);d.showModal()})}
const nameOf=c=>settings.lang==='fr'&&c.nf?c.nf:c.n;
const descOf=c=>settings.lang==='fr'&&c.df?c.df:c.d;
function frameColor(c){const f=c.ft||'';if(f.startsWith('spell'))return'var(--spl)';if(f.startsWith('trap'))return'var(--trp)';if(f.includes('fusion'))return'#7b4fa8';if(f.includes('synchro'))return'#8f9196';if(f.includes('xyz'))return'#2b2b33';if(f.includes('link'))return'#1f5fa8';if(f.includes('ritual'))return'#4b7ac7';if(f.startsWith('normal'))return'#c9a25a';return'var(--mon)'}
function category(c){const f=c.ft||'';if(f.startsWith('spell'))return'spell';if(f.startsWith('trap'))return'trap';if(/fusion|synchro|xyz|link/.test(f))return'extra';if(f==='token'||f==='skill')return'other';return'monster'}
// Traductions françaises (termes officiels) des données YGOPRODeck, pour l'affichage seulement : les données gardent l'anglais
const RACE_FR={Aqua:'Aqua',Beast:'Bête','Beast-Warrior':'Bête-Guerrier','Creator-God':'Dieu Créateur','Creator God':'Dieu Créateur',Cyberse:'Cyberse',Dinosaur:'Dinosaure','Divine-Beast':'Bête Divine',Dragon:'Dragon',Fairy:'Elfe',Fiend:'Démon',Fish:'Poisson',Insect:'Insecte',Machine:'Machine',Plant:'Plante',Psychic:'Psychique',Pyro:'Pyro',Reptile:'Reptile',Rock:'Rocher','Sea Serpent':'Serpent de Mer',Spellcaster:'Magicien',Thunder:'Tonnerre',Warrior:'Guerrier','Winged Beast':'Bête Ailée',Wyrm:'Wyrm',Zombie:'Zombie',Illusion:'Illusion',
 Normal:'Normale',Field:'Terrain',Equip:'Équipement',Continuous:'Continue','Quick-Play':'Jeu-Rapide',Ritual:'Rituelle',Counter:'Contre-Piège'};
const trRace=r=>RACE_FR[r]||r||'';
const TYPE_W={Normal:'Normal',Fusion:'Fusion',Synchro:'Synchro',XYZ:'Xyz',Link:'Lien',Ritual:'Rituel',Pendulum:'Pendule',Tuner:'Syntoniseur',Flip:'Flip',Spirit:'Spirit',Union:'Union',Gemini:'Gémeau',Toon:'Toon',SC:''};
function trType(t){if(!t)return '';const sp={'Spell Card':'Carte Magie','Trap Card':'Carte Piège',Token:'Jeton','Skill Card':'Carte Compétence'};if(sp[t])return sp[t];if(!/Monster$/.test(t))return t;
 const w=t.replace(/ Monster$/,'').split(' ');const eff=w.includes('Effect');const k=w.filter(x=>x!=='Effect').map(x=>TYPE_W[x]??x).filter(Boolean);return 'Monstre'+(k.length?' '+k.join(' '):'')+(eff?' à Effet':'')}
const RAR_FR={Common:'Commune','Secret Rare':'Secrète Rare',"Collector's Rare":'Collector Rare','Quarter Century Secret Rare':'Secrète Rare Quarter Century','Platinum Secret Rare':'Secrète Rare Platinum','PLatinum Secret Rare':'Secrète Rare Platinum','Prismatic Secret Rare':'Secrète Rare Prismatique','Gold Secret Rare':'Secrète Rare Gold','Extra Secret Rare':'Secrète Rare Extra','Extra Secret':'Secrète Rare Extra','Ultra Secret Rare':'Ultra Secrète Rare','10000 Secret Rare':'Secrète Rare 10000','Normal Parallel Rare':'Commune Parallèle','Super Parallel Rare':'Super Rare Parallèle','Ultra Parallel Rare':'Ultra Rare Parallèle','Duel Terminal Normal Parallel Rare':'Commune Parallèle Duel Terminal','Duel Terminal Normal Rare Parallel Rare':'Commune Parallèle Duel Terminal','Duel Terminal Rare Parallel Rare':'Rare Parallèle Duel Terminal','Duel Terminal Super Parallel Rare':'Super Rare Parallèle Duel Terminal','Duel Terminal Ultra Parallel Rare':'Ultra Rare Parallèle Duel Terminal',"Ultra Rare (Pharaoh's Rare)":'Ultra Rare Pharaon',New:'Nouveauté',Reprint:'Réédition','New artwork':'Nouvelle illustration','European debut':'Première sortie européenne','Oceanian debut':'Première sortie océanienne','European & Oceanian debut':'Première sortie Europe et Océanie'};
const rarFr=r=>RAR_FR[r]||r||'';
function typeLine(c){const cat=category(c);if(cat==='spell')return'Magie · '+trRace(c.r);if(cat==='trap')return'Piège · '+trRace(c.r);let s=trType(c.t);if(c.at)s=(ATTR[c.at]||c.at)+' · '+trRace(c.r)+' · '+s;return s}

/* ---------- Index de la collection ---------- */
function reindex(){ownedCard=new Map();ownedPrint=new Map();saleCard=new Map();for(const e of col){ownedCard.set(e.cardId,(ownedCard.get(e.cardId)||0)+e.qty);const k=pk(e.code,e.rarity);if(e.code)ownedPrint.set(k,(ownedPrint.get(k)||0)+e.qty);if(e.sale){saleCard.set(e.cardId,(saleCard.get(e.cardId)||0)+(e.saleQty||e.qty));salePrint.set(k,(salePrint.get(k)||0)+(e.saleQty||e.qty))}}}
async function saveEntry(e){e.up=Date.now();await dput('col',null,e);syncQ('col',e.id,e);const i=col.findIndex(x=>x.id===e.id);if(i<0)col.push(e);else col[i]=e;reindex()}
// Plusieurs entrées d'un coup (sélection multiple, annulation) : un seul recalcul de l'index
async function saveEntries(list){const now=Date.now(),at=new Map(col.map((x,i)=>[x.id,i]));for(const e of list){e.up=now;await dput('col',null,e);syncQ('col',e.id,e);const i=at.get(e.id);if(i===undefined){at.set(e.id,col.length);col.push(e)}else col[i]=e}reindex()}
// Suppression sans confirmation, avec « Annuler » pendant 6 s
async function removeEntries(ids){const s=new Set(ids),gone=col.filter(x=>s.has(x.id));if(!gone.length)return;for(const x of gone){await ddel('col',x.id);syncQ('col',x.id,null)}col=col.filter(x=>!s.has(x.id));reindex();if(S.csel)for(const i of ids)S.csel.delete(i);render();
 const n=gone.reduce((a,x)=>a+x.qty,0);toastUndo((gone.length>1?gone.length+' entrées supprimées':'Entrée supprimée')+' · '+n+' ex.',async()=>{await saveEntries(gone.map(x=>({...x})));render()})}
async function removeEntry(id){await ddel('col',id);syncQ('col',id,null);col=col.filter(x=>x.id!==id);reindex()}

/* ---------- Base de cartes ---------- */
function buildIndex(){setFrApply(ypSetsMemo);byId=new Map();imgIndex=null;const rc=new Map(),rs=new Set();
 setByName=YGO.attachPrints(cards,sets);
 for(const c of cards){byId.set(c.id,c);c.k=cardKey(c);if(c.r)rs.add(c.r);for(const p of c.s)rc.set(p[2],(rc.get(p[2])||0)+1)}
 sets.sort((a,b)=>(b.tcg_date||'').localeCompare(a.tcg_date||'')||a.set_name.localeCompare(b.set_name));
 rarities=[...rc].sort((a,b)=>b[1]-a[1]).map(x=>x[0]);races=[...rs].sort()}

let prog={};
async function getJSON(url,label){const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status+' sur '+label);if(!r.body)return r.json();const rd=r.body.getReader(),parts=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;prog[label]=n;showProg()}return JSON.parse(await new Blob(parts).text())}
function showProg(){const el=$('#baseprog');if(el)el.textContent='Reçu : '+Object.entries(prog).map(([k,v])=>k+' '+(v/1048576).toFixed(1)+' Mo').join(' · ')}
async function downloadBase(){prog={};const el=$('#baseprog');if(el)el.textContent='Connexion à YGOPRODeck…';
 try{
  const en=await getJSON(API+'cardinfo.php?misc=yes','cartes');
  await sleep(300);const cs=await getJSON(API+'cardsets.php','extensions');
  await sleep(300);let fr={data:[]};try{fr=await getJSON(API+'cardinfo.php?language=fr','noms FR')}catch(e){console.warn('FR',e)}
  const frm=new Map((fr.data||[]).map(c=>[c.id,c]));
  // noms allemands, italiens, portugais (YGOPRODeck n'a pas l'espagnol : il vient de Yugipedia, ypSync) ; ~17 Mo chacun, seuls les noms sont gardés
  const oth={};for(const [l,lab] of [['de','noms DE'],['it','noms IT'],['pt','noms PT']]){await sleep(300);oth[l]=new Map();try{const j=await getJSON(API+'cardinfo.php?language='+l,lab);for(const c of j.data||[])oth[l].set(c.id,c.name)}catch(e){console.warn(l,e)}}
  cards=(en.data||[]).map(c=>YGO.compactCard(c,frm.get(c.id),oth));
  sets=YGO.compactSets(cs);
  meta={date:new Date().toISOString(),cards:cards.length,sets:sets.length,fr:frm.size,de:oth.de.size,it:oth.it.size,pt:oth.pt.size};
  await setBase(cards,sets,meta);toast(cards.length.toLocaleString('fr-FR')+' cartes enregistrées');ypSync();
  try{navigator.storage?.persist?.()}catch(e){}
  render();
 }catch(e){console.error(e);if(el)el.innerHTML='<span style="color:var(--bad)">Échec : '+esc(e.message)+'. Vérifiez la connexion internet puis réessayez.</span>'}}
// Remplace la base de cartes (téléchargement direct ou base quotidienne publiée) et recalcule les index
// La base enregistrée ne garde que les données de YGOPRODeck : ni champs calculés (clé de recherche, complément Yugipedia),
// ni les listes de versions des extensions (prints), qui contenaient une copie de chaque carte et doublaient la lecture au démarrage.
const DERIV=['k','ne','ax','arel','nfy','dfy'];
function cleanCard(c){const o={...c};if(c.nfy)delete o.nf;if(c.dfy)delete o.df;for(const k of DERIV)delete o[k];return o}
const cleanSets=ss=>ss.map(({prints,nf,...r})=>r); // nf (nom français) vient de Yugipedia, réappliqué au chargement (setFrApply)
async function setBase(cs,ss,m){cards=cs;sets=ss;meta=m;await dput('kv','cards',cards.map(cleanCard));await dput('kv','sets',cleanSets(sets));await dput('kv','meta',meta);codeIdx=null;ypApply(await dget('kv','yp'));buildIndex();reindex()}

// Clé de recherche d'une carte : ses noms dans toutes les langues connues (EN, FR, DE, IT, PT, ES), sans accents
const cardKey=c=>norm([c.n,c.nf,c.nd,c.ni,c.np,c.ne].filter(Boolean).join(' · '));

/* ---------- Complément Yugipedia : noms espagnols et archétypes ---------- */
// YGOPRODeck ne range chaque carte que dans UN archétype (champ ar) et oublie les cartes liées ou de soutien.
// Yugipedia (wiki, API Semantic MediaWiki, CORS ouvert) donne pour chaque carte TCG : Archseries (archétypes dont elle fait partie),
// Archseries related (liées), Archetype support (soutien), et son nom espagnol. ~14 000 cartes en pages de 2 500 (~25 s chacune).
// Gardé dans kv.yp = {date, m: {cardId: [nom ES, [archétypes], [liés + soutien]]}}, rafraîchi au plus tous les 30 jours.
// Yugipedia ignore les décalages au-delà de 5 000 : lecture par tranches (attribut des monstres, magies, pièges), chacune sous la limite.
const YPP=['[[Attribute::DARK]]','[[Attribute::LIGHT]]','[[Attribute::EARTH]]','[[Attribute::WATER]]','[[Attribute::FIRE]]','[[Attribute::WIND]]','[[Attribute::DIVINE]]','[[Card type::Spell Card]]','[[Card type::Trap Card]]'];
const ypQ=(p,off)=>'[[Category:TCG cards]]'+p+'|?Password|?Spanish name|?French name|?Archseries|?Archseries related|?Archetype support|limit=2500|offset='+off;
let ypState={busy:false,msg:''};
// Depuis la v35 (YP_V = 2) : aussi le nom français [3] et le texte français [4] des cartes que YGOPRODeck n'a pas en français
// (~3 000 sur 14 711) ; ils ne remplacent jamais ceux de YGOPRODeck (c.nfy = 1 : nom venu de Yugipedia).
const YP_V=2;
const ypLore=s=>String(s||'').replace(/<br\s*\/?>/gi,'\n').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/'''?/g,'').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').trim();
function ypApply(yp){if(!yp?.m)return;for(const c of cards){const x=yp.m[c.id];if(!x)continue;c.ne=x[0]||'';c.ax=x[1]||[];c.arel=x[2]||[];if(x[3]&&(!c.nf||c.nfy)){c.nf=x[3];c.nfy=1}if(x[4]&&(!c.df||c.dfy)){c.df=x[4];c.dfy=1}c.k=cardKey(c)}if(archMemo)archMemo=null;archAliasMemo=null}
async function ypSync(force){if(ypState.busy||!cards.length)return;const old=await dget('kv','yp');if(!force&&old&&old.v===YP_V&&Date.now()-Date.parse(old.date)<30*864e5){ypApply(old);return}
 if(old)ypApply(old);
 ypState={busy:true,msg:'Lecture de Yugipedia…'};ypUI();const byName=new Map(cards.map(c=>[YGO.nn(c.n),c])),m={},page=new Map();let off=0,pages=0;
 const clean=a=>(a||[]).map(x=>String(x.fulltext||x).replace(/\s*\((archetype|series)\)$/i,'')).filter(Boolean);
 try{for(const part of YPP){off=0;for(;;){const r=await fetch('https://yugipedia.com/api.php?format=json&origin=*&action=ask&query='+encodeURIComponent(ypQ(part,off)));if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.error)throw new Error(j.error.info);
   for(const [name,v] of Object.entries(j.query?.results||{})){if(/[#(]/.test(name)&&!/\(card\)$/i.test(name))continue;const p=v.printouts||{};
    const c=byId.get(+((p.Password||[])[0]||0))||byName.get(YGO.nn(name.replace(/\s*\(card\)$/i,'')));if(!c)continue;
    const es=String((p['Spanish name']||[])[0]||''),ax=clean(p.Archseries),rel=[...new Set([...clean(p['Archseries related']),...clean(p['Archetype support'])])];
    const fr=c.nf&&!c.nfy?'':String((p['French name']||[])[0]||'').trim();
    if(es||ax.length||rel.length||fr)m[c.id]=[es,ax,rel,fr];if((!c.df||c.dfy)&&(fr||c.nf))page.set(c.id,name)}
   pages++;ypState.msg='Lecture de Yugipedia… '+Object.keys(m).length.toLocaleString('fr-FR')+' cartes ('+pages+' requête'+(pages>1?'s':'')+', environ 4 min en tout)';ypUI();
   const nx=j['query-continue-offset'];await sleep(1200);if(!nx||nx<=off||nx>5000)break;off=nx}}
  // Textes français des cartes qui n'en ont pas chez YGOPRODeck : par lots de 40 pages nommées
  const need=[...page];for(let i=0;i<need.length;i+=15){const part=need.slice(i,i+15),q='[[:'+part.map(x=>x[1]).join('||:')+']]|?French lore|limit=20';
   const r=await fetch('https://yugipedia.com/api.php?format=json&origin=*&action=ask&query='+encodeURIComponent(q));if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
   const res=j.query?.results||{};for(const [id,name] of part){const fl=ypLore((res[name]?.printouts?.['French lore']||[])[0]);if(fl){const x=m[id]||(m[id]=['',[],[],'']);x[4]=fl}}
   ypState.msg='Yugipedia : textes français… '+Math.min(i+15,need.length)+' / '+need.length;ypUI();await sleep(400)}
  const yp={v:YP_V,date:new Date().toISOString(),m};await dput('kv','yp',yp);ypApply(yp);ypState={busy:false,msg:'Complété le '+fmtDate(ymd())+' : '+Object.keys(m).length.toLocaleString('fr-FR')+' cartes.'};
  if(['recherche','archetypes','reglages'].includes(S.view))render();toast('Yugipedia : noms français et espagnols, archétypes à jour')}
 catch(e){console.warn('Yugipedia',e);ypState={busy:false,msg:'Yugipedia ne répond pas ('+e.message+') : réessayez plus tard.'};if(old)ypApply(old)}ypUI()}
function ypUI(){const el=$('#ypstate');if(el)el.textContent=ypState.msg}

/* ---------- Noms français des extensions (Yugipedia) ---------- */
// Demande du 08/12/2026 (« comme pour Pokémon, avec les noms des extensions ») : YGOPRODeck n'a que les noms anglais.
// Yugipedia donne le nom français de chaque extension TCG (propriété French name), retrouvée par son nom anglais (= set_name) ou son code.
// Gardé dans kv.ypsets = {date, m: {nom anglais: nom FR}, p: {code: nom FR}}, rafraîchi tous les 30 jours ; s.nf n'est jamais enregistré avec la base.
let ypSetsMemo=null,ypSetsBusy=false;
const setFr=s=>s?.nf||s?.set_name||'';
// Même chose à partir du nom anglais (fiche carte, statistiques, entrées de collection qui gardent le nom anglais)
const setFrN=n=>setByName.get(n)?.nf||n||'';
function setFrApply(o){if(!o?.m)return;for(const s of sets){const f=o.m[s.set_name]||o.p?.[s.set_code];if(f&&f!==s.set_name)s.nf=f;else delete s.nf}}
async function ypSets(force){if(ypSetsBusy||!sets.length)return;const old=ypSetsMemo||await dget('kv','ypsets').catch(()=>null);if(old){ypSetsMemo=old;setFrApply(old)}
 if(!force&&old&&Date.now()-Date.parse(old.date)<30*864e5)return;ypSetsBusy=true;
 try{const m={},p={};let off=0;
  for(let k=0;k<12;k++){const q='[[Category:TCG sets]][[French name::+]]|?French name|?English set prefix|limit=500|offset='+off;
   const r=await fetch('https://yugipedia.com/api.php?format=json&origin=*&action=ask&query='+encodeURIComponent(q));if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.error)throw new Error(j.error.info);
   for(const [name,v] of Object.entries(j.query?.results||{})){const fr=String(v.printouts?.['French name']?.[0]||'').trim();if(!fr)continue;m[name.replace(/\s*\((TCG|set)\)$/i,'')]=fr;for(const x of v.printouts?.['English set prefix']||[])if(!p[x])p[x]=fr}
   const nx=j['query-continue-offset'];if(!nx||nx<=off)break;off=nx;await sleep(800)}
  if(Object.keys(m).length<50)throw new Error('réponse incomplète');
  ypSetsMemo={date:new Date().toISOString(),m,p};await dput('kv','ypsets',ypSetsMemo);setFrApply(ypSetsMemo);if(S.view==='extensions')render()}
 catch(e){console.warn('Yugipedia (extensions)',e)}finally{ypSetsBusy=false}}

/* ---------- Images : enregistrées localement ---------- */
let imgKeys=new Set(),imgUrl=new Map(),pending=new Map(),queue=[],active=0,corsBlocked=false,fails=0;
const remote=k=>IMG+(k[0]==='s'?'cards_small/':'cards/')+k.slice(1)+'.jpg';
function pump(){while(active<3&&queue.length&&!dl.paused){const j=queue.shift();active++;(async()=>{let u=null;try{if(swOn()){await fetch(remote(j.k),{mode:'no-cors'});u=remote(j.k);return}const r=await fetch(remote(j.k));if(!r.ok)throw new Error(r.status);const b=await r.blob();await dput('img',j.k,b);imgKeys.add(j.k);u=URL.createObjectURL(b);imgUrl.set(j.k,u);fails=0}catch(e){if(e instanceof TypeError&&++fails>=2&&!corsBlocked){corsBlocked=true;settings.corsImg=true;dput('kv','settings',settings).catch(()=>{});for(const q2 of queue){pending.delete(q2.k);q2.res(null)}queue=[];dl.total=dl.done=0;dlUpdate()}}finally{pending.delete(j.k);j.res(u);if(j.bulk){dl.done++;dlUpdate()}await sleep(260);active--;pump()}})()}}
function fetchImg(k,bulk){if(pending.has(k))return pending.get(k);const p=new Promise(res=>{queue.push({k,res,bulk});pump()});pending.set(k,p);return p}
const swOn=()=>!!navigator.serviceWorker?.controller;
async function imgSrc(k){if(imgUrl.has(k))return imgUrl.get(k);if(swOn()&&!imgKeys.has(k))return remote(k);if(imgKeys.has(k)){const b=await dget('img',k);if(b){const u=URL.createObjectURL(b);imgUrl.set(k,u);return u}}if(settings.autoImg&&!corsBlocked){const u=await fetchImg(k);if(u)return u}return remote(k)}
const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);const k=e.target.dataset.k;imgSrc(k).then(u=>{if(u)e.target.src=u})}},{rootMargin:'300px'});
function hookImgs(root=document){root.querySelectorAll('img[data-k]:not([src])').forEach(i=>io.observe(i))}
const dl={paused:false,total:0,done:0};
function dlUpdate(){const on=dl.total&&dl.done<dl.total;$('#dlbar').classList.toggle('on',!!on);$('#dltxt').textContent='Images : '+dl.done+' / '+dl.total;$('#dlmeter').style.width=(dl.total?dl.done/dl.total*100:0)+'%';$('#dlpause').textContent=dl.paused?'Reprendre':'Pause';if(dl.total&&dl.done>=dl.total){toast('Images enregistrées');dl.total=dl.done=0}}
async function bulkImages(list){if(corsBlocked&&!swOn()){toast('Installez l\'application pour garder les images hors ligne');return}let have=new Set();if(swOn()){try{const c=await caches.open('ygo-img');have=new Set((await c.keys()).map(r=>'s'+r.url.split('/').pop().replace('.jpg','')))}catch(e){}}const ks=list.map(c=>'s'+(c.im[0]||c.id)).filter(k=>!imgKeys.has(k)&&!have.has(k)&&!pending.has(k));if(!ks.length){toast('Toutes les images sont déjà enregistrées');return}dl.total+=ks.length;dl.paused=false;dlUpdate();for(const k of ks)fetchImg(k,true)}
$('#dlpause').onclick=()=>{dl.paused=!dl.paused;dlUpdate();pump()};
$('#dlstop').onclick=()=>{const keep=[];for(const j of queue){if(j.bulk){pending.delete(j.k);j.res(null)}else keep.push(j)}queue=keep;dl.total=dl.done=0;dlUpdate()};

/* ---------- Tuile de carte ---------- */
function tile(c,o={}){const k='s'+(c.im[0]||c.id);const pr=!!o.code;const q=pr?(ownedPrint.get(o.k)||0):(ownedCard.get(c.id)||0);const sale=pr?salePrint.get(o.k):saleCard.get(c.id);const ri=pr?rarInfo(o.rar):null;
 return `<div class="tile${pr||o.mark?(q?' own':' miss'):''}"><button class="tile" style="--fc:${frameColor(c)}" data-open="${c.id}" data-code="${esc(o.code||'')}" data-rar="${esc(o.rar||'')}" aria-label="${esc(nameOf(c)+(pr?' · '+rarFr(o.rar):''))}"><div class="pic"><span class="ph">${esc(nameOf(c))}</span><img data-k="${k}" alt="" loading="lazy">${pr?`<span class="rar" style="--rc:${ri.col}" title="${esc(rarFr(o.rar))}">${esc(ri.a)}</span>`:''}${q?`<span class="badge">×${q}</span>`:''}${sale?'<span class="sale">En vente</span>':''}</div><span class="tname">${esc(nameOf(c))}</span><span class="tmeta">${pr?`<span>${esc(o.code)}</span>`:`<span>${esc(typeLine(c))}</span>`}${pr?(()=>{const m=cmOf(c.id,o.code,o.rar);return `<span class="num cm${m.exact?'':' ap'}" title="${CMKIND[m.kind]}">CM ${cmTxt(m)}</span>`})():`<span class="num cm ap">CM ${c.p?'dès '+eur(c.p):'—'}</span>`}</span>${pr?`<span class="trar" style="--rc:${ri.col}">${esc(rarFr(o.rar))}${o.nv>1?` <span class="muted">· ${o.nv} versions</span>`:''}</span>`:''}</button>${pr?`<div class="qa"><button data-minus="${c.id}" data-code="${esc(o.code)}" data-rar="${esc(o.rar)}" aria-label="Retirer un exemplaire"${q?'':' disabled'}>−</button><button data-plus="${c.id}" data-code="${esc(o.code)}" data-rar="${esc(o.rar)}" aria-label="Ajouter un exemplaire">+</button></div>`:''}</div>`}

