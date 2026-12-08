/* Classeurs Disney Lorcana, One Piece et Riftbound (demandes du 08/12/2026 : « fais pareil pour Lorcana sur la base de Pokémon », puis
   « pareil pour One Piece et Riftbound ») : extensions, recherche, fiche carte, collection, scanner et achats (js/pkmscan.js et
   js/pkmachats.js, communs avec Pokémon), suivi du cours, à venir, souhaits, réglages. Un seul fichier pour les trois jeux : ce qui
   change d'un jeu à l'autre est dans GM (plus bas). Chargé quand GAME vaut 'lor', 'op' ou 'rb' (onglets tout en haut), avec une base
   IndexedDB propre à chaque jeu (« classeur-lor », « classeur-op », « classeur-rb »).
   Données : assemblées chaque jour par la tâche quotidienne (tools/daily.mjs, étapes 5 à 7) dans data/<jeu>/ (base.json, prices.json,
   hist.json) et data/latest.json (clé du jeu), car aucune source n'a de CORS. L'appli ne lit que ces fichiers du site : en file:// ou
   avant le premier passage, pas de base. */
const DATA='data/';
const CONDS=[['MT','Mint'],['NM','Near Mint'],['EX','Excellent'],['GD','Good'],['LP','Light Played'],['PL','Played'],['PO','Poor']];
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ymd=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmtDate=s=>{if(!s)return '—';const [y,m,d]=String(s).slice(0,10).split('-');return d+'/'+m+'/'+y};
const eur=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const pcTxt=(h,t)=>!t?'':h>=t?'100 %':h&&h/t<.01?'< 1 %':Math.floor(h/t*100)+' %';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const opt=(v,l,cur)=>`<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`;
const numSort=(a,b)=>String(a).localeCompare(String(b),'fr',{numeric:true});
const txtHtml=t=>esc(t).replace(/\n/g,'<br>');
// Riftbound : symboles écrits « :rb_might: », « :rb_energy_2: », « :rb_rune_fury: » dans le texte officiel
const RB_SYM={might:['⚔','puissance'],exhaust:['⟳','épuiser']};
const rbText=t=>txtHtml(t).replace(/:rb_([a-z0-9_]+):/g,(m,k)=>{if(RB_SYM[k])return `<b title="${RB_SYM[k][1]}">${RB_SYM[k][0]}</b>`;
 const e=/^energy_(\d+)$/.exec(k);if(e)return `<b class="rbe" title="énergie">${e[1]}</b>`;
 const r=/^rune_(\w+)$/.exec(k);if(r){const c=GMS.rb.col[r[1]];return `<span class="ink" style="--ic:${c?c[1]:'#999'}" title="rune ${c?c[0]:'au choix'}"></span>`}return m});

/* ---------- Réglages propres à chaque jeu (les données gardent les clés anglaises des sources) ----------
   name : nom du jeu ; slug : noms de fichiers ; cm : chemin Cardmarket ; col : couleurs (encres, couleurs, domaines) [nom FR, teinte] ;
   colL : nom de ces couleurs ; types, rar (FR), ab (abréviation, teinte), rank (de la plus rare à la plus commune) ; vars : versions ;
   langs : langues d'impression ; grp : groupes d'extensions dans leur ordre ; img(c, grande) : adresse de l'image ; num(c) : numéro imprimé */
const GK=typeof GAME!=='undefined'&&['lor','op','rb'].includes(GAME)?GAME:'lor';
const LOR_IMG='https://api.lorcana.ravensburger.com/images/',OP_IMG='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/one-piece/',RB_IMG='https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/';
const GMS={
 lor:{name:'Disney Lorcana',short:'Lorcana',slug:'lorcana',cm:'Lorcana',colL:'Encre',costL:'Coût',
  col:{Amber:['Ambre','#e0a32e'],Amethyst:['Améthyste','#7d4a9e'],Emerald:['Émeraude','#2f8a4a'],Ruby:['Rubis','#c2283a'],Sapphire:['Saphir','#2b6cb3'],Steel:['Acier','#7d8790']},
  types:{Character:'Personnage',Action:'Action',Item:'Objet',Location:'Lieu'},
  rar:{Common:'Commune',Uncommon:'Inhabituelle',Rare:'Rare','Super Rare':'Très rare',Legendary:'Légendaire',Epic:'Épique',Enchanted:'Enchantée',Iconic:'Iconique',Special:'Spéciale'},
  ab:{Common:['C','#7d7d86'],Uncommon:['I','#3f8a5a'],Rare:['R','#b5652d'],'Super Rare':['TR','#6f7f8c'],Legendary:['L','#c0901b'],Epic:['ÉP','#2f7fc9'],Enchanted:['EN','#9a4fb0'],Iconic:['IC','#c2582f'],Special:['SP','#555']},
  rank:['Iconic','Enchanted','Epic','Legendary','Super Rare','Rare','Uncommon','Common','Special'],
  vars:[['normal','Normale',1],['foil','Brillante',2]],varTxt:'versions (normales et brillantes)',langs:['FR','EN','DE','IT','ES','JP','ZH'],lang:'FR',
  grp:{expansion:'Extensions',quest:'Quêtes des Illumineurs',promo:'Cartes promo'},
  img(c,big,force){const i=c.i||[],L=force||(settings.img!=='en'&&i[0]?'fr':i[2]?'en':i[0]?'fr':'');if(!L)return '';const p=L==='fr'?(big?i[1]||i[0]:i[0]):(big?i[3]||i[2]:i[2]);return p?LOR_IMG+p:''},
  num:c=>c.l+'/'+(setById.get(c.s)?.off||'?'),
  key:c=>[c.sy,c.sb],
  line:c=>[GM.types[c.t]||c.t,colFr(c),c.ct!=null?'coût '+c.ct:'',c.t?(c.iw?'encrable':'non encrable'):''],
  kv:c=>[['Force',c.st],['Volonté',c.w],['Éclat',c.lo],['Déplacement',c.mv],['Classifications',c.sb],['Film',c.sy]],
  ph:'Nom (français ou anglais), film, classification, ou numéro (ex. 12/204)',setPh:"Nom d'extension (ex. Premier Chapitre, Ursula)",
  src:'LorcanaJSON (noms, textes et numéros en français et en anglais, images officielles Ravensburger) et le guide des prix Cardmarket',
  hero:'Votre collection Disney Lorcana, classée par extension',
  pts:["Toutes les extensions, de Premier Chapitre à aujourd'hui, les quêtes et les promos, carte par carte avec numéro, rareté, encre et versions (normale, brillante)",'Prix Cardmarket de chaque carte (normale et brillante), mis à jour chaque jour, avec historique'],
  size:'environ 3 Mo',upTxt:"Extensions annoncées et cartes déjà dévoilées · d'après LorcanaJSON, mis à jour chaque jour"},
 op:{name:'One Piece',short:'One Piece',slug:'one-piece',cm:'OnePiece',colL:'Couleur',costL:'Coût',
  col:{Red:['Rouge','#c62f2f'],Green:['Vert','#2f8a4a'],Blue:['Bleu','#2b6cb3'],Purple:['Violet','#7d4a9e'],Black:['Noir','#3a3a42'],Yellow:['Jaune','#d4b02a']},
  types:{LEADER:'Leader',CHARACTER:'Personnage',EVENT:'Événement',STAGE:'Lieu'},
  rar:{L:'Leader',C:'Commune',UC:'Peu commune',R:'Rare',SR:'Super rare',SEC:'Secrète rare',P:'Promo',TR:'Trésor rare','SP CARD':'Carte spéciale'},
  ab:{L:['L','#c0901b'],C:['C','#7d7d86'],UC:['UC','#3f8a5a'],R:['R','#2b6cb3'],SR:['SR','#b5652d'],SEC:['SEC','#9a4fb0'],P:['P','#555'],TR:['TR','#c2582f'],'SP CARD':['SP','#c2283a']},
  rank:['TR','SP CARD','SEC','SR','L','R','UC','C','P'],
  vars:[['normal','Normale',1]],varTxt:'versions (parallèles comprises)',langs:['FR','EN','JP','ZH','KR'],lang:'FR',
  grp:{booster:'Boosters',extra:'Boosters extra et premium',starter:'Decks de démarrage',promo:'Cartes promo',other:'Autres produits'},
  img:c=>OP_IMG+(c.id.split('-')[0]||'P')+'/'+c.id+'_EN.webp',
  num:c=>c.l+(c.pa?' · parallèle'+(c.pa>1&&c.pa<9?' '+c.pa:''):''),
  key:c=>[c.l,c.sb,c.sf],
  line:c=>[GM.types[c.t]||c.t,colFr(c),c.lf!=null?'vie '+c.lf:c.ct!=null?'coût '+c.ct:'',c.at],
  kv:c=>[['Puissance',c.pw],['Contre',c.cn?'+'+c.cn:null],['Attribut',c.at],['Types',c.sf||c.sb],['Bloc',c.bk]],
  ph:'Nom (français ou anglais), type, ou code (ex. OP09-001)',setPh:"Nom ou code d'extension (ex. OP-09, Romance Dawn)",
  src:'le site officiel One Piece Card Game (noms et textes anglais, et français depuis OP-09), les images de Limitless et le guide des prix Cardmarket',
  hero:'Votre collection One Piece, classée par extension',
  pts:['Tous les boosters, decks de démarrage et promos, carte par carte avec code, rareté, couleur, et les versions parallèles','Prix Cardmarket de chaque carte, mis à jour chaque jour, avec historique'],
  size:'environ 5 Mo',upTxt:"Extensions arrivées récemment sur le site officiel · mis à jour chaque jour"},
 rb:{name:'Riftbound',short:'Riftbound',slug:'riftbound',cm:'Riftbound',colL:'Domaine',costL:'Énergie',
  col:{fury:['Fureur','#c8323c'],calm:['Calme','#3d8f5a'],mind:['Esprit','#2f6fb5'],body:['Corps','#d9822b'],chaos:['Chaos','#7a3f9e'],order:['Ordre','#c9a227'],colorless:['Incolore','#8a8a92']},
  types:{unit:'Unité',spell:'Sort',gear:'Équipement',legend:'Légende',battlefield:'Champ de bataille',rune:'Rune'},
  rar:{common:'Commune',uncommon:'Peu commune',rare:'Rare',epic:'Épique',showcase:'Vitrine (showcase)'},
  ab:{common:['C','#7d7d86'],uncommon:['PC','#3f8a5a'],rare:['R','#2b6cb3'],epic:['ÉP','#9a4fb0'],showcase:['SH','#c0901b']},
  rank:['showcase','epic','rare','uncommon','common'],
  vars:[['normal','Normale',1],['foil','Brillante',2]],varTxt:'versions (normales et brillantes)',langs:['EN','ZH','FR'],lang:'EN',
  grp:{expansion:'Extensions',starter:'Decks et coffrets'},
  img:(c,big)=>c.im?RB_IMG+c.im+'?w='+(big?744:300)+'&fm=webp':'',
  num:c=>c.s+'-'+c.l,
  key:c=>[c.s+'-'+c.l,c.tg],
  line:c=>[(GM.types[c.t]||c.t)+(c.sp?' '+c.sp.split('-').map(x=>({champion:'champion',signature:'signature',token:'jeton',basic:'de base'}[x]||x)).join(' '):''),colFr(c),c.ct!=null?'énergie '+c.ct:'',c.pw!=null?'essence '+c.pw:''],
  kv:c=>[['Puissance',c.mt],['Tags',c.tg]],
  ph:'Nom, tag (champion, région) ou numéro (ex. OGN-066)',setPh:"Nom ou code d'extension (ex. Origins, OGN)",
  src:'la galerie officielle Riftbound (cartes en anglais : le jeu n\'est pas imprimé en français) et le guide des prix Cardmarket',
  hero:'Votre collection Riftbound, classée par extension',
  pts:['Toutes les extensions, carte par carte avec numéro, rareté, domaine, illustrations alternatives et signées','Prix Cardmarket de chaque carte (normale et brillante), mis à jour chaque jour, avec historique'],
  size:'environ 1 Mo',upTxt:"Extensions arrivées récemment sur la galerie officielle · mis à jour chaque jour"}};
