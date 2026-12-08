/* Classeur PKMN : collections personnalisées (demande du 08/12/2026 : « une option de collection personnalisée et mettre dedans les cartes
   que je veux, par exemple les cartes Écrapince, pour voir l'évolution de ma collection d'Écrapince »). Onglet « Mes collections » (#perso).
   Une collection = {id, name, q (recherche suivie : toutes les cartes dont le nom contient ces mots, nouvelles sorties comprises),
   add ([ids ajoutés à la main]), rm ([ids retirés de la recherche]), t (création)}, gardée dans kv.perso, exportée avec la sauvegarde.
   Chargé avant js/pkm.js : ne fait que définir des fonctions, appelées à l'exécution. */
let perso=[];
const pcSave=()=>dput('kv','perso',perso);
const pcGet=id=>perso.find(p=>p.id===id);
const pcMatch=(q,c)=>{const w=norm(q).trim().split(/\s+/).filter(Boolean);return w.length>0&&w.every(x=>c.k.includes(x))};
// Cartes de la collection : recherche suivie + ajouts − retraits, de la plus ancienne sortie à la plus récente
function pcCards(p){const rm=new Set(p.rm||[]),out=new Map();if(p.q)for(const c of cards)if(!rm.has(c.id)&&pcMatch(p.q,c))out.set(c.id,c);
 for(const id of p.add||[]){const c=byId.get(id);if(c&&!rm.has(id))out.set(id,c)}
 const d=c=>setById.get(c.s)?.d||'';return [...out.values()].sort((a,b)=>d(a).localeCompare(d(b))||numSort(a.l,b.l))}
function pcStats(p){const l=pcCards(p);let h=0,vh=0,vt=0,qty=0,val=0,miss=0;const ids=new Set(l.map(c=>c.id));
 for(const c of l){if(ownedCard.get(c.id))h++;else miss+=cardMin(c);for(const [k] of varsOf(c)){vt++;if(ownedVar.get(vk(c.id,k)))vh++}}
 for(const e of col)if(ids.has(e.cardId)){qty+=e.qty;val+=entVal(e)*e.qty}
 return {l,h,t:l.length,vh,vt,qty,val,miss}}
// Évolution : nombre de cartes différentes possédées jour après jour (date du premier exemplaire ajouté), et valeur d'aujourd'hui de ce qui était possédé
function pcCurve(l){const ids=new Set(l.map(c=>c.id)),first=new Map(),byDay=new Map();
 for(const e of col){if(!ids.has(e.cardId))continue;const d=String(e.bought||e.added||'').slice(0,10)||ymd();if(!first.has(e.cardId)||d<first.get(e.cardId))first.set(e.cardId,d);byDay.set(d,(byDay.get(d)||0)+entVal(e)*e.qty)}
 const cnt=new Map();for(const d of first.values())cnt.set(d,(cnt.get(d)||0)+1);
 const days=[...new Set([...cnt.keys(),...byDay.keys()])].sort();let n=0,v=0;return days.map(d=>{n+=cnt.get(d)||0;v+=byDay.get(d)||0;return [d,n,v]})}
