/* Classeur YGO : compte, synchronisation Firebase, thème (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Compte et synchronisation (Firebase) ---------- */
// Chaque compte a ses données dans Firestore : users/{compte}/col/{id}, users/{compte}/decks/{id}, users/{compte}/data/prix.
// L'appareil garde sa copie (IndexedDB) ; ses changements partent par une file d'attente (kv 'syncq') qui survit hors ligne.
// Conflit : la modification la plus récente gagne (champ up, en ms). Suppression = document {id, del:true}.
// À l'ouverture, on ne relit que les documents changés depuis le dernier passage (champ ts, heure du serveur).
// La configuration Firebase (const FIREBASE, const FB) est dans js/fbconfig.js, chargé avant ce fichier (v69).
const SY={fb:null,user:null,state:'out',err:'',q:{},unsub:[],last:0,busy:false,tq:0,tf:0,started:false};
const upOf=x=>x.up||Date.parse(x.added||x.updated||'')||0;
const fid=id=>String(id).replace(/\//g,'_');
const tsMs=t=>t&&t.toMillis?t.toMillis():0;
const deckSent=new Map(); // id du deck → contenu au dernier enregistrement, pour n'envoyer que les decks modifiés
const deckJ=d=>JSON.stringify(d,(k,v)=>k==='up'?undefined:v);
function deckBase(){deckSent.clear();for(const d of decks)deckSent.set(String(d.id),deckJ(d))}
async function fbLoad(){if(SY.fb)return SY.fb;
 const [a,u,f]=await Promise.all(['app','auth','firestore'].map(n=>import(FB+'firebase-'+n+'.js')));
 const app=a.initializeApp(FIREBASE);SY.fb={u,f,auth:u.getAuth(app),db:f.getFirestore(app)};return SY.fb}
const ERRS={'auth/unauthorized-domain':'Cette adresse n\'est pas autorisée dans Firebase (Authentication > Settings > Authorized domains).','permission-denied':'Accès refusé par la base de données (règles Firestore).','auth/network-request-failed':'Pas de connexion internet.','unavailable':'Pas de connexion internet.'};
function syncErr(e){console.warn('Synchronisation',e);const c=e&&e.code||'';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;SY.state='err';SY.err=ERRS[c]||ERRS[c.replace(/^firestore\//,'')]||'Erreur de synchronisation'+(c?' ('+c+')':'')+'.';toast(SY.err);syncUI()}
async function syncStart(){if(!FIREBASE||SY.started)return;SY.q=(await dget('kv','syncq'))||{};
 try{const {u,auth}=await fbLoad();SY.started=true;
  u.getRedirectResult(auth).catch(syncErr);
  u.onAuthStateChanged(auth,us=>{SY.user=us;if(us)syncUser(us).catch(syncErr);else{syncStop();SY.state='out';syncUI()}})}
 catch(e){console.warn(e);SY.state='err';SY.err='Compte indisponible hors ligne : vos changements partiront au retour de la connexion.';syncUI();addEventListener('online',syncStart,{once:true})}}
function syncStop(){SY.unsub.forEach(f=>f());SY.unsub=[]}
async function signIn(){try{const {u,auth}=await fbLoad();const p=new u.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
 try{await u.signInWithPopup(auth,p)}catch(e){if(/popup-blocked|operation-not-supported/.test(e.code||''))await u.signInWithRedirect(auth,p);else throw e}}catch(e){syncErr(e)}}
async function signOutAcc(){if(Object.keys(SY.q).length&&navigator.onLine)await Promise.race([syncFlush(),sleep(8000)]);const left=Object.keys(SY.q).length;
 if(!await ask('Se déconnecter ?',(left?left+' modification(s) pas encore envoyée(s) seront perdues. ':'')+'Votre collection reste sur votre compte ; elle sera retirée de cet appareil et reviendra à la prochaine connexion.','Se déconnecter',!!left))return;
 syncStop();await SY.fb.u.signOut(SY.fb.auth);await localWipe();S.deck=null;render();toast('Déconnecté')}
async function localWipe(){await dclear('col');col=[];decks=[];cml={};cmv={};wish={};fav={};wishp={};drafts=[];tourneys=[];SY.q={};deckBase();reindex();colHistMemo=null;
 await Promise.all([dput('kv','decks',decks),dput('kv','cml',cml),dput('kv','cmv',cmv),dput('kv','wish',wish),dput('kv','fav',fav),dput('kv','wishp',wishp),dput('kv','drafts',drafts),dput('kv','tourneys',tourneys),dput('kv','sealed',[]),dput('kv','syncq',SY.q)]);if(typeof TS!=='undefined'&&TS.mine)TS.mine=[];
 settings.owner=null;fbAcc(false);settings.syncTs=0;settings.pricesUp=0;await dput('kv','settings',settings)}
// Ouverture de session : premier passage sur cet appareil = tout lire et fusionner ; ensuite, seulement les changements
async function syncUser(us){syncStop();const mine=settings.owner===us.uid;
 if(!mine&&settings.owner&&(col.length||decks.length)){
  if(!await ask('Changer de compte ?','Cet appareil contient la collection d\'un autre compte. Elle sera remplacée par celle de '+(us.email||'ce compte')+' (elle reste enregistrée sur l\'autre compte).','Remplacer')){await SY.fb.u.signOut(SY.fb.auth);return}
  await localWipe()}
 SY.state='load';syncUI();const {f,db}=SY.fb;const base=['users',us.uid];let ts=mine?settings.syncTs||0:0;
 fbAcc(true);
 if(!ts){settings.owner=us.uid;let n=0;
  for(const k of ['col','decks']){const snap=await f.getDocs(f.collection(db,...base,k));const remote=new Map();
   snap.forEach(d=>{const v=d.data();remote.set(String(v.id),v);ts=Math.max(ts,tsMs(v.ts))});
   n+=await mergeRemote(k,[...remote.values()]);
   for(const x of k==='col'?col:decks){const r=remote.get(String(x.id));if(!r||upOf(x)>(r.up||0)){if(k==='decks'&&!x.up)x.up=upOf(x)||Date.now();syncQ(k,x.id,x)}}}
  const p=await f.getDoc(f.doc(db,...base,'data','prix'));const r=p.exists()?p.data():null;
  if(Object.keys(cml).length||Object.keys(cmv).length){if(r){cml={...(r.cml||{}),...cml};cmv={...(r.cmv||{}),...cmv}}await syncPrix()}else if(r)n+=await applyPrix(r);
  settings.syncTs=ts;await dput('kv','settings',settings);if(n)syncRefresh()}
 SY.state='ok';SY.last=Date.now();syncUI();syncListen();syncFlush();if(!cards.length)syncRefresh()}
function syncListen(){const {f,db}=SY.fb;const u=SY.user.uid;const since=f.Timestamp.fromMillis(settings.syncTs||0);
 for(const k of ['col','decks'])SY.unsub.push(f.onSnapshot(f.query(f.collection(db,'users',u,k),f.where('ts','>',since)),async snap=>{
  const list=[];let ts=settings.syncTs||0;
  for(const ch of snap.docChanges()){const d=ch.doc;if(ch.type==='removed'||d.metadata.hasPendingWrites)continue;const v=d.data();list.push(v);ts=Math.max(ts,tsMs(v.ts))}
  if(!list.length)return;const n=await mergeRemote(k,list);if(ts>(settings.syncTs||0)){settings.syncTs=ts;await dput('kv','settings',settings)}
  SY.last=Date.now();if(SY.state!=='err')SY.state='ok';if(n)syncRefresh();syncUI()},syncErr));
for(const id of ['prefs_ygo','prefs_theme'])SY.unsub.push(f.onSnapshot(f.doc(db,'users',u,'data',id),d=>{if(prefRecv(id,d,SY.q))syncRefresh()},syncErr));
 SY.unsub.push(f.onSnapshot(f.doc(db,'users',u,'data','prix'),async d=>{if(d.exists()&&!d.metadata.hasPendingWrites&&await applyPrix(d.data()))syncRefresh()},syncErr))}
// Applique des documents reçus du compte (sauf si l'appareil a une version plus récente) ; renvoie le nombre de changements
async function mergeRemote(k,list){const arr=k==='col'?col:decks;const loc=new Map(arr.map(x=>[String(x.id),x]));const puts=[],dels=[];
 for(const v of list){const id=String(v.id),qk=k+'/'+fid(id),pend=SY.q[qk],up=v.up||0;
  if(pend&&pend.up>=up)continue;if(pend)delete SY.q[qk];
  const x=loc.get(id);if(x&&upOf(x)>=up)continue;
  if(v.del){if(x){dels.push(x.id);loc.delete(id)}}else{const {ts,del,...e}=v;if(k==='col')e.cardId=+e.cardId;puts.push(e);loc.set(id,e)}}
 if(!puts.length&&!dels.length)return 0;
 if(k==='col'){await op('col','readwrite',o=>{dels.forEach(id=>o.delete(id));puts.forEach(e=>o.put(e))});col=[...loc.values()];reindex();colHistMemo=null}
 else{decks=[...loc.values()];await dput('kv','decks',decks);deckBase();if(S.deck&&!getDeck(S.deck))S.deck=null}
 return puts.length+dels.length}
async function applyPrix(v){const pend=SY.q['data/prix'];if(pend&&pend.up>=(v.up||0))return 0;if((v.up||0)<=(settings.pricesUp||0))return 0;
 cml=v.cml||{};cmv=v.cmv||{};if(v.wish)wish=v.wish;if(v.fav)fav=v.fav;if(v.wishp)wishp=v.wishp;if(Array.isArray(v.drafts))drafts=v.drafts;if(Array.isArray(v.tourneys))tourneys=v.tourneys;
 if(Array.isArray(v.sealed)){await dput('kv','sealed',v.sealed);if(typeof TS!=='undefined'&&TS.mine)TS.mine=v.sealed} // produits scellés (v69)
 settings.pricesUp=v.up;await Promise.all([dput('kv','drafts',drafts),dput('kv','tourneys',tourneys),dput('kv','fav',fav),dput('kv','wishp',wishp),dput('kv','cml',cml),dput('kv','cmv',cmv),dput('kv','wish',wish),dput('kv','settings',settings)]);return 1}
// File d'attente : seulement si un compte est lié à cet appareil (connecté maintenant ou à la prochaine ouverture)
function syncQ(k,id,v){if(!FIREBASE||!settings.owner)return;SY.q[k+'/'+fid(id)]={k,id,up:v?upOf(v):Date.now(),v:v||null};
 clearTimeout(SY.tq);SY.tq=setTimeout(()=>dput('kv','syncq',SY.q),120);clearTimeout(SY.tf);SY.tf=setTimeout(syncFlush,400)}
function syncDecks(){const now=Date.now(),seen=new Set();
 for(const d of decks){const id=String(d.id),j=deckJ(d);seen.add(id);if(deckSent.get(id)===j)continue;d.up=now;deckSent.set(id,j);syncQ('decks',d.id,d)}
 for(const id of [...deckSent.keys()])if(!seen.has(id)){deckSent.delete(id);syncQ('decks',id,null)}}
async function syncPrix(){settings.pricesUp=Date.now();await Promise.all([dput('kv','fav',fav),dput('kv','wishp',wishp),dput('kv','cml',cml),dput('kv','cmv',cmv),dput('kv','wish',wish),dput('kv','settings',settings)]);
 const sealed=(typeof TS!=='undefined'&&TS.mine)||await dget('kv','sealed')||[];syncQ('data','prix',{id:'prix',cml,cmv,wish,fav,wishp,drafts,tourneys,sealed,up:settings.pricesUp})}
async function syncFlush(){clearTimeout(SY.tf);if(!SY.user||!SY.fb||SY.busy||!settings.owner)return;const keys=Object.keys(SY.q);if(!keys.length){syncUI();return}
 SY.busy=true;syncUI();const {f,db}=SY.fb;const u=SY.user.uid;
 try{const jobs=[];for(let i=0;i<keys.length;i+=400){const part=keys.slice(i,i+400).map(qk=>[qk,SY.q[qk]]).filter(x=>x[1]);const b=f.writeBatch(db);
   for(const [,it] of part){const ref=it.k==='data'?f.doc(db,'users',u,'data',it.id):f.doc(db,'users',u,it.k,fid(it.id));
    const body=it.v?JSON.parse(JSON.stringify(it.v)):{id:it.id,del:true};b.set(ref,{...body,up:it.v?upOf(it.v):it.up,ts:f.serverTimestamp()})}
   jobs.push(b.commit().then(()=>{for(const [qk,it] of part)if(SY.q[qk]===it)delete SY.q[qk]}))}await Promise.all(jobs);
  await dput('kv','syncq',SY.q);SY.last=Date.now();SY.state='ok'}
 catch(e){syncErr(e)}finally{SY.busy=false}
 syncUI();if(Object.keys(SY.q).length&&SY.state==='ok')SY.tf=setTimeout(syncFlush,1500)}
addEventListener('online',()=>syncFlush());
// Nouveau rendu après des changements venus d'un autre appareil, sauf pendant une saisie ou une fiche ouverte
function syncRefresh(){if($('#dlg').open)return;const a=document.activeElement;if(a&&a.matches('input,textarea,select')&&view.contains(a))return;render()}
function syncCard(){if(!FIREBASE)return'';const u=SY.user,n=Object.keys(SY.q).length;
 const st=SY.state==='err'?`<span style="color:var(--bad)">${esc(SY.err)}</span>`:SY.state==='load'?'Synchronisation en cours…':n&&!navigator.onLine?`${n} modification${n>1?'s':''} en attente : envoi au retour de la connexion`:SY.busy?'Synchronisation en cours…':n?`${n} modification${n>1?'s':''} en attente d'envoi…`:'À jour'+(SY.last?' · '+new Date(SY.last).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'');
 return `<div class="card-set" id="syncbox"><h2>Compte</h2>${u?`<p>Connecté : <b>${esc(u.displayName||u.email||'')}</b>${u.displayName&&u.email?' <span class="muted">· '+esc(u.email)+'</span>':''}</p><p class="small">${st}</p><p class="small muted">Votre collection, vos decks et vos prix saisis sont enregistrés sur votre compte. Connectez-vous avec le même compte Google sur le téléphone et l'ordinateur : ils restent à jour tout seuls, même après un passage hors ligne.</p><div class="bar"><button class="btn" id="logout">Se déconnecter</button></div>`
 :`<p>Connectez-vous pour retrouver votre collection sur tous vos appareils (ordinateur, téléphone), sans export.${col.length?' Les cartes déjà présentes sur cet appareil seront ajoutées à votre compte.':''}</p>${SY.state==='err'?`<p class="small" style="color:var(--bad)">${esc(SY.err)}</p>`:''}<div class="bar"><button class="btn main" id="login">Se connecter avec Google</button></div>`}</div>`}
function syncUI(){const b=$('#syncbox');if(b){b.outerHTML=syncCard();if(S.view==='reglages')rgFold()}netPill()}
// Pastille de l'en-tête : hors ligne, synchronisation en cours ou faite (compte lié seulement). Toucher = Réglages
function netPill(){const p=$('#netpill');if(!p)return;const acc=!!(FIREBASE&&SY.user&&settings.owner),n=acc?Object.keys(SY.q).length:0;let t='',c='',tip='';
 if(!navigator.onLine){t='Hors ligne';c='off';tip='Pas de connexion : l\'appli marche avec les données de l\'appareil'+(n?' · '+n+' modification'+(n>1?'s':'')+' à envoyer au retour du réseau':'')}
 else if(acc){if(SY.state==='err'){t='Synchro';c='err';tip='Erreur de synchronisation : voir Réglages'}else if(SY.busy||SY.state==='load'||n){t='Synchro…';c='run';tip='Envoi des modifications en cours'}else{t='Synchronisé';c='ok';tip='Collection à jour sur votre compte'+(SY.last?' · '+new Date(SY.last).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'')}}
 p.hidden=!t;p.className='netpill '+c;p.title=tip;p.setAttribute('aria-label',tip||'');p.innerHTML=t?'<i aria-hidden="true"></i>'+esc(t):''}
addEventListener('online',()=>{netPill();if(typeof syncFlush==='function')syncFlush()});addEventListener('offline',netPill);

/* ---------- Thème ---------- */
function curTheme(){return document.documentElement.dataset.theme||'auto'}
function setTheme(t){const r=document.documentElement;if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;try{if(t==='auto')localStorage.removeItem('ygo-theme');else localStorage.setItem('ygo-theme',t)}catch(e){}if(typeof prefPush==='function')prefPush();const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).backgroundColor;const sel=$('#themesel');if(sel)sel.value=t}
$('#themebtn').onclick=()=>{const dark=curTheme()==='dark'||(curTheme()==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);setTheme(dark?'light':'dark');toast(dark?'Mode clair':'Mode sombre')};

