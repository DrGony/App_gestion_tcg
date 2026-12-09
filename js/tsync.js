/* Pokémon, Lorcana, One Piece, Riftbound, Digimon : compte et synchronisation (v69, demande du 09/12/2026 : « je veux la synchro de tous les classeurs »).
   Même projet Firebase et même connexion Google que Yu-Gi-Oh! (js/compte.js, config dans js/fbconfig.js) ; les données de chaque jeu sont rangées à part :
     users/{uid}/<jeu>_col/{id entrée}   une entrée de collection par document (id, up = heure de l'appareil en ms, ts = heure du serveur)
     users/{uid}/<jeu>_kv/{clé}          une clé du classeur par document : {id, v (JSON en texte), up, ts}
   Les règles de firestore.rules (users/{compte}/{document=**}) couvrent déjà ces chemins.
   Principe repris de compte.js : l'appareil reste la référence (IndexedDB), ses changements partent par une file d'attente (kv.syncq) qui survit hors
   ligne, le plus récent gagne, une suppression est un document {id, del:true}, et on ne relit que ce qui a changé (ts > settings.syncTs).
   Les écritures sont repérées par des crochets dans dput / ddel / dclear (pkm.js et tcg.js) : aucun appel existant n'a eu à changer.
   Clés synchronisées (TSY_KV) : souhaits, prix cibles, cartes suivies, collections perso (Pokémon), decks, produits scellés.
   Pas synchronisés : prix, historiques de prix locaux, réglages d'affichage (propres à l'appareil). */