const GM=GMS[GK];
const LANGS=GM.langs,VARS=GM.vars,INK=GM.col,TYPE_FR=GM.types,RAR_FR=GM.rar,RAR_AB=GM.ab,RAR_RANK=GM.rank,SET_GRP=GM.grp;
const varName=k=>(VARS.find(v=>v[0]===k)||['',k||''])[1];
// Variante d'une entrée, avec « 1re édition » cochée à part (e.fe, Pokémon, demande du 08/12/2026)
const numH=c=>esc(numOf(c)); // pkmachats.js : symbole d'extension seulement pour Pokémon
const varLbl=e=>varName(e.var)+(e.fe?' · 1re édition':'');
const varsOf=c=>VARS.filter(v=>c.v&v[2]);
const inks=c=>String(c?.co||'').split('-').filter(Boolean);
const colFr=c=>inks(c).map(x=>INK[x]?.[0]||x).join(' · ')||'Sans '+GM.colL.toLowerCase();
const inkFr=colFr;
const inkDots=c=>inks(c).map(x=>`<span class="ink" style="--ic:${INK[x]?.[1]||'#999'}" title="${esc(INK[x]?.[0]||x)}"></span>`).join('');
const rarFr=r=>RAR_FR[r]||r||'Sans rareté';
const rarAb=r=>RAR_AB[r]||[r?r.slice(0,2).toUpperCase():'—','#7b4fa8'];
const typeLine=c=>GM.line(c).filter(Boolean).join(' · ');
const frameColor=c=>INK[inks(c)[0]]?.[1]||'#6d7f8c';

