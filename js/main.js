/* Classeur YGO : événements et démarrage (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Événements ---------- */
const view=$('#view');
// Zoom au survol d'une carte, seulement avec une souris : grande image qui suit le pointeur
const hoverOK=matchMedia('(hover:hover) and (pointer:fine)');
const zoom=document.createElement('div');zoom.id='zoom';zoom.setAttribute('aria-hidden','true');zoom.innerHTML='<img alt="">';document.body.append(zoom);
let zHost=null,zT=0,zX=0,zY=0;
function zoomFind(t){if(t.closest?.('#dlg,#zoom'))return null;for(let el=t,i=0;el&&el.nodeType===1&&i<4;el=el.parentElement,i++){if(el.matches('img[data-k^="s"]'))return el;const im=el.querySelector(':scope>img[data-k^="s"]');if(im)return im}return null}
function zoomPlace(){} // grande image centrée à l'écran (demande de l'utilisateur), elle ne suit plus le pointeur
function zoomHide(){clearTimeout(zT);zHost=null;zoom.classList.remove('on')}
document.addEventListener('mouseover',e=>{if(!hoverOK.matches||settings.zoom===false||ptDrag?.on)return;const im=zoomFind(e.target);if(!im){if(zHost)zoomHide();return}if(im===zHost)return;
 zoomHide();zHost=im;zX=e.clientX;zY=e.clientY;
 zT=setTimeout(()=>{if(zHost!==im||!im.isConnected)return;const zid=+im.dataset.k.slice(1),zc=frOn()&&(byId.get(zid)||cards.find(x=>x.im.includes(zid))),fr=zc&&friBest(zc);
  if(zc&&!fr&&!friCached(zc.id))friFetch(zc).then(()=>{const p=friBest(zc);if(p&&zHost===im){const pre=new Image();pre.onload=()=>{if(zHost===im)zoom.firstChild.src=p.u};pre.src=p.u}}); // image française au prochain survol au plus tard
  const big=fr?fr.u:IMG+'cards/'+zid+'.jpg',z=zoom.firstChild;z.src=im.currentSrc||im.src||big;
  if(z.src!==big){const pre=new Image();pre.onload=()=>{if(zHost===im)z.src=big};pre.src=big}
  zoom.classList.add('on');zoomPlace()},220)});
document.addEventListener('mousemove',e=>{if(!zHost)return;zX=e.clientX;zY=e.clientY;if(zoom.classList.contains('on'))zoomPlace()},{passive:true});
for(const ev of ['mousedown','scroll','keydown','blur'])addEventListener(ev,zoomHide,{passive:true,capture:true});
document.addEventListener('mouseleave',zoomHide);
// Glisser-déposer : souris tout de suite, doigt après un appui de 0,3 s (sinon la page défile normalement)
function ptDragStart(){const el=ptDrag.el,pic=el.querySelector('.pic');if(!pic)return;const r=pic.getBoundingClientRect(),g=pic.cloneNode(true);g.classList.add('ghost');g.classList.remove('sel');g.style.width=r.width+'px';g.style.height=r.height+'px';document.body.append(g);ptDrag.g=g;ptDrag.on=true;ptDrag.dx=r.width/2;ptDrag.dy=r.height/2;el.classList.add('dragging');PT.sel={z:ptDrag.z,i:ptDrag.i};PT.attach=null;ptDragMove(ptDrag.x,ptDrag.y)}
function ptDragMove(x,y){ptDrag.x=x;ptDrag.y=y;if(!ptDrag.g)return;ptDrag.g.style.transform=`translate(${x-ptDrag.dx}px,${y-ptDrag.dy}px) rotate(-3deg)`;const t=document.elementFromPoint(x,y)?.closest('[data-drop]');if(ptDrag.over!==t){ptDrag.over?.classList.remove('over');t?.classList.add('over');ptDrag.over=t}}
function ptDragEnd(drop){const d=ptDrag;ptDrag=null;if(!d)return;clearTimeout(d.timer);d.g?.remove();d.over?.classList.remove('over');d.el.classList.remove('dragging');if(!d.on)return;ptNoClick=Date.now();
 const t=drop&&document.elementFromPoint(d.x,d.y)?.closest('[data-drop]');if(t&&ptDropOn(t)){}else if(drop)PT.sel=null;render()}