function pcChart(pts,tot){if(!pts.length)return '<p class="small muted">Pas encore de carte possédée dans cette collection : la courbe démarre au premier ajout.</p>';
 if(pts.length===1)pts=[[pts[0][0],0,0],...pts];
 const W=640,H=170,L=34,B=22,x0=Date.parse(pts[0][0]),x1=Math.max(Date.parse(pts.at(-1)[0]),x0+864e5),Y=Math.max(tot||0,pts.at(-1)[1],1);
 const X=d=>L+(Date.parse(d)-x0)/(x1-x0)*(W-L-8),Yp=n=>H-B-n/Y*(H-B-10);
 let path='';pts.forEach(([d,n],i)=>{const x=X(d).toFixed(1),y=Yp(n).toFixed(1);path+=i?` H${x} V${y}`:`M${x} ${y}`});
 const ticks=[0,Math.round(Y/2),Y].filter((v,i,a)=>a.indexOf(v)===i);
 return `<svg class="pcchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cartes possédées : ${pts.at(-1)[1]} sur ${tot}"><title>${pts.length} jours d'ajout, de ${fmtDate(pts[0][0])} à ${fmtDate(pts.at(-1)[0])}</title>
  ${ticks.map(v=>`<line x1="${L}" x2="${W-8}" y1="${Yp(v)}" y2="${Yp(v)}" stroke="var(--line)"/><text x="${L-6}" y="${Yp(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${v}</text>`).join('')}
  ${tot?`<line x1="${L}" x2="${W-8}" y1="${Yp(tot)}" y2="${Yp(tot)}" stroke="var(--gold)" stroke-dasharray="4 4"/>`:''}
  <path d="${path} H${W-8}" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linejoin="round"/>
  ${pts.slice(1).map(([d,n])=>`<circle cx="${X(d).toFixed(1)}" cy="${Yp(n).toFixed(1)}" r="4" fill="var(--gold)"><title>${fmtDate(d)} : ${n} carte${n>1?'s':''} sur ${tot}</title></circle>`).join('')}
  <text x="${L}" y="${H-4}" font-size="11" fill="var(--mute)">${fmtDate(pts[0][0])}</text><text x="${W-8}" y="${H-4}" font-size="11" fill="var(--mute)" text-anchor="end">${fmtDate(pts.at(-1)[0])}</text></svg>`}

// Prix demandés à TCGdex pour les cartes d'une collection à son ouverture (une fois par session ; la liste demande ceux des cartes possédées)
const pcAsked=new Set();
function pcPrices(p){if(pcAsked.has(p.id))return;pcAsked.add(p.id);setTimeout(()=>priceQueue(pcCards(p).map(c=>c.id)),0)}
function viewPerso(){const p=S.pc&&pcGet(S.pc);if(p)pcPrices(p);return p?viewPersoOne(p):viewPersoList()}
function viewPersoList(){
 return `<div class="head"><h1>Mes collections</h1><span class="muted">Des collections à vous, en plus des extensions : un Pokémon, un illustrateur, un thème…</span></div>
 <form class="panel pcnew" id="pcnew"><b>Nouvelle collection</b><div class="bar" style="margin:8px 0 0"><input name="name" placeholder="Nom (ex. Mes Écrapince)" required autocomplete="off" style="flex:1 1 200px"><input name="q" placeholder="Cartes dont le nom contient… (ex. écrapince)" autocomplete="off" style="flex:1 1 220px"><button class="btn main">Créer</button></div><p class="small muted" style="margin:6px 0 0">Avec une recherche, la collection prend toutes les cartes dont le nom (français ou anglais) la contient, les prochaines sorties comprises. Vous pouvez ensuite ajouter ou retirer des cartes une à une. Sans recherche, elle démarre vide.</p></form>
 ${perso.length?`<div class="sets">${perso.map(p=>{const s=pcStats(p),c=s.l.find(x=>ownedCard.get(x.id))||s.l.at(-1);return `<button class="set pset" data-pc="${esc(p.id)}"><span class="code">${c?`<span class="pfan"><img src="${esc(imgUrl(c,'low'))}" alt="" loading="lazy" onerror="this.remove()"></span>`:''}</span><span class="nm">${esc(p.name)}${p.q?` <span class="small muted">· « ${esc(p.q)} »</span>`:''}<span class="small muted" style="display:block">${s.qty} ex. · ${eur(s.val)}${s.t>s.h?' · '+eur(s.miss)+' pour compléter':''}</span></span><span></span><span class="prog"><span class="meter"><i style="width:${s.t?s.h/s.t*100:0}%"></i></span><span class="num">${s.h}/${s.t}</span><b class="pc${s.t&&s.h>=s.t?' full':''}">${pcTxt(s.h,s.t)}</b></span></button>`}).join('')}</div>`:'<div class="empty">Aucune collection personnalisée pour l\'instant. Créez-en une ci-dessus, par exemple « Mes Écrapince » avec la recherche « écrapince ».</div>'}`}
function viewPersoOne(p){const s=pcStats(p),show=S.pcShow||'all',q=norm(S.pcq||'').trim();
 const list=show==='own'?s.l.filter(c=>ownedCard.get(c.id)):show==='miss'?s.l.filter(c=>!ownedCard.get(c.id)):s.l;
 const srt=S.pcSort==='pd'||S.pcSort==='pa'?[...list].sort((a,b)=>{const x=cardMin(a),y=cardMin(b);return !x-!y||(S.pcSort==='pd'?y-x:x-y)}):S.pcSort==='new'?[...list].reverse():list;
 const inP=new Set(s.l.map(c=>c.id)),res=q.length>=2?cards.filter(c=>q.split(/\s+/).every(w=>c.k.includes(w))).sort((a,b)=>(setById.get(b.s)?.d||'').localeCompare(setById.get(a.s)?.d||'')):[];
 return `<button class="btn sm" id="pcback">← Mes collections</button>
 <div class="sethead"><div><span class="muted">Collection personnalisée${p.t?' · créée le '+fmtDate(p.t):''}</span><h1 style="font-size:clamp(28px,4.5vw,42px);margin-top:4px">${esc(p.name)}</h1>
  <div class="bar" style="margin:8px 0 0"><label class="field" style="flex:1 1 220px">Recherche suivie (nom contenant…)<input id="pcrule" value="${esc(p.q||'')}" placeholder="aucune : cartes ajoutées une à une" autocomplete="off"></label><button class="btn sm" id="pcren">Renommer</button><button class="btn sm danger" id="pcdel">Supprimer la collection</button></div>
  ${(p.add||[]).length||(p.rm||[]).length?`<p class="small muted" style="margin:6px 0 0">${(p.add||[]).length} carte(s) ajoutée(s) à la main · ${(p.rm||[]).length} retirée(s) de la recherche${(p.rm||[]).length?' · <button class="linkbtn" id="pcrmreset">remettre les cartes retirées</button>':''}</p>`:''}</div>
  <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center"><div><div class="big">${s.h}<span class="muted" style="font-size:22px">/${s.t}</span></div><span class="small muted">cartes différentes · <b class="pc${s.t&&s.h>=s.t?' full':''}">${pcTxt(s.h,s.t)}</b></span></div><div><div class="big">${s.vh}<span class="muted" style="font-size:22px">/${s.vt}</span></div><span class="small muted">variantes · <b class="pc${s.vt&&s.vh>=s.vt?' full':''}">${pcTxt(s.vh,s.vt)}</b></span></div><div><div class="big">${s.qty}</div><span class="small muted">exemplaires</span></div><div><div class="big num" style="font-size:30px">${eur(s.val)}</div><span class="small muted">valeur Cardmarket</span></div>${s.t>s.h?`<div><div class="big num" style="font-size:30px">${eur(s.miss)}</div><span class="small muted">pour compléter (variante la moins chère)</span></div>`:''}</div></div>
 <section class="panel" style="margin-bottom:14px"><b>Évolution de la collection</b> <span class="small muted">· cartes différentes possédées, jour après jour (date d'achat, sinon d'ajout) ; pointillés : le total à réunir</span><div style="margin-top:8px">${pcChart(pcCurve(s.l),s.t)}</div></section>
 <details class="panel" style="margin-bottom:14px"${q?' open':''}><summary><b>Ajouter des cartes</b> <span class="small muted">· une à une, en plus de la recherche suivie</span></summary>
  <div class="bar" style="margin:10px 0 0"><input type="search" id="pcq" placeholder="Nom (français ou anglais) ou numéro" value="${esc(S.pcq||'')}" autocomplete="off" style="flex:1">${res.filter(c=>!inP.has(c.id)).length>1?`<button class="btn sm" id="pcaddall">Ajouter les ${res.filter(c=>!inP.has(c.id)).length} cartes trouvées</button>`:''}</div>
  ${res.length?`<div class="fres">${res.slice(0,30).map(c=>`<div class="frow"><div class="thumb"><img src="${esc(imgUrl(c,'low'))}" alt="" loading="lazy" onerror="this.remove()"></div><button class="cn" data-open="${esc(c.id)}">${esc(nameOf(c))}</button><span class="small muted">${esc(setName(setById.get(c.s)))} · ${esc(numOf(c))}</span><button class="btn sm${inP.has(c.id)?'':' main'}" data-pctog="${esc(c.id)}">${inP.has(c.id)?'Retirer':'+ Ajouter'}</button></div>`).join('')}</div>${res.length>30?`<p class="small muted">${res.length-30} autres cartes : précisez la recherche.</p>`:''}`:q.length>=2?'<p class="small muted">Aucune carte trouvée.</p>':''}</details>
 <div class="bar"><div class="seg" role="group" aria-label="Affichage">${[['all','Toutes ('+s.t+')'],['own','Possédées ('+s.h+')'],['miss','Manquantes ('+(s.t-s.h)+')']].map(([k,lab])=>`<button class="btn sm" data-pcshow="${k}" aria-pressed="${show===k}">${lab}</button>`).join('')}</div><select id="pcsort" aria-label="Tri">${opt('','Sorties : de la plus ancienne',S.pcSort||'')}${opt('new','Sorties : de la plus récente',S.pcSort)}${opt('pd','Prix : du plus cher',S.pcSort)}${opt('pa','Prix : du moins cher',S.pcSort)}</select></div>
 <div class="grid">${srt.map(c=>`<div class="pcitem">${tile(c,{set:true})}<button class="linkbtn small muted pcrm" data-pctog="${esc(c.id)}">Retirer de « ${esc(p.name)} »</button></div>`).join('')||'<div class="empty">Aucune carte. Ajoutez une recherche suivie ou des cartes une à une.</div>'}</div>`}

// Mettre une carte dans une collection ou l'en retirer (retirée d'une recherche suivie : notée dans rm)
async function pcToggle(p,id,on){p.add=p.add||[];p.rm=p.rm||[];const inQ=p.q&&byId.get(id)&&pcMatch(p.q,byId.get(id));
 if(on){p.rm=p.rm.filter(x=>x!==id);if(!inQ&&!p.add.includes(id))p.add.push(id)}else{p.add=p.add.filter(x=>x!==id);if(inQ&&!p.rm.includes(id))p.rm.push(id)}await pcSave()}
const pcHas=(p,id)=>{const c=byId.get(id);return !!c&&!(p.rm||[]).includes(id)&&((p.add||[]).includes(id)||(p.q&&pcMatch(p.q,c)))};
// Dans la fiche carte : une case par collection
function persoRow(id){if(!perso.length)return '';return `<div class="bar pcrow" id="pcrow" style="margin:0 0 8px"><span class="small muted">Mes collections :</span>${perso.map(p=>`<label class="chk small"><input type="checkbox" data-pcfiche="${esc(p.id)}"${pcHas(p,id)?' checked':''}> ${esc(p.name)}</label>`).join('')}</div>`}

async function pcClick(t){
 const o=t.closest('[data-pc]');if(o){S.pc=o.dataset.pc;S.pcq='';S.pcShow='all';render();scrollTo(0,0);return true}
 const p=S.pc&&pcGet(S.pc);
 if(t.closest('#pcback')){S.pc=null;render();return true}
 const sh=t.closest('[data-pcshow]');if(sh){S.pcShow=sh.dataset.pcshow;render();return true}
 if(!p)return false;
 const tg=t.closest('[data-pctog]');if(tg){const id=tg.dataset.pctog,on=!pcHas(p,id);await pcToggle(p,id,on);render();if(!on)toastUndo('Retirée de « '+p.name+' »',async()=>{await pcToggle(p,id,true);render()});return true}
 if(t.closest('#pcaddall')){const q=norm(S.pcq||'').trim();const l=cards.filter(c=>q.split(/\s+/).every(w=>c.k.includes(w))&&!pcHas(p,c.id));for(const c of l)await pcToggle(p,c.id,true);render();toast(l.length+' carte(s) ajoutée(s) à « '+p.name+' »');return true}
 if(t.closest('#pcrmreset')){p.rm=[];await pcSave();render();return true}
 if(t.closest('#pcren')){const n=(prompt('Nouveau nom de la collection',p.name)||'').trim();if(n){p.name=n;await pcSave();render()}return true}
 if(t.closest('#pcdel')){const i=perso.indexOf(p);perso.splice(i,1);await pcSave();S.pc=null;render();toastUndo('Collection « '+p.name+' » supprimée',async()=>{perso.splice(i,0,p);await pcSave();render()});return true}
 return false}
async function pcChange(t){const p=S.pc&&pcGet(S.pc);
 if(t.id==='pcsort'){S.pcSort=t.value;render();return true}
 if(t.id==='pcrule'&&p){p.q=t.value.trim();pcAsked.delete(p.id);await pcSave();render();toast(p.q?'Recherche suivie : « '+p.q+' »':'Plus de recherche suivie');return true}
 return false}
async function pcSubmit(f){const d=new FormData(f),name=String(d.get('name')||'').trim(),q=String(d.get('q')||'').trim();if(!name)return;
 const p={id:uid(),name,q,add:[],rm:[],t:ymd()};perso.push(p);await pcSave();S.pc=p.id;render();scrollTo(0,0);toast('Collection « '+name+' » créée'+(q?' : '+pcCards(p).length+' cartes':''))}