const TSY_KV=['wish','wishp','follow','perso','tdecks','sealed'];
const TSY={fb:null,user:null,state:'out',err:'',q:{},unsub:[],last:0,busy:false,tq:0,tf:0,started:false};
const tsyId=id=>String(id).replace(/\//g,'_');
const tsyUp=x=>(x&&(x.up||Date.parse(x.added||x.bought||'')))||0;
const tsyMs=t=>t&&t.toMillis?t.toMillis():0;
const tsyCol=k=>TP_G+'_'+k;
const tsyOn=()=>typeof FIREBASE!=='undefined'&&!!FIREBASE;
const tsyHas=k=>k!=='perso'||typeof perso!=='undefined';
const tsyEmpty=v=>v==null||(Array.isArray(v)?!v.length:typeof v==='object'?!Object.keys(v).length:false);
const tsyParse=s=>{try{return JSON.parse(s)}catch(e){return null}};
const tsyRaw=(k,v)=>op('kv','readwrite',o=>o.put(v,k));
const tsySaveSettings=()=>tsyRaw('settings',settings);

/* ---------- Crochets appelés par dput / ddel / dclear ---------- */
function tsyHook(s,k,v){if(!tsyOn()||!settings.owner)return;if(s==='kv'&&k==='settings'){prefPush();return}
 if(s==='col'&&v&&v.id!=null){const n=Date.now();if(!v.up||n-v.up>2000)v.up=n;tsyQ('col',v.id,v,v.up)}
 else if(s==='kv'&&TSY_KV.includes(k)&&tsyHas(k)){const n=Date.now();(settings.kvUp||(settings.kvUp={}))[k]=n;tsyQ('kv',k,JSON.stringify(v==null?null:v),n);tsySaveSettings().catch(()=>{})}}
function tsyDel(s,k){if(s==='col'&&tsyOn()&&settings.owner)tsyQ('col',k,null,Date.now())}
function tsyClear(s){if(s!=='col'||!tsyOn()||!settings.owner)return;const n=Date.now();for(const e of col)tsyQ('col',e.id,null,n)}
// File d'attente : seulement si un compte est lié à cet appareil (connecté maintenant ou à la prochaine ouverture)
function tsyQ(k,id,v,up){TSY.q[k+'/'+tsyId(id)]={k,id,up,v};
 clearTimeout(TSY.tq);TSY.tq=setTimeout(()=>tsyRaw('syncq',TSY.q).catch(()=>{}),120);clearTimeout(TSY.tf);TSY.tf=setTimeout(tsyFlush,400)}

/* ---------- Firebase ---------- */
async function tsyLoad(){if(TSY.fb)return TSY.fb;
 const [a,u,f]=await Promise.all(['app','auth','firestore'].map(n=>import(FB+'firebase-'+n+'.js')));
 const app=a.initializeApp(FIREBASE);TSY.fb={u,f,auth:u.getAuth(app),db:f.getFirestore(app)};return TSY.fb}
const TSY_ERRS={'auth/unauthorized-domain':'Cette adresse n\'est pas autorisée dans Firebase (Authentication > Settings > Authorized domains).','permission-denied':'Accès refusé par la base de données (règles Firestore).','auth/network-request-failed':'Pas de connexion internet.','unavailable':'Pas de connexion internet.'};
function tsyErr(e){console.warn('Synchronisation',e);const c=e&&e.code||'';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;
 TSY.state='err';TSY.err=TSY_ERRS[c]||TSY_ERRS[c.replace(/^firestore\//,'')]||'Erreur de synchronisation'+(c?' ('+c+')':'')+'.';toast(TSY.err);tsyUI()}
async function tsyStart(){if(!tsyOn()||TSY.started)return;TSY.q=(await dget('kv','syncq'))||{};
 try{const {u,auth}=await tsyLoad();TSY.started=true;
  u.getRedirectResult(auth).catch(tsyErr);
  u.onAuthStateChanged(auth,us=>{TSY.user=us;if(us)tsyUser(us).catch(tsyErr);else{tsyStop();TSY.state='out';tsyUI()}})}
 catch(e){console.warn(e);TSY.state='err';TSY.err='Compte indisponible hors ligne : vos changements partiront au retour de la connexion.';tsyUI();addEventListener('online',tsyStart,{once:true})}}
function tsyStop(){TSY.unsub.forEach(f=>f());TSY.unsub=[]}
async function tsySignIn(){try{const {u,auth}=await tsyLoad();const p=new u.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
 try{await u.signInWithPopup(auth,p)}catch(e){if(/popup-blocked|operation-not-supported/.test(e.code||''))await u.signInWithRedirect(auth,p);else throw e}}catch(e){tsyErr(e)}}
async function tsySignOut(){if(Object.keys(TSY.q).length&&navigator.onLine)await Promise.race([tsyFlush(),new Promise(r=>setTimeout(r,8000))]);const left=Object.keys(TSY.q).length;
 if(!await ask('Se déconnecter ?',(left?left+' modification(s) pas encore envoyée(s) seront perdues. ':'')+'Votre collection '+GM_NAME()+' reste sur votre compte ; elle sera retirée de cet appareil et reviendra à la prochaine connexion. Les autres classeurs ne sont pas touchés.','Se déconnecter',!!left))return;
 tsyStop();await TSY.fb.u.signOut(TSY.fb.auth);await tsyWipe();render();toast('Déconnecté')}
const GM_NAME=()=>(typeof GM!=='undefined'&&GM.name)||(TP_GAMES.find(g=>g[0]===TP_G)||[0,TP_G])[1];
// Vide la collection et les clés synchronisées de CE classeur sur l'appareil (elles restent sur le compte)
async function tsyWipe(){await op('col','readwrite',o=>o.clear());col=[];wish={};wishp={};follow={};if(typeof perso!=='undefined')perso=[];if(TPD.list)TPD.list=[];if(TS.mine)TS.mine=[];reindex();
 await Promise.all(TSY_KV.map(k=>tsyRaw(k,['wish','wishp','follow'].includes(k)?{}:[])));TSY.q={};await tsyRaw('syncq',TSY.q);
 settings.owner=null;fbAcc(false);settings.syncTs=0;settings.kvUp={};await tsySaveSettings()}

/* ---------- Valeurs locales des clés ---------- */
async function tsyLocal(k){return k==='wish'?wish:k==='wishp'?wishp:k==='follow'?follow:k==='perso'?perso:k==='tdecks'?(TPD.list||await dget('kv','tdecks')||[]):(TS.mine||await dget('kv','sealed')||[])}
// Remplace la valeur d'une clé (base de l'appareil, puis mémoire si elle est déjà chargée) sans passer par les crochets
async function tsyApplyKv(k,val,up){await tsyRaw(k,val);
 if(k==='wish')wish=val||{};else if(k==='wishp')wishp=val||{};else if(k==='follow')follow=val||{};else if(k==='perso'&&typeof perso!=='undefined')perso=Array.isArray(val)?val:[];
 else if(k==='tdecks'&&TPD.list)TPD.list=Array.isArray(val)?val:[];else if(k==='sealed'&&TS.mine)TS.mine=Array.isArray(val)?val:[];
 (settings.kvUp||(settings.kvUp={}))[k]=up}
// Premier passage : réunit les deux versions (objets : l'appareil l'emporte ; listes : par id, la plus récente l'emporte)
function tsyUnion(r,l){if(Array.isArray(r)&&Array.isArray(l)){const m=new Map(r.map(x=>[x&&x.id,x]));for(const x of l){const o=m.get(x&&x.id);if(!x||!o||(x.up||0)>=(o.up||0))m.set(x&&x.id,x)}return [...m.values()]}return {...r,...l}}

/* ---------- Ouverture de session ---------- */
async function tsyUser(us){tsyStop();const mine=settings.owner===us.uid;
 if(!mine&&settings.owner){
  if(col.length&&!await ask('Changer de compte ?','Cet appareil contient la collection '+GM_NAME()+' d\'un autre compte. Elle sera remplacée par celle de '+(us.email||'ce compte')+' (elle reste enregistrée sur l\'autre compte).','Remplacer')){await TSY.fb.u.signOut(TSY.fb.auth);return}
  await tsyWipe()}
 TSY.state='load';tsyUI();const {f,db}=TSY.fb,base=['users',us.uid];let ts=mine?settings.syncTs||0:0;
 fbAcc(true);
 if(!ts){settings.owner=us.uid;let n=0;
  const kvP=f.getDocs(f.collection(db,...base,tsyCol('kv'))),snap=await f.getDocs(f.collection(db,...base,tsyCol('col'))),remote=new Map();
  snap.forEach(d=>{const v=d.data();remote.set(String(v.id),v);ts=Math.max(ts,tsyMs(v.ts))});
  n+=await tsyMergeCol([...remote.values()]);
  for(const x of col){const r=remote.get(String(x.id));if(!r||tsyUp(x)>(r.up||0))tsyQ('col',x.id,x,tsyUp(x)||Date.now())}
  const ks=await kvP,rk=new Map();
  ks.forEach(d=>{const v=d.data();rk.set(v.id,v);ts=Math.max(ts,tsyMs(v.ts))});
  for(const k of TSY_KV){if(!tsyHas(k))continue;const r=rk.get(k),rv=r?tsyParse(r.v):null,lv=await tsyLocal(k),now=Date.now();
   if(tsyEmpty(rv)){if(!tsyEmpty(lv)){(settings.kvUp||(settings.kvUp={}))[k]=now;tsyQ('kv',k,JSON.stringify(lv),now)}}
   else if(tsyEmpty(lv)){await tsyApplyKv(k,rv,r.up||0);n++}
   else{const m=tsyUnion(rv,lv);await tsyApplyKv(k,m,now);tsyQ('kv',k,JSON.stringify(m),now);n++}}
  settings.syncTs=ts;await tsySaveSettings();if(n)tsyRefresh()}
 TSY.state='ok';TSY.last=Date.now();tsyUI();tsyListen();tsyFlush()}
function tsyListen(){const {f,db}=TSY.fb,u=TSY.user.uid,since=f.Timestamp.fromMillis(settings.syncTs||0);
 const watch=(k,fn)=>TSY.unsub.push(f.onSnapshot(f.query(f.collection(db,'users',u,tsyCol(k)),f.where('ts','>',since)),async snap=>{
  const list=[];let ts=settings.syncTs||0;
  for(const ch of snap.docChanges()){const d=ch.doc;if(ch.type==='removed'||d.metadata.hasPendingWrites)continue;const v=d.data();list.push(v);ts=Math.max(ts,tsyMs(v.ts))}
  if(!list.length)return;const n=await fn(list);if(ts>(settings.syncTs||0)){settings.syncTs=ts;await tsySaveSettings()}
  TSY.last=Date.now();if(TSY.state!=='err')TSY.state='ok';if(n)tsyRefresh();tsyUI()},tsyErr));
TSY.unsub.push(...['prefs_'+TP_G,'prefs_theme'].map(id=>f.onSnapshot(f.doc(db,'users',u,'data',id),d=>{if(prefRecv(id,d,TSY.q))tsyRefresh()},tsyErr)));
 watch('col',tsyMergeCol);watch('kv',async list=>{let n=0;for(const v of list)n+=await tsyMergeKv(v);return n})}
// Applique des entrées reçues du compte (sauf si l'appareil a une version plus récente) ; renvoie le nombre de changements
async function tsyMergeCol(list){const loc=new Map(col.map(x=>[String(x.id),x])),puts=[],dels=[];
 for(const v of list){const id=String(v.id),qk='col/'+tsyId(id),pend=TSY.q[qk],up=v.up||0;
  if(pend&&pend.up>=up)continue;if(pend)delete TSY.q[qk];
  const x=loc.get(id);if(x&&tsyUp(x)>=up)continue;
  if(v.del){if(x){dels.push(x.id);loc.delete(id)}}else{const {ts,del,...e}=v;puts.push(e);loc.set(id,e)}}
 if(!puts.length&&!dels.length)return 0;
 await op('col','readwrite',o=>{dels.forEach(id=>o.delete(id));puts.forEach(e=>o.put(e))});col=[...loc.values()];reindex();return puts.length+dels.length}
async function tsyMergeKv(v){const k=v.id;if(!TSY_KV.includes(k)||!tsyHas(k))return 0;const pend=TSY.q['kv/'+k],up=v.up||0;
 if(pend&&pend.up>=up)return 0;if(pend)delete TSY.q['kv/'+k];
 if(((settings.kvUp||{})[k]||0)>=up)return 0;
 await tsyApplyKv(k,tsyParse(v.v),up);return 1}
async function tsyFlush(){clearTimeout(TSY.tf);if(!TSY.user||!TSY.fb||TSY.busy||!settings.owner)return;const keys=Object.keys(TSY.q);if(!keys.length){tsyUI();return}
 TSY.busy=true;tsyUI();const {f,db}=TSY.fb,u=TSY.user.uid;
 try{const jobs=[];for(let i=0;i<keys.length;i+=400){const part=keys.slice(i,i+400).map(qk=>[qk,TSY.q[qk]]).filter(x=>x[1]),b=f.writeBatch(db);
   for(const [,it] of part){const ref=it.k==='data'?f.doc(db,'users',u,'data',tsyId(it.id)):f.doc(db,'users',u,tsyCol(it.k),tsyId(it.id));
    if(it.k==='kv')b.set(ref,{id:it.id,v:it.v,up:it.up,ts:f.serverTimestamp()});
    else b.set(ref,{...(it.v?JSON.parse(JSON.stringify(it.v)):{id:it.id,del:true}),up:it.v?tsyUp(it.v):it.up,ts:f.serverTimestamp()})}
   jobs.push(b.commit().then(()=>{for(const [qk,it] of part)if(TSY.q[qk]===it)delete TSY.q[qk]}))}await Promise.all(jobs);
  await tsyRaw('syncq',TSY.q);TSY.last=Date.now();TSY.state='ok'}
 catch(e){tsyErr(e)}finally{TSY.busy=false}
 tsyUI();if(Object.keys(TSY.q).length&&TSY.state==='ok')TSY.tf=setTimeout(tsyFlush,1500)}
addEventListener('online',()=>{tsyFlush();tsyUI()});addEventListener('offline',()=>tsyUI());
// Nouveau rendu après des changements venus d'un autre appareil, sauf pendant une saisie ou une fiche ouverte
function tsyRefresh(){if($('#dlg').open)return;softRender()}

/* ---------- Affichage : carte Compte des Réglages et pastille de l'en-tête ---------- */
function tsyCard(){if(!tsyOn())return'';const u=TSY.user,n=Object.keys(TSY.q).length;
 const st=TSY.state==='err'?`<span style="color:var(--bad)">${esc(TSY.err)}</span>`:TSY.state==='load'?'Synchronisation en cours…':n&&!navigator.onLine?`${n} modification${n>1?'s':''} en attente : envoi au retour de la connexion`:TSY.busy?'Synchronisation en cours…':n?`${n} modification${n>1?'s':''} en attente d'envoi…`:'À jour'+(TSY.last?' · '+new Date(TSY.last).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'');
 return `<div class="card-set" id="tsybox"><h2>Compte</h2>${u?`<p>Connecté : <b>${esc(u.displayName||u.email||'')}</b>${u.displayName&&u.email?' <span class="muted">· '+esc(u.email)+'</span>':''}</p><p class="small">${st}</p><p class="small muted">Votre collection ${esc(GM_NAME())}, vos souhaits, cartes suivies, decks et produits scellés sont enregistrés sur votre compte. Connectez-vous avec le même compte Google sur le téléphone et l'ordinateur : ils restent à jour tout seuls, même après un passage hors ligne. Chaque classeur se synchronise quand vous l'ouvrez.</p><div class="bar"><button class="btn" id="tsylogout">Se déconnecter</button></div>`
 :`<p>Connectez-vous pour retrouver votre collection ${esc(GM_NAME())} sur tous vos appareils (ordinateur, téléphone), sans export.${col.length?' Les cartes déjà présentes sur cet appareil seront ajoutées à votre compte.':''}</p>${TSY.state==='err'?`<p class="small" style="color:var(--bad)">${esc(TSY.err)}</p>`:''}<div class="bar"><button class="btn main" id="tsylogin">Se connecter avec Google</button></div>`}</div>`}
function tsyUI(){const b=$('#tsybox');if(b)b.outerHTML=tsyCard();tsyPill()}
// Pastille de l'en-tête : hors ligne, synchronisation en cours ou faite (compte lié seulement). Toucher = Réglages
function tsyPill(){const p=$('#netpill');if(!p)return;const acc=!!(tsyOn()&&TSY.user&&settings.owner),n=acc?Object.keys(TSY.q).length:0;let t='',c='',tip='';
 if(!navigator.onLine){t='Hors ligne';c='off';tip='Pas de connexion : l\'appli marche avec les données de l\'appareil'+(n?' · '+n+' modification'+(n>1?'s':'')+' à envoyer au retour du réseau':'')}
 else if(acc){if(TSY.state==='err'){t='Synchro';c='err';tip='Erreur de synchronisation : voir Réglages'}else if(TSY.busy||TSY.state==='load'||n){t='Synchro…';c='run';tip='Envoi des modifications en cours'}else{t='Synchronisé';c='ok';tip='Collection à jour sur votre compte'+(TSY.last?' · '+new Date(TSY.last).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'')}}
 p.hidden=!t;p.className='netpill '+c;p.title=tip;p.setAttribute('aria-label',tip||'');p.innerHTML=t?'<i aria-hidden="true"></i>'+esc(t):''}
document.addEventListener('click',e=>{const b=e.target.closest('#tsylogin,#tsylogout');if(!b)return;e.preventDefault();if(b.id==='tsylogin')tsySignIn();else tsySignOut().catch(tsyErr)},true);
{const np=document.getElementById('netpill');if(np)np.onclick=()=>{location.hash='reglages'}}