/* ---------- IndexedDB (base propre à chaque jeu) ---------- */
let idb=null;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('classeur-'+GK,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');d.createObjectStore('col',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function op(store,mode,fn){return new Promise((res,rej)=>{const t=idb.transaction(store,mode);const q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&'result' in q?q.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const dget=(s,k)=>op(s,'readonly',o=>o.get(k));
const dput=(s,k,v)=>op(s,'readwrite',o=>s==='col'?o.put(v):o.put(v,k));
const ddel=(s,k)=>op(s,'readwrite',o=>o.delete(k));
const dall=s=>op(s,'readonly',o=>o.getAll());
const dclear=s=>op(s,'readwrite',o=>o.clear());

/* ---------- État ---------- */
// Carte et extension : format de YGO.lorBuild / opBuild / rbBuild (core.js). Extension : {id, n, nf, d, pre, ty, tot, pt (total imprimé s'il diffère), all, num} + off (total imprimé, pour le scanner)
// Entrée de collection : {id, cardId, var (normal|foil), cond, lang, qty, sale, saleQty, salePrice, note, added, loc?, paid?, gr?, sellAt?, bought?, up}
let cards=[],byId=new Map(),sets=[],setById=new Map(),setCards=new Map(),meta=null,col=[];
let ownedCard=new Map(),ownedVar=new Map(),saleCard=new Map();
let wish={},wishp={},settings={img:'fr',lang:GM.lang};
let follow={};
// Prix (data/<jeu>/prices.json) : {id: [idProduct, tendance, tendance brillante, moy30, moy30 br., bas, bas br., moy1, moy7, moy1 br., moy7 br., 1 = produit déduit]}
let prices={},pinfo=null,hist=null;
const S={view:'extensions',set:null,setQ:'',setF:'all',setN:60,setShow:'all',setSort:'',q:'',ink:'',type:'',rar:'',sset:'',cost:'',owned:false,sort:'rel',n:60,cq:'',cc:'',clang:'',cvar:'',csort:'added',cloc:'',csale:false,cn:200,csel:new Set(),wsort:'name',fq:'',txt:'fr'};
const vk=(id,v)=>id+'|'+v;
function reindex(){ownedCard=new Map();ownedVar=new Map();saleCard=new Map();for(const e of col){ownedCard.set(e.cardId,(ownedCard.get(e.cardId)||0)+e.qty);const k=vk(e.cardId,e.var);ownedVar.set(k,(ownedVar.get(k)||0)+e.qty);if(e.sale)saleCard.set(e.cardId,(saleCard.get(e.cardId)||0)+(e.saleQty||e.qty))}}
const nameOf=c=>c?(c.nf||c.n):'';
const numOf=c=>GM.num(c);
const setName=s=>s?(s.nf||s.n):'';
const cardKey=c=>norm([c.n,c.nf||'',...GM.key(c)].filter(Boolean).join(' · '));

/* ---------- Utilitaires d'affichage ---------- */
function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('act');e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2600)}
function toastUndo(t,undo){const e=$('#toast');e.innerHTML='';e.append(t);const b=document.createElement('button');b.className='tundo';b.textContent='Annuler';b.onclick=async()=>{e.classList.remove('on','act');clearTimeout(e._t);await undo();toast('Annulé')};e.append(b);e.classList.add('on','act');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on','act'),6000)}
function ask(title,text,okLabel='Confirmer',danger=false){return new Promise(res=>{const d=$('#ask');d.innerHTML=`<div class="in"><h2 style="font-size:28px;margin-bottom:8px">${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="bar" style="justify-content:flex-end"><button class="btn" data-r="0">Annuler</button><button class="btn ${danger?'danger':'main'}" data-r="1">${esc(okLabel)}</button></div></div>`;d.onclick=e=>{const b=e.target.closest('[data-r]');if(b){d.close();res(b.dataset.r==='1')}};d.oncancel=()=>res(false);d.showModal()})}
function saveFile(data,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
// Images Ravensburger : i = [miniature FR, grande FR, miniature EN, grande EN] ; française si le réglage le demande et qu'elle existe
// Lorcana seulement : image française ou anglaise (i = [miniature FR, grande FR, miniature EN, grande EN])
const imgLang=(c,force)=>{const i=c.i||[];if(force)return force;return settings.img!=='en'&&i[0]?'fr':i[2]?'en':i[0]?'fr':''};
function imgUrl(c,size='low',force){return GM.img(c,size!=='low',force)||''}
const hasImg=c=>GK==='lor'?!!(c.i?.[0]||c.i?.[2]):GK==='rb'?!!c.im:true;

/* ---------- Base de cartes et prix (fichiers publiés par la tâche quotidienne) ---------- */
let baseBusy=false,baseErr='';
const getJ=async p=>{const r=await fetch(DATA+p,{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status+' sur '+p);return r.json()};
// Relit data/latest.json ; retélécharge la base si son empreinte a changé, les prix si leur date a changé
async function syncData(force){if(baseBusy)return;baseBusy=true;baseErr='';if(!cards.length)render();const say=t=>{const e=$('#baseprog');if(e)e.textContent=t};
 try{if(location.protocol==='file:')throw new Error('ouvrez l\'appli depuis son site (les données '+GM.short+' y sont publiées chaque jour)');
  const lat=await getJ('latest.json'),L=lat[GK];if(!L?.hash)throw new Error('la base '+GM.short+' n\'est pas encore publiée sur le site (elle l\'est au prochain passage de la mise à jour quotidienne)');
  if(force||!meta||meta.hash!==L.hash){say('Base des cartes ('+GM.size+')…');const b=await getJ(GK+'/base.json');
   meta={hash:L.hash,date:b.date,src:b.src||'',cards:b.cards.length,sets:b.sets.length,fr:b.cards.filter(c=>c.nf||c.i?.[0]).length};
   await dput('kv','cards',b.cards);await dput('kv','sets',b.sets);await dput('kv','meta',meta);setBase(b.cards,b.sets);hist=null;
   try{navigator.storage?.persist?.()}catch(e){}toast(b.cards.length.toLocaleString('fr-FR')+' cartes '+GM.short+' enregistrées')}
  if(L.prices&&(force||pinfo?.date!==L.prices.date||!Object.keys(prices).length)){say('Prix Cardmarket…');const p=await getJ(GK+'/prices.json');prices=p.map||{};pinfo={date:p.date,stats:p.stats,got:new Date().toISOString()};hist=null;sortSets();
   await dput('kv','prices',{map:prices,info:pinfo});for(const [id,f] of Object.entries(follow))if(!f.p0){const v=priceOf(id,f.v).v;if(v)f.p0=v}await dput('kv','follow',follow);sellCheck()}}
 catch(e){console.warn(GM.short,e);baseErr=e.message}
 finally{baseBusy=false;render()}}
function setBase(cs,ss){cards=cs;sets=ss;byId=new Map();showMemo.clear();rarList=null;setById=new Map(ss.map(s=>[s.id,s]));setCards=new Map();
 for(const s of ss)s.off=s.ty==='promo'?s.id:s.pt||s.tot||''; // total imprimé sur les cartes (pt) quand il diffère du compte de LorcanaJSON
 for(const c of cards){byId.set(c.id,c);c.k=cardKey(c);if(!setCards.has(c.s))setCards.set(c.s,[]);setCards.get(c.s).push(c)}
 // One Piece : les cartes de l'extension (code OP09-…) avant les rééditions d'autres extensions qu'elle contient, puis version de base avant parallèles
 for(const [k,l] of setCards){const pre=k.replace("-",""),own=c=>GK==="op"&&!c.l.startsWith(pre)?1:0;l.sort((a,b)=>own(a)-own(b)||numSort(a.l,b.l)||(a.pa||0)-(b.pa||0)||numSort(a.id,b.id))}
 // ordre des groupes : celui de GM.grp ; dans un groupe, de la plus récente à la plus ancienne (One Piece et Riftbound : pas de date de sortie,
 // ordre du site officiel, gardé dans o = position dans la base, la plus récente en dernier pour One Piece)
 ss.forEach((s,i)=>s.o=i);sortSets()}
// One Piece et Riftbound : l'extension Cardmarket la plus récente (idExpansion le plus grand, dans les stats des prix) d'abord, sinon l'ordre de la base
function sortSets(){const gk=Object.keys(SET_GRP),g=s=>{const i=gk.indexOf(s.ty);return i<0?99:i},ex=pinfo?.stats?.exp||{};
 sets.sort((a,b)=>g(a)-g(b)||(GK==='lor'?(b.d||'9').localeCompare(a.d||'9')||numSort(b.id,a.id):(ex[b.id]||0)-(ex[a.id]||0)||(GK==='op'?b.o-a.o:numSort(b.id,a.id))))}

/* ---------- Prix ---------- */
// Une carte qui n'existe qu'en brillante a un seul produit Cardmarket : sa tendance générale est son prix (les vendeurs ne cochent pas
// toujours « foil ») ; une carte des deux versions prend les champs « -foil » pour la brillante.
const fx=(id,v)=>v==='foil'&&!!(byId.get(id)?.v&1);
const pFresh=id=>!!prices[id];
// Une carte seulement brillante sans tendance générale (Riftbound : vendue « foil ») prend les champs « -foil »
const fo=(id,v)=>fx(id,v)||(v==='foil'&&!prices[id]?.[1]&&!!prices[id]?.[2]);
function priceOf(id,v){const p=prices[id];if(!p)return{v:0};return fo(id,v)?{v:p[2],a30:p[4],lo:p[6]}:{v:p[1],a30:p[3],lo:p[5]}}
const pAvg=(id,v)=>{const p=prices[id];if(!p)return {};return fo(id,v)?{t:p[2],a1:p[9],a7:p[10],a30:p[4]}:{t:p[1],a1:p[7],a7:p[8],a30:p[3]}};
const entVal=e=>priceOf(e.cardId,e.var).v||0;
const cardMin=c=>{let m=0;for(const [k] of varsOf(c)){const v=priceOf(c.id,k).v;if(v&&(!m||v<m))m=v}return m};
function cmLink(c){const id=c.cm||prices[c.id]?.[0];return id?'https://www.cardmarket.com/fr/'+GM.cm+'/Products?idProduct='+id:'https://www.cardmarket.com/fr/'+GM.cm+'/Products/Search?searchString='+encodeURIComponent(GK==='op'?c.l:c.n)}
// Les prix arrivent tous ensemble chaque jour : rien à demander carte par carte (fonctions gardées pour le scanner et les achats)
function priceQueue(){}
function pUI(){for(const el of document.querySelectorAll('.pqstate'))el.textContent=pinfo?'Prix du '+fmtDate(pinfo.date):''}
function softRender(){const a=document.activeElement;if(a&&$('#view').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;if(['collection','souhaits','extensions','recherche','achats','suivi'].includes(S.view))render()}
// Historique publié (data/<jeu>/hist.json, chargé à la demande) : {days, p: {id | id+"f": [centimes|null…]}}
async function loadHist(){if(hist)return hist;try{hist=await getJ(GK+'/hist.json')}catch(e){hist={days:[],p:{}}}return hist}
const histPts=(id,v)=>{if(!hist)return [];const a=hist.p[fo(id,v)?id+'f':id]||[];return hist.days.map((d,i)=>[d,a[i]==null?0:a[i]/100]).filter(x=>x[1]>0)};

/* ---------- Collection ---------- */
async function saveEntry(e){e.up=Date.now();await dput('col',null,e);const i=col.findIndex(x=>x.id===e.id);if(i<0)col.push(e);else col[i]=e;reindex()}
async function saveEntries(list){const now=Date.now(),at=new Map(col.map((x,i)=>[x.id,i]));for(const e of list){e.up=now;await dput('col',null,e);const i=at.get(e.id);if(i===undefined){at.set(e.id,col.length);col.push(e)}else col[i]=e}reindex()}
async function removeEntries(ids){const s=new Set(ids),gone=col.filter(x=>s.has(x.id));if(!gone.length)return;for(const x of gone)await ddel('col',x.id);col=col.filter(x=>!s.has(x.id));reindex();for(const i of ids)S.csel.delete(i);render();
 const n=gone.reduce((a,x)=>a+x.qty,0);toastUndo((gone.length>1?gone.length+' entrées supprimées':'Entrée supprimée')+' · '+n+' ex.',async()=>{await saveEntries(gone.map(x=>({...x})));render()})}
const defVar=c=>c.v&1?'normal':'foil';
async function quickAdd(id,v){const c=byId.get(id);if(!c)return;v=v||defVar(c);const lang=settings.lang||GM.lang,loc=localStorage.getItem(GK+'-lastloc')||'';
 const e=col.find(x=>x.cardId===id&&x.var===v&&!x.fe&&x.cond==='NM'&&x.lang===lang&&!x.sale&&(x.loc||'')===loc);
 if(e)await saveEntry({...e,qty:e.qty+1});else{const n={id:uid(),cardId:id,var:v,cond:'NM',lang,qty:1,sale:false,saleQty:1,salePrice:0,note:'',added:new Date().toISOString()};if(loc)n.loc=loc;await saveEntry(n)}
 render();toast('×'+(ownedVar.get(vk(id,v))||0)+' · '+nameOf(c)+' · '+varName(v))}
async function quickRemove(id){const l=col.filter(x=>x.cardId===id).sort((a,b)=>(b.added||'').localeCompare(a.added||''));const e=l.find(x=>x.var===defVar(byId.get(id)))||l[0];if(!e)return;
 if(e.qty>1)await saveEntry({...e,qty:e.qty-1});else{await ddel('col',e.id);col=col.filter(x=>x.id!==e.id);reindex()}render();toast('Retiré · reste ×'+(ownedCard.get(id)||0))}
const locList=()=>[...new Set(col.map(e=>e.loc).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));

/* ---------- Souhaits ---------- */
async function wishSet(id,n){n=Math.max(0,Math.min(99,n|0));if(n)wish[id]=n;else{delete wish[id];delete wishp[id]}await dput('kv','wish',wish);await dput('kv','wishp',wishp);toast(n?'Liste de souhaits : '+nameOf(byId.get(id))+(n>1?' ×'+n:''):'Retirée de la liste de souhaits')}
function wishRow(id){const n=wish[id]||0,c=byId.get(id),v=c?cardMin(c):0,t=wishp[id];return `<div class="bar" id="wishrow" style="margin:0 0 8px">${followBtn(id)}<button class="btn sm" data-wish aria-pressed="${!!n}">${n?'♥ Dans ma liste de souhaits'+(n>1?' (×'+n+')':''):'♡ Ajouter à ma liste de souhaits'}</button>${n?`<button class="btn sm" data-wishq="1" aria-label="Un de plus">+1</button><button class="btn sm" data-wishq="-1" aria-label="Un de moins">−1</button><label class="small wishp">Prix cible <input id="wishp" type="number" min="0" step="0.5" inputmode="decimal" value="${t??''}" placeholder="€" aria-label="Prix cible en euros"></label><span class="small ${t&&v&&v<=t?'okc':'muted'}">${v?'actuellement '+eur(v)+(t&&v<=t?' · ✓ sous votre prix':''):''}</span>`:''}</div>`}
function wishHits(){const r=[];for(const [k,t] of Object.entries(wishp)){const c=byId.get(k);if(!c||!wish[k]||!(t>0))continue;const v=cardMin(c);if(v>0&&v<=t)r.push({c,v,t})}return r}

/* ---------- Tuile de carte ---------- */
function tile(c,o={}){const q=ownedCard.get(c.id)||0,ab=rarAb(c.r),p=cardMin(c),sale=saleCard.get(c.id),img=imgUrl(c);
 return `<div class="tile${o.mark===false?'':q?' own':' miss'}"><button class="tile" style="--fc:${frameColor(c)}" data-open="${esc(c.id)}" aria-label="${esc(nameOf(c)+' · '+numOf(c))}"><div class="pic pk"><span class="ph">${esc(nameOf(c))}</span>${img?`<img src="${esc(img)}" alt="" loading="lazy"${c.lg?' class="land"':''} onerror="this.remove()">`:''}${c.r?`<span class="rar" style="--rc:${ab[1]}" title="${esc(rarFr(c.r))}">${esc(ab[0])}</span>`:''}${q?`<span class="badge">×${q}</span>`:''}${sale?'<span class="sale">En vente</span>':''}</div><span class="tname">${esc(nameOf(c))}</span><span class="tmeta"><span>${inkDots(c)} ${esc(o.set?setName(setById.get(c.s))+' · ':'')}${esc(numOf(c))}</span><span class="num cm">${p?'CM '+eur(p):''}</span></span><span class="trar" style="--rc:${ab[1]}">${esc(rarFr(c.r))}${o.vars!==false&&varsOf(c).length>1?` <span class="muted">· ${varsOf(c).map(v=>{const n=ownedVar.get(vk(c.id,v[0]))||0;return n?`<b>${esc(v[1])} ×${n}</b>`:esc(v[1])}).join(', ')}</span>`:''}</span></button><div class="qa"><button data-minus="${esc(c.id)}" aria-label="Retirer un exemplaire"${q?'':' disabled'}>−</button><button data-plus="${esc(c.id)}" aria-label="Ajouter un exemplaire (${esc(varName(defVar(c)))})" title="+1 ${esc(varName(defVar(c)))} · autre version dans la fiche">+</button></div></div>`}

/* ---------- Vues ---------- */
const TABS=[['extensions','Extensions','<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>'],['recherche','Recherche','<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'],['collection','Collection','<path d="M4 5h16v14H4z"/><path d="M4 10h16M10 5v14"/>'],['scanner','Scanner','<path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><path d="M7 12h10"/>'],['a-venir','À venir','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],['suivi','Suivi','<path d="M3 17l5-5 4 4 8-8"/><path d="M14 8h6v6"/>'],['achats','Achats','<path d="M3 6h2l2.4 9.6a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 9H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'],['souhaits','Souhaits','<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],['reglages','Réglages','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>']];
function render(){const v=$('#view');document.querySelectorAll('#tabs a').forEach(a=>{if(a.dataset.v===S.view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const cur=$('#tabs a[aria-current]');$('#menucur').innerHTML=cur?cur.innerHTML:'Menu';
 if(!cards.length&&S.view!=='reglages'){v.innerHTML=viewWelcome();psStop();return}
 v.innerHTML=({extensions:S.set?viewSet:viewSets,recherche:viewSearch,collection:viewCollection,souhaits:viewWish,'a-venir':viewUpcoming,suivi:viewFollow,achats:viewAchats,scanner:viewScanner,reglages:viewSettings}[S.view]||viewSets)();pUI();if(S.view==='scanner')psAttach();else psStop();
 if(S.view==='reglages')fillStorage();if(S.view==='suivi'&&!hist&&Object.keys(follow).length)loadHist().then(()=>{if(S.view==='suivi')render()})}

function viewWelcome(){const cols=Object.values(INK).map(x=>x[1]);return `<section class="hero"><div><h1>${esc(GM.hero)}</h1><p class="muted">L'application télécharge une fois la base complète des cartes ${esc(GM.short)} et l'enregistre sur cet appareil. Vos autres collections (Yu-Gi-Oh!, Pokémon…) restent à part : onglets tout en haut pour y revenir.</p><ul><li>${esc(GM.pts[0])}</li><li>Votre collection : quantité, version, état, langue, emplacement, prix d'achat</li><li>${esc(GM.pts[1])}</li><li>Liste de souhaits avec prix cible, scanner, achats et revente, exports Excel et Google Sheets</li></ul><button class="btn main" id="getbase"${baseBusy?' disabled':''}>${baseBusy?'Téléchargement en cours…':'Télécharger la base de cartes'}</button><p class="small muted" id="baseprog" style="margin-top:10px">${baseBusy?'Téléchargement automatique de la base ('+GM.size+', une seule fois) et des prix.':baseErr?'<span style="color:var(--bad)">Base indisponible : '+esc(baseErr)+'.</span>':GM.size[0].toUpperCase()+GM.size.slice(1)+', une seule fois.'}</p></div><div class="fan" aria-hidden="true">${cols.slice(0,5).map((c,i)=>`<div style="background:linear-gradient(160deg,${c},#1b1626);transform:translateX(-50%) rotate(${(i-2)*11}deg)"></div>`).join('')}</div></section>`}

// Visuel d'une extension : sa carte la plus rare (Iconique, Enchantée…) avec le numéro de l'extension par-dessus (pas de logos dans les données libres)
const showMemo=new Map();
function showCard(s){if(showMemo.has(s.id))return showMemo.get(s.id);let best=null,br=99;for(const c of setCards.get(s.id)||[]){if(!hasImg(c))continue;const r=RAR_RANK.indexOf(c.r),k=(r<0?50:r)+(GK==="op"&&!c.l.startsWith(s.id.replace("-",""))?20:0);if(k<br){br=k;best=c}}showMemo.set(s.id,best);return best}
function setVis(s,big){const c=showCard(s),tag=`<b class="lsetn">${esc(GK==='lor'&&s.ty!=='quest'&&s.ty!=='promo'?s.num||s.id:s.id)}</b>`;return c?`<span class="pfan"><img src="${esc(imgUrl(c,big?'high':'low'))}" alt="" loading="lazy" onerror="this.remove()">${tag}</span>`:tag}
function setProg(s){const l=setCards.get(s.id)||[];let h=0;for(const c of l)if(ownedCard.get(c.id))h++;return [h,l.length]}
function grpProg(g){let h=0,t=0;for(const s of sets){if(s.ty!==g)continue;const [a,b]=setProg(s);h+=a;t+=b}return [h,t]}
const upcoming=s=>s.ty!=='promo'&&(s.d?s.d>ymd():!s.all);
function setRow(s){const [h,t]=setProg(s);return `<button class="set pset" data-set="${esc(s.id)}"><span class="code">${setVis(s)}</span><span class="nm">${esc(setName(s))}${s.nf&&s.nf!==s.n?` <span class="small muted">· ${esc(s.n)}</span>`:''}${upcoming(s)?' <span class="pill on">à venir</span>':''}</span><span class="small muted num">${GK==='lor'?fmtDate(s.d):''}</span><span class="prog"><span class="meter"><i style="width:${t?h/t*100:0}%"></i></span><span class="num" title="cartes possédées">${h}/${t}</span><b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></button>`}
function viewSets(){const q=norm(S.setQ);let list=sets.filter(s=>(setCards.get(s.id)||[]).length&&(!q||norm(s.n+' '+(s.nf||'')+' '+s.id).includes(q)));
 if(S.setF==='started')list=list.filter(s=>setProg(s)[0]>0);else if(S.setF!=='all')list=list.filter(s=>s.ty===S.setF);
 const shown=list.slice(0,S.setN);let last='';
 return `<div class="head"><h1>Extensions</h1><span class="muted">${list.length.toLocaleString('fr-FR')} extensions · de la plus récente à la plus ancienne</span></div>
 <div class="bar"><input type="search" id="setq" placeholder="${esc(GM.setPh)}" value="${esc(S.setQ)}"><select id="setf" aria-label="Filtre">${opt('all','Toutes',S.setF)}${opt('started','Commencées',S.setF)}${Object.entries(SET_GRP).map(([k,n])=>opt(k,n,S.setF)).join('')}</select></div>
 <div class="sets">${shown.map(s=>{const g=SET_GRP[s.ty]||'Autres',hd=g!==last?(last=g,(([sh,st])=>`<h3 class="pserie">${esc(g)}${sh?` <span class="small muted">${sh}/${st} cartes · <b class="pc${sh>=st?' full':''}">${pcTxt(sh,st)}</b></span>`:''}</h3>`)(grpProg(s.ty))):'';return hd+setRow(s)}).join('')||'<div class="empty">Aucune extension ne correspond.</div>'}</div>
 ${list.length>S.setN?'<div class="more"><button class="btn" id="setmore">Afficher plus</button></div>':''}`}

function viewSet(){const s=setById.get(S.set);if(!s){S.set=null;return viewSets()}const l=setCards.get(s.id)||[];const [h,t]=setProg(s);let qty=0,val=0,vh=0,vt=0;
 for(const c of l)for(const [k] of varsOf(c)){vt++;if(ownedVar.get(vk(c.id,k)))vh++}
 const ids=new Set(l.map(c=>c.id));for(const e of col)if(ids.has(e.cardId)){qty+=e.qty;val+=entVal(e)*e.qty}
 const srt=x=>S.setSort==='pd'||S.setSort==='pa'?[...x].sort((a,b)=>{const p=cardMin(a),q=cardMin(b);return !p-!q||(S.setSort==='pd'?q-p:p-q)}):x;
 const show=S.setShow,list=srt(show==='own'?l.filter(c=>ownedCard.get(c.id)):show==='miss'?l.filter(c=>!ownedCard.get(c.id)):l);
 const extra=s.tot?l.filter(c=>/^\d+$/.test(c.l)&&+c.l>s.tot).length:0;
 return `<button class="btn sm" id="back">← Toutes les extensions</button>
 <div class="sethead"><div class="ysethd"><span class="pvisbig">${setVis(s,true)}</span><div><span class="muted">${esc(SET_GRP[s.ty]||'')}${s.d&&GK==='lor'?' · sortie '+fmtDate(s.d):''}${s.pre&&s.d>ymd()?' (avant-première '+fmtDate(s.pre)+')':''}${s.tot?' · '+s.tot+' cartes'+(extra?' + '+extra+' enchantées et spéciales':''):''}</span><h1 style="font-size:clamp(28px,4.5vw,42px);margin-top:4px">${esc(setName(s))}</h1>${s.nf&&s.nf!==s.n?`<div class="muted">${esc(s.n)}</div>`:''}${upcoming(s)?`<p class="small muted" style="margin:6px 0 0">Extension pas encore sortie : ${t} carte${t>1?'s':''} déjà dévoilée${t>1?'s':''}.</p>`:''}</div></div>
 <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center"><div><div class="big">${h}<span class="muted" style="font-size:22px">/${t}</span></div><span class="small muted">cartes différentes · <b class="pc${t&&h>=t?' full':''}">${pcTxt(h,t)}</b></span></div><div><div class="big">${vh}<span class="muted" style="font-size:22px">/${vt}</span></div><span class="small muted">${GM.varTxt} · <b class="pc${vt&&vh>=vt?' full':''}">${pcTxt(vh,vt)}</b></span></div><div><div class="big">${qty}</div><span class="small muted">exemplaires</span></div><div><div class="big num" style="font-size:30px">${eur(val)}</div><span class="small muted">valeur Cardmarket</span></div></div></div>
 <div class="bar"><div class="seg" role="group" aria-label="Affichage">${[['all','Toutes ('+t+')'],['own','Possédées ('+h+')'],['miss','Manquantes ('+(t-h)+')']].map(([k,lab])=>`<button class="btn sm" data-setshow="${k}" aria-pressed="${show===k}">${lab}</button>`).join('')}</div><select id="setsort" aria-label="Tri">${opt('',"Ordre de l'extension",S.setSort||'')}${opt('pd','Prix : du plus cher',S.setSort)}${opt('pa','Prix : du moins cher',S.setSort)}</select></div>
 <div class="grid">${list.map(c=>tile(c)).join('')||'<div class="empty">Aucune carte.</div>'}</div>`}

function searchResults(){const q=norm(S.q.trim());let r=cards;
 if(q){const m=q.match(/^(\w+)\s*\/\s*(\w+)$/);if(m){const n=m[1].replace(/^0+/,''),tot=m[2].toUpperCase();r=r.filter(c=>c.l.replace(/^0+/,'').toLowerCase()===n&&String(setById.get(c.s)?.off).toUpperCase()===tot)}else{const w=q.split(/\s+/);r=r.filter(c=>w.every(x=>c.k.includes(x)))}}
 if(S.ink)r=r.filter(c=>inks(c).includes(S.ink));if(S.type)r=r.filter(c=>c.t===S.type);if(S.rar)r=r.filter(c=>c.r===S.rar);if(S.sset)r=r.filter(c=>c.s===S.sset);
 if(S.cost!=='')r=r.filter(c=>S.cost==='9'?c.ct>=9:c.ct===+S.cost);if(S.owned)r=r.filter(c=>ownedCard.get(c.id));
 const date=c=>setById.get(c.s)?.d||'';
 if(S.sort==='name')r=[...r].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'fr'));
 else if(S.sort==='old')r=[...r].sort((a,b)=>date(a).localeCompare(date(b))||numSort(a.l,b.l));
 else if(S.sort==='price')r=[...r].sort((a,b)=>cardMin(b)-cardMin(a));
 else if(S.sort==='cost')r=[...r].sort((a,b)=>(a.ct??99)-(b.ct??99)||nameOf(a).localeCompare(nameOf(b),'fr'));
 else{const st=c=>q&&norm(nameOf(c)).startsWith(q)?0:1;r=[...r].sort((a,b)=>st(a)-st(b)||date(b).localeCompare(date(a))||numSort(a.l,b.l))}
 return r}
let rarList=null;
function viewSearch(){const r=searchResults();if(!rarList){const m=new Map();for(const c of cards)if(c.r)m.set(c.r,(m.get(c.r)||0)+1);rarList=RAR_RANK.filter(k=>m.has(k)).reverse().concat([...m.keys()].filter(k=>!RAR_RANK.includes(k)))}
 return `<div class="head"><h1>Recherche</h1><span class="muted">${r.length.toLocaleString('fr-FR')} carte(s)</span></div>
 <div class="bar"><input type="search" id="q" placeholder="${esc(GM.ph)}" value="${esc(S.q)}" autocomplete="off">
 <select id="ink" aria-label="${GM.colL}">${opt('',GM.colL+' : toutes',S.ink)}${Object.entries(INK).map(([k,l])=>opt(k,l[0],S.ink)).join('')}</select>
 <select id="type" aria-label="Type">${opt('','Tous types',S.type)}${Object.entries(TYPE_FR).map(([k,l])=>opt(k,l,S.type)).join('')}</select>
 <select id="cost" aria-label="${GM.costL}">${opt('',GM.costL+' : tous',S.cost)}${[0,1,2,3,4,5,6,7,8].map(k=>opt(k,GM.costL+' '+k,S.cost)).join('')}${opt('9',GM.costL+' 9 et plus',S.cost)}</select>
 <select id="rar" aria-label="Rareté">${opt('','Toutes raretés',S.rar)}${rarList.map(k=>opt(k,rarFr(k),S.rar)).join('')}</select>
 <select id="sset" aria-label="Extension">${opt('','Toutes extensions',S.sset)}${sets.filter(s=>(setCards.get(s.id)||[]).length).map(s=>opt(s.id,setName(s),S.sset)).join('')}</select>
 <select id="sort" aria-label="Tri">${opt('rel','Tri : pertinence, récentes d\'abord',S.sort)}${opt('name','Tri : nom',S.sort)}${opt('cost','Tri : '+GM.costL.toLowerCase(),S.sort)}${opt('old','Tri : plus anciennes',S.sort)}${opt('price','Tri : prix',S.sort)}</select>
 <label class="chk"><input type="checkbox" id="owned"${S.owned?' checked':''}> Possédées</label></div>
 <div class="grid">${r.slice(0,S.n).map(c=>tile(c,{set:true,mark:false})).join('')||'<div class="empty">Aucune carte ne correspond.</div>'}</div>
 ${r.length>S.n?'<div class="more"><button class="btn" id="more">Afficher plus</button></div>':''}`}

function colRows(){const q=norm(S.cq);let r=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c);
 if(q)r=r.filter(({e,c})=>norm(c.n+' '+(c.nf||'')+' '+numOf(c)+' '+setName(setById.get(c.s))+' '+(e.note||'')+' '+(e.loc||'')).includes(q));
 if(S.cc)r=r.filter(x=>x.e.cond===S.cc);if(S.clang)r=r.filter(x=>x.e.lang===S.clang);if(S.cvar)r=r.filter(x=>x.e.var===S.cvar);if(S.csale)r=r.filter(x=>x.e.sale);
 if(S.cloc)r=r.filter(x=>S.cloc==='-'?!x.e.loc:x.e.loc===S.cloc);
 const sd=x=>setById.get(x.c.s)?.d||'';
 const f={added:(a,b)=>(b.e.added||'').localeCompare(a.e.added||''),name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'),value:(a,b)=>entVal(b.e)*b.e.qty-entVal(a.e)*a.e.qty,set:(a,b)=>sd(b).localeCompare(sd(a))||numSort(a.c.l,b.c.l),loc:(a,b)=>(a.e.loc||'￿').localeCompare(b.e.loc||'￿','fr',{numeric:true})||nameOf(a.c).localeCompare(nameOf(b.c),'fr')}[S.csort];
 return f?r.sort(f):r}
function viewCollection(){let n=0,val=0,saleN=0,saleV=0,paidN=0,paidS=0,paidV=0;for(const e of col){const u=entVal(e);n+=e.qty;val+=u*e.qty;if(e.paid!=null){paidN+=e.qty;paidS+=e.paid*e.qty;paidV+=u*e.qty}if(e.sale){const sq=e.saleQty||e.qty;saleN+=sq;saleV+=(+e.salePrice||0)*sq}}
 const rows=colRows(),hits=wishHits(),locs=locList();
 return `<div class="head"><h1>Ma collection</h1><span class="muted">Valeur Cardmarket (tendance) carte par carte${VARS.length>1?', version brillante comprise':''} · <span class="pqstate"></span></span></div>
 <div class="stats"><div class="stat"><b class="num">${n.toLocaleString('fr-FR')}</b><span>exemplaires</span></div><div class="stat"><b class="num">${ownedCard.size.toLocaleString('fr-FR')}</b><span>cartes différentes</span></div><div class="stat"><b class="num">${eur(val)}</b><span>valeur Cardmarket</span></div><div class="stat"><b class="num">${saleN}</b><span>en vente · ${eur(saleV)} demandés</span></div>${paidN?`<div class="stat"><b class="num ${paidV>=paidS?'gain':'loss'}">${paidV>=paidS?'+':'−'}${eur(Math.abs(paidV-paidS))}</b><span>plus-value · ${paidN} ex. payés ${eur(paidS)}</span></div>`:''}</div>
 ${sellPanel()}${hits.length?`<div class="panel" style="margin-bottom:14px"><b>♥ ${hits.length} souhait${hits.length>1?'s':''} sous votre prix cible</b> <a href="#souhaits">Voir les souhaits</a></div>`:''}
 ${col.length?'<details class="panel" id="cstats" style="margin-bottom:14px"><summary><b>Statistiques</b> <span class="small muted">· valeur par extension, cartes les plus chères, '+GM.colL.toLowerCase()+'s, raretés, versions, langues</span></summary><div id="cstatsin" style="margin-top:10px"><p class="small muted">Calcul…</p></div></details>':''}
 <div class="bar"><input type="search" id="cq" placeholder="Filtrer : nom, numéro, extension, note, emplacement" value="${esc(S.cq)}"><select id="cc" aria-label="État">${opt('','Tous états',S.cc)}${CONDS.map(([k,l])=>opt(k,l,S.cc)).join('')}</select><select id="clang" aria-label="Langue">${opt('','Toutes langues',S.clang)}${LANGS.map(l=>opt(l,l,S.clang)).join('')}</select><select id="cvar" aria-label="Version">${opt('','Toutes versions',S.cvar)}${VARS.map(([k,l])=>opt(k,l,S.cvar)).join('')}</select>${locs.length?`<select id="cloc" aria-label="Emplacement">${opt('','Tous emplacements',S.cloc)}${opt('-','Sans emplacement',S.cloc)}${locs.map(l=>opt(l,l,S.cloc)).join('')}</select>`:''}<select id="csort" aria-label="Tri">${opt('added','Tri : ajout récent',S.csort)}${opt('name','Tri : nom',S.csort)}${opt('value','Tri : valeur',S.csort)}${opt('set','Tri : extension',S.csort)}${opt('loc','Tri : emplacement',S.csort)}</select><label class="chk"><input type="checkbox" id="csale"${S.csale?' checked':''}> En vente</label>${col.length?'<button class="btn sm" id="cselallb">Tout sélectionner</button>':''}</div>
 ${col.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="csel"><input type="checkbox" id="cselall" aria-label="Tout sélectionner (cartes filtrées)"${rows.length&&rows.every(x=>S.csel.has(x.e.id))?' checked':''}></th><th class="th"></th><th>Carte</th><th>Extension · n°</th><th>Version</th><th>État</th><th>Langue</th><th class="r">Qté</th><th>Vente</th><th class="r">Cardmarket</th><th class="r">Valeur</th><th></th></tr></thead><tbody>${rows.slice(0,S.cn).map(({e,c})=>{const u=entVal(e);return `<tr><td class="csel"><input type="checkbox" data-csel="${esc(e.id)}" aria-label="Sélectionner"${S.csel.has(e.id)?' checked':''}></td><td class="th"><div class="thumb">${hasImg(c)?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button>${e.gr?` <span class="pill on">${esc(e.gr)}</span>`:''}${e.loc?`<div class="small"><span class="locp">${esc(e.loc)}</span></div>`:''}${e.note?`<div class="small muted">${esc(e.note)}</div>`:''}</td><td><span class="small">${esc(setName(setById.get(c.s)))}</span> <span class="num">${esc(numOf(c))}</span><div class="small muted">${inkDots(c)} ${esc(rarFr(c.r))}</div></td><td>${esc(varLbl(e))}</td><td>${esc((CONDS.find(x=>x[0]===e.cond)||['',''])[1])}</td><td>${esc(e.lang)}</td><td class="r num"><span class="cqty"><button class="qb" data-cqty="-${esc(e.id)}" aria-label="Un exemplaire de moins">−</button><b>${e.qty}</b><button class="qb" data-cqty="+${esc(e.id)}" aria-label="Un exemplaire de plus">+</button></span></td><td>${e.sale?`<span class="pill on">${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:'<span class="pill">Non</span>'}</td><td class="r num"><a class="cm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none">${u?eur(u):'—'} ↗</a></td><td class="r num">${eur(u*e.qty)}${e.paid!=null&&u?(()=>{const g=(u-e.paid)*e.qty;return `<div class="small ${g>=0?'gain':'loss'}" title="Payé ${eur(e.paid)} l'unité">${g>=0?'+':'−'}${eur(Math.abs(g))}</div>`})():''}</td><td><button class="btn sm" data-edit="${esc(e.id)}" data-card="${esc(c.id)}">Modifier</button></td></tr>`}).join('')}</tbody></table></div>${rows.length>S.cn?`<div class="bar" style="justify-content:center;margin-top:10px"><button class="btn" id="cmore">Afficher ${Math.min(500,rows.length-S.cn)} de plus</button><span class="small muted">${S.cn.toLocaleString('fr-FR')} sur ${rows.length.toLocaleString('fr-FR')} entrées</span></div>`:''}<div id="cbulk" class="cbulk"${S.csel.size?'':' hidden'}>${bulkBar()}</div>${rows.length?'':'<div class="empty" style="margin-top:12px">Aucune entrée ne correspond aux filtres.</div>'}`:'<div class="empty">Votre collection est vide. Ouvrez une extension et touchez « + » sous une carte, ou ouvrez une carte pour l\'ajouter avec sa version et son état.</div>'}`}
function bulkBar(){const sel=col.filter(e=>S.csel.has(e.id)),n=sel.length;if(!n)return '';const ex=sel.reduce((a,e)=>a+e.qty,0);
 return `<b>${n} entrée${n>1?'s':''} · ${ex} ex.</b><select data-bulk="cond" aria-label="État">${opt('','État…','')}${CONDS.map(([k,l])=>opt(k,l,'')).join('')}</select><select data-bulk="lang" aria-label="Langue">${opt('','Langue…','')}${LANGS.map(l=>opt(l,l,'')).join('')}</select><select data-bulk="loc" aria-label="Emplacement">${opt('','Emplacement…','')}${locList().map(l=>opt(l,l,'')).join('')}${opt('+','Nouvel emplacement…','')}${opt('-','Retirer l\'emplacement','')}</select><button class="btn sm" data-bulkact="sale">Mettre en vente</button><button class="btn sm" data-bulkact="unsale">Retirer de la vente</button><button class="btn sm danger" data-bulkact="del">Supprimer</button><button class="btn sm" data-bulkact="none">Désélectionner</button>`}
function bulkUI(){const b=$('#cbulk');if(!b)return;b.hidden=!S.csel.size;b.innerHTML=bulkBar();const all=$('#cselall');if(all){const r=colRows();all.checked=r.length>0&&r.every(x=>S.csel.has(x.e.id))}}
function barRows(rows,fmt=v=>v.toLocaleString('fr-FR')){const mx=Math.max(1,...rows.map(r=>r[1]));return `<table class="sbar">${rows.map(([l,v,x])=>`<tr><td>${esc(l)}</td><td class="sbarc"><span style="width:${v?Math.max(1,v/mx*100):0}%"></span></td><td class="r num">${fmt(v)}${x?` <span class="small muted">${esc(x)}</span>`:''}</td></tr>`).join('')}</table>`}
function fillStats(){const el=$('#cstatsin');if(!el)return;const bySet=new Map(),rar=new Map(),lang=new Map(),vr=new Map(),cond=new Map(),ink=new Map(),top=[];
 for(const e of col){const c=byId.get(e.cardId);if(!c)continue;const u=entVal(e);const x=bySet.get(c.s)||{v:0,ids:new Set()};x.v+=u*e.qty;x.ids.add(c.id);bySet.set(c.s,x);
  const add=(m,k)=>m.set(k,(m.get(k)||0)+e.qty);add(rar,rarFr(c.r));add(lang,e.lang);add(vr,varLbl(e));add(cond,(CONDS.find(x=>x[0]===e.cond)||['',e.cond])[1]);for(const i of inks(c).length?inks(c):['']) add(ink,INK[i]?.[0]||colFr({}));if(u)top.push([nameOf(c)+' · '+numOf(c)+' · '+varLbl(e),u])}
 const sl=[...bySet].map(([k,x])=>{const t=(setCards.get(k)||[]).length;return [setName(setById.get(k)),x.v,t?Math.round(x.ids.size/t*100)+' % ('+x.ids.size+'/'+t+')':'']}).sort((a,b)=>b[1]-a[1]).slice(0,15);
 const srt=m=>[...m].sort((a,b)=>b[1]-a[1]);
 el.innerHTML=`<div class="sgrid"><div><h3>Valeur par extension</h3>${barRows(sl,eur)}</div><div><h3>Les 10 plus chères</h3>${barRows(top.sort((a,b)=>b[1]-a[1]).slice(0,10),eur)}</div><div><h3>${GM.colL}s</h3>${barRows(srt(ink))}</div><div><h3>Raretés</h3>${barRows(srt(rar))}</div><div><h3>Versions</h3>${barRows(srt(vr))}</div><div><h3>Langues</h3>${barRows(srt(lang))}</div><div><h3>États</h3>${barRows(srt(cond))}</div></div>`}

function viewWish(){const ids=Object.keys(wish).filter(id=>byId.has(id));
 const rows=ids.map(id=>{const c=byId.get(id),n=wish[id],own=ownedCard.get(id)||0,v=cardMin(c),t=wishp[id];return{c,n,own,v,t,need:Math.max(0,n-own)}});
 const f={name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c),'fr'),price:(a,b)=>b.v-a.v,cheap:(a,b)=>(a.v||1e9)-(b.v||1e9),hit:(a,b)=>((a.t&&a.v&&a.v<=a.t)?0:1)-((b.t&&b.v&&b.v<=b.t)?0:1)||nameOf(a.c).localeCompare(nameOf(b.c),'fr')}[S.wsort];rows.sort(f);
 const cost=rows.reduce((s,r)=>s+r.v*r.need,0),need=rows.reduce((s,r)=>s+r.need,0),unk=rows.filter(r=>r.need&&!r.v).length;
 return `<div class="head"><h1>Liste de souhaits</h1><span class="muted">${ids.length} carte(s) · ${need} exemplaire(s) à trouver · environ ${eur(cost)}${unk?' (+ '+unk+' sans prix)':''}</span></div>
 ${ids.length?`<div class="bar"><select id="wsort" aria-label="Tri">${opt('name','Tri : nom',S.wsort)}${opt('hit','Tri : sous le prix cible d\'abord',S.wsort)}${opt('cheap','Tri : moins chères d\'abord',S.wsort)}${opt('price','Tri : plus chères d\'abord',S.wsort)}</select><button class="btn sm" id="wcopy" title="Liste « 1x Nom (Extension) » à coller dans la liste de souhaits Cardmarket">Copier la liste pour Cardmarket</button></div>
 <div class="scroll"><table class="tbl stack"><thead><tr><th class="th"></th><th>Carte</th><th>Extension · n°</th><th class="r">Voulues</th><th class="r">Possédées</th><th class="r">Prix (moins chère)</th><th class="r">Prix cible</th><th></th></tr></thead><tbody>${rows.map(({c,n,own,v,t})=>`<tr class="${t&&v&&v<=t?'hitrow':''}"><td class="th"><div class="thumb">${hasImg(c)?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><div class="small muted">${esc(rarFr(c.r))}</div></td><td><span class="small">${esc(setName(setById.get(c.s)))}</span> <span class="num">${esc(numOf(c))}</span></td><td class="r num"><span class="cqty"><button class="qb" data-wq="-${esc(c.id)}" aria-label="Un de moins">−</button><b>${n}</b><button class="qb" data-wq="+${esc(c.id)}" aria-label="Un de plus">+</button></span></td><td class="r num ${own>=n?'okc':''}">${own}</td><td class="r num"><a class="cm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none">${v?eur(v):'—'} ↗</a></td><td class="r"><input type="number" class="wtgt" data-wt="${esc(c.id)}" min="0" step="0.5" value="${t??''}" placeholder="€" aria-label="Prix cible" style="width:84px">${t&&v&&v<=t?'<div class="small okc">✓ sous votre prix</div>':''}</td><td><button class="btn sm" data-wdel="${esc(c.id)}">Retirer</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Aucune carte dans votre liste de souhaits. Ouvrez une carte et touchez « ♡ Ajouter à ma liste de souhaits ».</div>'}`}

function viewSettings(){const np=Object.keys(prices).length;return `<div class="head"><h1>Réglages</h1></div>
 <div class="card-set"><h2>Jeu</h2><p>Vous êtes dans le classeur <b>${esc(GM.name)}</b>. Vos autres collections sont gardées à part sur cet appareil : les onglets tout en haut passent de l'une à l'autre.</p><div class="bar">${[['ygo','Yu-Gi-Oh!'],['pkm','Pokémon'],['lor','Lorcana'],['op','One Piece'],['rb','Riftbound']].filter(x=>x[0]!==GK).map(([k,l])=>`<button class="btn" data-togame="${k}">Classeur ${l}</button>`).join('')}</div></div>
 <div class="card-set"><h2>Base de cartes et prix</h2><p class="small muted" style="margin:0 0 8px">Sources : ${esc(GM.src)}. Le site les rassemble chaque jour ; l'appli les reprend toute seule au démarrage et au retour après 3 h.</p>${meta?`<p>${meta.cards.toLocaleString('fr-FR')} cartes${GK==='rb'?'':' (dont '+meta.fr.toLocaleString('fr-FR')+' en français)'} · ${meta.sets} extensions${GK==='rb'?'':' et groupes de promos'} · base du ${new Date(meta.date).toLocaleString('fr-FR')}</p>`:'<p class="muted">Pas encore téléchargée.</p>'}<p class="small muted">${np.toLocaleString('fr-FR')} cartes avec un prix${pinfo?' · prix Cardmarket du '+new Date(pinfo.date).toLocaleString('fr-FR'):''}${pinfo?.stats?.approx?' (dont '+pinfo.stats.approx.toLocaleString('fr-FR')+' reliées par déduction, marquées ≈)':''}. Les prix couvrent toutes les langues et tous les états${VARS.length>1?' ; la version brillante a son propre prix':''}.</p><button class="btn main" id="getbase"${baseBusy?' disabled':''}>${baseBusy?'Mise à jour…':'Vérifier les mises à jour'}</button><p class="small muted" id="baseprog">${baseErr?'<span style="color:var(--bad)">'+esc(baseErr)+'</span>':'Votre collection n\'est pas touchée par une mise à jour.'}</p></div>
 <div class="card-set"><h2>Affichage et ajouts</h2><div class="form" style="max-width:560px">${GK==='lor'?`<label class="field">Images des cartes<select id="setimg">${opt('fr','En français quand elles existent',settings.img)}${opt('en','En anglais',settings.img)}</select></label>`:''}<label class="field">Langue des ajouts rapides (+)<select id="setlang">${LANGS.map(l=>opt(l,l,settings.lang)).join('')}</select></label><label class="chk full"><input type="checkbox" id="setzoom"${settings.zoom!==false?' checked':''}> Agrandir une carte au survol de la souris (ordinateur)</label></div></div>
 <div class="card-set"><h2>Sauvegarde et export</h2><p>Sauvegarde complète (collection, souhaits, prix cibles, cartes suivies) en fichier, à réimporter sur un autre appareil : l'import fusionne par entrée.</p><div class="bar"><button class="btn" id="export">Exporter (.json)</button><button class="btn" id="import">Importer…</button><button class="btn" id="exportx">Exporter en Excel (.xlsx)</button></div>
 <div class="bar"><select id="gsheet" aria-label="Feuille à copier">${['Collection','Par extension','Souhaits'].map(x=>opt(x,x,'Collection')).join('')}</select><button class="btn" id="gscopy">Copier pour Google Sheets</button></div><p class="small muted">Le fichier Excel contient trois feuilles : Collection (une ligne par entrée, prix et valeur), Par extension (complétion et valeur), Souhaits. La copie pour Google Sheets se colle dans la case A1.</p></div>
 <div class="card-set"><h2>Stockage</h2><p id="storage" class="small muted">…</p><button class="btn danger" id="wipe"${col.length?'':' disabled'}>Vider la collection ${esc(GM.short)}</button></div>`}
async function fillStorage(){const el=$('#storage');if(!el)return;let t=col.length.toLocaleString('fr-FR')+' entrées de collection.';try{const e=await navigator.storage?.estimate?.();if(e)t+=' Espace utilisé par le site (autres jeux compris) : '+(e.usage/1048576).toFixed(0)+' Mo.'}catch(x){}el.textContent=t}

/* ---------- À venir : extensions annoncées (LorcanaJSON publie les cartes dévoilées avant la sortie) ---------- */
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dateLong=d=>{const [y,m,j]=d.split('-');return (+j)+' '+MOIS[+m-1]+' '+y};
const inDays=d=>{const n=Math.round((Date.parse(d)-Date.parse(ymd()))/864e5);return n<=0?"aujourd'hui":n===1?'demain':'dans '+n+' jours'};
function viewUpcoming(){const t=ymd(),d90=ymd(new Date(Date.now()-90*864e5));const up=sets.filter(upcoming).sort((a,b)=>(a.d||'9').localeCompare(b.d||'9'));
 const rec=sets.filter(s=>!upcoming(s)&&s.ty!=='promo'&&s.d&&s.d<=t&&s.d>=d90&&(setCards.get(s.id)||[]).length);
 return `<div class="head"><h1>À venir</h1><span class="muted">${esc(GM.upTxt)}</span></div>
 ${up.map(s=>{const l=setCards.get(s.id)||[];return `<section class="panel pup"><div class="ysethd"><span class="pvisbig">${setVis(s,true)}</span><div><span class="muted">${esc(SET_GRP[s.ty]||'')}${s.d?' · sortie le '+dateLong(s.d)+' ('+inDays(s.d)+')':' · date de sortie pas encore annoncée'}${s.pre&&s.pre>t?' · avant-première le '+dateLong(s.pre):''}</span><h2 style="font-size:clamp(24px,4vw,34px);margin:2px 0 0">${esc(setName(s))}</h2>${s.nf&&s.nf!==s.n?`<div class="muted">${esc(s.n)}</div>`:''}</div></div>
  <h3 style="margin:14px 0 8px">Cartes dévoilées (${l.length})</h3>${l.length?`<div class="grid">${l.map(c=>tile(c)).join('')}</div>`:'<p class="small muted">Aucune carte dévoilée pour l\'instant.</p>'}</section>`}).join('')||(GK==='lor'?'<div class="empty">Aucune extension annoncée pour le moment.</div>':'<div class="empty">Pas de calendrier des sorties pour ce jeu : les extensions apparaissent ici dès qu’elles arrivent sur le site officiel.</div>')}
 ${rec.length?`<h2 style="margin:22px 0 10px">Sorties récentes (90 jours)</h2><div class="sets">${rec.map(setRow).join('')}</div>`:''}`}

/* ---------- Suivi du cours ---------- */
async function followSet(id,on,v){const c=byId.get(id);if(!c)return;if(on){v=v||defVar(c);follow[id]={v,since:ymd(),p0:priceOf(id,v).v||0}}else delete follow[id];await dput('kv','follow',follow);toast(on?'Cours suivi : '+nameOf(c):'Ne suit plus : '+nameOf(c))}
const followBtn=id=>`<button class="btn sm" data-follow="${esc(id)}" aria-pressed="${!!follow[id]}">${follow[id]?'📈 Cours suivi':'📈 Suivre le cours'}</button>`;
const pctTxt=(a,b)=>{if(!(a>0)||!(b>0))return '<span class="muted">—</span>';const x=(a/b-1)*100;return `<span class="${x>=0?'gain':'loss'}">${x>=0?'+':'−'}${Math.abs(x).toLocaleString('fr-FR',{maximumFractionDigits:1})} %</span>`};
function spark(pts,W=160,H=40){pts=(pts||[]).map(x=>[Date.parse(x[0]),x[1]]).filter(x=>x[1]>0);if(pts.length<2)return `<span class="small muted">${pts.length?'1 relevé':'—'} · la courbe s'allonge chaque jour</span>`;
 const x0=pts[0][0],x1=pts[pts.length-1][0]||x0+1,ys=pts.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys),dy=hi-lo||1;
 const P=pts.map(([x,y])=>[(x-x0)/(x1-x0||1)*(W-4)+2,H-2-(y-lo)/dy*(H-4)]);const up=ys[ys.length-1]>=ys[0];
 return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Évolution : ${eur(ys[0])} → ${eur(ys[ys.length-1])}"><title>${pts.length} jours : ${eur(lo)} à ${eur(hi)}</title><polyline fill="none" stroke="${up?'var(--ok,#3a9a5b)':'var(--bad,#c0392b)'}" stroke-width="2" stroke-linejoin="round" points="${P.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}"/><circle cx="${P[P.length-1][0].toFixed(1)}" cy="${P[P.length-1][1].toFixed(1)}" r="3" fill="${up?'var(--ok,#3a9a5b)':'var(--bad,#c0392b)'}"/></svg>`}
function viewFollow(){const ids=Object.keys(follow).filter(id=>byId.has(id));const q=norm(S.fq.trim());
 const res=q.length>=2?cards.filter(c=>q.split(/\s+/).every(w=>c.k.includes(w))).sort((a,b)=>(setById.get(b.s)?.d||'').localeCompare(setById.get(a.s)?.d||'')).slice(0,12):[];
 const rows=ids.map(id=>{const c=byId.get(id),f=follow[id],a=pAvg(id,f.v);return {c,f,a}}).sort((x,y)=>(y.a.t||0)-(x.a.t||0));
 return `<div class="head"><h1>Suivi du cours</h1><span class="muted">${ids.length} carte(s) suivie(s) · prix Cardmarket (tendance et moyennes des ventes) · <span class="pqstate"></span></span></div>
 <div class="bar"><input type="search" id="fq" placeholder="Ajouter une carte à suivre : nom ou numéro" value="${esc(S.fq)}" autocomplete="off"></div>
 ${res.length?`<div class="fres">${res.map(c=>`<div class="frow"><div class="thumb">${hasImg(c)?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><span class="small muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))} · ${esc(rarFr(c.r))}</span><button class="btn sm${follow[c.id]?'':' main'}" data-fadd="${esc(c.id)}"${follow[c.id]?' disabled':''}>${follow[c.id]?'Suivie':'+ Suivre'}</button></div>`).join('')}</div>`:q.length>=2?'<p class="small muted">Aucune carte trouvée.</p>':''}
 ${ids.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="th"></th><th>Carte</th><th>Version</th><th class="r">Tendance</th><th class="r">Moy. 1 j</th><th class="r">Moy. 7 j</th><th class="r">Moy. 30 j</th><th class="r">vs 30 j</th><th class="r">Depuis le suivi</th><th>Historique</th><th></th></tr></thead><tbody>${rows.map(({c,f,a})=>`<tr><td class="th"><div class="thumb">${hasImg(c)?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy">`:''}</div></td><td><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><div class="small muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))}</div>${ownedCard.get(c.id)?`<div class="small"><span class="pill on">×${ownedCard.get(c.id)} possédée${ownedCard.get(c.id)>1?'s':''}</span></div>`:''}</td><td><select data-fvar="${esc(c.id)}" aria-label="Version suivie">${varsOf(c).map(([k,l])=>opt(k,l,f.v)).join('')}</select></td><td class="r num"><a class="cm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none"><b>${a.t?eur(a.t):'—'}</b> ↗</a></td><td class="r num">${a.a1?eur(a.a1):'—'}</td><td class="r num">${a.a7?eur(a.a7):'—'}</td><td class="r num">${a.a30?eur(a.a30):'—'}</td><td class="r num">${pctTxt(a.t,a.a30)}</td><td class="r num">${pctTxt(a.t,f.p0)}<div class="small muted">depuis le ${fmtDate(f.since)}${f.p0?' · '+eur(f.p0):''}</div></td><td>${hist?spark(histPts(c.id,f.v)):'<span class="small muted">Chargement…</span>'}</td><td><button class="btn sm" data-fdel="${esc(c.id)}">Retirer</button></td></tr>`).join('')}</tbody></table></div><p class="small muted">« vs 30 j » compare la tendance du jour à la moyenne des ventes des 30 derniers jours. L'historique est celui du site (un relevé par jour depuis le lancement du Classeur ${esc(GM.short)}), pas seulement depuis le suivi.</p>`:'<div class="empty">Aucune carte suivie. Cherchez une carte ci-dessus, ou touchez « 📈 Suivre le cours » dans sa fiche.</div>'}`}

/* ---------- Fiche carte ---------- */
let cardCur=null;
// Symboles du texte : ⟳ (épuiser), ◊ (éclat), ¤ (force), ⛉ (volonté), ⬡ (encre) restent tels quels ; les retours à la ligne sont gardés
const lorText=t=>esc(t).replace(/\n/g,' ').replace(/(^|\s)([A-ZÀ-ÖØ-Þ'’!?\- ]{3,}?)(?=\s[A-ZÀ-Ö]?[a-zà-ÿ(0-9⟳{])/g,'$1<b>$2</b>');
function detailHtml(c){const fr=S.txt!=='en'&&c.tx,t=fr?c.tx:c.te||c.tx||'';let h='';
 if(t)h+=`<div class="desc">${GK==='lor'?lorText(t):GK==='rb'?rbText(t):txtHtml(t)}</div>`;if(c.tx&&c.te)h+=`<p class="small" style="margin:4px 0 0"><button type="button" class="linkbtn" id="txtswap">${fr?'Texte anglais':'Texte français'}</button></p>`;
 if(c.fl)h+=`<p class="small muted" style="font-style:italic;margin-top:8px">${esc(c.fl)}</p>`;return h||'<p class="small muted">Pas de texte pour cette carte.</p>'}
function priceTable(c){const p=prices[c.id];if(!p)return `<p class="small muted">${pinfo?'Pas de prix Cardmarket pour cette carte.':'Prix pas encore téléchargés.'}</p><a class="btn sm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none;margin-top:6px">Chercher sur Cardmarket ↗</a>`;
 const rows=varsOf(c).map(([k,l])=>{const x=priceOf(c.id,k),n=ownedVar.get(vk(c.id,k))||0;return `<tr class="${n?'own':''}"><td>${esc(l)}${n?` <b class="pill on">×${n}</b>`:''}</td><td class="r num">${x.v?eur(x.v):'—'}</td><td class="r num small">${x.a30?eur(x.a30):'—'}</td><td class="r num small">${x.lo?eur(x.lo):'—'}</td><td class="lhist" data-hv="${k}">${hist?spark(histPts(c.id,k),110,30):''}</td></tr>`}).join('');
 return `<table class="tbl pvt"><thead><tr><th>Version</th><th class="r">Tendance</th><th class="r">Moy. 30 j</th><th class="r">Plus bas</th><th>Historique</th></tr></thead><tbody>${rows}</tbody></table><p class="small muted" style="margin:6px 0 0">Cardmarket, toutes langues et tous états confondus${pinfo?' · guide du '+new Date(pinfo.date).toLocaleDateString('fr-FR'):''}</p><a class="btn sm" href="${cmLink(c)}" target="_blank" rel="noopener" style="text-decoration:none;margin-top:6px">Voir sur Cardmarket ↗</a>`}
function openCard(id,editId){const c=byId.get(id);if(!c)return;cardCur=id;const d=$('#dlg');const ents=col.filter(e=>e.cardId===c.id);const ed=editId?col.find(e=>e.id===editId):null;const s=setById.get(c.s),rs=c.sc&&setById.get(c.sc);
 const big=imgUrl(c,'high');
 d.innerHTML=`<div class="dlg"><div><div class="pic pk" style="--fc:${frameColor(c)}"><span class="ph">${esc(nameOf(c))}</span>${big?`<img id="bigimg" src="${esc(big)}" alt="${esc(nameOf(c))}" onerror="this.remove()">`:''}</div>${c.i?.[0]&&c.i?.[2]?`<div class="frcap small muted">Image ${imgLang(c)==='fr'?'française':'anglaise'}. <button type="button" class="linkbtn" id="imgswap">${imgLang(c)==='fr'?'Voir en anglais':'Voir en français'}</button></div>`:''}<div class="cmbox"><div class="small muted">Prix Cardmarket</div><div id="ptbl">${priceTable(c)}</div></div></div>
 <div><button class="x" data-close aria-label="Fermer">×</button><h2 style="font-size:clamp(28px,4vw,38px)">${esc(nameOf(c))}</h2>${c.nf?`<div class="muted">${esc(c.n)}</div>`:''}<span class="dtype" style="--fc:${frameColor(c)}">${inkDots(c)} ${esc(typeLine(c))}</span>
 <div class="kv"><span>Extension <button class="linkbtn" data-set="${esc(c.s)}"><b>${esc(setName(s))}</b></button></span>${rs?`<span>Extension de jeu <button class="linkbtn" data-set="${esc(rs.id)}"><b>${esc(setName(rs))}</b></button></span>`:''}<span>N° <b>${esc(numOf(c))}</b></span><span>Rareté <b>${esc(rarFr(c.r))}</b></span>${GM.kv(c).filter(x=>x[1]!=null&&x[1]!=='').map(([k,v])=>`<span>${esc(k)} <b>${esc(v)}</b></span>`).join('')}${s?.d&&GK==='lor'?`<span>Sortie <b>${fmtDate(s.d)}</b></span>`:''}${c.tr||c.trf?`<span>Déclencheur <b>${esc(S.txt!=='en'&&c.trf||c.tr)}</b></span>`:''}${prices[c.id]?.[11]?'<span class="small muted" title="Plusieurs produits Cardmarket pour cette carte : prix relié par déduction (la version de base est la moins chère)">Prix ≈</span>':''}${c.il?`<span>Illustration <b>${esc(c.il)}</b></span>`:''}</div>
 <div id="pdetail">${detailHtml(c)}</div>
 <div class="sec"><h3>Ma collection · ${ownedCard.get(c.id)||0} exemplaire(s)</h3>${wishRow(c.id)}${ents.map(e=>`<div class="ent"><span><b class="num">${e.qty} ×</b> ${esc(varLbl(e))} · ${esc(e.cond)} · ${esc(e.lang)}${e.gr?' · '+esc(e.gr):''}${e.loc?` · <span class="locp">${esc(e.loc)}</span>`:''} ${e.sale?`<span class="pill on">En vente ${e.saleQty||e.qty} × ${eur(e.salePrice)}</span>`:''}${e.note?`<br><span class="small muted">${esc(e.note)}</span>`:''}</span><button class="btn sm" data-edit="${esc(e.id)}">Modifier</button></div>`).join('')||'<p class="muted">Pas encore dans votre collection.</p>'}</div>
 <div class="sec"><h3>${ed?'Modifier l\'entrée':'Ajouter à ma collection'}</h3><form id="entform" class="form">
  <label class="field">Version<select name="var">${varsOf(c).map(([k,l])=>opt(k,l,ed?.var||defVar(c))).join('')}</select></label>
  <label class="field">État<select name="cond">${CONDS.map(([k,l])=>opt(k,l,ed?.cond||'NM')).join('')}</select></label>
  <label class="field">Langue<select name="lang">${LANGS.map(l=>opt(l,l,ed?.lang||settings.lang||'FR')).join('')}</select></label>
  <label class="field">Quantité<input type="number" name="qty" min="1" value="${ed?.qty||1}" required></label>
  <label class="field">Emplacement<input name="loc" list="loclist" value="${esc(ed?ed.loc||'':localStorage.getItem(GK+'-lastloc')||'')}" placeholder="ex. Classeur 2 · p. 4" autocomplete="off"><datalist id="loclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>
  <label class="field">Prix d'achat (€ / unité)<input type="number" name="paid" min="0" step="0.01" value="${ed?.paid??''}" placeholder="ex. 1,20"></label>
  <label class="field">Revendre à (€ / unité)<input type="number" name="sellAt" min="0" step="0.01" value="${ed?.sellAt||''}" placeholder="alerte quand la cote l'atteint"></label>
  <label class="field">Date d'achat<input type="date" name="bought" value="${esc(ed?.bought||'')}"></label>
  <label class="field">Carte gradée<input name="gr" value="${esc(ed?.gr||'')}" placeholder="ex. PSA 10, CGC 9,5" autocomplete="off"></label>
  <label class="chk"><input type="checkbox" name="sale"${ed?.sale?' checked':''}> Mise en vente</label>
  <label class="field">Quantité en vente<input type="number" name="saleQty" min="1" value="${ed?.saleQty||ed?.qty||1}"></label>
  <label class="field">Prix demandé (€ / unité)<input type="number" name="salePrice" min="0" step="0.01" value="${ed?.salePrice??''}" placeholder="ex. 2,50"></label>
  <label class="field full">Notes<textarea name="note" placeholder="Achetée en boutique, échange avec…">${esc(ed?.note||'')}</textarea></label>
  <div class="bar full" style="justify-content:flex-end">${ed?`<button type="button" class="btn danger" data-del="${esc(ed.id)}">Supprimer</button><button type="button" class="btn" data-cancel>Annuler</button>`:''}<button class="btn main">${ed?'Enregistrer':'Ajouter'}</button></div></form></div>
 </div></div>`;
 if(!d.open)d.showModal();d.dataset.card=c.id;
 if(!hist&&prices[c.id])loadHist().then(()=>{if(d.dataset.card!==c.id||!d.open)return;const t=$('#ptbl');if(t)t.innerHTML=priceTable(c)});
 $('#entform').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);
  const e={id:ed?.id||uid(),cardId:c.id,var:String(f.get('var')||defVar(c)),cond:f.get('cond'),lang:f.get('lang'),qty:Math.max(1,+f.get('qty')||1),sale:f.get('sale')==='on',saleQty:Math.max(1,+f.get('saleQty')||1),salePrice:+f.get('salePrice')||0,note:String(f.get('note')||'').trim(),added:ed?.added||new Date().toISOString()};
  const loc=String(f.get('loc')||'').trim(),paid=String(f.get('paid')??'').trim(),gr=String(f.get('gr')||'').trim();if(loc)e.loc=loc;if(paid!=='')e.paid=Math.max(0,+paid.replace(',','.')||0);if(gr)e.gr=gr;
  const sa=+String(f.get('sellAt')??'').replace(',','.')||0,bo=String(f.get('bought')||'');if(sa>0)e.sellAt=sa;if(bo)e.bought=bo;localStorage.setItem(GK+'-lastloc',loc);
  if(e.saleQty>e.qty)e.saleQty=e.qty;await saveEntry(e);toast(ed?'Entrée modifiée':'Ajoutée à la collection');openCard(c.id);render();sellCheck()}}
function cardStep(dir){if(!cardCur)return;const seen=new Set(),list=[];for(const b of document.querySelectorAll('#view [data-open]')){const id=b.dataset.open;if(!seen.has(id)){seen.add(id);list.push(id)}}const i=list.indexOf(cardCur);if(i<0)return;const n=list[i+dir];if(n)openCard(n);else toast(dir>0?'Dernière carte de la page':'Première carte de la page')}

/* ---------- Exports ---------- */
function xData(){const cond=e=>(CONDS.find(x=>x[0]===e.cond)||['',e.cond||''])[1];
 const ents=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c).sort((p,q)=>(setById.get(q.c.s)?.d||'').localeCompare(setById.get(p.c.s)?.d||'')||numSort(p.c.l,q.c.l));
 const C1=[{h:'Extension',w:32},{h:GM.colL,w:16},{h:'Numéro',w:10},{h:'Nom (FR)',w:34},{h:'Nom (EN)',w:34},{h:'Rareté',w:14},{h:'Type',w:30},{h:'Version',w:12},{h:'Langue',w:8},{h:'État',w:14},{h:'Quantité',w:9,t:'n'},{h:'Prix unitaire',w:12,t:'e'},{h:'Valeur',w:12,t:'e'},{h:'Gradée',w:12},{h:'En vente',w:9},{h:'Qté en vente',w:11,t:'n'},{h:'Prix de vente',w:12,t:'e'},{h:'Note',w:30},{h:'Ajoutée le',w:12,t:'d'},{h:'Emplacement',w:20},{h:'Prix d\'achat',w:12,t:'e'},{h:'Plus-value',w:12,t:'e'}];
 const R1=ents.map(({e,c},i)=>{const u=entVal(e),r=i+2,s=setById.get(c.s);return [setName(s),inkFr(c),numOf(c),c.nf||c.n,c.n,rarFr(c.r),typeLine(c),varLbl(e),e.lang||'',cond(e),e.qty,u||'',{f:`K${r}*L${r}`,v:u*e.qty},e.gr||'',e.sale?'Oui':'Non',e.sale?(e.saleQty||e.qty):'',e.sale?e.salePrice||'':'',e.note||'',e.added||'',e.loc||'',e.paid??'',e.paid!=null&&u?{f:`(L${r}-U${r})*K${r}`,v:(u-e.paid)*e.qty}:'']});
 const n1=R1.length+1,F1=['Total','','','','','','','','','',{f:`SUBTOTAL(9,K2:K${n1})`,v:ents.reduce((s,x)=>s+x.e.qty,0)},'',{f:`SUBTOTAL(9,M2:M${n1})`,v:ents.reduce((s,x)=>s+entVal(x.e)*x.e.qty,0)},'','','','','','','','',{f:`SUBTOTAL(9,V2:V${n1})`,v:ents.reduce((s,x)=>s+(x.e.paid!=null&&entVal(x.e)?(entVal(x.e)-x.e.paid)*x.e.qty:0),0)}];
 const bySet=new Map();for(const {e,c} of ents){const x=bySet.get(c.s)||{n:0,v:0,ids:new Set()};x.n+=e.qty;x.v+=entVal(e)*e.qty;x.ids.add(c.id);bySet.set(c.s,x)}
 const C2=[{h:'Extension',w:36},{h:'Groupe',w:22},{h:'Sortie',w:12,t:'d'},{h:'Exemplaires',w:12,t:'n'},{h:'Cartes possédées',w:16,t:'n'},{h:'Cartes de l\'extension',w:20,t:'n'},{h:'Complétion',w:12,t:'p'},{h:'Valeur',w:12,t:'e'}];
 const R2=[...bySet].sort((p,q)=>q[1].v-p[1].v).map(([k,x],i)=>{const s=setById.get(k),t=(setCards.get(k)||[]).length,r=i+2;return [setName(s),SET_GRP[s?.ty]||'',s?.d||'',x.n,x.ids.size,t||'',t?{f:`E${r}/F${r}`,v:x.ids.size/t}:'',x.v]});
 const C3=[{h:'Nom (FR)',w:34},{h:'Nom (EN)',w:34},{h:'Extension',w:30},{h:'Numéro',w:10},{h:'Voulues',w:9,t:'n'},{h:'Possédées',w:10,t:'n'},{h:'Prix le moins cher',w:16,t:'e'},{h:'Prix cible',w:12,t:'e'}];
 const R3=Object.entries(wish).map(([id,n])=>{const c=byId.get(id);if(!c)return null;return [c.nf||c.n,c.n,setName(setById.get(c.s)),numOf(c),n,ownedCard.get(id)||0,cardMin(c)||'',wishp[id]||'']}).filter(Boolean).sort((p,q)=>p[0].localeCompare(q[0],'fr'));
 return {n:ents.length,sheets:[{name:'Collection',cols:C1,rows:R1,foot:R1.length?F1:null},{name:'Par extension',cols:C2,rows:R2},{name:'Souhaits',cols:C3,rows:R3}]}}
const xEmpty=()=>!col.length&&!Object.keys(wish).length;
async function exportXlsx(){if(xEmpty()){toast('Rien à exporter : la collection est vide');return}
 const D=xData(),sst={list:[],idx:new Map()};const sh=D.sheets.map(s=>({name:s.name,xml:xSheet(s.cols,s.rows,s.foot,sst),filter:s.rows.length?xCol(s.cols.length-1)+(s.rows.length+1):''}));
 toast('Préparation du fichier Excel…');const blob=await xBook(sh,sst);saveFile(blob,'collection-'+GM.slug+'-'+ymd()+'.xlsx');toast('Fichier Excel exporté : '+D.n+' ligne(s) de collection')}
function sheetTsv(name){const s=xData().sheets.find(x=>x.name===name);if(!s)return '';const dec=(1.5).toLocaleString().includes(',')?',':'.';
 const val=(v,t)=>{if(v&&typeof v==='object')v=v.v;if(v==null||v==='')return '';if(t==='d'){const ms=Date.parse(v);return ms?new Date(ms).toISOString().slice(0,10):String(v)}
  if((t==='n'||t==='e'||t==='p')&&Number.isFinite(+v)){const x=t==='p'?Math.round(v*1000)/10:t==='e'?Math.round(v*100)/100:+v;return String(x).replace('.',dec)+(t==='p'?'%':'')}return String(v).replace(/[\t\r\n]+/g,' ')};
 return [s.cols.map(c=>c.h).join('\t'),...[...s.rows,...(s.foot?[s.foot]:[])].map(r=>s.cols.map((c,i)=>val(r[i],c.t)).join('\t'))].join('\n')}
async function copySheet(name){if(xEmpty()){toast('Rien à copier : la collection est vide');return}const txt=sheetTsv(name);
 try{await navigator.clipboard.writeText(txt);toast('Feuille « '+name+' » copiée ('+(txt.split('\n').length-1)+' lignes) : collez-la dans la case A1 d\'un tableau Google Sheets')}
 catch(e){saveFile(txt,'collection-'+GM.slug+'-'+name.toLowerCase().replace(/\s+/g,'-')+'-'+ymd()+'.tsv','text/tab-separated-values');toast('Copie refusée : fichier .tsv téléchargé à la place')}}
function exportJson(){saveFile(JSON.stringify({game:GK,v:1,date:new Date().toISOString(),entries:col,wish,wishTarget:wishp,follow},null,1),'collection-'+GM.slug+'-'+ymd()+'.json','application/json');toast('Sauvegarde exportée')}
async function importJson(f){try{const j=JSON.parse(await f.text());if(j.game!==GK){toast('Ce fichier n\'est pas une sauvegarde '+GM.short+'(autre jeu ? onglets tout en haut)');return}
  const list=(j.entries||[]).filter(x=>x&&x.id&&x.cardId&&x.qty>0);const ids=new Map(col.map(x=>[x.id,x]));const take=list.filter(x=>!ids.has(x.id)||(x.up||0)>(ids.get(x.id).up||0));
  for(const x of take){await dput('col',null,x);const i=col.findIndex(y=>y.id===x.id);if(i<0)col.push(x);else col[i]=x}reindex();
  if(j.wish&&typeof j.wish==='object')for(const [k,v] of Object.entries(j.wish))if(+v>0)wish[k]=+v;if(j.wishTarget&&typeof j.wishTarget==='object')for(const [k,v] of Object.entries(j.wishTarget))if(+v>0)wishp[k]=+v;
  if(j.follow&&typeof j.follow==='object')for(const [k,v] of Object.entries(j.follow))if(v&&!follow[k])follow[k]=v;await dput('kv','follow',follow);
  await dput('kv','wish',wish);await dput('kv','wishp',wishp);render();toast(take.length+' entrée(s) importée(s)')}
 catch(e){toast('Fichier illisible')}}

/* ---------- Événements ---------- */
const tabs=$('#tabs');tabs.innerHTML=TABS.map(([k,l,svg])=>`<a href="#${k}" data-v="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${svg}</svg>${l}</a>`).join('');
function setMenu(o){$('.top').classList.toggle('open',o);$('#menubtn').setAttribute('aria-expanded',o)}
$('#menubtn').onclick=()=>setMenu(!$('.top').classList.contains('open'));
document.querySelectorAll('#tabs a').forEach(a=>a.addEventListener('click',()=>{setMenu(false);if(a.dataset.v==='extensions'&&S.view==='extensions'&&S.set){location.hash='extensions'}}));
document.addEventListener('click',e=>{if(!e.target.closest('#tabs,#menubtn'))setMenu(false)});
$('#qbtn').onclick=()=>{setMenu(false);if(S.view!=='recherche')location.hash='recherche';setTimeout(()=>{const q=$('#q');if(q){q.focus();q.select()}},60)};
function curTheme(){return document.documentElement.dataset.theme||'auto'}
function setTheme(t){const r=document.documentElement;if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;try{if(t==='auto')localStorage.removeItem('ygo-theme');else localStorage.setItem('ygo-theme',t)}catch(e){}const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).backgroundColor}
$('#themebtn').onclick=()=>{const dark=curTheme()==='dark'||(curTheme()==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);setTheme(dark?'light':'dark');toast(dark?'Mode clair':'Mode sombre')};
const scrollAt=new Map();
function route(){const h=decodeURIComponent(location.hash.slice(1));const [v,arg]=h.split('=');const prevKey=S.view+'='+(S.set||'');scrollAt.set(prevKey,scrollY);
 S.view=TABS.some(t=>t[0]===v)?v:'extensions';S.set=S.view==='extensions'&&arg&&setById.has(arg)?arg:null;
 if($('#dlg').open)$('#dlg').close();render();const y=scrollAt.get(S.view+'='+(S.set||''));scrollTo(0,S.set&&!y?0:y||0)}
// Retour sur l'appli après 3 h : nouvelle base ou nouveaux prix publiés ?
let lastBack=Date.now();document.addEventListener('visibilitychange',()=>{if(document.hidden||Date.now()-lastBack<3*3600e3)return;lastBack=Date.now();syncData()});
addEventListener('hashchange',route);
let inT=0;
$('#view').addEventListener('input',e=>{const t=e.target,map={setq:'setQ',q:'q',cq:'cq',fq:'fq'};const k=map[t.id];if(!k)return;clearTimeout(inT);inT=setTimeout(()=>{S[k]=t.value;if(k==='q')S.n=60;if(k==='setQ')S.setN=60;if(k==='cq')S.cn=200;const pos=t.selectionStart;render();const n=$('#'+t.id);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}},220)});
$('#view').addEventListener('change',async e=>{const t=e.target;
 if(t.closest('#pscan')){psChange(t);return}
 if(S.view==='achats'&&await acChange(t))return;
 const sel={setf:'setF',setsort:'setSort',ink:'ink',type:'type',cost:'cost',rar:'rar',sset:'sset',sort:'sort',cc:'cc',clang:'clang',cvar:'cvar',csort:'csort',cloc:'cloc',wsort:'wsort'}[t.id];if(sel){S[sel]=t.value;if(sel==='setF')S.setN=60;else S.n=60;S.cn=200;render();return}
 if(t.id==='owned'){S.owned=t.checked;S.n=60;render();return}
 if(t.id==='csale'){S.csale=t.checked;render();return}
 if(t.id==='setimg'){settings.img=t.value;await dput('kv','settings',settings);showMemo.clear();toast('Images : '+(t.value==='fr'?'en français quand elles existent':'en anglais'));return}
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
$('#view').addEventListener('click',async e=>{const t=e.target;
 if(t.closest('#pscan')&&!t.closest('[data-open]')&&await psClick(t))return;
 if(S.view==='achats'&&!t.closest('[data-open]')&&await acClick(t))return;
 const o=t.closest('[data-open]');if(o){openCard(o.dataset.open);return}
 const fa=t.closest('[data-fadd]');if(fa){await followSet(fa.dataset.fadd,true);render();return}
 const fd=t.closest('[data-fdel]');if(fd){const id=fd.dataset.fdel,old=follow[id];await followSet(id,false);render();toastUndo('Ne suit plus cette carte',async()=>{follow[id]=old;await dput('kv','follow',follow);render()});return}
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
 const tg=t.closest('[data-togame]');if(tg){document.querySelector('.games [data-game='+tg.dataset.togame+']')?.click();return}
 const id=t.closest('button')?.id;
 const act={getbase:()=>{t.closest('button').disabled=true;syncData(true)},back:()=>{if(history.length>1&&/^#extensions=/.test(location.hash))history.back();else location.hash='extensions'},setmore:()=>{S.setN+=60;render()},more:()=>{S.n+=60;render()},cmore:()=>{S.cn+=500;render()},
  cselallb:()=>{for(const {e:x} of colRows())S.csel.add(x.id);render()},
  wcopy:async()=>{const txt=Object.entries(wish).map(([k,n])=>{const c=byId.get(k);if(!c)return '';const need=Math.max(0,n-(ownedCard.get(k)||0));return need?need+'x '+c.n+' ('+(setById.get(c.s)?.n||'')+')':''}).filter(Boolean).join('\n');if(!txt){toast('Rien à acheter : vous avez déjà tout');return}try{await navigator.clipboard.writeText(txt);toast('Liste copiée : collez-la dans une liste de souhaits Cardmarket')}catch(x){saveFile(txt,'souhaits-'+GM.slug+'.txt','text/plain')}},
  export:exportJson,import:()=>$('#importFile').click(),exportx:exportXlsx,gscopy:()=>copySheet($('#gsheet')?.value||'Collection'),
  wipe:async()=>{if(!await ask('Vider la collection '+GM.short+' ?',col.length+' entrées seront supprimées de cet appareil. Exportez d\'abord une sauvegarde si besoin.','Vider',true))return;await dclear('col');col=[];reindex();render();toast('Collection vidée')}}[id];
 if(act){await act();return}});
$('#view').addEventListener('toggle',e=>{if(e.target.id==='cstats'&&e.target.open)fillStats()},true);
$('#importFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await importJson(f)};
$('#dlg').addEventListener('click',async e=>{const d=$('#dlg'),id=d.dataset.card;if(e.target===d||e.target.closest('[data-close]')){d.close();return}
 if(e.target.closest('#imgswap')){const c=byId.get(id),img=$('#bigimg');if(!c||!img)return;const now=img.src.includes('/fr/')?'en':'fr';img.src=imgUrl(c,'high',now);e.target.closest('#imgswap').textContent=now==='fr'?'Voir en anglais':'Voir en français';e.target.closest('.frcap').firstChild.textContent='Image '+(now==='fr'?'française':'anglaise')+'. ';return}
 if(e.target.closest('#txtswap')){S.txt=S.txt==='en'?'fr':'en';const c=byId.get(id),x=$('#pdetail');if(c&&x)x.innerHTML=detailHtml(c);return}
 const fo=e.target.closest('[data-follow]');if(fo){await followSet(id,!follow[id]);const el=$('#wishrow');if(el)el.outerHTML=wishRow(id);if(S.view==='suivi')render();return}
 const w=e.target.closest('[data-wish],[data-wishq]');if(w){await wishSet(id,w.dataset.wish!==undefined?(wish[id]?0:1):(wish[id]||0)+(+w.dataset.wishq));const el=$('#wishrow');if(el)el.outerHTML=wishRow(id);if(S.view==='souhaits')render();return}
 const st=e.target.closest('[data-set]');if(st){d.close();location.hash='extensions='+encodeURIComponent(st.dataset.set);return}
 const ed=e.target.closest('[data-edit]');if(ed){openCard(id,ed.dataset.edit);return}
 if(e.target.closest('[data-cancel]')){openCard(id);return}
 const del=e.target.closest('[data-del]');if(del){await removeEntries([del.dataset.del]);openCard(id);return}});
$('#dlg').addEventListener('change',async e=>{if(e.target.id==='wishp'){const id=$('#dlg').dataset.card,v=+String(e.target.value).replace(',','.');if(v>0)wishp[id]=v;else delete wishp[id];await dput('kv','wishp',wishp);const el=$('#wishrow');if(el)el.outerHTML=wishRow(id)}});
$('#dlg').addEventListener('close',()=>{cardCur=null});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.top').classList.contains('open')){setMenu(false);$('#menubtn').focus();return}
 if(!$('#dlg').open||/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))return;if(e.key==='ArrowRight')cardStep(1);else if(e.key==='ArrowLeft')cardStep(-1)});
{let x0=null,y0=0;$('#dlg').addEventListener('touchstart',e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY},{passive:true});$('#dlg').addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>=70&&Math.abs(dx)>Math.abs(dy)*1.5&&!e.target.closest('input,select,textarea,.scroll'))cardStep(dx<0?1:-1)},{passive:true})}

/* ---------- Démarrage ---------- */
(async()=>{try{idb=await openDB();
  const [cs,ss,m,c,st,w,wp,pr,fo,sk]=await Promise.all([dget('kv','cards'),dget('kv','sets'),dget('kv','meta'),dall('col'),dget('kv','settings'),dget('kv','wish'),dget('kv','wishp'),dget('kv','prices'),dget('kv','follow'),dget('kv','sellseen').catch(()=>null)]);sellSeen=sk||{};follow=fo||{};
  if(st)settings={...settings,...st};wish=w||{};wishp=wp||{};prices=pr?.map||{};pinfo=pr?.info||null;col=c||[];meta=m||null;if(cs&&ss)setBase(cs,ss);reindex();route();
  if(cards.length)setTimeout(sellCheck,1200);
  // premier lancement : base et prix repris tout seuls ; ensuite, vérification à chaque ouverture (latest.json, quelques octets)
  if(navigator.onLine!==false)syncData()}
 catch(e){console.error(e);$('#view').innerHTML='<div class="empty">Le classeur ne peut pas s\'ouvrir : '+esc(e.message)+'</div>'}
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})})();