view.addEventListener('pointerdown',e=>{if(S.dtest!=='play'||!PT||e.button>0)return;const el=e.target.closest('[data-pz][data-card]');if(!el)return;
 ptDrag={el,z:el.dataset.pz,i:+el.dataset.pi,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse',on:false};
 if(!ptDrag.mouse)ptDrag.timer=setTimeout(()=>{if(ptDrag&&!ptDrag.on){navigator.vibrate?.(12);ptDragStart()}},300)});
addEventListener('pointermove',e=>{if(!ptDrag)return;const dist=Math.hypot(e.clientX-ptDrag.x0,e.clientY-ptDrag.y0);
 if(!ptDrag.on){ptDrag.x=e.clientX;ptDrag.y=e.clientY;if(ptDrag.mouse){if(dist>6)ptDragStart()}else if(dist>10){clearTimeout(ptDrag.timer);ptDrag=null}return}
 ptDragMove(e.clientX,e.clientY)});
addEventListener('pointerup',e=>{if(!ptDrag)return;if(!ptDrag.on&&ptDrag.mouse&&Math.hypot(e.clientX-ptDrag.x0,e.clientY-ptDrag.y0)>6){ptDrag.x=e.clientX;ptDrag.y=e.clientY;ptDragStart()}if(ptDrag?.on){ptDrag.x=e.clientX;ptDrag.y=e.clientY}ptDragEnd(true)});
addEventListener('pointercancel',()=>{if(ptDrag)ptDragEnd(false)});
view.addEventListener('dragstart',e=>{if(S.dtest==='play'&&e.target.closest?.('[data-card]'))e.preventDefault()}); // sinon le glisser natif de l'image annule le nôtre
document.addEventListener('touchmove',e=>{if(ptDrag?.on)e.preventDefault()},{passive:false});
view.addEventListener('contextmenu',e=>{if(S.dtest!=='play'||!PT)return;const el=e.target.closest('[data-pz][data-card]');if(!el)return;e.preventDefault();if(ptDrag?.on)return;const z=el.dataset.pz,i=+el.dataset.pi;PT.sel={z,i};PT.attach=null;render()});
document.addEventListener('keydown',e=>{if(S.view!=='decks'||S.dtest!=='play'||!PT)return;if(e.target.closest?.('input,textarea,select'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();ptUndo()}else if(e.key==='Escape'&&PT.sel){PT.sel=null;PT.attach=null;render()}});

view.addEventListener('click',async e=>{const t=e.target;
 if(t.closest('#scanopen')){location.hash='scanner';return}
 {const h=t.closest('.card-set.fold > h2');if(h){rgToggle(h);return}}
 if(S.view==='collection'&&await colClick(t))return;
 if(S.view==='draft'&&await draftAct(t))return;
 if(S.view==='tournois'&&await tnAct(t))return;
 if(t.closest('#xshare')){xchShare();return}
 if(t.closest('#chall')){S.chAll=!S.chAll;render();return}
 {const na=t.closest('[data-newall]');if(na){S.newAll=na.dataset.newall||null;render();return}}
 {const fv=t.closest('[data-fav]');if(fv){await favToggle(+fv.dataset.fav);render();return}}
 if(t.closest('#dcmpgo')){S.dcmp=!S.dcmp;render();if(S.dcmp)$('#dcmp')?.scrollIntoView({block:'start'});return}
 if(t.closest('#ypsync')){ypSync(true);ypSets(true);ypUI();return}
 if(t.closest('#scanpage')&&S.view==='scanner'){await scanClick(t);return}
 const per=t.closest('[data-per]');if(per){const [k,v]=per.dataset.per.split('|');S[k]=perV(v);fillColHist();return}
 if(await metaAct(t))return;
 if(await testAct(t))return;
 const pl=t.closest('[data-plus]');if(pl){await quickAdd(pl.dataset.plus,pl.dataset.code,pl.dataset.rar);return}
 const mi=t.closest('[data-minus]');if(mi){await quickRemove(mi.dataset.minus,mi.dataset.code,mi.dataset.rar);return}
 {const qr=t.closest('[data-qrec]');if(qr){if(qr.dataset.qrec){S.q=qr.dataset.qrec;S.n=60}else localStorage.removeItem('qrecent');render();return}}
 if(S.view==='recherche'&&t.closest('[data-open]'))qRecAdd(S.q);
 const o=t.closest('[data-open]');if(o){openCard(o.dataset.open,o.dataset.code||null,null,o.dataset.rar||null);return}
 const arc=t.closest('[data-arch]');if(arc){S.arch=arc.dataset.arch;S.ashow='all';render();scrollTo(0,0);return}
 const st=t.closest('[data-set]');if(st){S.set=st.dataset.set;S.view='extensions';if(location.hash!=='#extensions')location.hash='extensions';render();scrollTo(0,0);return}
 const ed=t.closest('[data-edit]');if(ed){const en=col.find(x=>x.id===ed.dataset.edit);if(en)openCard(en.cardId,null,en.id);return}
 if(await deckCardAct(t)){render();return}
 const df=t.closest('[data-dfmt]');if(df){S.dfmt=df.dataset.dfmt;render();return}const dk=t.closest('[data-deck]');if(dk){S.deck=dk.dataset.deck;S.dq='';S.dtest=null;render();scrollTo(0,0);return}
 const id=t.closest('button')?.id;
 if(id&&await deckAct(id))return;
 const acts={wcopy:async()=>{const t=$('#wtext');try{await navigator.clipboard.writeText(t.value);toast('Liste copiée : colle-la dans une liste de souhaits Cardmarket')}catch(e){t.focus();t.select();toast('Sélectionnée : copie-la avec Ctrl+C')}},bmore:()=>{S.buyN+=100;render()},mmore:()=>{S.mn+=50;render()},mall:()=>{S.march='';render()},syncnow:()=>syncDaily(true),archback:()=>{S.arch='';render()},amore:()=>{S.an+=60;render()},aimgs:()=>bulkImages(archMap().get(S.arch)||[]),ameta:()=>{S.march=S.arch;S.mp=90;S.mpl='all';S.mn=50;location.hash='meta';scrollTo(0,0)},login:signIn,logout:signOutAcc,getbase:downloadBase,back:()=>{S.set=null;render()},setmore:()=>{S.setN+=200;render()},smore:()=>{S.n+=60;render()},
  freset:()=>{Object.assign(S,{q:'',cat:'',attr:'',race:'',lvl:'',rar:'',inSet:'',owned:false,inText:false,sort:'name',n:60});render()},
  setimgs:()=>bulkImages(setByName.get(S.set).prints.map(p=>p.c)),
  imgall:async()=>{if(await ask('Enregistrer toutes les images ?','Environ 13 000 images, à raison d\'une dizaine par seconde (une vingtaine de minutes). Vous pouvez mettre en pause à tout moment.','Lancer'))bulkImages(cards)},
  imgown:()=>bulkImages([...ownedCard.keys()].map(i=>byId.get(i)).filter(Boolean)),
  imgclear:async()=>{if(await ask('Effacer les images ?','Elles seront de nouveau téléchargées à l\'affichage.','Effacer',true)){await dclear('img');try{await caches.delete('ygo-img')}catch(e){}imgKeys.clear();imgUrl.forEach(u=>URL.revokeObjectURL(u));imgUrl.clear();render()}},
  export:exportCol,exportx:exportXlsx,gscopy:()=>copySheet(document.getElementById('gsheet')?.value||'Collection'),install:async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;render()},import:()=>$('#importFile').click(),cmfetch:fetchGuide,imgretry:async()=>{corsBlocked=false;fails=0;delete settings.corsImg;await dput('kv','settings',settings);render()},cmimport:()=>$('#cmFiles').click(),
  wipe:async()=>{if(await ask('Vider la collection ?','Toutes vos entrées seront supprimées de cet appareil. Exportez d\'abord si besoin.','Tout supprimer',true)){for(const x of col)syncQ('col',x.id,null);await dclear('col');col=[];reindex();render()}}};
 if(acts[id])acts[id]()});
view.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='tnp'){e.preventDefault();const t=tnCur();if(t)tnAddNames(t);return}if((e.key==='Enter'||e.key===' ')&&e.target.matches('.card-set.fold > h2')){e.preventDefault();rgToggle(e.target);return}if(e.key==='Enter'&&e.target.id==='sccode'){e.preventDefault();scanManual();return}if(e.key==='Enter'&&e.target.id==='scfixin'){e.preventDefault();scanFix();return}if(e.key==='Enter'&&e.target.id==='ydkein'){e.preventDefault();importYdke(e.target.value);return}if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-open][role=button],[data-march],[data-pz][role=button],[data-pile][role=button]')){e.preventDefault();e.target.click()}});
let deb;
view.addEventListener('input',e=>{const t=e.target;if(t.id==='sczoom'){scanZoom(t.value);return}const map={drq:'drq',aq:'aq',setq:'setQ',q:'q',fset:'inSet',cq:'cq',dq:'dq',bq:'buyQ',bmax:'buyMax',bbud:'buyBudget',ptq:'ptq',ptlq:'ptlq'};if(map[t.id]){S[map[t.id]]=t.value;if(t.id==='q'||t.id==='fset')S.n=60;if(t.id==='cq')S.cn=200;if(t.id==='setq')S.setN=120;if(t.id==='aq')S.an=60;clearTimeout(deb);deb=setTimeout(()=>{const pos=t.selectionStart;render();const n=$('#'+t.id);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(_){}}},220)}});
view.addEventListener('change',async e=>{const t=e.target;if(S.view==='collection'&&await colChange(t))return;if(S.view==='draft'&&await draftChange(t))return;if(S.view==='tournois'&&await tnChange(t))return;if(t.id==='garch'){S.gArch=t.value;render();return}if(t.id==='dcmpa'){S.dcmpA=t.value;render();$('#dcmp')?.scrollIntoView({block:'start'});return}if(t.closest('#scanpage')){scanChange(t);return}if(await comboChange(t))return;if(t.id==='dname'||t.id==='dnote'){const d=getDeck(S.deck);if(d){if(t.id==='dname')d.name=t.value.trim()||'Deck sans nom';else d.note=t.value;d.updated=new Date().toISOString();await saveDecks();if(t.id==='dname')toast('Deck renommé')}return}if(t.dataset.starter){const d=getDeck(S.deck);if(d){const id=+t.dataset.starter,s=new Set(d.starters||[]);t.checked?s.add(id):s.delete(id);d.starters=[...s];d.updated=new Date().toISOString();await saveDecks();render()}return}if(t.id==='dfmt'){const d=getDeck(S.deck);if(d){d.fmt=t.value;d.updated=new Date().toISOString();await saveDecks();render();toast('Deck '+DFMT[d.fmt])}return}if(t.id==='mp'||t.id==='mpl'){S[t.id]=t.id==='mp'?+t.value:t.value;S.mn=50;render();return}const sel={asort:'asort',ashow:'ashow',wscope:'wantScope',bsrc:'buySrc',blang:'buyLang',dsec:'dsec',setshow:'setShow',setsort:'setSort',setf:'setF',fcat:'cat',fattr:'attr',frace:'race',flvl:'lvl',frar:'rar',fsort:'sort',cc:'cc',csort:'csort',cloc:'cloc'};const chk={aown:'aown',wexp:'wantExp',fowned:'owned',intext:'inText',csale:'csale'};
 if(sel[t.id]){S[sel[t.id]]=t.value;S.n=60;S.cn=200;render()}else if(chk[t.id]){S[chk[t.id]]=t.checked;S.cn=200;render()}
 else if(t.id==='themesel')setTheme(t.value)
 else if(t.id==='zoomopt'){settings.zoom=t.checked;zoomHide();await dput('kv','settings',settings)}
 else if(t.id==='alertpct'){settings.alertPct=+t.value;await dput('kv','settings',settings);toast(+t.value?'Alertes à partir de '+t.value+' %':'Alertes de prix désactivées')}
 else if(t.id==='frimgopt'){settings.frimg=t.checked;await dput('kv','settings',settings);toast(t.checked?'Images françaises activées':'Images anglaises')}
 else if(t.id==='autoimg'){settings.autoImg=t.checked;await dput('kv','settings',settings)}
 else if(t.id==='langfr'){settings.lang=t.checked?'fr':'en';await dput('kv','settings',settings);cards.forEach(c=>c.k=cardKey(c));toast('Affichage mis à jour')}});

