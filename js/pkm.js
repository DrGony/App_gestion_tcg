/* Classeur Pokémon : base de cartes TCGdex, extensions, recherche, fiche carte, collection, souhaits, réglages.
   Chargé à la place des scripts Yu-Gi-Oh! quand GAME === 'pkm' (onglets Classeur YGO / Classeur PKMN en haut, localStorage.game), avec sa propre base
   IndexedDB « classeur-pkm » : les deux collections ne se mélangent jamais. Commun avec Yu-Gi-Oh! : index.html, css/app.css, js/xlsx.js.
   Source : TCGdex (api.tcgdex.net, gratuit, CORS ouvert) : GraphQL pour toute la base en un appel (anglais), REST pour les noms français,
   le texte des cartes et les prix (Cardmarket et TCGplayer, mis à jour chaque jour par TCGdex, carte par carte). */
const TCGDEX='https://api.tcgdex.net/v2/';
const ASSET='https://assets.tcgdex.net/';
const CONDS=[['MT','Mint'],['NM','Near Mint'],['EX','Excellent'],['GD','Good'],['LP','Light Played'],['PL','Played'],['PO','Poor']];
const LANGS=['FR','EN','DE','IT','ES','PT','JP','KR','ZH'];
// Variantes d'impression (TCGdex « variants ») : la version d'une carte = carte + variante
const VARS=[['normal','Normale',1],['reverse','Reverse',2],['holo','Holo',4],['first','1re édition',8],['stamp','Tampon promo',16]];
const varName=k=>(VARS.find(v=>v[0]===k)||['',k||''])[1];
// Variante d'une entrée, avec « 1re édition » cochée à part (e.fe, Pokémon, demande du 08/12/2026)
// Extensions imprimées en 1re édition (une carte au moins a la variante TCGdex firstEdition) : la case « 1re édition » y est proposée
let feMemo=null;const feSet=c=>{if(feMemo?.cards!==cards){const s=new Set();for(const x of cards)if(x.v&8)s.add(x.s);feMemo={cards,s}}return feMemo.s.has(c.s)};
// Choix de variante : celles de la carte, puis les autres dans « Autres variantes » (données TCGdex incomplètes)
const varOpts=(c,sel)=>{const vs=varsOf(c),o=VARS.filter(v=>!vs.includes(v));return vs.map(([k,l])=>opt(k,l,sel)).join('')+(o.length?`<optgroup label="Autres variantes">${o.map(([k,l])=>opt(k,l,sel)).join('')}</optgroup>`:'')};
const varLbl=e=>varName(e.var)+(e.fe?' · 1re édition':'');
const varsOf=c=>VARS.filter(v=>c.v&v[2]);
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ymd=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmtDate=s=>{if(!s)return '—';const [y,m,d]=String(s).slice(0,10).split('-');return d+'/'+m+'/'+y};
const eur=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
// Pourcentage de complétion : 100 % seulement si tout est possédé, « < 1 % » plutôt que 0 % dès la première carte
const pcTxt=(h,t)=>!t?'':h>=t?'100 %':h&&h/t<.01?'< 1 %':Math.floor(h/t*100)+' %';
const usd=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'USD'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const opt=(v,l,cur)=>`<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`;
const NSC=new Intl.Collator('fr',{numeric:true}),numSort=(a,b)=>NSC.compare(String(a),String(b)); // un seul Collator : localeCompare avec options en recrée un à chaque appel (démarrage Pokémon −100 ms)

/* ---------- Traductions (affichage seulement : les données restent en anglais) ---------- */
const TYPE_FR={Grass:'Plante',Fire:'Feu',Water:'Eau',Lightning:'Électrique',Psychic:'Psy',Fighting:'Combat',Darkness:'Obscurité',Metal:'Métal',Fairy:'Fée',Dragon:'Dragon',Colorless:'Incolore'};
const TYPE_COL={Grass:'#4f9a3a',Fire:'#d9542b',Water:'#2f7fc9',Lightning:'#d6a91b',Psychic:'#9a4fb0',Fighting:'#b5652d',Darkness:'#3b3a4a',Metal:'#7d8790',Fairy:'#d76fa8',Dragon:'#9c7d22',Colorless:'#a39c8c'};
const CAT_FR={P:'Pokémon',T:'Dresseur',E:'Énergie'};
const STAGE_FR={Basic:'De base',Stage1:'Niveau 1',Stage2:'Niveau 2',VMAX:'VMAX',VSTAR:'VSTAR',MEGA:'Méga',BREAK:'TURBO','LEVEL-UP':'Niveau X',Restored:'Restauré','V-UNION':'V-UNION'};
const TT_FR={Item:'Objet',Supporter:'Supporter',Stadium:'Stade',Tool:'Outil Pokémon','Technical Machine':'Machine Technique','Rocket\'s Secret Machine':'Machine secrète Rocket','Goldenrod Game Corner':'Casino de Doublonville'};
const RAR_FR={Common:'Commune',Uncommon:'Peu Commune',Rare:'Rare','Rare Holo':'Rare Holo','Holo Rare':'Rare Holo','Double rare':'Double Rare','Ultra Rare':'Ultra Rare','Illustration rare':'Illustration Rare','Special illustration rare':'Illustration Spéciale Rare','Hyper rare':'Hyper Rare','Secret Rare':'Rare Secrète','ACE SPEC Rare':'High-Tech Rare','Shiny rare':'Rare Chromatique','Shiny rare V':'Rare Chromatique V','Shiny rare VMAX':'Rare Chromatique VMAX','Shiny Ultra Rare':'Ultra Rare Chromatique',Promo:'Promo','Amazing Rare':'Rare Magnifique','Radiant Rare':'Rare Radieuse','Holo Rare V':'Rare Holo V','Holo Rare VMAX':'Rare Holo VMAX','Holo Rare VSTAR':'Rare Holo VSTAR','Rare PRIME':'Rare Prime',LEGEND:'LÉGENDE','Rare Holo LV.X':'Rare Holo Niveau X','Black White Rare':'Rare Noir et Blanc','Mega Hyper Rare':'Méga Hyper Rare','Mega Attack Rare':'Méga Attaque Rare','Classic Collection':'Collection Classique','Full Art Trainer':'Dresseur Full Art','Pikachu Rare':'Rare Pikachu','Futuristic Rare':'Rare Futuriste','RGB Rare':'Rare RVB'};
const rarFr=r=>RAR_FR[r]||r||'Sans rareté';
const RAR_AB={Common:['C','#7d7d86'],Uncommon:['PC','#3f8a5a'],Rare:['R','#2f6fb3'],'Rare Holo':['RH','#2f6fb3'],'Holo Rare':['RH','#2f6fb3'],'Double rare':['RR','#8a4fb0'],'Ultra Rare':['UR','#b0832a'],'Illustration rare':['IR','#c2582f'],'Special illustration rare':['SIR','#c2582f'],'Hyper rare':['HR','#b0832a'],'Secret Rare':['SR','#b0832a'],'ACE SPEC Rare':['ACE','#a8336f'],Promo:['PR','#555'],'Holo Rare V':['V','#8a4fb0'],'Holo Rare VMAX':['VMAX','#8a4fb0'],'Holo Rare VSTAR':['VSTAR','#8a4fb0'],'Rare Holo LV.X':['LV.X','#8a4fb0'],'Amazing Rare':['AR','#c2582f'],'Radiant Rare':['RAD','#c2582f'],'Shiny rare':['S','#b0832a'],'Shiny Ultra Rare':['SUR','#b0832a'],'Rare PRIME':['PRIME','#8a4fb0'],LEGEND:['LGD','#8a4fb0']};
const rarAb=r=>RAR_AB[r]||[r?r.replace(/[^A-Z]/g,'').slice(0,3)||'★':'—','#7b4fa8'];
const typeLine=c=>c.c==='P'?['Pokémon',...(c.ty||[]).map(t=>TYPE_FR[t]||t),STAGE_FR[c.st]||c.st,c.hp?c.hp+' PV':''].filter(Boolean).join(' · '):c.c==='T'?'Dresseur'+(c.tt?' · '+(TT_FR[c.tt]||c.tt):''):c.c==='E'?'Énergie'+(c.et?' '+(c.et==='Special'?'spéciale':'de base'):''):'';
const frameColor=c=>c.c==='T'?'#6d7f8c':c.c==='E'?'#8a7d5a':TYPE_COL[c.ty?.[0]]||'var(--mon)';

