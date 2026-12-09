/* Configuration Firebase, commune aux six classeurs (v69 : sortie de js/compte.js pour que Pokémon, Lorcana, One Piece, Riftbound et Digimon
   se connectent au même compte que Yu-Gi-Oh!). Chargé en premier par index.html. */
// Configuration web du projet Firebase « classeurs-tcg » (Paramètres du projet > Vos applications) ; null = pas de compte.
// Ces valeurs ne sont pas secrètes : ce sont les règles Firestore (firestore.rules) qui protègent les données.
const FIREBASE=BETA?null:{apiKey:"AIzaSyDbeiq8Gayxh3dBotHRrg-uwbu4HTnQBYY",authDomain:"classeurs-tcg-a0ea7.firebaseapp.com",projectId:"classeurs-tcg-a0ea7",storageBucket:"classeurs-tcg-a0ea7.firebasestorage.app",messagingSenderId:"113625375165",appId:"1:113625375165:web:38188b21d2e58243c5b2d4"};
const FB='https://www.gstatic.com/firebasejs/13.4.0/';

/* ---------- Réglages synchronisés (v70, demande du 09/12/2026 : « les réglages doivent se synchroniser sur l'ensemble du site ») ----------
   Documents users/{uid}/data/prefs_<jeu> (langue, images, zoom, seuil d'alertes… de ce jeu) et users/{uid}/data/prefs_theme (thème clair / sombre / auto,
   commun aux six classeurs). Le plus récent gagne (up, ms). Les réglages propres à l'appareil (compte lié, curseurs de synchro…) ne partent pas. */
const PREF_KEYS=['lang','img','zoom','alertPct','frimg','autoImg'];
const prefPick=()=>{const o={};for(const k of PREF_KEYS)if(settings[k]!==undefined)o[k]=settings[k];return o};
const prefTheme=()=>{try{return localStorage.getItem('ygo-theme')||'auto'}catch(e){return 'auto'}};
const PREF_SEEN={}; // un réglage n'est envoyé qu'après avoir vu la version du compte (sinon un appareil neuf écraserait le thème du compte)
const prefSave=()=>op('kv','readwrite',o=>o.put(settings,'settings')).catch(()=>{});
function prefEnq(id,val){const up=Date.now(),o={id,v:val,up};if(typeof TSY!=='undefined')tsyQ('data',id,o,up);else syncQ('data',id,o)}
// Appelé après chaque enregistrement des réglages et chaque changement de thème : envoie ce qui a changé (force = renvoyer même sans changement)
function prefPush(force){if(!FIREBASE||!settings||!settings.owner)return;let ch=false;
 const j=JSON.stringify(prefPick());if(PREF_SEEN['prefs_'+GAME]&&(force==='prefs'||force===true||j!==settings.prefSent)){settings.prefSent=j;prefEnq('prefs_'+GAME,prefPick());ch=true}
 const t=prefTheme();if(PREF_SEEN.prefs_theme&&(force==='theme'||force===true||t!==settings.themeSent)){settings.themeSent=t;prefEnq('prefs_theme',t);ch=true}
 if(ch)prefSave()}
// Réglages reçus du compte (document d'un snapshot) ; renvoie 1 si quelque chose a changé
function prefRecv(id,d,q){if(d.metadata&&d.metadata.hasPendingWrites)return 0;PREF_SEEN[id]=1;
 if(!d.exists()){prefPush(id==='prefs_theme'?'theme':'prefs');return 0}
 const r=d.data(),up=r.up||0,pend=q['data/'+id];if(pend&&pend.up>=up)return 0;
 const pu=settings.prefUp||(settings.prefUp={});if(up<=(pu[id]||0))return 0;pu[id]=up;
 if(id==='prefs_theme'){if(r.v===prefTheme()){prefSave();return 0}settings.themeSent=r.v;prefSave();setTheme(r.v);return 1}
 const v=r.v||{};let ch=false;for(const k of PREF_KEYS)if(v[k]!==undefined&&settings[k]!==v[k]){settings[k]=v[k];ch=true}
 settings.prefSent=JSON.stringify(prefPick());prefSave();
 if(ch&&typeof cards!=='undefined'&&GAME==='ygo'&&typeof cardKey==='function')cards.forEach(c=>c.k=cardKey(c));return ch?1:0}

/* ---------- Rapidité (1.0.1) ---------- */
// Appli masquée ou fermée : la file d'attente est enregistrée tout de suite et l'envoi part sans attendre le délai
addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden'||!FIREBASE)return;try{if(typeof TSY!=='undefined'){tsyRaw('syncq',TSY.q).catch(()=>{});tsyFlush()}else if(typeof SY!=='undefined'){dput('kv','syncq',SY.q);syncFlush()}}catch(e){}});
// Appareil déjà relié à un compte : les trois modules Firebase se chargent dès l'ouverture de la page, en parallèle avec la base locale (le service worker les garde en cache)
const fbAcc=on=>{try{on?localStorage.setItem('fb-acc','1'):localStorage.removeItem('fb-acc')}catch(e){}};
if(FIREBASE&&navigator.onLine!==false){let a=false;try{a=localStorage.getItem('fb-acc')==='1'}catch(e){}if(a)for(const n of ['app','auth','firestore'])import(FB+'firebase-'+n+'.js').catch(()=>{})}