function exportCol(){const data=JSON.stringify({app:'classeur-ygo',version:1,exported:new Date().toISOString(),cmPrices:cmv,cmFromByLang:cml,wish,wishTarget:wishp,fav,drafts,tourneys,decks,sealed:tsData(),entries:col.map(e=>({...e,name:byId.get(e.cardId)?.n||''}))},null,1);const name='collection-yugioh-'+ymd()+'.json';tpExported();try{const f=new File([data],name,{type:'application/json'});if(isStandalone()&&navigator.canShare?.({files:[f]})){navigator.share({files:[f],title:'Collection Yu-Gi-Oh!'}).then(()=>toast('Fichier partagé')).catch(()=>{});return}}catch(e){}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;document.body.append(a);a.click();a.remove();toast('Fichier exporté')}
$('#cmFiles').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)importGuideFiles(fs)};
$('#ydkFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!cards.length){toast('Téléchargez d\'abord la base de cartes');return}const {d,unk}=parseYdk(await f.text(),f.name.replace(/\.ydk$/i,''),S.dfmt);await saveDecks();S.view='decks';S.deck=d.id;if(location.hash!=='#decks')location.hash='decks';render();toast(allIds(d).length+' cartes importées'+(unk?' · '+unk+' inconnues':''))};
$('#importFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(['pkm','lor','op','rb','dgm'].includes(j.game)){toast('Ce fichier est une sauvegarde '+({pkm:'Pokémon : importez-le depuis le Classeur PKMN',lor:'Lorcana : importez-le depuis le Classeur LOR',op:'One Piece : importez-le depuis le Classeur OP',rb:'Riftbound : importez-le depuis le Classeur RB',dgm:'Digimon : importez-le depuis le Classeur DGM'}[j.game])+' (onglet tout en haut)');return}const list=(j.entries||[]).filter(x=>x&&x.cardId&&x.qty);if(Array.isArray(j.sealed))await tsMerge(j.sealed);if(!list.length&&!(j.decks||[]).length&&!(j.sealed||[]).length)throw new Error('aucune entrée');if(Array.isArray(j.decks)&&j.decks.length){const ids=new Set(decks.map(x=>x.id));for(const x of j.decks)if(x&&x.id&&Array.isArray(x.main)){if(ids.has(x.id))decks=decks.map(y=>y.id===x.id?x:y);else decks.push(x)}await saveDecks()}if(j.wish&&typeof j.wish==='object'){for(const [k,v] of Object.entries(j.wish))if(+v>0)wish[k]=Math.min(3,+v);await syncPrix()}if(Array.isArray(j.drafts)){for(const x of j.drafts)if(x&&x.id&&x.cards&&!drafts.some(y=>y.id===x.id))drafts.push(x);await dput('kv','drafts',drafts);syncPrix()}if(Array.isArray(j.tourneys)){for(const x of j.tourneys)if(x&&x.id&&Array.isArray(x.players)&&!tourneys.some(y=>y.id===x.id))tourneys.push(x);await dput('kv','tourneys',tourneys);syncPrix()}if(j.fav&&typeof j.fav==='object'){for(const k of Object.keys(j.fav))if(+k)fav[k]=1;await syncPrix()}if(j.wishTarget&&typeof j.wishTarget==='object'){for(const [k,v] of Object.entries(j.wishTarget))if(+v>0)wishp[k]=+v;await syncPrix()}if(j.cmFromByLang&&typeof j.cmFromByLang==='object'){for(const [k,v] of Object.entries(j.cmFromByLang))if(v&&typeof v==='object')cml[k]={...(cml[k]||{}),...v};await syncPrix()}if(j.cmPrices&&typeof j.cmPrices==='object'){for(const [k,v] of Object.entries(j.cmPrices))if(+v>0)cmv[k]=+v;await syncPrix()}if(!await ask('Importer '+list.length+' entrées ?','Les entrées déjà présentes (même identifiant) sont remplacées, les autres sont ajoutées.','Importer'))return;for(const x of list){const {name,...en}=x;en.id=en.id||uid();en.cardId=+en.cardId;en.qty=+en.qty;await saveEntry(en)}toast(list.length+' entrées importées');render()}catch(err){toast('Fichier illisible : '+err.message)}};

function route(){const h=location.hash.slice(1);if(tpCarte(h))return;if(h.startsWith('echange=')){if(S.xraw!==h.slice(8)){S.xraw=h.slice(8);S.xch=null;S.xerr=false}S.view='echange';scanStop();render();return}S.view=['extensions','recherche','archetypes','collection','scanner','decks','draft','tournois','achats','meta','a-venir','reglages','ensemble','scelle'].includes(h)?h:'extensions';if(S.view!=='scanner')scanStop();render()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)scanStop();else if(S.view==='scanner')scanAttach()}); // caméra coupée dès que l'appli passe en arrière-plan
document.querySelectorAll('#tabs a').forEach(a=>a.addEventListener('click',()=>{setMenu(false);if(a.dataset.v==='extensions'&&S.view==='extensions'){S.set=null;render()}}));
// Menu déroulant des onglets (téléphone) : s'ouvre au bouton, se ferme au choix d'un onglet, en touchant ailleurs ou avec Échap
function setMenu(o){$('.top').classList.toggle('open',o);$('#menubtn').setAttribute('aria-expanded',o)}
$('#menubtn').onclick=()=>setMenu(!$('.top').classList.contains('open'));
// Loupe de l'en-tête : ouvre Recherche, curseur dans le champ (les dernières recherches s'affichent dessous)
$('#qbtn').onclick=()=>{setMenu(false);if(S.view!=='recherche')location.hash='recherche';setTimeout(()=>{const q=$('#q');if(q){q.focus();q.select()}},60)};
$('#netpill').onclick=()=>{location.hash='reglages'};
document.addEventListener('click',e=>{if(!e.target.closest('#tabs,#menubtn'))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.top').classList.contains('open')){setMenu(false);$('#menubtn').focus()}});
addEventListener('hashchange',()=>{const st=history.state;if(st?.k&&st.k===navKey())return;route();scrollTo(0,0)}); // déjà traité par popstate

/* ---------- Historique de navigation ---------- */
// Ouvrir une extension, un archétype, un deck ou un test de deck ajoute une étape à l'historique : le bouton Retour du téléphone y revient,
// à la position où l'on était dans la liste. Chaque étape garde son état (k) et sa position (y) dans history.state.
history.scrollRestoration='manual';
let navY=0,navT=0,navInit=false;
function navKey(){return JSON.stringify([S.view,S.set||'',S.arch||'',S.deck||'',S.deck?S.dtest||'':''])}
function navSync(){if(S.view==='echange')return;const k=navKey(),st=history.state||{};
 if(!navInit||!st.k){navInit=true;history.replaceState({k,y:st.k===k?st.y||0:0},'');return}
 if(st.k===k)return;
 if(st.p===k){history.back();return} // sous-page fermée par un bouton de l'appli : on revient à l'étape précédente, avec sa position
 history.replaceState({...st,y:navY},'');history.pushState({k,p:st.k,y:0},'');navY=0}
addEventListener('scroll',()=>{navY=scrollY;clearTimeout(navT);navT=setTimeout(()=>{const st=history.state;if(st?.k&&st.k===navKey())history.replaceState({...st,y:scrollY},'')},400)},{passive:true});
addEventListener('popstate',e=>{const st=e.state;if(!st?.k){route();return}let a;try{a=JSON.parse(st.k)}catch(x){route();return}
 const [v,set,arch,deck,dt]=a;$('#dlg')?.open&&$('#dlg').close();Object.assign(S,{view:v,set:set||null,arch:arch||'',deck:deck||null,dtest:dt||null});
 if(location.hash.slice(1)!==v&&!location.hash.startsWith('#echange='))history.replaceState(st,'','#'+v);
 if(v!=='scanner')scanStop();render();const y=st.y||0;scrollTo(0,y);setTimeout(()=>scrollTo(0,y),60)}); // 2e fois : après le chargement des images

/* ---------- Démarrage ---------- */
(async()=>{try{idb=await openDB();const [c,s,m,st,cl,ks,cv,cg,cl2,dk2,md]=await Promise.all([dget('kv','cards'),dget('kv','sets'),dget('kv','meta'),dget('kv','settings'),dall('col'),dkeys('img'),dget('kv','cmv'),dget('kv','cmguide'),dget('kv','cml'),dget('kv','decks'),dget('kv','metadecks')]);news=(await dget('kv','news'))||null;wish=(await dget('kv','wish'))||{};drafts=(await dget('kv','drafts'))||[];tourneys=(await dget('kv','tourneys'))||[];fav=(await dget('kv','fav'))||{};wishp=(await dget('kv','wishp'))||{};cmv=cv||{};cml=cl2||{};decks=dk2||[];deckBase();metaData=md||null;
 if(st)settings={...settings,...st};corsBlocked=!!settings.corsImg;col=cl||[];imgKeys=new Set(ks||[]);
 if(c&&s){const dirty=s.some(x=>x.prints)||c.some(x=>x.k);if(dirty)for(const x of s)delete x.prints;cards=c;sets=s;meta=m||null;ypSetsMemo=await dget('kv','ypsets').catch(()=>null);buildIndex();ypApply(await dget('kv','yp'));
  // Base enregistrée par une version d'avant la v35 (extensions avec copie des cartes) : réécrite une fois, propre, après le démarrage
  if(dirty)setTimeout(async()=>{try{await dput('kv','cards',cards.map(cleanCard));await dput('kv','sets',cleanSets(sets))}catch(e){console.warn(e)}},6000)}cmg=cg||null;
 reindex();route();
 // premier lancement : base publiée chaque jour (en ligne), sinon téléchargée directement chez YGOPRODeck, sans toucher de bouton
 if(!cards.length){autoBase=true;render()}syncDaily().then(()=>{if(!cards.length&&navigator.onLine!==false)return downloadBase()}).catch(()=>{}).finally(()=>{if(autoBase){autoBase=false;render()}});syncStart();setTimeout(()=>{ypSync();ypSets()},8000)}catch(err){console.error(err);$('#view').innerHTML='<div class="empty">Impossible d\'ouvrir le stockage local de ce navigateur ('+esc(err.message)+'). Ouvrez le fichier dans Chrome, Edge ou Firefox, hors navigation privée.</div>'}})();