/* ---------- IndexedDB (base propre au classeur Pokémon) ---------- */
let idb=null;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('classeur-pkm'+(BETA?'-beta':''),1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');d.createObjectStore('col',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function op(store,mode,fn){return new Promise((res,rej)=>{const t=idb.transaction(store,mode);const q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&'result' in q?q.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const dget=(s,k)=>op(s,'readonly',o=>o.get(k));
// Crochets de la synchronisation (js/tsync.js, v69) : une écriture, une suppression ou un vidage de la collection part aussi vers le compte
const dput=(s,k,v)=>op(s,'readwrite',o=>s==='col'?o.put(v):o.put(v,k)).then(r=>{if(typeof tsyHook==='function')tsyHook(s,k,v);return r});
const ddel=(s,k)=>op(s,'readwrite',o=>o.delete(k)).then(r=>{if(typeof tsyDel==='function')tsyDel(s,k);return r});
const dall=s=>op(s,'readonly',o=>o.getAll());
const dclear=s=>{if(typeof tsyClear==='function')tsyClear(s);return op(s,'readwrite',o=>o.clear())};

/* ---------- État ---------- */
// Carte : {id (ex. swsh3-136), l (numéro), n (nom EN), nf (nom FR), s (id extension), r (rareté EN), c (P|T|E), hp, ty [types], st (stade),
// tt (type de Dresseur), et (type d'Énergie), dx [n° Pokédex], il (illustrateur), rm (marque de règlement), v (variantes, bits de VARS),
// i (chemin de l'image après la langue, ex. swsh/swsh3/136), fi (1 = image française)}
// Extension : {id, n, nf, d (sortie), se (série), sen / sef (nom de la série EN / FR), tot, off (cartes numérotées), lg (logo)}
// Entrée de collection : {id, cardId, var, cond, lang, qty, sale, saleQty, salePrice, note, added, loc?, paid?, gr? (gradée), up}
let cards=[],byId=new Map(),sets=[],setById=new Map(),setCards=new Map(),meta=null,col=[];
let ownedCard=new Map(),ownedVar=new Map(),saleCard=new Map();
let wish={},wishp={},settings={img:'fr',lang:'FR'};
// Suivi du cours (onglet Suivi) : follow = {cardId: {v (variante), since (AAAA-MM-JJ), p0 (prix ce jour-là)}}, phist = {cardId: [[jour, tendance, tendance reverse]…]}
let follow={},phist={};
// Prix TCGdex par carte : {id: [date ms, idProduct Cardmarket, tendance, tendance reverse, moy30, moy30 reverse, bas, bas reverse, TCGplayer normal, reverse, holo, 1re éd.]}
let prices={};
const S={view:'extensions',pc:null,pcq:'',pcShow:'all',pcSort:'',set:null,setQ:'',setF:'all',setN:40,setShow:'all',q:'',cat:'',type:'',rar:'',serie:'',artist:'',owned:false,sort:'rel',n:60,cq:'',cc:'',clang:'',cvar:'',csort:'added',cloc:'',csale:false,cn:200,csel:new Set(),wsort:'name',fq:''};
const vk=(id,v)=>id+'|'+v;
function reindex(){ownedCard=new Map();ownedVar=new Map();saleCard=new Map();for(const e of col){ownedCard.set(e.cardId,(ownedCard.get(e.cardId)||0)+e.qty);const k=vk(e.cardId,e.var);ownedVar.set(k,(ownedVar.get(k)||0)+e.qty);if(e.sale)saleCard.set(e.cardId,(saleCard.get(e.cardId)||0)+(e.saleQty||e.qty))}}
const nameOf=c=>c?(c.nf||c.n):'';
// Numéro affiché en HTML : symbole de l'extension (TCGdex, s.sy) devant le sigle et le numéro (demande du 08/12/2026)
const numH=c=>{const sy=setById.get(c.s)?.sy;return (sy?`<img class="nsym" src="${esc(sy)}.webp" alt="" loading="lazy" onerror="symAlt(this)">`:'')+esc(numOf(c))};
// Numéro imprimé, précédé du sigle officiel de l'extension quand TCGdex le connaît (« PAL 050/193 », demande du 08/12/2026 ; PS.ab, kv.pkab, pkmscan.js)
const numOf=c=>{const s=setById.get(c.s),a=PS.ab?.[c.s];return (a?a+' ':'')+c.l+(s?.off&&/^\d+$/.test(c.l)?'/'+String(s.off).padStart(String(c.l).length>2?3:2,'0'):'')};
const setName=s=>s?(s.nf||s.n):'';
const cardKey=c=>norm(c.n+' · '+(c.nf||'')+' · '+c.id);

/* ---------- Utilitaires d'affichage ---------- */
function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('act');e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2600)}
function toastUndo(t,undo){const e=$('#toast');e.innerHTML='';e.append(t);const b=document.createElement('button');b.className='tundo';b.textContent='Annuler';b.onclick=async()=>{e.classList.remove('on','act');clearTimeout(e._t);await undo();toast('Annulé')};e.append(b);e.classList.add('on','act');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on','act'),6000)}
function ask(title,text,okLabel='Confirmer',danger=false){return new Promise(res=>{const d=$('#ask');d.innerHTML=`<div class="in"><h2 style="font-size:28px;margin-bottom:8px">${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="bar" style="justify-content:flex-end"><button class="btn" data-r="0">Annuler</button><button class="btn ${danger?'danger':'main'}" data-r="1">${esc(okLabel)}</button></div></div>`;d.onclick=e=>{const b=e.target.closest('[data-r]');if(b){d.close();res(b.dataset.r==='1')}};d.oncancel=()=>res(false);d.showModal()})}
function saveFile(data,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
// Images : française si elle existe et si le réglage le demande, sinon anglaise ; low = 245 px de large (listes), high = 600 px (fiche)
const imgLang=(c,force)=>force||(settings.img!=='en'&&c.fi?'fr':c.i?'en':c.fi?'fr':'');
function imgUrl(c,size='low',force){const L=imgLang(c,force);if(!L)return '';return ASSET+L+'/'+(c.i||(setById.get(c.s)?.se||'')+'/'+c.s+'/'+encodeURIComponent(c.l))+'/'+size+'.webp'}

/* ---------- Base de cartes (TCGdex) ---------- */
async function gql(q){const r=await fetch(TCGDEX+'graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:q})});if(!r.ok)throw new Error('HTTP '+r.status+' (GraphQL)');const j=await r.json();if(!j.data)throw new Error(j.errors?.[0]?.message||'réponse vide');return j.data}
async function rest(path){const r=await fetch(TCGDEX+path);if(!r.ok)throw new Error('HTTP '+r.status+' sur '+path);return r.json()}
const SKIP_SERIES=new Set(['tcgp']); // JCC Pokémon Pocket : jeu numérique, pas de cartes physiques
let baseBusy=false;
const PKM_BASE_V=4; // v4 (08/12/2026) : relecture forcée pour les images manquantes ; v2 : symbole des extensions (sy) ; v3 : logo de la série (sl) ; une base plus ancienne est retéléchargée seule au démarrage (2 s)
async function downloadBase(){if(baseBusy)return;baseBusy=true;const el=()=>$('#baseprog'),say=t=>{const e=el();if(e)e.textContent=t};
 try{
  say('Extensions…');
  const [gs,sfr,sen,sefr]=await Promise.all([gql('{sets{id name releaseDate serie{id name} cardCount{total official}}}'),rest('fr/sets'),rest('en/sets'),rest('fr/series')]);
  const frS=new Map(sfr.map(s=>[s.id,s])),enS=new Map(sen.map(s=>[s.id,s])),serFr=new Map(sefr.map(s=>[s.id,s.name])),serLg=new Map(sefr.filter(s=>s.logo).map(s=>[s.id,s.logo]));
  const ss=(gs.sets||[]).filter(s=>s&&!SKIP_SERIES.has(s.serie?.id)).map(s=>{const f=frS.get(s.id),e=enS.get(s.id),o={id:s.id,n:s.name,d:s.releaseDate||'',se:s.serie?.id||'',sen:s.serie?.name||'',tot:s.cardCount?.total||0,off:s.cardCount?.official||0};if(f?.name&&f.name!==s.name)o.nf=f.name;const sf=serFr.get(o.se);if(sf&&sf!==o.sen)o.sef=sf;const lg=f?.logo||e?.logo;if(lg)o.lg=lg;const sy=f?.symbol||e?.symbol;if(sy)o.sy=sy;const sl=serLg.get(o.se);if(sl)o.sl=sl;return o});
  const keep=new Set(ss.map(s=>s.id));
  say('Cartes (environ 7 Mo)…');
  const gc=await gql('{cards{id localId name rarity category hp types stage trainerType energyType regulationMark illustrator dexId image set{id} variants{normal reverse holo firstEdition wPromo}}}');
  say('Noms français…');
  const fr=await rest('fr/cards');const frm=new Map(fr.map(c=>[c.id,c]));
  const cs=[],seen=new Set();
  for(const c of gc.cards||[]){if(!c?.set||!keep.has(c.set.id))continue;seen.add(c.id);
   const o={id:c.id,l:c.localId,n:c.name,s:c.set.id,r:c.rarity&&c.rarity!=='None'?c.rarity:'',c:{Pokemon:'P',Trainer:'T',Energy:'E'}[c.category]||''};
   if(c.hp)o.hp=c.hp;if(c.types?.length)o.ty=c.types;if(c.stage)o.st=c.stage;if(c.trainerType)o.tt=c.trainerType;if(c.energyType)o.et=c.energyType;if(c.regulationMark)o.rm=c.regulationMark;if(c.illustrator)o.il=c.illustrator;if(c.dexId?.length)o.dx=c.dexId;
   const v=c.variants||{};o.v=(v.normal?1:0)|(v.reverse?2:0)|(v.holo?4:0)|(v.firstEdition?8:0)|(v.wPromo?16:0)||1;
   if(c.image)o.i=c.image.replace(ASSET+'en/','');const f=frm.get(c.id);if(f){if(f.name&&f.name!==c.name)o.nf=f.name;if(f.image){o.fi=1;if(!o.i)o.i=f.image.replace(ASSET+'fr/','')}}
   cs.push(o)}
  // Cartes connues seulement en français (rares) : fiche minimale
  for(const f of fr){if(seen.has(f.id))continue;const sid=f.id.slice(0,f.id.lastIndexOf('-'));if(!keep.has(sid))continue;cs.push({id:f.id,l:f.localId,n:f.name,nf:f.name,s:sid,r:'',c:'',v:1,...(f.image?{fi:1,i:f.image.replace(ASSET+'fr/','')}:{})})}
  meta={v:PKM_BASE_V,date:new Date().toISOString(),cards:cs.length,sets:ss.length,fr:cs.filter(c=>c.nf||c.fi).length};
  await dput('kv','cards',cs);await dput('kv','sets',ss);await dput('kv','meta',meta);setBase(cs,ss);
  try{navigator.storage?.persist?.()}catch(e){}
  toast(cs.length.toLocaleString('fr-FR')+' cartes Pokémon enregistrées');render();refreshMine();bpSync()}
 catch(e){console.error(e);const x=el();if(x)x.innerHTML='<span style="color:var(--bad)">Échec : '+esc(e.message)+'. Vérifiez la connexion internet puis réessayez.</span>'}
 finally{baseBusy=false;const b=$('#getbase');if(b)b.disabled=false}}
// Reverses absentes chez TCGdex (demande du 08/12/2026, « Ymphect Espèces Delta ») : pour la fin de l'époque EX (ex11 à ex16),
// toute l'époque XY et Soleil et Lune (extensions principales, Légendes Brillantes et Majesté des Dragons comprises), TCGdex ne donne
// aucune reverse ; elles existent pour les communes, peu communes, rares et rares holo. Les autres variantes restent choisissables à la main.
const REV_FIX=/^(ex1[1-6]|xy\d+|sm\d+|sm3\.5|sm7\.5)$/,REV_RAR=new Set(['Common','Uncommon','Rare','Rare Holo']);
function setBase(cs,ss){for(const c of cs)if(!(c.v&2)&&REV_RAR.has(c.r)&&REV_FIX.test(c.s))c.v|=2;cards=cs;sets=ss;skMemo.clear();byId=new Map();showMemo.clear();setById=new Map(ss.map(s=>[s.id,s]));setCards=new Map();
 for(const c of cards){byId.set(c.id,c);c.k=cardKey(c);if(!setCards.has(c.s))setCards.set(c.s,[]);setCards.get(c.s).push(c)}
 for(const l of setCards.values())l.sort((a,b)=>numSort(a.l,b.l));
 sets.sort((a,b)=>(b.d||'').localeCompare(a.d||'')||a.n.localeCompare(b.n))}

/* ---------- Prix (TCGdex : Cardmarket et TCGplayer, carte par carte) ---------- */
const P_AGE=20*36e5; // TCGdex met ses prix à jour une fois par jour
const PQ={q:[],set:new Set(),busy:0,done:0,total:0,wait:new Map()};
let detail=new Map(); // fiche complète (texte, attaques) gardée pendant la session
const pFresh=id=>prices[id]&&Date.now()-prices[id][0]<P_AGE;
// [16…21] : produit Cardmarket propre à la 1re édition (variants_detailed de TCGdex, ex. Dracaufeu Set de base « Shadowless »),
// seulement s'il diffère du produit principal ; sinon Cardmarket ne la sépare pas et seul le prix TCGplayer (dollars, [11]) existe
function packPrice(p,vd){const m=p?.cardmarket||{},t=p?.tcgplayer||{},n=v=>+v>0?+v:0;
 const f=(vd||[]).find(v=>v?.stamp?.some?.(x=>/^1(st|re|er)?[- ]?(e|é)dition/i.test(x))&&v.pricing?.cardmarket?.idProduct&&v.pricing.cardmarket.idProduct!==m.idProduct)?.pricing.cardmarket||{};
 return [Date.now(),m.idProduct||0,n(m.trend)||n(m.avg),n(m['trend-holo'])||n(m['avg-holo']),n(m.avg30),n(m['avg30-holo']),n(m.low),n(m['low-holo']),n(t.normal?.marketPrice),n(t['reverse-holofoil']?.marketPrice),n(t.holofoil?.marketPrice),n(t['1st-edition-holofoil']?.marketPrice||t['1st-edition']?.marketPrice),n(m.avg1),n(m.avg7),n(m['avg1-holo']),n(m['avg7-holo']),f.idProduct||0,n(f.trend)||n(f.avg),n(f.avg30),n(f.low),n(f.avg1),n(f.avg7)]}
// Prix d'une variante : la reverse a son propre prix Cardmarket (« -holo »), les autres prennent celui du produit
function priceOf(id,v){const p=prices[id];if(!p)return{v:0};if(v==='reverse')return p[3]?{v:p[3],a30:p[5],lo:p[7],a1:p[14],a7:p[15],usd:p[9]}:{v:0,usd:p[9]};if(v==='first'&&p[16])return{v:p[17],a30:p[18],lo:p[19],a1:p[20],a7:p[21],usd:p[11]};return{v:p[2],a30:p[4],lo:p[6],a1:p[12],a7:p[13],usd:v==='holo'?p[10]||p[8]:v==='first'?p[11]:p[8]||p[10],ap:v==='first'||v==='stamp'}}
const entVal=e=>priceOf(e.cardId,e.fe&&prices[e.cardId]?.[16]?'first':e.var).v||0;
const cardMin=c=>{let m=0;for(const [k] of varsOf(c)){const v=priceOf(c.id,k).v;if(v&&(!m||v<m))m=v}return m};
function cmLink(c){const p=prices[c.id];return p?.[1]?'https://www.cardmarket.com/fr/Pokemon/Products?idProduct='+p[1]:'https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString='+encodeURIComponent(c.n)}
async function fetchCard(c){const lang=c.nf||c.fi?'fr':'en';const j=await rest(lang+'/cards/'+c.id);detail.set(c.id,j);prices[c.id]=packPrice(j.pricing,j.variants_detailed);if(follow[c.id])histAdd(c.id);return j}
function priceQueue(ids,force){for(const id of ids){if(!byId.has(id)||PQ.set.has(id)||(!force&&pFresh(id)))continue;PQ.set.add(id);PQ.q.push(id);PQ.total++}pPump()}
let pSaveT=0,pRenderT=0;
function pPump(){while(PQ.busy<3&&PQ.q.length){const id=PQ.q.shift();PQ.busy++;fetchCard(byId.get(id)).catch(e=>console.warn('prix',id,e)).finally(()=>{PQ.busy--;PQ.done++;PQ.set.delete(id);pUI();
  clearTimeout(pSaveT);pSaveT=setTimeout(()=>dput('kv','prices',prices).catch(()=>{}),1500);
  clearTimeout(pRenderT);pRenderT=setTimeout(softRender,PQ.q.length?2500:300);
  if(!PQ.q.length&&!PQ.busy){PQ.done=PQ.total=0;pUI();sellCheck()}setTimeout(pPump,80)})}}
function pUI(){for(const el of document.querySelectorAll('.pqstate'))el.textContent=PQ.total?'Prix : '+PQ.done+' / '+PQ.total+'…':''}
// Nouveau rendu après l'arrivée de prix, sauf pendant une saisie
function softRender(){const a=document.activeElement;if(a&&$('#view').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;if(['collection','souhaits','extensions','recherche','achats','perso'].includes(S.view))render()}
// Prix des cartes possédées et souhaitées, une fois par jour
function refreshMine(force){priceQueue([...new Set([...col.map(e=>e.cardId),...Object.keys(wish),...Object.keys(follow)])],force)}

/* ---------- Collection ---------- */
async function saveEntry(e){e.up=Date.now();await dput('col',null,e);const i=col.findIndex(x=>x.id===e.id);if(i<0)col.push(e);else col[i]=e;reindex()}
async function saveEntries(list){const now=Date.now(),at=new Map(col.map((x,i)=>[x.id,i]));for(const e of list){e.up=now;await dput('col',null,e);const i=at.get(e.id);if(i===undefined){at.set(e.id,col.length);col.push(e)}else col[i]=e}reindex()}
async function removeEntries(ids){const s=new Set(ids),gone=col.filter(x=>s.has(x.id));if(!gone.length)return;for(const x of gone)await ddel('col',x.id);col=col.filter(x=>!s.has(x.id));reindex();for(const i of ids)S.csel.delete(i);render();
 const n=gone.reduce((a,x)=>a+x.qty,0);toastUndo((gone.length>1?gone.length+' entrées supprimées':'Entrée supprimée')+' · '+n+' ex.',async()=>{await saveEntries(gone.map(x=>({...x})));render()})}
const defVar=c=>(c.v&1?'normal':c.v&4?'holo':c.v&2?'reverse':varsOf(c)[0]?.[0]||'normal');
async function quickAdd(id,v){const c=byId.get(id);if(!c)return;v=v||defVar(c);const lang=settings.lang||'FR',loc=localStorage.getItem('pkm-lastloc')||'';
 const e=col.find(x=>x.cardId===id&&x.var===v&&!x.fe&&x.cond==='NM'&&x.lang===lang&&!x.sale&&(x.loc||'')===loc);
 if(e)await saveEntry({...e,qty:e.qty+1});else{const n={id:uid(),cardId:id,var:v,cond:'NM',lang,qty:1,sale:false,saleQty:1,salePrice:0,note:'',added:new Date().toISOString()};if(loc)n.loc=loc;await saveEntry(n)}
 priceQueue([id]);render();toast('×'+(ownedVar.get(vk(id,v))||0)+' · '+nameOf(c)+' · '+varName(v))}
async function quickRemove(id){const l=col.filter(x=>x.cardId===id).sort((a,b)=>(b.added||'').localeCompare(a.added||''));const e=l.find(x=>x.var===defVar(byId.get(id)))||l[0];if(!e)return;
 if(e.qty>1)await saveEntry({...e,qty:e.qty-1});else{await ddel('col',e.id);col=col.filter(x=>x.id!==e.id);reindex()}render();toast('Retiré · reste ×'+(ownedCard.get(id)||0))}
const locList=()=>[...new Set(col.map(e=>e.loc).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));

/* ---------- Souhaits ---------- */
async function wishSet(id,n){n=Math.max(0,Math.min(99,n|0));if(n)wish[id]=n;else{delete wish[id];delete wishp[id]}await dput('kv','wish',wish);await dput('kv','wishp',wishp);if(n)priceQueue([id]);toast(n?'Liste de souhaits : '+nameOf(byId.get(id))+(n>1?' ×'+n:''):'Retirée de la liste de souhaits')}
function wishRow(id){const n=wish[id]||0,c=byId.get(id),v=c?cardMin(c):0,t=wishp[id];return `<div class="bar" id="wishrow" style="margin:0 0 8px">${followBtn(id)}<button class="btn sm" data-wish aria-pressed="${!!n}">${n?'♥ Dans ma liste de souhaits'+(n>1?' (×'+n+')':''):'♡ Ajouter à ma liste de souhaits'}</button>${n?`<button class="btn sm" data-wishq="1" aria-label="Un de plus">+1</button><button class="btn sm" data-wishq="-1" aria-label="Un de moins">−1</button><label class="small wishp">Prix cible <input id="wishp" type="number" min="0" step="0.5" inputmode="decimal" value="${t??''}" placeholder="€" aria-label="Prix cible en euros"></label><span class="small ${t&&v&&v<=t?'okc':'muted'}">${v?'actuellement '+eur(v)+(t&&v<=t?' · ✓ sous votre prix':''):''}</span>`:''}</div>`}
function wishHits(){const r=[];for(const [k,t] of Object.entries(wishp)){const c=byId.get(k);if(!c||!wish[k]||!(t>0))continue;const v=cardMin(c);if(v>0&&v<=t)r.push({c,v,t})}return r}

/* ---------- Bulbapedia : logos manquants et extensions à venir ---------- */
// Bulbapedia (wiki Pokémon, API MediaWiki, CORS ouvert ; images archives.bulbagarden.net en miniatures) :
// « List of Pokémon Trading Card Game expansions » donne pour chaque extension anglaise son logo, son symbole, sa date et son nombre de cartes,
// y compris celles annoncées. La page de l'extension (« Nom (TCG) ») donne son nom français, les boosters et les cartes déjà dévoilées.
// Gardé dans kv.bp = {v, date, rows, up: [extensions à venir]}, relu toutes les 12 h. Sans les images de Bulbapedia (voir setLogo).
const BP='https://bulbapedia.bulbagarden.net/w/api.php?format=json&origin=*&';
let bp=null,bpBusy=false;const BP_V=3; // v2 : noms des cartes dévoilées sans suffixe doublé ; v3 : sans images
const MONTHS={January:1,February:2,March:3,April:4,May:5,June:6,July:7,August:8,September:9,October:10,November:11,December:12};
function bpDate(s){const m=String(s).match(/(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{1,2}))?,?\s+(\d{4})/);return m?m[3]+'-'+String(MONTHS[m[1]]).padStart(2,'0')+'-'+String(m[2]||1).padStart(2,'0'):''}
// Découpe les paramètres d'un modèle {{a|b|{{c|d}}|e}} au premier niveau
function bpParams(s){const out=[];let d=0,cur='';for(let i=0;i<s.length;i++){const two=s.slice(i,i+2);if(two==='{{'||two==='[['){d++;cur+=two;i++;continue}if(two==='}}'||two===']]'){d--;cur+=two;i++;continue}if(s[i]==='|'&&d===0){out.push(cur);cur='';continue}cur+=s[i]}out.push(cur);return out.map(x=>x.trim())}
function bpTemplates(w,name){const r=[];let i=0;const key='{{'+name+'|';while((i=w.indexOf(key,i))>=0){let d=0,j=i;for(;j<w.length;j++){if(w.startsWith('{{',j)){d++;j++}else if(w.startsWith('}}',j)){d--;j++;if(!d)break}}r.push(w.slice(i+key.length,j-1));i=j}return r}
const bpNorm=s=>norm(s).replace(/&amp;/g,'&').replace(/[^a-z0-9]+/g,'');
function bpRows(w){const rows=[];for(const chunk of w.split(/\n\|-[^\n]*/)){const cells=chunk.split('\n').filter(l=>/^\|(?![}-])/.test(l)).map(l=>l.slice(1).trim());if(cells.length<3)continue;
  const t=cells.map(c=>c.match(/\{\{TCG\|([^}|]+)(?:\|[^}]*)?\}\}/)).find(Boolean);if(!t)continue;const o={n:t[1].trim()};
  for(const c of cells){const f=c.match(/\[\[File:([^|\]]+)\|(\d+)/);if(f){if(+f[2]>=90)o.logo=o.logo||f[1];else o.sym=o.sym||f[1]}const d=bpDate(c);if(d&&!o.d)o.d=d}
  const last=cells[cells.length-1];if(/^[A-Z0-9]{2,6}$/.test(last))o.ab=last;const cnt=cells.find(c=>/^\d+/.test(c)&&!bpDate(c));if(cnt)o.cnt=cnt.replace(/<br\s*\/?>/g,' · ').replace(/\[\[[^\]]*\]\]|\{\{[^}]*\}\}/g,'').trim();
  rows.push(o)}return rows}
async function bpWiki(page){const j=await fetch(BP+'action=parse&prop=wikitext&redirects=1&page='+encodeURIComponent(page)).then(r=>r.json());return j.parse?.wikitext?.['*']||''}
// Page d'une extension à venir : nom français, boosters, cartes dévoilées
async function bpSet(r){const w=await bpWiki(r.n+' (TCG)');const o={n:r.n,d:r.d,cnt:r.cnt,ab:r.ab,logo:r.logo,sym:r.sym,page:r.n+' (TCG)',cards:[],boost:[]};
 const fr=w.match(/\|\s*fr\s*=\s*([^\n|}]+)/);if(fr)o.fr=fr[1].replace(/'''?/g,'').trim();
 const info=bpTemplates(w,'TCGExpansionInfobox')[0];if(info){const L=info.match(/setlogo\s*=\s*([^\n|]+)/);if(L)o.logo=L[1].trim();const c=info.match(/cards\s*=\s*([^\n|]+)/);if(c&&!o.cnt)o.cnt=c[1].trim()}
 for(const m of w.matchAll(/\|\s*image\d+\s*=\s*([^\n|]+)/g))o.boost.push(m[1].trim());
 for(const e of bpTemplates(w,'Setlist/entry')){const p=bpParams(e);const id=bpTemplates(p[2]||'','TCG ID')[0];const q=id?bpParams(id):[];const name=q[1]||p[2].replace(/\{\{[^}]*\}\}/g,'').trim();
  o.cards.push({num:p[0],n:name,ty:p[3]||'',r:p[5]||p[4]||'',t:q.length>=3?q[1]+' ('+q[0]+' '+q[2]+')':''})}
 o.boost=o.boost.slice(0,8);return o}
async function bpSync(force){if(bpBusy)return;bpBusy=true;
 try{const old=bp||await dget('kv','bp').catch(()=>null);if(old)bp=old;if(!force&&old&&old.v===BP_V&&Date.now()-Date.parse(old.date)<12*36e5)return;
  const rows=bpRows(await bpWiki('List of Pokémon Trading Card Game expansions'));if(rows.length<50)throw new Error('liste illisible');
  const today=ymd();
  const up=[];for(const r of rows.filter(r=>r.d&&r.d>today&&!sets.some(s=>bpNorm(s.n)===bpNorm(r.n))))try{up.push(await bpSet(r));await sleep(400)}catch(e){console.warn('Bulbapedia',r.n,e)}
  // Miniatures : logos des extensions sans logo TCGdex, logos, symboles et boosters des extensions à venir, cartes dévoilées
  // (pas de miniatures : voir setLogo)
  bp={v:BP_V,date:new Date().toISOString(),rows,up};await dput('kv','bp',bp);showMemo.clear();if(['extensions','a-venir'].includes(S.view))render()}
 catch(e){console.warn('Bulbapedia',e)}finally{bpBusy=false}}
// Logo de secours : celui de l'extension principale (galeries, coffres chromatiques…). Les images de Bulbapedia ne sont pas utilisées :
// le site les refuse aux autres sites (protection contre le hotlink, d'après l'en-tête Referer) et on ne contourne pas ce choix.
function setLogo(s,deep){if(s.lg)return s.lg+'.webp';const m=s.id.match(/^(.+?)(tg|gg|sv|cc|-c)$/),p=m&&setById.get(m[1]);return p&&!deep?setLogo(p,1):''}

/* ---------- Tuile de carte ---------- */
function tile(c,o={}){const q=ownedCard.get(c.id)||0,ab=rarAb(c.r),p=cardMin(c),sale=saleCard.get(c.id);
 return `<div class="tile${o.mark===false?'':q?' own':' miss'}"><button class="tile" style="--fc:${frameColor(c)}" data-open="${esc(c.id)}" aria-label="${esc(nameOf(c)+' · '+numOf(c))}"><div class="pic pk"><span class="ph">${esc(nameOf(c))}</span>${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy" onerror="this.remove()">`:''}${c.r?`<span class="rar" style="--rc:${ab[1]}" title="${esc(rarFr(c.r))}">${esc(ab[0])}</span>`:''}${q?`<span class="badge">×${q}</span>`:''}${sale?'<span class="sale">En vente</span>':''}</div><span class="tname">${esc(nameOf(c))}</span><span class="tmeta"><span>${esc(o.set?setName(setById.get(c.s))+' · ':'')}${numH(c)}</span><span class="num cm${pFresh(c.id)||p?'':' ap'}">${p?'CM '+eur(p):''}</span></span><span class="trar" style="--rc:${ab[1]}">${esc(rarFr(c.r))}${o.vars!==false&&varsOf(c).length>1?` <span class="muted">· ${varsOf(c).map(v=>{const n=ownedVar.get(vk(c.id,v[0]))||0;return n?`<b>${esc(v[1])} ×${n}</b>`:esc(v[1])}).join(', ')}</span>`:''}</span></button><div class="qa"><button data-minus="${esc(c.id)}" aria-label="Retirer un exemplaire"${q?'':' disabled'}>−</button><button data-plus="${esc(c.id)}" aria-label="Ajouter un exemplaire (${esc(varName(defVar(c)))})" title="+1 ${esc(varName(defVar(c)))} · autres variantes dans la fiche">+</button></div></div>`}

/* ---------- Vues ---------- */
const TABS=[['extensions','Extensions','<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>'],['recherche','Recherche','<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'],['collection','Collection','<path d="M4 5h16v14H4z"/><path d="M4 10h16M10 5v14"/>'],['perso','Mes collections','<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/>'],['scanner','Scanner','<path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><path d="M7 12h10"/>'],['a-venir','À venir','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],['suivi','Suivi','<path d="M3 17l5-5 4 4 8-8"/><path d="M14 8h6v6"/>'],['achats','Achats','<path d="M3 6h2l2.4 9.6a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 9H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'],['souhaits','Souhaits','<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],['reglages','Réglages','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>']];
function render(){const v=$('#view');document.querySelectorAll('#tabs a').forEach(a=>{if(a.dataset.v===S.view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const cur=$('#tabs a[aria-current]');$('#menucur').innerHTML=cur?cur.innerHTML:'Menu';
 if(!cards.length&&S.view!=='reglages'){v.innerHTML=viewWelcome();return}
 v.innerHTML=({extensions:S.set?viewSet:viewSets,recherche:viewSearch,collection:viewCollection,perso:viewPerso,souhaits:viewWish,'a-venir':viewUpcoming,suivi:viewFollow,achats:viewAchats,scanner:viewScanner,reglages:viewSettings,decks:tpDecks,ensemble:tpEnsemble,scelle:tsView}[S.view]||viewSets)();pUI();if(S.view==='scanner')psAttach();else psStop();
 if(S.view==='reglages')fillStorage();tpAfter()}

function viewWelcome(){const cols=['#d9542b','#2f7fc9','#4f9a3a','#d6a91b','#9a4fb0'];return `<section class="hero"><div><h1>Votre collection Pokémon, classée par extension</h1><p class="muted">L'application télécharge une fois la base complète des cartes du JCC Pokémon (TCGdex : noms et images en français quand ils existent) et l'enregistre sur cet appareil. Votre collection Yu-Gi-Oh! reste à part : onglet « Classeur YGO » tout en haut pour y revenir.</p><ul><li>Toutes les extensions, de Set de Base à aujourd'hui, carte par carte avec numéro, rareté et variantes (normale, reverse, holo…)</li><li>Votre collection : quantité, variante, état, langue, emplacement, prix d'achat</li><li>Prix Cardmarket et TCGplayer de chaque carte, mis à jour chaque jour</li><li>Liste de souhaits avec prix cible, exports Excel et Google Sheets</li></ul><button class="btn main" id="getbase"${baseBusy?' disabled':''}>${baseBusy?'Téléchargement en cours…':'Télécharger la base de cartes'}</button><p class="small muted" id="baseprog" style="margin-top:10px">${baseBusy?'Téléchargement automatique de la base (environ 10 Mo, une seule fois) : les prix de vos cartes suivent tout seuls.':'Environ 10 Mo, une seule fois.'}</p></div><div class="fan" aria-hidden="true">${cols.map((c,i)=>`<div style="background:linear-gradient(160deg,${c},#1b1626);transform:translateX(-50%) rotate(${(i-2)*11}deg)"></div>`).join('')}</div></section>`}

// Visuel d'une extension (demande du 08/12/2026 : « des visuels pour toutes les extensions ») : son logo TCGdex ; sinon (53 extensions sur 206 :
// promos, McDonald's, kits du dresseur, galeries…) sa carte la plus rare qui a une image, avec le symbole de l'extension par-dessus.
const RAR_RANK=['Special illustration rare','Mega Hyper Rare','Hyper rare','Secret Rare','Illustration rare','Ultra Rare','Shiny Ultra Rare','Shiny rare','Double rare','ACE SPEC Rare','Holo Rare VMAX','Holo Rare VSTAR','Holo Rare V','Rare Holo LV.X','Rare PRIME','LEGEND','Amazing Rare','Radiant Rare','Rare Holo','Holo Rare','Promo','Rare'];
const showMemo=new Map();
function showCard(s){if(showMemo.has(s.id))return showMemo.get(s.id);let best=null,br=99;for(const c of setCards.get(s.id)||[]){if(!c.i&&!c.fi)continue;const r=RAR_RANK.indexOf(c.r),k=r<0?50:r;if(k<br){br=k;best=c}}showMemo.set(s.id,best);return best}
function setVis(s,big){const sy=s.sy?`<img class="psym" src="${esc(s.sy)}.webp" alt="" loading="lazy" onerror="symAlt(this)">`:'';
 const lg=setLogo(s),c=showCard(s),fb=!c&&!sy&&s.sl?`<img class="plogo pserl" src="${esc(s.sl)}.webp" alt="" loading="lazy" title="Logo de la série" onerror="this.remove()">`:c?`<span class="pfan"><img src="${esc(imgUrl(c,big?'high':'low'))}" alt="" loading="lazy" onerror="this.remove()">${sy}</span>`:sy||esc(s.id.toUpperCase());
 // logo absent de l'API (ex. Nuit Noire, me05) mais souvent présent sur le serveur d'images : essayé, sinon l'image de repli
 // Le fichier .webp manque parfois (Nuit Noire, me05 : logo français seulement en .png) : essais successifs (logoAlt), puis l'image de repli
 const alt=[...new Set([lg&&lg.replace(/\.webp$/,'.png'),s.se&&`https://assets.tcgdex.net/en/${s.se}/${s.id}/logo.webp`,s.se&&`https://assets.tcgdex.net/en/${s.se}/${s.id}/logo.png`].filter(Boolean))].filter(u=>u!==lg);
 const first=lg||alt.shift();return first?`<img class="plogo" src="${esc(first)}" data-alt="${esc(alt.join(' '))}" alt="" loading="lazy" onerror="logoAlt(this)"><span class="pvfb" hidden>${fb}</span>`:fb}
function logoAlt(i){const a=(i.dataset.alt||'').split(' ').filter(Boolean);if(a.length){i.dataset.alt=a.slice(1).join(' ');i.src=a[0]}else{i.nextElementSibling.hidden=false;i.remove()}}
function setProg(s){const l=setCards.get(s.id)||[];let h=0;for(const c of l)if(ownedCard.get(c.id))h++;return [h,l.length]}
// Complétion d'une série : cartes différentes possédées sur toutes ses extensions
function serProg(se){let h=0,t=0;for(const s of sets){if(s.se!==se)continue;const [a,b]=setProg(s);h+=a;t+=b}return [h,t]}
function viewSets(){const q=norm(S.setQ);let list=sets.filter(s=>(setCards.get(s.id)||[]).length&&(!q||norm(s.n+' '+(s.nf||'')+' '+s.id+' '+s.sen+' '+(s.sef||'')).includes(q)));
 if(S.setF==='started')list=list.filter(s=>setProg(s)[0]>0);else if(S.setF!=='all')list=list.filter(s=>s.se===S.setF);
 const series=[...new Map(sets.map(s=>[s.se,s.sef||s.sen])).entries()];
 const shown=list.slice(0,S.setN);let last='';
 return `<div class="head"><h1>Extensions</h1><span class="muted">${list.length.toLocaleString('fr-FR')} extensions · de la plus récente à la plus ancienne</span></div>
 <div class="bar"><input type="search" id="setq" placeholder="Nom d'extension ou de série (ex. Ténèbres Embrasées, Écarlate)" value="${esc(S.setQ)}"><select id="setf" aria-label="Filtre">${opt('all','Toutes les séries',S.setF)}${opt('started','Commencées',S.setF)}${series.map(([k,n])=>opt(k,n,S.setF)).join('')}</select></div>
 <div class="sets">${shown.map(s=>{const [h,t]=setProg(s),ser=s.sef||s.sen,hd=ser!==last?(last=ser,(([sh,st])=>`<h3 class="pserie">${esc(ser)}${sh?` <span class="small muted">${sh}/${st} cartes · <b class="pc${sh>=st?' full':''}">${pcTxt(sh,st)}</b></span>`:''}</h3>`)(serProg(s.se))):'';return hd+`<button class="set pset" data-set="${esc(s.id)}"><span class="code">${setVis(s)}</span><span class="nm">${esc(setName(s))}${s.nf&&s.nf!==s.n?` <span class="small muted">· ${esc(s.n)}</span>`:''}</span><span class="small muted num">${fmtDate(s.d)}</span><span class="prog"><span class="meter"><i style="width:${t?h/t*100:0}%"></i></span><span class="num" title="cartes possédées">${h}/${t}</span><b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></button>`}).join('')||'<div class="empty">Aucune extension ne correspond.</div>'}</div>
 ${list.length>S.setN?'<div class="more"><button class="btn" id="setmore">Afficher plus</button></div>':''}`}

function viewSet(){const s=setById.get(S.set);if(!s){S.set=null;return viewSets()}const l=setCards.get(s.id)||[];const [h,t]=setProg(s);let qty=0,val=0,vh=0,vt=0;
 for(const c of l)for(const [k] of varsOf(c)){vt++;if(ownedVar.get(vk(c.id,k)))vh++}
 const ids=new Set(l.map(c=>c.id));for(const e of col)if(ids.has(e.cardId)){qty+=e.qty;val+=entVal(e)*e.qty}
 // tri par prix (demande du 08/12/2026) : ordre de l'extension par défaut ; cartes sans prix à la fin
 const srt=x=>S.setSort==='pd'||S.setSort==='pa'?[...x].sort((a,b)=>{const p=cardMin(a),q=cardMin(b);return !p-!q||(S.setSort==='pd'?q-p:p-q)}):x;
 const show=S.setShow,list=srt(show==='own'?l.filter(c=>ownedCard.get(c.id)):show==='miss'?l.filter(c=>!ownedCard.get(c.id)):l);
 const priced=l.filter(c=>pFresh(c.id)).length;
 return `<button class="btn sm" id="back">← Toutes les extensions</button>
 <div class="sethead"><div class="ysethd"><span class="pvisbig">${setVis(s,true)}</span><div><span class="muted">${esc(s.sef||s.sen)} · sortie ${fmtDate(s.d)} · ${s.off||t} cartes numérotées${s.tot>s.off?' + '+(s.tot-s.off)+' secrètes':''}</span><h1 style="font-size:clamp(28px,4.5vw,42px);margin-top:4px">${esc(setName(s))}</h1>${s.nf&&s.nf!==s.n?`<div class="muted">${esc(s.n)}</div>`:''}</div></div>
 <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center"><div><div class="big">${h}<span class="muted" style="font-size:22px">/${t}</span></div><span class="small muted">cartes différentes · <b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></div><div><div class="big">${vh}<span class="muted" style="font-size:22px">/${vt}</span></div><span class="small muted">variantes (master set) · <b class="pc${vt&&vh>=vt?' full':''}">${pcTxt(vh,vt)}</b></span></div><div><div class="big">${qty}</div><span class="small muted">exemplaires</span></div><div><div class="big num" style="font-size:30px">${eur(val)}</div><span class="small muted">valeur Cardmarket</span></div></div></div>
 <div class="bar"><div class="seg" role="group" aria-label="Affichage">${[['all','Toutes ('+t+')'],['own','Possédées ('+h+')'],['miss','Manquantes ('+(t-h)+')']].map(([k,lab])=>`<button class="btn sm" data-setshow="${k}" aria-pressed="${show===k}">${lab}</button>`).join('')}</div><select id="setsort" aria-label="Tri">${opt('',"Ordre de l'extension",S.setSort||'')}${opt('pd','Prix : du plus cher',S.setSort)}${opt('pa','Prix : du moins cher',S.setSort)}</select><button class="btn sm" id="setprices"${priced>=t?' disabled':''}>${priced>=t?'Prix à jour':'Charger les prix ('+(t-priced)+' cartes)'}</button><span class="small muted pqstate"></span></div>
 <div class="grid">${list.map(c=>tile(c)).join('')||'<div class="empty">Aucune carte.</div>'}</div>`}

// Clé de recherche d'une extension : noms français et anglais, sigle, identifiant TCGdex (« dracaufeu set de base », « PAL ymphect »…)
const skMemo=new Map();function setKey(id){let k=skMemo.get(id);if(k===undefined){const s=setById.get(id);k=s?norm([s.nf,s.n,s.en,id,PS.ab?.[id]].filter(Boolean).join(' ')):'';if(PS.ab)skMemo.set(id,k)}return k}
function searchResults(){const q=norm(S.q.trim());let r=cards;
 if(q){const m=q.match(/^(\d+)\s*\/\s*(\d+)$/);if(m){const n=+m[1],tot=+m[2];r=r.filter(c=>+c.l===n&&setById.get(c.s)?.off===tot)}else{const w=q.split(/\s+/);r=r.filter(c=>w.every(x=>c.k.includes(x)||setKey(c.s).includes(x)))}}
 if(S.cat)r=r.filter(c=>c.c===S.cat);if(S.type)r=r.filter(c=>c.ty?.includes(S.type));if(S.rar)r=r.filter(c=>c.r===S.rar);if(S.serie)r=r.filter(c=>setById.get(c.s)?.se===S.serie);if(S.owned)r=r.filter(c=>ownedCard.get(c.id));if(S.artist)r=r.filter(c=>c.il===S.artist);
 const date=c=>setById.get(c.s)?.d||'';
 if(S.sort==='name')r=[...r].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'fr'));
 else if(S.sort==='old')r=[...r].sort((a,b)=>date(a).localeCompare(date(b))||numSort(a.l,b.l));
 else if(S.sort==='price')r=[...r].sort((a,b)=>cardMin(b)-cardMin(a));
 else{const w=q?q.split(/\s+/):[],st=c=>q&&norm(nameOf(c)).startsWith(q)?0:w.every(x=>c.k.includes(x))?1:2;r=[...r].sort((a,b)=>st(a)-st(b)||date(b).localeCompare(date(a))||numSort(a.l,b.l))}
 return r}
let rarList=null;
// Artistes (illustrateurs TCGdex, champ il) : nombre de cartes par artiste, calculé une fois par base
let artMemo=null;function artists(){if(artMemo?.cards!==cards){const m=new Map();for(const c of cards)if(c.il)m.set(c.il,(m.get(c.il)||0)+1);artMemo={cards,m}}return artMemo.m}
// Ouvre la Recherche sur toutes les cartes d'un artiste (demande du 08/12/2026), du plus ancien au plus récent
function showArtist(a){Object.assign(S,{artist:a,q:'',cat:'',type:'',rar:'',serie:'',owned:false,sort:'old',n:60});if(location.hash!=='#recherche')location.hash='#recherche';else render();scrollTo(0,0)}
function viewSearch(){const r=searchResults();if(!rarList){const m=new Map();for(const c of cards)if(c.r)m.set(c.r,(m.get(c.r)||0)+1);rarList=[...m].sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
 const series=[...new Map(sets.map(s=>[s.se,s.sef||s.sen])).entries()];
 return `<div class="head"><h1>Recherche</h1><span class="muted">${r.length.toLocaleString('fr-FR')} carte(s)</span></div>
 <div class="bar"><input type="search" id="q" placeholder="Nom et/ou extension (ex. dracaufeu set de base, PAL ymphect) ou numéro (136/189)" value="${esc(S.q)}" autocomplete="off">
 <select id="cat" aria-label="Catégorie">${opt('','Toutes catégories',S.cat)}${Object.entries(CAT_FR).map(([k,l])=>opt(k,l,S.cat)).join('')}</select>
 <select id="type" aria-label="Type">${opt('','Tous types',S.type)}${Object.entries(TYPE_FR).map(([k,l])=>opt(k,l,S.type)).join('')}</select>
 <select id="rar" aria-label="Rareté">${opt('','Toutes raretés',S.rar)}${rarList.map(k=>opt(k,rarFr(k),S.rar)).join('')}</select>
 <select id="serie" aria-label="Série">${opt('','Toutes séries',S.serie)}${series.map(([k,n])=>opt(k,n,S.serie)).join('')}</select>
 <select id="sort" aria-label="Tri">${opt('rel','Tri : pertinence, récentes d\'abord',S.sort)}${opt('name','Tri : nom',S.sort)}${opt('old','Tri : plus anciennes',S.sort)}${opt('price','Tri : prix (connus)',S.sort)}</select>
 <input type="search" id="artist" list="artl" placeholder="Artiste" value="${esc(S.artist)}" autocomplete="off" aria-label="Artiste" style="max-width:220px"><datalist id="artl">${[...artists().keys()].sort((a,b)=>a.localeCompare(b,'fr')).map(a=>`<option value="${esc(a)}">`).join('')}</datalist>
 <label class="chk"><input type="checkbox" id="owned"${S.owned?' checked':''}> Possédées</label></div>
 ${S.artist?(()=>{const all=cards.filter(c=>c.il===S.artist),own=all.filter(c=>ownedCard.get(c.id)).length;return `<p class="note">Cartes illustrées par <b>${esc(S.artist)}</b> : ${all.length.toLocaleString('fr-FR')} carte${all.length>1?'s':''}, dont ${own} possédée${own>1?'s':''} (${pcTxt(own,all.length)}). <button class="btn sm" id="artoff">Retirer le filtre</button></p>`})():''}
 <div class="grid">${r.slice(0,S.n).map(c=>tile(c,{set:true,mark:false})).join('')||'<div class="empty">Aucune carte ne correspond.</div>'}</div>
 ${r.length>S.n?'<div class="more"><button class="btn" id="more">Afficher plus</button></div>':''}`}

function colRows(){const q=norm(S.cq);let r=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c);
 if(q)r=r.filter(({e,c})=>norm(c.n+' '+(c.nf||'')+' '+c.id+' '+numOf(c)+' '+setName(setById.get(c.s))+' '+(e.note||'')+' '+(e.loc||'')).includes(q));
 if(S.cc)r=r.filter(x=>x.e.cond===S.cc);if(S.clang)r=r.filter(x=>x.e.lang===S.clang);if(S.cvar)r=r.filter(x=>x.e.var===S.cvar);if(S.csale)r=r.filter(x=>x.e.sale);
 if(S.cloc)r=r.filter(x=>S.cloc==='-'?!x.e.loc:x.e.loc===S.cloc);
 const sd=x=>setById.get(x.c.s)?.d||'';
 const f={added:(a,b)=>(b.e.added||'').localeCompare(a.e.added||''),name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'),value:(a,b)=>entVal(b.e)*b.e.qty-entVal(a.e)*a.e.qty,set:(a,b)=>sd(b).localeCompare(sd(a))||numSort(a.c.l,b.c.l),loc:(a,b)=>(a.e.loc||'￿').localeCompare(b.e.loc||'￿','fr',{numeric:true})||nameOf(a.c).localeCompare(nameOf(b.c),'fr')}[S.csort];
 return f?r.sort(f):r}
function viewCollection(){let n=0,val=0,saleN=0,saleV=0,paidN=0,paidS=0,paidV=0,miss=0;for(const e of col){const u=entVal(e);n+=e.qty;val+=u*e.qty;if(!pFresh(e.cardId))miss++;if(e.paid!=null){paidN+=e.qty;paidS+=e.paid*e.qty;paidV+=u*e.qty}if(e.sale){const sq=e.saleQty||e.qty;saleN+=sq;saleV+=(+e.salePrice||0)*sq}}
 const rows=colRows(),hits=wishHits(),locs=locList();
 return `<div class="head"><h1>Ma collection</h1><span class="muted">Valeur Cardmarket (tendance) carte par carte, variante reverse comprise · <span class="pqstate"></span></span></div>
 <div class="stats"><div class="stat"><b class="num">${n.toLocaleString('fr-FR')}</b><span>exemplaires</span></div><div class="stat"><b class="num">${ownedCard.size.toLocaleString('fr-FR')}</b><span>cartes différentes</span></div><div class="stat"><b class="num">${eur(val)}</b><span>valeur Cardmarket</span></div><div class="stat"><b class="num">${saleN}</b><span>en vente · ${eur(saleV)} demandés</span></div>${paidN?`<div class="stat"><b class="num ${paidV>=paidS?'gain':'loss'}">${paidV>=paidS?'+':'−'}${eur(Math.abs(paidV-paidS))}</b><span>plus-value · ${paidN} ex. payés ${eur(paidS)}</span></div>`:''}</div>
 ${sellPanel()}${hits.length?`<div class="panel" style="margin-bottom:14px"><b>♥ ${hits.length} souhait${hits.length>1?'s':''} sous votre prix cible</b> <a href="#souhaits">Voir les souhaits</a></div>`:''}
 ${col.length?'<details class="panel" id="cstats" style="margin-bottom:14px"><summary><b>Statistiques</b> <span class="small muted">· valeur par extension, cartes les plus chères, raretés, variantes, langues</span></summary><div id="cstatsin" style="margin-top:10px"><p class="small muted">Calcul…</p></div></details>':''}
 <div class="bar"><input type="search" id="cq" placeholder="Filtrer : nom, numéro, extension, note, emplacement" value="${esc(S.cq)}"><select id="cc" aria-label="État">${opt('','Tous états',S.cc)}${CONDS.map(([k,l])=>opt(k,l,S.cc)).join('')}</select><select id="clang" aria-label="Langue">${opt('','Toutes langues',S.clang)}${LANGS.map(l=>opt(l,l,S.clang)).join('')}</select><select id="cvar" aria-label="Variante">${opt('','Toutes variantes',S.cvar)}${VARS.map(([k,l])=>opt(k,l,S.cvar)).join('')}</select>${locs.length?`<select id="cloc" aria-label="Emplacement">${opt('','Tous emplacements',S.cloc)}${opt('-','Sans emplacement',S.cloc)}${locs.map(l=>opt(l,l,S.cloc)).join('')}</select>`:''}<select id="csort" aria-label="Tri">${opt('added','Tri : ajout récent',S.csort)}${opt('name','Tri : nom',S.csort)}${opt('value','Tri : valeur',S.csort)}${opt('set','Tri : extension',S.csort)}${opt('loc','Tri : emplacement',S.csort)}</select><label class="chk"><input type="checkbox" id="csale"${S.csale?' checked':''}> En vente</label>${col.length?'<button class="btn sm" id="cselallb">Tout sélectionner</button>':''}${miss?`<button class="btn sm" id="cprices" title="Prix TCGdex de chaque carte possédée">Mettre à jour les prix (${miss})</button>`:''}</div>
 ${col.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="csel"><input type="checkbox" id="cselall" aria-label="Tout sélectionner (cartes filtrées)"${rows.length&&rows.every(x=>S.csel.has(x.e.id))?' checked':''}></th><th class="th"></th><th>Carte</th><th>Extension · n°</th><th>Variante</th><th>État</th><th>Langue</th><th class="r">Qté</th><th>Vente</th><th class="r">Cardmarket</th><th class="r">Valeur</th><th></th></tr></thead><tbody>${rows.slice(0,S.cn).map(({e,c})=>{const u=entVal(e),p=priceOf(e.cardId,e.var);return `<tr><td class="csel"><input type="checkbox" data-csel="${esc(e.id)}" aria-label="Sélectionner"${S.csel.has(e.id)?' checked':''}></td><td class="th"><div class="thumb">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button>${e.gr?` <span class="pill on">${esc(e.gr)}</span>`:''}${e.loc?`<div class="small"><span class="locp">${esc(e.loc)}</span></div>`:''}${e.note?`<div class="small muted">${esc(e.note)}</div>`:''}</td><td><span class="small">${esc(setName(setById.get(c.s)))}</span> <span class="num">${numH(c)}</span><div class="small muted">${esc(rarFr(c.r))}</div></td><td>${esc(varLbl(e))}</td><td>${esc((CONDS.find(x=>x[0]===e.cond)||['',''])[1])}</td><td>${esc(e.lang)}</td><td class="r num"><span class="cqty"><button class="qb" data-cqty="-${esc(e.id)}" aria-label="Un exemplaire de moins">−</button><b>${e.qty}</b><button class="qb" data-cqty="+${esc(e.id)}" aria-label="Un exemplaire de plus">+</button></span></td><td>${e.sale?`<span class="pill on">${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:'<span class="pill">Non</span>'}</td><td class="r num"><a class="cm${p.ap?' ap':''}" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none">${u?(p.ap?'≈ ':'')+eur(u):'—'} ↗</a>${p.usd?`<div class="small muted">${usd(p.usd)}</div>`:''}</td><td class="r num">${eur(u*e.qty)}${e.paid!=null&&u?(()=>{const g=(u-e.paid)*e.qty;return `<div class="small ${g>=0?'gain':'loss'}" title="Payé ${eur(e.paid)} l'unité">${g>=0?'+':'−'}${eur(Math.abs(g))}</div>`})():''}</td><td><button class="btn sm" data-edit="${esc(e.id)}" data-card="${esc(c.id)}">Modifier</button></td></tr>`}).join('')}</tbody></table></div>${rows.length>S.cn?`<div class="bar" style="justify-content:center;margin-top:10px"><button class="btn" id="cmore">Afficher ${Math.min(500,rows.length-S.cn)} de plus</button><span class="small muted">${S.cn.toLocaleString('fr-FR')} sur ${rows.length.toLocaleString('fr-FR')} entrées</span></div>`:''}<div id="cbulk" class="cbulk"${S.csel.size?'':' hidden'}>${bulkBar()}</div>${rows.length?'':'<div class="empty" style="margin-top:12px">Aucune entrée ne correspond aux filtres.</div>'}`:'<div class="empty">Votre collection est vide. Ouvrez une extension et touchez « + » sous une carte, ou ouvrez une carte pour l\'ajouter avec sa variante et son état.</div>'}`}
function bulkBar(){const sel=col.filter(e=>S.csel.has(e.id)),n=sel.length;if(!n)return '';const ex=sel.reduce((a,e)=>a+e.qty,0);
 return `<b>${n} entrée${n>1?'s':''} · ${ex} ex.</b><select data-bulk="cond" aria-label="État">${opt('','État…','')}${CONDS.map(([k,l])=>opt(k,l,'')).join('')}</select><select data-bulk="lang" aria-label="Langue">${opt('','Langue…','')}${LANGS.map(l=>opt(l,l,'')).join('')}</select><select data-bulk="loc" aria-label="Emplacement">${opt('','Emplacement…','')}${locList().map(l=>opt(l,l,'')).join('')}${opt('+','Nouvel emplacement…','')}${opt('-','Retirer l\'emplacement','')}</select><button class="btn sm" data-bulkact="sale">Mettre en vente</button><button class="btn sm" data-bulkact="unsale">Retirer de la vente</button><button class="btn sm danger" data-bulkact="del">Supprimer</button><button class="btn sm" data-bulkact="none">Désélectionner</button>`}
function bulkUI(){const b=$('#cbulk');if(!b)return;b.hidden=!S.csel.size;b.innerHTML=bulkBar();const all=$('#cselall');if(all){const r=colRows();all.checked=r.length>0&&r.every(x=>S.csel.has(x.e.id))}}
function barRows(rows,fmt=v=>v.toLocaleString('fr-FR')){const mx=Math.max(1,...rows.map(r=>r[1]));return `<table class="sbar">${rows.map(([l,v,x])=>`<tr><td>${esc(l)}</td><td class="sbarc"><span style="width:${v?Math.max(1,v/mx*100):0}%"></span></td><td class="r num">${fmt(v)}${x?` <span class="small muted">${esc(x)}</span>`:''}</td></tr>`).join('')}</table>`}
function fillStats(){const el=$('#cstatsin');if(!el)return;const bySet=new Map(),rar=new Map(),lang=new Map(),vr=new Map(),cond=new Map(),top=[];
 for(const e of col){const c=byId.get(e.cardId);if(!c)continue;const u=entVal(e);const x=bySet.get(c.s)||{v:0,ids:new Set()};x.v+=u*e.qty;x.ids.add(c.id);bySet.set(c.s,x);
  const add=(m,k)=>m.set(k,(m.get(k)||0)+e.qty);add(rar,rarFr(c.r));add(lang,e.lang);add(vr,varLbl(e));add(cond,(CONDS.find(x=>x[0]===e.cond)||['',e.cond])[1]);if(u)top.push([nameOf(c)+' · '+numOf(c)+' · '+varLbl(e),u])}
 const sl=[...bySet].map(([k,x])=>{const t=(setCards.get(k)||[]).length;return [setName(setById.get(k)),x.v,t?Math.round(x.ids.size/t*100)+' % ('+x.ids.size+'/'+t+')':'']}).sort((a,b)=>b[1]-a[1]).slice(0,15);
 const srt=m=>[...m].sort((a,b)=>b[1]-a[1]);
 el.innerHTML=`<div class="sgrid"><div><h3>Valeur par extension</h3>${barRows(sl,eur)}</div><div><h3>Les 10 plus chères</h3>${barRows(top.sort((a,b)=>b[1]-a[1]).slice(0,10),eur)}</div><div><h3>Raretés</h3>${barRows(srt(rar))}</div><div><h3>Variantes</h3>${barRows(srt(vr))}</div><div><h3>Langues</h3>${barRows(srt(lang))}</div><div><h3>États</h3>${barRows(srt(cond))}</div></div>`}

function viewWish(){const ids=Object.keys(wish).filter(id=>byId.has(id));
 const rows=ids.map(id=>{const c=byId.get(id),n=wish[id],own=ownedCard.get(id)||0,v=cardMin(c),t=wishp[id];return{c,n,own,v,t,need:Math.max(0,n-own)}});
 const f={name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'),price:(a,b)=>b.v-a.v,cheap:(a,b)=>(a.v||1e9)-(b.v||1e9),hit:(a,b)=>((a.t&&a.v&&a.v<=a.t)?0:1)-((b.t&&b.v&&b.v<=b.t)?0:1)||nameOf(a.c).localeCompare(nameOf(b.c),'fr')}[S.wsort];rows.sort(f);
 const cost=rows.reduce((s,r)=>s+r.v*r.need,0),need=rows.reduce((s,r)=>s+r.need,0),unk=rows.filter(r=>r.need&&!r.v).length;
 return `<div class="head"><h1>Liste de souhaits</h1><span class="muted">${ids.length} carte(s) · ${need} exemplaire(s) à trouver · environ ${eur(cost)}${unk?' (+ '+unk+' sans prix)':''} · <span class="pqstate"></span></span></div>
 ${ids.length?`<div class="bar"><select id="wsort" aria-label="Tri">${opt('name','Tri : nom',S.wsort)}${opt('hit','Tri : sous le prix cible d\'abord',S.wsort)}${opt('cheap','Tri : moins chères d\'abord',S.wsort)}${opt('price','Tri : plus chères d\'abord',S.wsort)}</select><button class="btn sm" id="wcopy" title="Liste « 1x Nom (Extension) » à coller dans la liste de souhaits Cardmarket">Copier la liste pour Cardmarket</button></div>
 <div class="scroll"><table class="tbl stack"><thead><tr><th class="th"></th><th>Carte</th><th>Extension · n°</th><th class="r">Voulues</th><th class="r">Possédées</th><th class="r">Prix (moins chère)</th><th class="r">Prix cible</th><th></th></tr></thead><tbody>${rows.map(({c,n,own,v,t})=>`<tr class="${t&&v&&v<=t?'hitrow':''}"><td class="th"><div class="thumb">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><div class="small muted">${esc(rarFr(c.r))}</div></td><td><span class="small">${esc(setName(setById.get(c.s)))}</span> <span class="num">${numH(c)}</span></td><td class="r num"><span class="cqty"><button class="qb" data-wq="-${esc(c.id)}" aria-label="Un de moins">−</button><b>${n}</b><button class="qb" data-wq="+${esc(c.id)}" aria-label="Un de plus">+</button></span></td><td class="r num ${own>=n?'okc':''}">${own}</td><td class="r num"><a class="cm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none">${v?eur(v):'—'} ↗</a></td><td class="r"><input type="number" class="wtgt" data-wt="${esc(c.id)}" min="0" step="0.5" value="${t??''}" placeholder="€" aria-label="Prix cible" style="width:84px">${t&&v&&v<=t?'<div class="small okc">✓ sous votre prix</div>':''}</td><td><button class="btn sm" data-wdel="${esc(c.id)}">Retirer</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Aucune carte dans votre liste de souhaits. Ouvrez une carte et touchez « ♡ Ajouter à ma liste de souhaits ».</div>'}`}

function viewSettings(){const np=Object.keys(prices).length;return `<div class="head"><h1>Réglages</h1></div>
 <div class="card-set"><h2>Jeu</h2><p>Vous êtes dans le classeur <b>Pokémon</b>. Vos autres collections (Yu-Gi-Oh!, Lorcana, One Piece, Riftbound, Digimon) sont gardées à part sur cet appareil : les onglets tout en haut passent de l'une à l'autre.</p><div class="bar"><button class="btn" id="toygo">Classeur Yu-Gi-Oh!</button><button class="btn" id="tolor">Classeur Lorcana</button><button class="btn" id="toop">Classeur One Piece</button><button class="btn" id="torb">Classeur Riftbound</button><button class="btn" id="todgm">Classeur Digimon</button></div></div>
${tsyCard()}
 <div class="card-set"><h2>Base de cartes</h2><p class="small muted" style="margin:0 0 8px">Source : TCGdex (base libre du JCC Pokémon) : toutes les extensions sauf Pokémon Pocket (jeu numérique), noms et images en français quand ils existent.</p>${meta?`<p>${meta.cards.toLocaleString('fr-FR')} cartes (dont ${meta.fr.toLocaleString('fr-FR')} en français) · ${meta.sets.toLocaleString('fr-FR')} extensions · mise à jour le ${new Date(meta.date).toLocaleString('fr-FR')}</p>`:'<p class="muted">Pas encore téléchargée.</p>'}<button class="btn main" id="getbase">${meta?'Mettre à jour la base':'Télécharger la base'}</button><p class="small muted" id="baseprog">Votre collection n'est pas touchée par une mise à jour (nouvelles extensions comprises).</p></div>
 <div class="card-set"><h2>Prix</h2><p>Prix Cardmarket (tendance, moyenne 30 jours, plus bas) et TCGplayer de chaque carte, fournis par TCGdex et mis à jour une fois par jour. Ils sont demandés carte par carte : ceux de votre collection et de vos souhaits au démarrage (une fois par jour), ceux d'une extension avec « Charger les prix », ceux d'une carte quand vous ouvrez sa fiche. La variante reverse a son propre prix ; la 1re édition et les tampons promo prennent celui de la carte (marqués ≈).</p><p class="small muted">${np.toLocaleString('fr-FR')} cartes avec un prix enregistré. <span class="pqstate"></span></p><button class="btn" id="cprices">Mettre à jour les prix de ma collection</button></div>
 <div class="card-set"><h2>Affichage et ajouts</h2><div class="form" style="max-width:560px"><label class="field">Images des cartes<select id="setimg">${opt('fr','En français quand elles existent',settings.img)}${opt('en','En anglais',settings.img)}</select></label><label class="field">Langue des ajouts rapides (+)<select id="setlang">${LANGS.map(l=>opt(l,l,settings.lang)).join('')}</select></label><label class="chk full"><input type="checkbox" id="setzoom"${settings.zoom!==false?' checked':''}> Agrandir une carte au survol de la souris (ordinateur)</label></div></div>
 <div class="card-set"><h2>Sauvegarde et export</h2><p>Sauvegarde complète (collection, souhaits, prix cibles) en fichier, à réimporter sur un autre appareil : l'import fusionne par entrée.</p><div class="bar"><button class="btn" id="export">Exporter (.json)</button><button class="btn" id="import">Importer…</button><button class="btn" id="exportx">Exporter en Excel (.xlsx)</button></div>
 <div class="bar"><select id="gsheet" aria-label="Feuille à copier">${['Collection','Par extension','Souhaits'].map(x=>opt(x,x,'Collection')).join('')}</select><button class="btn" id="gscopy">Copier pour Google Sheets</button></div><p class="small muted">Le fichier Excel contient trois feuilles : Collection (une ligne par entrée, prix et valeur), Par extension (complétion et valeur), Souhaits. La copie pour Google Sheets se colle dans la case A1.</p></div>
 <div class="card-set"><h2>Stockage</h2><p id="storage" class="small muted">…</p><button class="btn danger" id="wipe"${col.length?'':' disabled'}>Vider la collection Pokémon</button></div>`}
async function fillStorage(){const el=$('#storage');if(!el)return;let t=col.length.toLocaleString('fr-FR')+' entrées de collection.';try{const e=await navigator.storage?.estimate?.();if(e)t+=' Espace utilisé par le site (Yu-Gi-Oh! compris) : '+(e.usage/1048576).toFixed(0)+' Mo.'}catch(x){}el.textContent=t}


/* ---------- À venir (demande du 08/12/2026 : « voir ce qui va sortir dans les mois qui arrivent ainsi que les cartes de ces extensions ») ---------- */
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dateLong=d=>{const [y,m,j]=d.split('-');return (+j)+' '+MOIS[+m-1]+' '+y};
const inDays=d=>{const n=Math.round((Date.parse(d)-Date.parse(ymd()))/864e5);return n<=0?"aujourd'hui":n===1?'demain':'dans '+n+' jours'};
const upLogo=()=>{const s=sets.find(x=>x.sl);return s?s.sl+'.webp':''}; // logo de la série en cours (TCGdex) en attendant celui de l'extension
const bpLink=p=>'https://bulbapedia.bulbagarden.net/wiki/'+encodeURIComponent(p.replace(/ /g,'_'));
function viewUpcoming(){const up=bp?.up||[],t=ymd(),d90=ymd(new Date(Date.now()-90*864e5));const rec=sets.filter(s=>s.d&&s.d<=t&&s.d>=d90&&(setCards.get(s.id)||[]).length);
 const upHtml=up.map((u,i)=>`<section class="panel pup"><div class="ysethd">${upLogo()?`<img class="puplogo" src="${esc(upLogo())}" alt="" loading="lazy" onerror="this.remove()">`:''}<div><span class="muted">${u.ab?esc(u.ab)+' · ':''}sortie le ${dateLong(u.d)} (${inDays(u.d)})${u.cnt?' · '+esc(u.cnt.replace(/^(\d+\+?)/,'$1 cartes').replace(/Secret cards?/i,'secrètes').replace(/Classic Collection cards?/i,'Collection Classique').replace(/RGB cards?/i,'RVB')):''}</span><h2 style="font-size:clamp(24px,4vw,34px);margin:2px 0 0">${esc(u.fr||u.n)}</h2>${u.fr?`<div class="muted">${esc(u.n)}</div>`:''}</div></div>
  ${u.boost.length?`<p class="small muted" style="margin:10px 0 0">${u.boost.length} booster${u.boost.length>1?'s':''} : ${u.boost.map(b=>esc(b.replace(/\.\w+$/,'').replace(/^\w+ Booster /,''))).join(' · ')}</p>`:''}
  <h3 style="margin:14px 0 8px">Cartes dévoilées (${u.cards.length})</h3>${u.cards.length?`<div class="grid">${u.cards.map((c,j)=>`<div class="tile"><button class="tile" style="--fc:${TYPE_COL[c.ty]||'#6d7f8c'}" data-upc="${i}|${j}" aria-label="${esc(c.n)}"><div class="pic pk"><span class="ph">${esc(c.n)}</span>${c.img?`<img src="${esc(c.img)}" alt="" loading="lazy" onerror="this.remove()">`:''}${c.r?`<span class="rar" style="--rc:${rarAb(RAR_BP[c.r]||c.r)[1]}">${esc(rarAb(RAR_BP[c.r]||c.r)[0])}</span>`:''}</div><span class="tname">${esc(c.n)}</span><span class="tmeta"><span>${esc(c.num)}</span><span>${esc(TYPE_FR[c.ty]||TT_FR[c.ty]||c.ty)}</span></span><span class="trar">${esc(rarFr(RAR_BP[c.r]||c.r))}</span></button></div>`).join('')}</div>`:'<p class="small muted">Aucune carte dévoilée pour l\'instant.</p>'}
  <p class="small muted" style="margin:10px 0 0">Noms anglais tant que l'extension n'est pas sortie. Source : <a href="${bpLink(u.page)}" target="_blank" rel="noopener">Bulbapedia</a>. Les cartes entrent dans Extensions (et peuvent être ajoutées à la collection) à leur sortie, quand TCGdex les publie.</p></section>`).join('');
 return `<div class="head"><h1>À venir</h1><span class="muted">Extensions annoncées en anglais (sortie française aux mêmes dates) · <button class="linkbtn" id="bprefresh"${bpBusy?' disabled':''}>${bpBusy?'Mise à jour…':'Mettre à jour'}</button>${bp?' · vérifié le '+new Date(bp.date).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):''}</span></div>
 ${up.length?upHtml:bp?'<div class="empty">Aucune extension annoncée pour le moment.</div>':'<div class="empty">Chargement des annonces depuis Bulbapedia…</div>'}
 ${rec.length?`<h2 style="margin:22px 0 10px">Sorties récentes (90 jours)</h2><div class="sets">${rec.map(s=>{const [h,tt]=setProg(s);return `<button class="set pset" data-set="${esc(s.id)}"><span class="code">${setVis(s)}</span><span class="nm">${esc(setName(s))}${s.nf&&s.nf!==s.n?` <span class="small muted">· ${esc(s.n)}</span>`:''}</span><span class="small muted num">${fmtDate(s.d)}</span><span class="prog"><span class="meter"><i style="width:${tt?h/tt*100:0}%"></i></span><span class="num">${h}/${tt}</span></span></button>`}).join('')}</div>`:''}`}
// Raretés Bulbapedia → clés TCGdex (même orthographe que la base)
const RAR_BP={'Double Rare':'Double rare','Illustration Rare':'Illustration rare','Special Illustration Rare':'Special illustration rare','Hyper Rare':'Hyper rare','ACE SPEC Rare':'ACE SPEC Rare','Mega Hyper Rare':'Mega Hyper Rare','Shiny Rare':'Shiny rare'};
function openUpCard(i,j){const u=bp?.up?.[i],c=u?.cards[j];if(!c)return;const d=$('#dlg');const big=c.img?c.img.replace(/\/300px-/,'/600px-'):'';
 d.innerHTML=`<div class="dlg"><div><div class="pic pk" style="--fc:${TYPE_COL[c.ty]||'#6d7f8c'}"><span class="ph">${esc(c.n)}</span>${big?`<img src="${esc(big)}" alt="${esc(c.n)}" onerror="this.src='${esc(c.img)}'">`:''}</div></div><div><button class="x" data-close aria-label="Fermer">×</button><h2 style="font-size:clamp(28px,4vw,38px)">${esc(c.n)}</h2><div class="kv"><span>Extension <b>${esc(u.fr||u.n)}</b></span><span>N° <b>${esc(c.num)}</b></span><span>Rareté <b>${esc(rarFr(RAR_BP[c.r]||c.r))}</b></span><span>Type <b>${esc(TYPE_FR[c.ty]||TT_FR[c.ty]||c.ty)}</b></span><span>Sortie <b>${dateLong(u.d)}</b></span></div><p class="small muted" style="margin-top:12px">Carte dévoilée avant la sortie : elle pourra être ajoutée à la collection quand l'extension sera dans la base. <a href="${bpLink(c.t||u.page)}" target="_blank" rel="noopener">Voir sur Bulbapedia ↗</a></p></div></div>`;
 d.dataset.card='';if(!d.open)d.showModal()}

/* ---------- Suivi du cours (demande du 08/12/2026 : « un onglet pour suivre le cours de certaines cartes en particulier ») ---------- */
// TCGdex ne donne pas d'historique : seulement le prix du jour et les moyennes Cardmarket des ventes sur 1, 7 et 30 jours.
// Elles sont affichées tout de suite ; ensuite chaque relevé (un par jour au plus) est gardé dans kv.phist pour tracer la courbe.
const pAvg=(id,v)=>{const p=prices[id];if(!p)return {};const r=v==='reverse';return {t:r?p[3]:p[2],a1:r?p[14]:p[12],a7:r?p[15]:p[13],a30:r?p[5]:p[4]}};
function histAdd(id){const p=prices[id];if(!p)return;const fo=follow[id];if(fo&&!fo.p0){const v=priceOf(id,fo.v).v;if(v){fo.p0=v;dput('kv','follow',follow).catch(()=>{})}}const d=ymd(new Date(p[0])),h=phist[id]||(phist[id]=[]),pt=[d,p[2]||0,p[3]||0,p[17]||0,p[11]||0];if(h.length&&h[h.length-1][0]===d)h[h.length-1]=pt;else h.push(pt);if(h.length>3700)h.splice(0,h.length-3700);clearTimeout(histAdd.t);histAdd.t=setTimeout(()=>dput('kv','phist',phist).catch(()=>{}),1500)}
async function followSet(id,on,v){const c=byId.get(id);if(!c)return;if(on){v=v||defVar(c);follow[id]={v,since:ymd(),p0:pFresh(id)&&prices[id][13]!==undefined?priceOf(id,v).v||0:0};histAdd(id);priceQueue([id],!(pFresh(id)&&prices[id][13]!==undefined))}else delete follow[id];await dput('kv','follow',follow);toast(on?'Cours suivi : '+nameOf(c):'Ne suit plus : '+nameOf(c))}
const followBtn=id=>`<button class="btn sm" data-follow="${esc(id)}" aria-pressed="${!!follow[id]}">${follow[id]?'📈 Cours suivi':'📈 Suivre le cours'}</button>`;
const pctTxt=(a,b)=>{if(!(a>0)||!(b>0))return '<span class="muted">—</span>';const x=(a/b-1)*100;return `<span class="${x>=0?'gain':'loss'}">${x>=0?'+':'−'}${Math.abs(x).toLocaleString('fr-FR',{maximumFractionDigits:1})} %</span>`};
const DATA=BETA?'../data/':'data/'; // la bêta lit les données du site principal
/* ---------- Courbe de la fiche (demande du 08/12/2026 : « remets les courbes sur toutes les cartes ») ---------- */
// Historique publié par la tâche quotidienne (data/pkm/hist/<idProduct / 1000>.json, tendance Cardmarket normale et « r » reverse),
// complété par les relevés gardés sur l'appareil (phist). L'idProduct vient des prix TCGdex de la carte (prices[id][1]).
const HST=new Map();
function histShard(b){if(!HST.has(b))HST.set(b,fetch(DATA+'pkm/hist/'+b+'.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null));return HST.get(b)}
async function histSeries(id){const m=new Map();for(const x of phist[id]||[])m.set(x[0],[x[1]||0,x[2]||0]);
 const pid=prices[id]?.[1];if(pid&&location.protocol!=='file:'){const s=await histShard(Math.floor(pid/1000));if(s?.days){const a=s.p[pid]||[],r=s.p[pid+'r']||[];s.days.forEach((d,i)=>{const o=m.get(d)||[0,0];if(a[i])o[0]=a[i]/100;if(r[i])o[1]=r[i]/100;m.set(d,o)})}}
 return [...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([d,[t,r]])=>[d,t,r])}
async function histFill(c){if(!$('#phc'))return;const id=c.id,h=await histSeries(id);let fe=[],feU=false;
 // 1re édition : courbe Cardmarket de son propre produit si elle en a un (aussi publiée par la tâche quotidienne), sinon relevés TCGplayer en dollars
 if(feSet(c)){const m=new Map(),fp=prices[id]?.[16];for(const x of phist[id]||[])if(fp?x[3]>0:x[4]>0)m.set(x[0],fp?x[3]:x[4]);feU=!fp;
  if(fp&&location.protocol!=='file:'){const s=await histShard(Math.floor(fp/1000));if(s?.days){const a=s.p[fp]||[];s.days.forEach((d,i)=>{if(a[i])m.set(d,a[i]/100)})}}
  fe=[...m].sort((a,b)=>a[0].localeCompare(b[0]))}
 if($('#dlg').dataset.card!==id)return;const box=$('#phc');if(!box)return;
 const vs=varsOf(c).map(v=>v[0]),ser=[];
 if(vs.some(v=>v!=='reverse'&&v!=='first'))ser.push({name:vs.includes('normal')?'Normale':varName(defVar(c)),c:'var(--gold)',pts:h.filter(x=>x[1]>0).map(x=>[x[0],x[1]])});
 if(vs.includes('reverse'))ser.push({name:'Reverse',c:'#4f8fd9',pts:h.filter(x=>x[2]>0).map(x=>[x[0],x[2]])});
 const main=histBlock(ser,'php'),feB=fe.length?histBlock([{name:'1re édition',c:'#a463d6',pts:fe}],'phf',feU?v=>usd(v):null):'';
 box.innerHTML=`<div class="small muted" style="margin-top:12px">Évolution de la tendance Cardmarket</div>${main||`<p class="small muted">Pas encore d'historique : la courbe se trace jour après jour à partir de la mise à jour quotidienne du site.</p>`}${feB?`<div class="small muted" style="margin-top:12px">1re édition · ${feU?'TCGplayer, en dollars (Cardmarket ne la sépare pas pour cette carte)':'produit Cardmarket à part'}</div>${feB}`:''}`}
function spark(h,rev){const pts=(h||[]).map(x=>[Date.parse(x[0]),rev?x[2]:x[1]]).filter(x=>x[1]>0);if(pts.length<2)return `<span class="small muted">${pts.length?'1 relevé':'—'} · la courbe se trace au fil des jours</span>`;
 const W=160,H=40,x0=pts[0][0],x1=pts[pts.length-1][0]||x0+1,ys=pts.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys),dy=hi-lo||1;
 const P=pts.map(([x,y])=>[(x-x0)/(x1-x0||1)*(W-4)+2,H-2-(y-lo)/dy*(H-4)]);const up=ys[ys.length-1]>=ys[0];
 return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Évolution : ${eur(ys[0])} → ${eur(ys[ys.length-1])}"><title>${pts.length} relevés : ${eur(lo)} à ${eur(hi)}</title><polyline fill="none" stroke="${up?'var(--ok,#3a9a5b)':'var(--bad,#c0392b)'}" stroke-width="2" stroke-linejoin="round" points="${P.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}"/><circle cx="${P[P.length-1][0].toFixed(1)}" cy="${P[P.length-1][1].toFixed(1)}" r="3" fill="${up?'var(--ok,#3a9a5b)':'var(--bad,#c0392b)'}"/></svg>`}
function viewFollow(){const ids=Object.keys(follow).filter(id=>byId.has(id));const q=norm(S.fq.trim());
 const res=q.length>=2?cards.filter(c=>q.split(/\s+/).every(w=>c.k.includes(w))).sort((a,b)=>(setById.get(b.s)?.d||'').localeCompare(setById.get(a.s)?.d||'')).slice(0,12):[];
 const rows=ids.map(id=>{const c=byId.get(id),f=follow[id],a=pAvg(id,f.v);return {c,f,a}}).sort((x,y)=>(y.a.t||0)-(x.a.t||0));
 return `<div class="head"><h1>Suivi du cours</h1><span class="muted">${ids.length} carte(s) suivie(s) · prix Cardmarket (tendance et moyennes des ventes) · <span class="pqstate"></span></span></div>
 <div class="bar"><input type="search" id="fq" placeholder="Ajouter une carte à suivre : nom ou numéro" value="${esc(S.fq)}" autocomplete="off">${ids.length?'<button class="btn sm" id="frefresh">Actualiser les prix</button>':''}</div>
 ${res.length?`<div class="fres">${res.map(c=>`<div class="frow"><div class="thumb">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><span class="small muted">${esc(setName(setById.get(c.s)))} · ${numH(c)} · ${esc(rarFr(c.r))}</span><button class="btn sm${follow[c.id]?'':' main'}" data-fadd="${esc(c.id)}"${follow[c.id]?' disabled':''}>${follow[c.id]?'Suivie':'+ Suivre'}</button></div>`).join('')}</div>`:q.length>=2?'<p class="small muted">Aucune carte trouvée.</p>':''}
 ${ids.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="th"></th><th>Carte</th><th>Variante</th><th class="r">Tendance</th><th class="r">Moy. 1 j</th><th class="r">Moy. 7 j</th><th class="r">Moy. 30 j</th><th class="r">vs 30 j</th><th class="r">Depuis le suivi</th><th>Relevés</th><th></th></tr></thead><tbody>${rows.map(({c,f,a})=>`<tr><td class="th"><div class="thumb">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><div class="small muted">${esc(setName(setById.get(c.s)))} · ${numH(c)}</div>${ownedCard.get(c.id)?`<div class="small"><span class="pill on">×${ownedCard.get(c.id)} possédée${ownedCard.get(c.id)>1?'s':''}</span></div>`:''}</td><td><select data-fvar="${esc(c.id)}" aria-label="Variante suivie">${varsOf(c).map(([k,l])=>opt(k,l,f.v)).join('')}</select></td><td class="r num"><a class="cm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none"><b>${a.t?eur(a.t):'—'}</b> ↗</a></td><td class="r num">${a.a1?eur(a.a1):'—'}</td><td class="r num">${a.a7?eur(a.a7):'—'}</td><td class="r num">${a.a30?eur(a.a30):'—'}</td><td class="r num">${pctTxt(a.t,a.a30)}</td><td class="r num">${pctTxt(a.t,f.p0)}<div class="small muted">depuis le ${fmtDate(f.since)}${f.p0?' · '+eur(f.p0):''}</div></td><td>${spark(phist[c.id],f.v==='reverse')}</td><td><button class="btn sm" data-fdel="${esc(c.id)}">Retirer</button></td></tr>`).join('')}</tbody></table></div><p class="small muted">« vs 30 j » compare la tendance du jour à la moyenne des ventes des 30 derniers jours. Les prix sont relevés une fois par jour à l'ouverture de l'appli ; la courbe montre vos relevés depuis le début du suivi.</p>`:'<div class="empty">Aucune carte suivie. Cherchez une carte ci-dessus, ou touchez « 📈 Suivre le cours » dans sa fiche.</div>'}`}
/* ---------- Fiche carte ---------- */
let cardCur=null;
const TYPE_EN=Object.fromEntries(Object.entries(TYPE_FR).map(([k,v])=>[norm(v),k])); // le texte français de TCGdex donne les types en français
const ENERGY=t=>{const k=TYPE_COL[t]?t:TYPE_EN[norm(t)]||t;return `<span class="pen" style="--ec:${TYPE_COL[k]||'#999'}" title="${esc(TYPE_FR[k]||k)}">${esc((TYPE_FR[k]||k||'?')[0])}</span>`};
function detailHtml(c,j){if(!j)return '<p class="small muted">Chargement du texte de la carte…</p>';let h='';
 if(j.evolveFrom)h+=`<p class="small muted">Évolue de ${esc(j.evolveFrom)}</p>`;
 for(const a of j.abilities||[])h+=`<div class="patk"><b><span class="pill on">${esc(a.type||'Talent')}</span> ${esc(a.name)}</b><div>${esc(a.effect||'')}</div></div>`;
 for(const a of j.attacks||[])h+=`<div class="patk"><b>${(a.cost||[]).map(ENERGY).join('')} ${esc(a.name)}</b>${a.damage!=null&&a.damage!==''?`<b class="num" style="float:right">${esc(a.damage)}</b>`:''}${a.effect?`<div>${esc(a.effect)}</div>`:''}</div>`;
 if(j.effect)h+=`<div class="desc">${esc(j.effect)}</div>`;
 const wr=[];if(j.weaknesses?.length)wr.push('Faiblesse '+j.weaknesses.map(w=>(TYPE_FR[w.type]||w.type)+' '+(w.value||'')).join(', '));if(j.resistances?.length)wr.push('Résistance '+j.resistances.map(w=>(TYPE_FR[w.type]||w.type)+' '+(w.value||'')).join(', '));if(j.retreat!=null)wr.push('Retraite '+j.retreat);
 if(wr.length)h+=`<p class="small">${esc(wr.join(' · '))}</p>`;
 if(j.description)h+=`<p class="small muted" style="font-style:italic">${esc(j.description)}</p>`;
 return h||'<p class="small muted">Pas de texte pour cette carte.</p>'}
function priceTable(c){const p=prices[c.id];if(!p)return '<p class="small muted">Prix en cours de chargement…</p>';
 const rows=varsOf(c).map(([k,l])=>{const x=priceOf(c.id,k),n=ownedVar.get(vk(c.id,k))||0;return `<tr class="${n?'own':''}"><td>${esc(l)}${n?` <b class="pill on">×${n}</b>`:''}</td><td class="r num">${x.v?(x.ap?'≈ ':'')+eur(x.v):'—'}</td><td class="r num small">${x.a1?eur(x.a1):'—'}</td><td class="r num small">${x.a30?eur(x.a30):'—'}</td><td class="r num small">${x.lo?eur(x.lo):'—'}</td><td class="r num small muted">${x.usd?usd(x.usd):'—'}</td></tr>`}).join('');
 return `<table class="tbl pvt"><thead><tr><th>Variante</th><th class="r">Tendance</th><th class="r" title="Moyenne des ventes de la veille sur Cardmarket">Prix du jour</th><th class="r">Moy. 30 j</th><th class="r">Plus bas</th><th class="r">TCGplayer</th></tr></thead><tbody>${rows}</tbody></table><p class="small muted" style="margin:6px 0 0">Cardmarket, toutes langues et tous états confondus (pas de cote par langue publiée) · prix du jour = moyenne des ventes de la veille · relevé du ${new Date(p[0]).toLocaleDateString('fr-FR')}</p><a class="btn sm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none;margin-top:6px">${p[1]?'Voir sur Cardmarket':'Chercher sur Cardmarket'} ↗</a>${p[1]?` <a class="btn sm" href="${cmLink(c)}&language=2" target="_blank" rel="noopener" style="text-decoration:none;margin-top:6px" title="Cardmarket ne publie pas de cote par langue : la page montre les offres en français">Offres en français ↗</a>`:''}`}
function openCard(id,editId){const c=byId.get(id);if(!c)return;cardCur=id;const d=$('#dlg');const ents=col.filter(e=>e.cardId===c.id);const ed=editId?col.find(e=>e.id===editId):null;const s=setById.get(c.s);
 const big=imgUrl(c,'high');
 d.innerHTML=`<div class="dlg"><div><div class="pic pk" style="--fc:${frameColor(c)}"><span class="ph">${esc(nameOf(c))}</span>${big?`<img id="bigimg" src="${esc(big)}" alt="${esc(nameOf(c))}" onerror="this.remove()">`:''}</div>${c.fi&&c.i?`<div class="frcap small muted">Image ${imgLang(c)==='fr'?'française':'anglaise'}. <button type="button" class="linkbtn" id="imgswap">${imgLang(c)==='fr'?'Voir en anglais':'Voir en français'}</button></div>`:''}<div class="cmbox"><div class="small muted">Prix Cardmarket</div><div id="ptbl">${priceTable(c)}</div><div id="phc" class="phc"></div></div></div>
 <div><button class="x" data-close aria-label="Fermer">×</button><h2 style="font-size:clamp(28px,4vw,38px)">${esc(nameOf(c))}</h2>${c.nf?`<div class="muted">${esc(c.n)}</div>`:''}<span class="dtype" style="--fc:${frameColor(c)}">${esc(typeLine(c))}</span>
 <div class="kv"><span>Extension <button class="linkbtn" data-set="${esc(c.s)}"><b>${esc(setName(s))}</b></button></span><span>N° <b>${numH(c)}</b></span><span>Rareté <b>${esc(rarFr(c.r))}</b></span>${s?.d?`<span>Sortie <b>${fmtDate(s.d)}</b></span>`:''}${c.rm?`<span>Règlement <b>${esc(c.rm)}</b></span>`:''}${c.dx?.length?`<span>Pokédex <b>n° ${c.dx.map(esc).join(', ')}</b></span>`:''}${c.il?`<span>Illustration <button class="btn sm" data-artist="${esc(c.il)}" title="Voir toutes les cartes de cet artiste">${esc(c.il)} · ${(artists().get(c.il)||1).toLocaleString('fr-FR')} cartes</button></span>`:''}</div>
 <div id="pdetail">${detailHtml(c,detail.get(c.id))}</div>
 <div class="sec"><h3>Ma collection · ${ownedCard.get(c.id)||0} exemplaire(s)</h3>${wishRow(c.id)}${persoRow(c.id)}${ents.map(e=>`<div class="ent"><span><b class="num">${e.qty} ×</b> ${esc(varLbl(e))} · ${esc(e.cond)} · ${esc(e.lang)}${e.gr?' · '+esc(e.gr):''}${e.loc?` · <span class="locp">${esc(e.loc)}</span>`:''} ${e.sale?`<span class="pill on">En vente ${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:''}${e.note?`<br><span class="small muted">${esc(e.note)}</span>`:''}</span><button class="btn sm" data-edit="${esc(e.id)}">Modifier</button></div>`).join('')||'<p class="muted">Pas encore dans votre collection.</p>'}</div>
 <div class="sec"><h3>${ed?'Modifier l\'entrée':'Ajouter à ma collection'}</h3><form id="entform" class="form">
  <label class="field">Variante<select name="var">${varOpts(c,ed?.var||defVar(c))}</select></label>
  ${feSet(c)||ed?.fe?`<label class="chk"><input type="checkbox" name="fe"${ed?.fe?' checked':''}> 1re édition</label>`:''}
  <label class="field">État<select name="cond">${CONDS.map(([k,l])=>opt(k,l,ed?.cond||'NM')).join('')}</select></label>
  <label class="field">Langue<select name="lang">${LANGS.map(l=>opt(l,l,ed?.lang||settings.lang||'FR')).join('')}</select></label>
  <label class="field">Quantité<input type="number" name="qty" min="1" value="${ed?.qty||1}" required></label>
  <label class="field">Emplacement<input name="loc" list="loclist" value="${esc(ed?ed.loc||'':localStorage.getItem('pkm-lastloc')||'')}" placeholder="ex. Classeur 2 · p. 4" autocomplete="off"><datalist id="loclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
  <label class="field">Prix d'achat (€ / unité)<input type="number" name="paid" min="0" step="0.01" value="${ed?.paid??''}" placeholder="ex. 1,20"></label>
  <label class="field">Revendre à (€ / unité)<input type="number" name="sellAt" min="0" step="0.01" value="${ed?.sellAt||''}" placeholder="alerte quand la cote l'atteint"></label>
  <label class="field">Date d'achat<input type="date" name="bought" value="${esc(ed?.bought||'')}"></label>
  <label class="field">Carte gradée<input name="gr" value="${esc(ed?.gr||'')}" placeholder="ex. PSA 10, PCA 9,5" autocomplete="off"></label>
  <label class="chk"><input type="checkbox" name="sale"${ed?.sale?' checked':''}> Mise en vente</label>
  <label class="field">Quantité en vente<input type="number" name="saleQty" min="1" value="${ed?.saleQty||ed?.qty||1}"></label>
  <label class="field">Prix demandé (€ / unité)<input type="number" name="salePrice" min="0" step="0.01" value="${ed?.salePrice??''}" placeholder="ex. 2,50"></label>
  <label class="field full">Notes<textarea name="note" placeholder="Achetée en boutique, échange avec…">${esc(ed?.note||'')}</textarea></label>
  <div class="bar full" style="justify-content:flex-end">${ed?`<button type="button" class="btn danger" data-del="${esc(ed.id)}">Supprimer</button><button type="button" class="btn" data-cancel>Annuler</button>`:''}<button class="btn main">${ed?'Enregistrer':'Ajouter'}</button></div></form></div>
 </div></div>`;
 if(!d.open)d.showModal();d.dataset.card=c.id;
 histFill(c);
 if(!detail.has(c.id)||!pFresh(c.id))fetchCard(c).then(()=>{histFill(c);if(d.dataset.card!==c.id||!d.open)return;const x=$('#pdetail');if(x)x.innerHTML=detailHtml(c,detail.get(c.id));const t=$('#ptbl');if(t)t.innerHTML=priceTable(c);dput('kv','prices',prices).catch(()=>{});const w=$('#wishrow');if(w)w.outerHTML=wishRow(c.id)}).catch(e=>{const x=$('#pdetail');if(x&&!detail.has(c.id))x.innerHTML='<p class="small muted">Texte et prix indisponibles hors ligne.</p>'});
 $('#entform').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);
  const e={id:ed?.id||uid(),cardId:c.id,var:String(f.get('var')||defVar(c)),cond:f.get('cond'),lang:f.get('lang'),qty:Math.max(1,+f.get('qty')||1),sale:f.get('sale')==='on',saleQty:Math.max(1,+f.get('saleQty')||1),salePrice:+f.get('salePrice')||0,note:String(f.get('note')||'').trim(),added:ed?.added||new Date().toISOString()};
  const loc=String(f.get('loc')||'').trim(),paid=String(f.get('paid')??'').trim(),gr=String(f.get('gr')||'').trim();if(loc)e.loc=loc;if(paid!=='')e.paid=Math.max(0,+paid.replace(',','.')||0);if(gr)e.gr=gr;if(f.get('fe')==='on')e.fe=1;
  const sa=+String(f.get('sellAt')??'').replace(',','.')||0,bo=String(f.get('bought')||'');if(sa>0)e.sellAt=sa;if(bo)e.bought=bo;localStorage.setItem('pkm-lastloc',loc);
  if(e.saleQty>e.qty)e.saleQty=e.qty;await saveEntry(e);toast(ed?'Entrée modifiée':'Ajoutée à la collection');openCard(c.id);render()}}
// Carte voisine dans la page ouverte derrière (flèches du clavier, glisser le doigt)
function cardStep(dir){if(!cardCur)return;const seen=new Set(),list=[];for(const b of document.querySelectorAll('#view [data-open]')){const id=b.dataset.open;if(!seen.has(id)){seen.add(id);list.push(id)}}const i=list.indexOf(cardCur);if(i<0)return;const n=list[i+dir];if(n)openCard(n);else toast(dir>0?'Dernière carte de la page':'Première carte de la page')}

/* ---------- Exports ---------- */
function xData(){const cond=e=>(CONDS.find(x=>x[0]===e.cond)||['',e.cond||''])[1];
 const ents=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c).sort((p,q)=>(setById.get(q.c.s)?.d||'').localeCompare(setById.get(p.c.s)?.d||'')||numSort(p.c.l,q.c.l));
 const C1=[{h:'Extension',w:32},{h:'Série',w:20},{h:'Numéro',w:10},{h:'Nom (FR)',w:30},{h:'Nom (EN)',w:30},{h:'Rareté',w:20},{h:'Type',w:30},{h:'Variante',w:12},{h:'Langue',w:8},{h:'État',w:14},{h:'Quantité',w:9,t:'n'},{h:'Prix unitaire',w:12,t:'e'},{h:'Valeur',w:12,t:'e'},{h:'Gradée',w:12},{h:'En vente',w:9},{h:'Qté en vente',w:11,t:'n'},{h:'Prix de vente',w:12,t:'e'},{h:'Note',w:30},{h:'Ajoutée le',w:12,t:'d'},{h:'Emplacement',w:20},{h:'Prix d\'achat',w:12,t:'e'},{h:'Plus-value',w:12,t:'e'}];
 const R1=ents.map(({e,c},i)=>{const u=entVal(e),r=i+2,s=setById.get(c.s);return [setName(s),s?(s.sef||s.sen):'',numOf(c),c.nf||c.n,c.n,rarFr(c.r),typeLine(c),varLbl(e),e.lang||'',cond(e),e.qty,u||'',{f:`K${r}*L${r}`,v:u*e.qty},e.gr||'',e.sale?'Oui':'Non',e.sale?(e.saleQty||e.qty):'',e.sale?e.salePrice||'':'',e.note||'',e.added||'',e.loc||'',e.paid??'',e.paid!=null&&u?{f:`(L${r}-U${r})*K${r}`,v:(u-e.paid)*e.qty}:'']});
 const n1=R1.length+1,F1=['Total','','','','','','','','','',{f:`SUBTOTAL(9,K2:K${n1})`,v:ents.reduce((s,x)=>s+x.e.qty,0)},'',{f:`SUBTOTAL(9,M2:M${n1})`,v:ents.reduce((s,x)=>s+entVal(x.e)*x.e.qty,0)},'','','','','','','','',{f:`SUBTOTAL(9,V2:V${n1})`,v:ents.reduce((s,x)=>s+(x.e.paid!=null&&entVal(x.e)?(entVal(x.e)-x.e.paid)*x.e.qty:0),0)}];
 const bySet=new Map();for(const {e,c} of ents){const x=bySet.get(c.s)||{n:0,v:0,ids:new Set()};x.n+=e.qty;x.v+=entVal(e)*e.qty;x.ids.add(c.id);bySet.set(c.s,x)}
 const C2=[{h:'Extension',w:36},{h:'Série',w:20},{h:'Sortie',w:12,t:'d'},{h:'Exemplaires',w:12,t:'n'},{h:'Cartes possédées',w:16,t:'n'},{h:'Cartes de l\'extension',w:20,t:'n'},{h:'Complétion',w:12,t:'p'},{h:'Valeur',w:12,t:'e'}];
 const R2=[...bySet].sort((p,q)=>q[1].v-p[1].v).map(([k,x],i)=>{const s=setById.get(k),t=(setCards.get(k)||[]).length,r=i+2;return [setName(s),s?(s.sef||s.sen):'',s?.d||'',x.n,x.ids.size,t||'',t?{f:`E${r}/F${r}`,v:x.ids.size/t}:'',x.v]});
 const C3=[{h:'Nom (FR)',w:30},{h:'Nom (EN)',w:30},{h:'Extension',w:30},{h:'Numéro',w:10},{h:'Voulues',w:9,t:'n'},{h:'Possédées',w:10,t:'n'},{h:'Prix le moins cher',w:16,t:'e'},{h:'Prix cible',w:12,t:'e'}];
 const R3=Object.entries(wish).map(([id,n])=>{const c=byId.get(id);if(!c)return null;return [c.nf||c.n,c.n,setName(setById.get(c.s)),numOf(c),n,ownedCard.get(id)||0,cardMin(c)||'',wishp[id]||'']}).filter(Boolean).sort((p,q)=>p[0].localeCompare(q[0],'fr'));
 return {n:ents.length,sheets:[{name:'Collection',cols:C1,rows:R1,foot:R1.length?F1:null},{name:'Par extension',cols:C2,rows:R2},{name:'Souhaits',cols:C3,rows:R3}]}}
const xEmpty=()=>!col.length&&!Object.keys(wish).length;
async function exportXlsx(){if(xEmpty()){toast('Rien à exporter : la collection est vide');return}
 const D=xData(),sst={list:[],idx:new Map()};const sh=D.sheets.map(s=>({name:s.name,xml:xSheet(s.cols,s.rows,s.foot,sst),filter:s.rows.length?xCol(s.cols.length-1)+(s.rows.length+1):''}));
 toast('Préparation du fichier Excel…');const blob=await xBook(sh,sst);saveFile(blob,'collection-pokemon-'+ymd()+'.xlsx');toast('Fichier Excel exporté : '+D.n+' ligne(s) de collection')}
function sheetTsv(name){const s=xData().sheets.find(x=>x.name===name);if(!s)return '';const dec=(1.5).toLocaleString().includes(',')?',':'.';
 const val=(v,t)=>{if(v&&typeof v==='object')v=v.v;if(v==null||v==='')return '';if(t==='d'){const ms=Date.parse(v);return ms?new Date(ms).toISOString().slice(0,10):String(v)}
  if((t==='n'||t==='e'||t==='p')&&Number.isFinite(+v)){const x=t==='p'?Math.round(v*1000)/10:t==='e'?Math.round(v*100)/100:+v;return String(x).replace('.',dec)+(t==='p'?'%':'')}return String(v).replace(/[\t\r\n]+/g,' ')};
 return [s.cols.map(c=>c.h).join('\t'),...[...s.rows,...(s.foot?[s.foot]:[])].map(r=>s.cols.map((c,i)=>val(r[i],c.t)).join('\t'))].join('\n')}
async function copySheet(name){if(xEmpty()){toast('Rien à copier : la collection est vide');return}const txt=sheetTsv(name);
 try{await navigator.clipboard.writeText(txt);toast('Feuille « '+name+' » copiée ('+(txt.split('\n').length-1)+' lignes) : collez-la dans la case A1 d\'un tableau Google Sheets')}
 catch(e){saveFile(txt,'collection-pokemon-'+name.toLowerCase().replace(/\s+/g,'-')+'-'+ymd()+'.tsv','text/tab-separated-values');toast('Copie refusée : fichier .tsv téléchargé à la place')}}
function exportJson(){saveFile(JSON.stringify({game:'pkm',v:1,date:new Date().toISOString(),entries:col,wish,wishTarget:wishp,follow,priceHistory:phist,perso,decks:tpDeckData(),sealed:tsData()},null,1),'collection-pokemon-'+ymd()+'.json','application/json');tpExported();toast('Sauvegarde exportée')}
async function importJson(f){try{const j=JSON.parse(await f.text());if(j.game!=='pkm'){toast('Ce fichier n\'est pas une sauvegarde Pokémon (sauvegarde Yu-Gi-Oh! ? onglet Classeur YGO en haut)');return}
  const list=(j.entries||[]).filter(x=>x&&x.id&&x.cardId&&x.qty>0);const ids=new Map(col.map(x=>[x.id,x]));const take=list.filter(x=>!ids.has(x.id)||(x.up||0)>(ids.get(x.id).up||0));
  for(const x of take){await dput('col',null,x);const i=col.findIndex(y=>y.id===x.id);if(i<0)col.push(x);else col[i]=x}reindex();
  if(j.wish&&typeof j.wish==='object')for(const [k,v] of Object.entries(j.wish))if(+v>0)wish[k]=+v;if(j.wishTarget&&typeof j.wishTarget==='object')for(const [k,v] of Object.entries(j.wishTarget))if(+v>0)wishp[k]=+v;
  if(Array.isArray(j.decks))await tpDeckMerge(j.decks);if(Array.isArray(j.sealed))await tsMerge(j.sealed);if(j.follow&&typeof j.follow==='object')for(const [k,v] of Object.entries(j.follow))if(v&&!follow[k])follow[k]=v;if(j.priceHistory&&typeof j.priceHistory==='object')for(const [k,v] of Object.entries(j.priceHistory))if(Array.isArray(v)&&!(phist[k]?.length>=v.length))phist[k]=v;await dput('kv','follow',follow);await dput('kv','phist',phist);
  if(Array.isArray(j.perso))for(const p of j.perso)if(p&&p.id&&p.name&&!pcGet(p.id))perso.push(p);await pcSave();
  await dput('kv','wish',wish);await dput('kv','wishp',wishp);render();refreshMine();toast(take.length+' entrée(s) importée(s)')}
 catch(e){toast('Fichier illisible')}}

/* ---------- Événements ---------- */
TABS.splice(-1,0,...TP_TABS); // Decks (js/tplus.js), avant Réglages
const tabs=$('#tabs');tabs.innerHTML=TABS.map(([k,l,svg])=>`<a href="#${k}" data-v="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${svg}</svg>${l}</a>`).join('');
function setMenu(o){$('.top').classList.toggle('open',o);$('#menubtn').setAttribute('aria-expanded',o)}
$('#menubtn').onclick=()=>setMenu(!$('.top').classList.contains('open'));
document.querySelectorAll('#tabs a').forEach(a=>a.addEventListener('click',()=>{setMenu(false);if(a.dataset.v==='extensions'&&S.view==='extensions'&&S.set){location.hash='extensions'}if(a.dataset.v==='perso'&&S.pc){S.pc=null;if(S.view==='perso')render()}}));
$('#view').addEventListener('submit',async e=>{if(e.target.id==='pcnew'){e.preventDefault();await pcSubmit(e.target)}});
document.addEventListener('click',e=>{if(!e.target.closest('#tabs,#menubtn'))setMenu(false)});
$('#qbtn').onclick=()=>{setMenu(false);if(S.view!=='recherche')location.hash='recherche';setTimeout(()=>{const q=$('#q');if(q){q.focus();q.select()}},60)};
function curTheme(){return document.documentElement.dataset.theme||'auto'}
function setTheme(t){const r=document.documentElement;if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;try{if(t==='auto')localStorage.removeItem('ygo-theme');else localStorage.setItem('ygo-theme',t)}catch(e){}if(typeof prefPush==='function')prefPush();const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).backgroundColor}
$('#themebtn').onclick=()=>{const dark=curTheme()==='dark'||(curTheme()==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);setTheme(dark?'light':'dark');toast(dark?'Mode clair':'Mode sombre')};
// Navigation par l'adresse : #extensions=<id> ouvre une extension (le bouton Retour du téléphone y revient)
const scrollAt=new Map();
function route(){if(tpCarte(location.hash.slice(1)))return;const h=decodeURIComponent(location.hash.slice(1));const [v,arg]=h.split('=');const prevKey=S.view+'='+(S.set||'');scrollAt.set(prevKey,scrollY);
 S.view=TABS.some(t=>t[0]===v)||v==='ensemble'?v:'extensions';S.set=S.view==='extensions'&&arg&&setById.has(arg)?arg:null;
 if($('#dlg').open)$('#dlg').close();render();const y=scrollAt.get(S.view+'='+(S.set||''));scrollTo(0,S.set&&!y?0:y||0);if(S.set){const l=setCards.get(S.set)||[];priceQueue([...l.filter(c=>ownedCard.get(c.id)),...l].map(c=>c.id))}}
// Retour sur l'appli après 3 h : prix de la collection, des souhaits et des cartes suivies relus (ceux de plus de 20 h)
let lastBack=Date.now();document.addEventListener('visibilitychange',()=>{if(document.hidden||!cards.length||Date.now()-lastBack<3*3600e3)return;lastBack=Date.now();refreshMine()});
addEventListener('hashchange',route);
let inT=0;
$('#view').addEventListener('input',e=>{const t=e.target,map={setq:'setQ',q:'q',cq:'cq',fq:'fq',pcq:'pcq'};const k=map[t.id];if(!k)return;clearTimeout(inT);inT=setTimeout(()=>{S[k]=t.value;if(k==='q')S.n=60;if(k==='setQ')S.setN=40;if(k==='cq')S.cn=200;const pos=t.selectionStart;render();const n=$('#'+t.id);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}},220)});
$('#view').addEventListener('change',async e=>{const t=e.target;
 if(t.closest('#pscan')){psChange(t);return}
 if(S.view==='achats'&&await acChange(t))return;if(S.view==='perso'&&await pcChange(t))return;
 const sel={setf:'setF',setsort:'setSort',cat:'cat',type:'type',rar:'rar',serie:'serie',sort:'sort',cc:'cc',clang:'clang',cvar:'cvar',csort:'csort',cloc:'cloc',wsort:'wsort'}[t.id];if(sel){S[sel]=t.value;if(sel==='setF')S.setN=40;else S.n=60;S.cn=200;render();return}
 if(e.target.id==='artist'){const v=e.target.value.trim(),a=v?[...artists().keys()].find(x=>norm(x)===norm(v)):'';if(v&&!a){e.target.value=S.artist;toast('Aucun artiste « '+v+' »');return}S.artist=a||'';S.n=60;render();return}
 if(t.id==='owned'){S.owned=t.checked;S.n=60;render();return}
 if(t.id==='csale'){S.csale=t.checked;render();return}
 if(t.id==='setimg'){settings.img=t.value;await dput('kv','settings',settings);toast('Images : '+(t.value==='fr'?'en français quand elles existent':'en anglais'));return}
 if(t.id==='setzoom'){settings.zoom=t.checked;await dput('kv','settings',settings);return}
 if(t.id==='setlang'){settings.lang=t.value;await dput('kv','settings',settings);toast('Ajouts rapides en '+t.value);return}
 if(t.dataset.fvar){const id=t.dataset.fvar;follow[id]={...follow[id],v:t.value,p0:priceOf(id,t.value).v||0,since:ymd()};await dput('kv','follow',follow);render();return}
 if(t.dataset.wt){const v=+String(t.value).replace(',','.');if(v>0)wishp[t.dataset.wt]=v;else delete wishp[t.dataset.wt];await dput('kv','wishp',wishp);render();return}
 if(t.dataset.csel){if(t.checked)S.csel.add(t.dataset.csel);else S.csel.delete(t.dataset.csel);bulkUI();return}
 if(t.id==='cselall'){for(const {e:x} of colRows())if(t.checked)S.csel.add(x.id);else S.csel.delete(x.id);render();return}
 const bk=t.dataset.bulk;if(bk&&t.value){const sel=col.filter(x=>S.csel.has(x.id));let v=t.value;
  if(bk==='loc'){if(v==='+'){v=(prompt('Nom de l\'emplacement (ex. Classeur 2 · p. 4)')||'').trim();if(!v){t.value='';return}}}
  const before=sel.map(x=>({...x}));await saveEntries(sel.map(x=>{const y={...x};if(bk==='loc'){if(v==='-')delete y.loc;else y.loc=v}else y[bk]=v;return y}));render();
  toastUndo(sel.length+' entrée(s) modifiée(s)',async()=>{await saveEntries(before);render()});return}});
$('#view').addEventListener('click',async e=>{const t=e.target;if(t.closest('#artoff')){S.artist='';render();return}
 if(t.closest('#pscan')&&!t.closest('[data-open]')&&await psClick(t))return;
 if(S.view==='achats'&&!t.closest('[data-open]')&&await acClick(t))return;
 if(S.view==='perso'&&!t.closest('[data-open],[data-plus],[data-minus]')&&await pcClick(t))return;
 const o=t.closest('[data-open]');if(o){openCard(o.dataset.open);return}
 const fa=t.closest('[data-fadd]');if(fa){await followSet(fa.dataset.fadd,true);render();return}
 const fd=t.closest('[data-fdel]');if(fd){const id=fd.dataset.fdel,old=follow[id];await followSet(id,false);render();toastUndo('Ne suit plus cette carte',async()=>{follow[id]=old;await dput('kv','follow',follow);render()});return}
 const uc=t.closest('[data-upc]');if(uc){const [i,j]=uc.dataset.upc.split('|');openUpCard(+i,+j);return}
 const st=t.closest('[data-set]');if(st){location.hash='extensions='+encodeURIComponent(st.dataset.set);return}
 const pl=t.closest('[data-plus]');if(pl){await quickAdd(pl.dataset.plus);return}
 const mi=t.closest('[data-minus]');if(mi){await quickRemove(mi.dataset.minus);return}
 const ss=t.closest('[data-setshow]');if(ss){S.setShow=ss.dataset.setshow;render();return}
 const cq=t.closest('[data-cqty]');if(cq){const sgn=cq.dataset.cqty[0],id=cq.dataset.cqty.slice(1),x=col.find(y=>y.id===id);if(!x)return;if(sgn==='+')await saveEntry({...x,qty:x.qty+1});else if(x.qty>1)await saveEntry({...x,qty:x.qty-1});else{await removeEntries([id]);return}render();return}
 const ed=t.closest('[data-edit]');if(ed){openCard(ed.dataset.card,ed.dataset.edit);return}
 const wq=t.closest('[data-wq]');if(wq){const id=wq.dataset.wq.slice(1);await wishSet(id,(wish[id]||0)+(wq.dataset.wq[0]==='+'?1:-1));render();return}
 const wd=t.closest('[data-wdel]');if(wd){const id=wd.dataset.wdel,n=wish[id],tg=wishp[id];await wishSet(id,0);render();toastUndo('Retirée des souhaits',async()=>{wish[id]=n;if(tg)wishp[id]=tg;await dput('kv','wish',wish);await dput('kv','wishp',wishp);render()});return}
 const ba=t.closest('[data-bulkact]');if(ba){const a=ba.dataset.bulkact,sel=col.filter(x=>S.csel.has(x.id));if(a==='none'){S.csel.clear();render();return}if(a==='del'){await removeEntries(sel.map(x=>x.id));return}
  const before=sel.map(x=>({...x}));await saveEntries(sel.map(x=>({...x,sale:a==='sale'})));render();toastUndo(sel.length+' entrée(s) '+(a==='sale'?'mises en vente':'retirées de la vente'),async()=>{await saveEntries(before);render()});return}
 const id=t.closest('button')?.id;
 const act={getbase:()=>{t.closest('button').disabled=true;downloadBase()},back:()=>{if(history.length>1&&/^#extensions=/.test(location.hash))history.back();else location.hash='extensions'},setmore:()=>{S.setN+=60;render()},more:()=>{S.n+=60;render()},cmore:()=>{S.cn+=500;render()},
  frefresh:()=>{priceQueue(Object.keys(follow),true);toast('Actualisation des prix suivis…')},bprefresh:()=>{bpSync(true).then(render);render()},setprices:()=>{priceQueue((setCards.get(S.set)||[]).map(c=>c.id));toast('Chargement des prix de l\'extension…')},cprices:()=>{refreshMine(true);toast('Mise à jour des prix de la collection…')},
  cselallb:()=>{for(const {e:x} of colRows())S.csel.add(x.id);render()},
  wcopy:async()=>{const txt=Object.entries(wish).map(([k,n])=>{const c=byId.get(k);if(!c)return '';const need=Math.max(0,n-(ownedCard.get(k)||0));return need?need+'x '+c.n+' ('+(setById.get(c.s)?.n||'')+')':''}).filter(Boolean).join('\n');if(!txt){toast('Rien à acheter : vous avez déjà tout');return}try{await navigator.clipboard.writeText(txt);toast('Liste copiée : collez-la dans une liste de souhaits Cardmarket')}catch(x){saveFile(txt,'souhaits-pokemon.txt','text/plain')}},
  toygo:()=>document.querySelector('.games [data-game=ygo]').click(),tolor:()=>document.querySelector('.games [data-game=lor]').click(),toop:()=>document.querySelector('.games [data-game=op]').click(),torb:()=>document.querySelector('.games [data-game=rb]').click(),todgm:()=>document.querySelector('.games [data-game=dgm]').click(),export:exportJson,import:()=>$('#importFile').click(),exportx:exportXlsx,gscopy:()=>copySheet($('#gsheet')?.value||'Collection'),
  wipe:async()=>{if(!await ask('Vider la collection Pokémon ?',col.length+' entrées seront supprimées de cet appareil. Exportez d\'abord une sauvegarde si besoin.','Vider',true))return;await dclear('col');col=[];reindex();render();toast('Collection vidée')}}[id];
 if(act){await act();return}});
$('#view').addEventListener('toggle',e=>{if(e.target.id==='cstats'&&e.target.open)fillStats()},true);
$('#importFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await importJson(f)};
$('#dlg').addEventListener('click',async e=>{const d=$('#dlg'),id=d.dataset.card;if(e.target===d||e.target.closest('[data-close]')){d.close();return}
 const ph=e.target.closest('[data-per]');if(ph){const [k,d]=ph.dataset.per.split("|");S[k]=perV(d);histFill(byId.get(id));return}
 const art=e.target.closest('[data-artist]');if(art){d.close();showArtist(art.dataset.artist);return}
 if(e.target.closest('#imgswap')){settings.img=imgLang(byId.get(id))==='fr'?'en':'fr';await dput('kv','settings',settings);openCard(id);return}
 const fb=e.target.closest('[data-follow]');if(fb){await followSet(id,!follow[id]);const el=$('#wishrow');if(el)el.outerHTML=wishRow(id);if(S.view==='suivi')render();return}
 const w=e.target.closest('[data-wish],[data-wishq]');if(w){await wishSet(id,w.dataset.wish!==undefined?(wish[id]?0:1):(wish[id]||0)+(+w.dataset.wishq));const el=$('#wishrow');if(el)el.outerHTML=wishRow(id);if(S.view==='souhaits')render();return}
 const st=e.target.closest('[data-set]');if(st){d.close();location.hash='extensions='+encodeURIComponent(st.dataset.set);return}
 const ed=e.target.closest('[data-edit]');if(ed){openCard(id,ed.dataset.edit);return}
 if(e.target.closest('[data-cancel]')){openCard(id);return}
 const del=e.target.closest('[data-del]');if(del){await removeEntries([del.dataset.del]);openCard(id);return}});
$('#dlg').addEventListener('change',async e=>{if(e.target.dataset.pcfiche){const p=pcGet(e.target.dataset.pcfiche),id=$('#dlg').dataset.card;if(p){await pcToggle(p,id,e.target.checked);toast((e.target.checked?'Ajoutée à':'Retirée de')+' « '+p.name+' »');if(S.view==='perso')render()}return}if(e.target.id==='wishp'){const id=$('#dlg').dataset.card,v=+String(e.target.value).replace(',','.');if(v>0)wishp[id]=v;else delete wishp[id];await dput('kv','wishp',wishp);const el=$('#wishrow');if(el)el.outerHTML=wishRow(id)}});
$('#dlg').addEventListener('close',()=>{cardCur=null});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.top').classList.contains('open')){setMenu(false);$('#menubtn').focus();return}
 if(!$('#dlg').open||/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))return;if(e.key==='ArrowRight')cardStep(1);else if(e.key==='ArrowLeft')cardStep(-1)});
{let x0=null,y0=0;$('#dlg').addEventListener('touchstart',e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY},{passive:true});$('#dlg').addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>=70&&Math.abs(dx)>Math.abs(dy)*1.5&&!e.target.closest('input,select,textarea,.scroll'))cardStep(dx<0?1:-1)},{passive:true})}

/* ---------- Démarrage ---------- */
(async()=>{try{idb=await openDB();
  const [cs,ss,m,c,st,w,wp,pr,b,fo,ph,sk,pe]=await Promise.all([dget('kv','cards'),dget('kv','sets'),dget('kv','meta'),dall('col'),dget('kv','settings'),dget('kv','wish'),dget('kv','wishp'),dget('kv','prices'),dget('kv','bp').catch(()=>null),dget('kv','follow'),dget('kv','phist'),dget('kv','sellseen').catch(()=>null),dget('kv','perso').catch(()=>null)]);sellSeen=sk||{};bp=b||null;follow=fo||{};perso=Array.isArray(pe)?pe:[];phist=ph||{};
  if(st)settings={...settings,...st};wish=w||{};wishp=wp||{};prices=pr||{};col=c||[];meta=m||null;if(cs&&ss)setBase(cs,ss);reindex();route();if(typeof tsyStart==='function')tsyStart();
  if(cards.length){setTimeout(()=>psAbs().then(()=>softRender()),600);setTimeout(()=>refreshMine(),1500);setTimeout(()=>bpSync(),2500);setTimeout(sellCheck,1200)}
  // premier lancement : la base se télécharge toute seule (puis les prix de la collection, refreshMine) ; base trop ancienne : retéléchargée
  if(!cards.length&&navigator.onLine!==false){downloadBase();render()}else if(meta&&((meta.v||1)<PKM_BASE_V||Date.now()-new Date(meta.date).getTime()>7*864e5)&&navigator.onLine!==false)downloadBase()} // base relue chaque semaine : images et cartes ajoutées depuis chez TCGdex (« Nuit Noire n'a pas d'images », 08/12/2026)
 catch(e){console.error(e);$('#view').innerHTML='<div class="empty">Le classeur ne peut pas s\'ouvrir : '+esc(e.message)+'</div>'}
 if(!BETA&&'serviceWorker' in navigator&&location.protocol.startsWith('http')){const swHad=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(swHad&&Date.now()-(+sessionStorage.swr||0)>6e4){sessionStorage.swr=Date.now();location.reload()}});navigator.serviceWorker.register('sw.js').catch(()=>{})}})();
// Symbole d'extension : .webp absent pour quelques extensions récentes (ex. 30e Anniversaire), .png essayé avant d'abandonner
function symAlt(i){if(/\.webp$/.test(i.src))i.src=i.src.replace(/\.webp$/,'.png');else i.remove()}
