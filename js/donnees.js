/* Classeur YGO : achats, données quotidiennes, courbes, historique des prix, méta, archétypes (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Achats recommandés ---------- */
function cheapestPrint(c){let best=null;for(const p of c.s){const m=cmOf(c.id,p[1],p[2]);if(m.kind!=='min'&&m.v>0&&(!best||m.v<best.v))best={v:m.v,kind:m.kind,code:p[1],rar:p[2]}}return best}
function buyItems(){const items=[];
 if(S.buySrc!=='sets'){const need=new Map();
  if(S.buySrc!=='wish')for(const d of decks){const cnt=new Map();for(const id of allIds(d))cnt.set(id,(cnt.get(id)||0)+1);for(const [id,n] of cnt){const x=need.get(id)||{n:0,decks:[]};x.n=Math.max(x.n,n);x.decks.push(d.name);need.set(id,x)}}
  if(S.buySrc!=='decks')for(const [k,n] of Object.entries(wish)){const id=+k,x=need.get(id)||{n:0,decks:[]};x.n=Math.max(x.n,n);x.w=true;need.set(id,x)}
  for(const [id,x] of need){const c=byId.get(id);if(!c)continue;const q=x.n-(ownedCard.get(id)||0);if(q<=0)continue;const b=cheapestPrint(c);
   items.push({c,q,code:b?.code||'',rar:b?.rar||'',v:b?b.v:(c.p||0),kind:b?b.kind:'min',why:[x.w?'♥ Liste de souhaits':'',x.decks.length?'Deck'+(x.decks.length>1?'s':'')+' : '+x.decks.join(', '):''].filter(Boolean).join(' · '),src:x.decks.length?'deck':'wish'})}}
 const deckKeys=new Set(items.map(x=>pk(x.code,x.rar)));if(S.buySrc!=='decks'&&S.buySrc!=='wish'){for(const st of sets){if(!st.prints.some(p=>ownedPrint.get(p.k)))continue;
  for(const p of st.prints){if(ownedPrint.get(p.k)||deckKeys.has(p.k))continue;const m=cmOf(p.c.id,p.code,p.rar);items.push({c:p.c,q:1,code:p.code,rar:p.rar,v:m.v,kind:m.kind,why:'Compléter '+st.set_name,src:'set'})}}}
 const q=norm(S.buyQ),mx=parseFloat(String(S.buyMax).replace(',','.'));
 return items.filter(x=>(!q||x.c.k.includes(q)||norm(x.why+' '+x.code).includes(q))&&(!(mx>0)||(x.v>0&&x.v<=mx)))
  .sort((a,b)=>(a.v>0?0:1)-(b.v>0?0:1)||a.v-b.v||nameOf(a.c).localeCompare(nameOf(b.c),'fr'))}
function wantsText(list,withExp){const m=new Map();
 for(const x of list){const exp=(x.src==='set'||withExp)&&x.code?(x.c.s.find(p=>p[1]===x.code&&p[2]===x.rar)?.[0]||''):'';const key=x.c.n+'|'+exp;const o=m.get(key)||{n:x.c.n,exp,q:0,rars:new Set()};o.q+=x.q;if(x.rar&&exp)o.rars.add(x.rar);m.set(key,o)}
 return [...m.values()].map(o=>o.q+'x '+o.n+(o.exp?' ('+o.exp+')':'')).join('\n')}
function sellersBlock(all,fit){const scope=S.wantScope==='budget'&&fit.size?'budget':'all';const list=scope==='budget'?all.filter(x=>fit.has(x)):all;const txt=wantsText(list,S.wantExp);const lines=txt?txt.split('\n').length:0;
 const withRar=list.filter(x=>x.src==='set'&&x.rar).length;
 return `<section class="sellers" id="sellers"><div><h2>Trouver les meilleurs vendeurs</h2><p class="muted">L'application n'a pas accès aux offres des vendeurs. Cardmarket a deux outils pour ça : l'<b>Assistant d'achat</b>, qui cherche la combinaison de vendeurs la moins chère, et <b>Vendeurs avec le plus de cartes</b>, qui montre qui a le plus de cartes de votre liste (moins de frais de port). Tous deux partent d'une liste de souhaits. L'application prépare cette liste pour vous :</p>
 <ol><li>Cliquez sur <b>Copier la liste</b> ci-contre.</li><li>Sur <a href="https://www.cardmarket.com/fr/YuGiOh" target="_blank" rel="noopener" style="color:inherit">Cardmarket</a>, connectez-vous, ouvrez vos <b>listes de souhaits</b> (« Wants », dans le menu des achats) et créez une nouvelle liste.</li><li>Collez la liste dans le champ de liste de deck, puis cliquez sur le bouton vert <b>Ajouter</b>. Cardmarket indique les cartes ajoutées et celles qu'il n'a pas reconnues.</li><li>Lancez l'<b>Assistant d'achat</b> depuis la liste, ou descendez jusqu'à <b>Vendeurs avec le plus de cartes</b> en bas de la liste.</li></ol>
 <p class="note">Limites de Cardmarket : il faut être connecté, l'Assistant d'achat est limité à 10 utilisations par jour, et « tout ajouter au panier » demande 6 achats déjà terminés sur le compte. <a href="https://help.cardmarket.com/en/how-to-add-a-ygo-decklist-to-wants" target="_blank" rel="noopener" style="color:inherit">Aide Cardmarket</a></p></div>
 <div><div class="bar" style="margin-top:0"><select id="wscope" aria-label="Cartes à inclure">${opt('all','Toute la liste affichée ('+all.reduce((t,x)=>t+x.q,0)+' cartes)',scope)}${fit.size?opt('budget','Seulement mon budget ('+[...fit].reduce((t,x)=>t+x.q,0)+' cartes)',scope):''}</select>
 <label class="chk"><input type="checkbox" id="wexp"${S.wantExp?' checked':''}> Préciser l'extension aussi pour les decks</label></div>
 <textarea id="wtext" readonly aria-label="Liste pour Cardmarket">${esc(txt)}</textarea>
 <div class="bar"><button class="btn main" id="wcopy"${lines?'':' disabled'}>Copier la liste (${lines} ligne${lines>1?'s':''})</button></div>
 <p class="small muted">Noms en anglais, une carte par ligne. Pour les decks, sans extension : Cardmarket cherche alors la version la moins chère, toutes extensions confondues. Pour compléter une extension, le nom de l'extension est ajouté${withRar?', mais pas la rareté : Cardmarket ne la lit pas dans ce format. Vérifiez la rareté dans la liste de souhaits, ou utilisez les boutons Cardmarket ↗ du tableau':''}.</p></div></section>`}
function buyLink(x){return x.code?cmLink(x.c.id,x.code,x.rar,S.buyLang):'https://www.cardmarket.com/fr/YuGiOh/Products/Search?searchString='+encodeURIComponent(x.c.n)}
function viewBuy(){const all=buyItems(),list=all.slice(0,S.buyN);const total=all.reduce((t,x)=>t+x.v*x.q,0),nCards=all.reduce((t,x)=>t+x.q,0);
 const bud=parseFloat(String(S.buyBudget).replace(',','.'));let spent=0,fitN=0,fitCards=0;const fit=new Set();
 if(bud>0)for(const x of all){if(!(x.v>0))continue;const cost=x.v*x.q;if(spent+cost>bud)break;spent+=cost;fit.add(x);fitN++;fitCards+=x.q}
 const startedSets=sets.filter(st=>st.prints.some(p=>ownedPrint.get(p.k))).length;
 return `<div class="head"><h1>Achats recommandés</h1>${all.length?'<a class="btn sm" href="#sellers" onclick="event.preventDefault();document.getElementById(\'sellers\').scrollIntoView({behavior:\'smooth\'})">Meilleurs vendeurs ↓</a>':''}<span class="muted">Les cartes manquantes les moins chères d'abord${cmg?' · guide Cardmarket du '+fmtDate(cmg.date.slice(0,10)):''}</span></div>
 <div class="buyhead"><div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:0"><div class="stat"><b class="num">${nCards.toLocaleString('fr-FR')}</b><span>cartes manquantes</span></div><div class="stat"><b class="num">${eur(total)}</b><span>pour tout obtenir (estimation)</span></div><div class="stat"><b class="num">${decks.length}</b><span>deck${decks.length>1?'s':''} suivis</span></div><div class="stat"><b class="num">${startedSets}</b><span>extensions commencées</span></div></div>
 <div class="budget"><label class="field">Mon budget (€)<input type="number" id="bbud" min="0" step="1" placeholder="ex. 20" value="${esc(S.buyBudget)}" inputmode="decimal"></label>${bud>0?`<div style="margin-top:12px"><div class="big num">${fitCards}</div><span class="muted">carte${fitCards>1?'s':''} obtenue${fitCards>1?'s':''} en prenant les moins chères, pour ${eur(spent)}. Elles sont surlignées dans la liste.</span></div>`:'<p class="small muted" style="margin:10px 0 0">Indiquez un budget : l\'application vous dit combien de cartes manquantes il permet d\'acheter, en commençant par les moins chères.</p>'}</div></div>
 <div class="bar"><select id="bsrc">${opt('all','Decks, extensions et souhaits',S.buySrc)}${opt('decks','Seulement mes decks',S.buySrc)}${opt('sets','Seulement compléter mes extensions',S.buySrc)}${opt('wish','Seulement ma liste de souhaits',S.buySrc)}</select>
 <input type="search" id="bq" placeholder="Filtrer : carte, deck, extension" value="${esc(S.buyQ)}" style="flex:1 1 200px">
 <input type="number" id="bmax" min="0" step="0.5" placeholder="Prix max (€)" value="${esc(S.buyMax)}" style="width:140px" inputmode="decimal">
 <select id="blang" aria-label="Langue des offres Cardmarket">${opt('FR','Offres en français',S.buyLang)}${opt('EN','Offres en anglais',S.buyLang)}${opt('','Toutes langues',S.buyLang)}</select></div>
 ${cmg?'':'<p class="small" style="color:var(--bad)">Guide des prix Cardmarket non importé : les prix sont les minimums de chaque carte et les liens ouvrent une recherche par nom. Importez le guide dans Réglages pour avoir le prix et le lien de chaque version.</p>'}
 ${all.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th class="th"></th><th>Carte</th><th>Version</th><th>Pourquoi</th><th class="r">Qté</th><th class="r">Prix unitaire</th><th class="r">Total</th><th></th></tr></thead><tbody>${list.map(x=>`<tr class="${fit.has(x)?'fit':''}"><td class="th"><div class="thumb"><img data-k="s${x.c.im[0]||x.c.id}" alt=""></div></td><td><button class="cn" data-open="${x.c.id}" data-code="${esc(x.code)}" data-rar="${esc(x.rar)}">${esc(nameOf(x.c))}</button></td><td>${x.code?`<span class="num">${esc(x.code)}</span> <span class="small muted">${esc(rarFr(x.rar))}</span>`:'<span class="small muted">version la moins chère</span>'}</td><td><span class="why">${esc(x.why)}</span></td><td class="r num">${x.q}</td><td class="r num"><span class="cm${x.kind==='min'?' ap':''}">${x.v>0?({min:'dès ',est:'≈ '}[x.kind]||'')+eur(x.v):'—'}</span></td><td class="r num">${x.v>0?eur(x.v*x.q):'—'}</td><td><a class="cmbtn${x.code?'':' ap'}" href="${buyLink(x)}" target="_blank" rel="noopener">Cardmarket ↗</a></td></tr>`).join('')}</tbody></table></div>
 ${all.length>S.buyN?'<div class="more"><button class="btn" id="bmore">Afficher plus</button></div>':''}${sellersBlock(all,fit)}<p class="small muted">Pour les decks, la quantité tient compte de ce que vous possédez déjà (toutes versions confondues) ; une carte utilisée dans plusieurs decks n'est comptée qu'une fois, avec le plus grand nombre demandé. Pour les extensions commencées, chaque version (code + rareté) manquante est proposée.</p>`
 :`<div class="empty">${decks.length||startedSets?'Rien à acheter avec ces filtres : vous avez tout ce qu\'il faut.':'Créez un deck ou commencez une extension pour recevoir des recommandations d\'achat.'}</div>`}`}

/* ---------- Données quotidiennes (GitHub Actions) ---------- */
// La tâche quotidienne publie data/latest.json, data/prices.json, data/hist/<extension Cardmarket>.json, data/meta.json.
const DATA='data/';
let live=null,metaData=null,syncing=false,news=null;
const histCache=new Map();
const canAuto=()=>location.protocol.startsWith('http');
async function syncDaily(force){if(!canAuto()||syncing)return;syncing=true;let changed=false;
 try{const r=await fetch(DATA+'latest.json',{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);live=await r.json();
  // Base de cartes publiée chaque jour : reprise seulement si son contenu a changé (empreinte) et qu'elle est plus récente que la base de l'appareil
  const lb=live.base;if(lb&&lb.hash&&(!meta||(meta.hash!==lb.hash&&lb.date>(meta.date||'')))){const b=await (await fetch(DATA+'base.json',{cache:'no-cache'})).json();
   if(b&&Array.isArray(b.cards)&&b.cards.length>10000){const old=cards?new Set(cards.map(c=>c.id)):null,okB=old?decks.filter(d=>fmtOf(d)!=='fun'&&!deckIssues(d).length):[];await setBase(b.cards,b.sets,{...b.meta,hash:lb.hash,auto:true});
    const broken=okB.filter(d=>deckIssues(d).length);if(broken.length)setTimeout(()=>toast('Banlist : '+(broken.length>1?broken.length+' de vos decks ne sont plus valides':'votre deck « '+broken[0].name+' » n\'est plus valide')),2500);
    const nb=old?cards.filter(c=>!old.has(c.id)).length:0;toast(old?'Base de cartes à jour'+(nb?' : '+nb+' nouvelle(s) carte(s)':''):cards.length.toLocaleString('fr-FR')+' cartes enregistrées');if(!old)ypSync();changed=true}}
  // Nouveautés datées (cartes et extensions apparues dans la base ces 60 derniers jours)
  const ln=live.news,nk=ln&&JSON.stringify(ln);if(ln&&(force||news?.key!==nk)){const n=await (await fetch(DATA+'new.json',{cache:'no-cache'})).json();if(n&&n.c){news={...n,day:ln.day,key:nk};await dput('kv','news',news);changed=true}}
  const lp=live.prices;if(lp&&(force||!cmg||(cmg.auto?cmg.date!==lp.date:lp.date>=cmg.date))){const p=await (await fetch(DATA+'prices.json',{cache:'no-cache'})).json();if(p&&p.map){cmg={...p,auto:true};await dput('kv','cmguide',cmg);histCache.clear();colHistMemo=null;changed=true}}
  const lm=live.meta;if(lm&&(force||!metaData||metaData.updated!==lm.updated)){const m=await (await fetch(DATA+'meta.json',{cache:'no-cache'})).json();if(m&&Array.isArray(m.decks)){metaData=m;await dput('kv','metadecks',m);changed=true}}
  settings.lastSync=Date.now();await dput('kv','settings',settings);
 }catch(e){console.warn('Données quotidiennes indisponibles',e);live=live||{error:e.message}}
 syncing=false;if(changed||S.view==='reglages')render();if(force)toast(changed?'Données mises à jour':'Déjà à jour');else priceAlertToast()}
// Une fois par nouveau guide des prix : prévenir si des cartes possédées ou souhaitées ont beaucoup bougé
async function priceAlertToast(){if(!cmg?.date||settings.alertSeen===cmg.date)return;settings.alertSeen=cmg.date;await dput('kv','settings',settings);
 const m=priceMoves(),h=wishHits(),n=m?m.up.length+m.down.length:0,msg=[];if(h.length)msg.push('♥ '+h.length+' souhait'+(h.length>1?'s':'')+' sous votre prix cible');if(n)msg.push(n+' de vos cartes ont bougé de plus de '+m.th+' % (moyenne '+m.basis+')');if(msg.length)toast(msg.join(' · ')+' : voir Collection')}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-(settings.lastSync||0)>3*3600e3)syncDaily()});
function autoStatus(){if(!canAuto())return '<p class="muted">Indisponible quand l\'appli est ouverte comme fichier : ouvrez-la depuis son adresse en ligne (GitHub Pages). Le guide des prix peut toujours être importé à la main ci-dessous.</p>';
 if(!live)return '<p class="muted">Vérification…</p>';
 if(!live.built)return `<p class="muted">Pas encore de données automatiques sur ce site${live.error?' ('+esc(live.error)+')':''} : la tâche quotidienne GitHub Actions n'a pas encore tourné, ou le site n'est pas publié par elle (voir README).</p>`;
 return `<p>Chaque matin, une tâche GitHub Actions télécharge le guide des prix Cardmarket et les decks du top des tournois ; la base de cartes (nouvelles cartes annoncées, banlist) est vérifiée 4 fois par jour (6 h, 12 h, 18 h, minuit). L'appli récupère tout cela toute seule à l'ouverture.</p><ul class="small" style="margin:0">${live.base?`<li>Base de cartes : ${live.base.cards.toLocaleString('fr-FR')} cartes, changée le ${new Date(live.base.date).toLocaleDateString('fr-FR')}${live.news?' · '+live.news.cards+' nouvelle(s) carte(s) en 60 jours':''}${meta?.hash===live.base.hash?' · à jour sur cet appareil':''}</li>`:''}${live.prices?`<li>Prix Cardmarket du ${fmtDate(live.prices.day)} · ${(live.prices.stats.exact+live.prices.stats.est).toLocaleString('fr-FR')} versions reliées · historique des prix depuis le premier passage</li>`:''}${live.meta?`<li>Decks du top : ${live.meta.count.toLocaleString('fr-FR')} listes, mises à jour le ${new Date(live.meta.updated).toLocaleDateString('fr-FR')}</li>`:''}<li>Dernier passage : ${new Date(live.built).toLocaleString('fr-FR')}${live.errors?.length?' · <span style="color:var(--bad)">'+esc(live.errors.join(' ; '))+'</span>':''}</li></ul>`}
function histShard(exp){if(!histCache.has(exp))histCache.set(exp,fetch(DATA+'hist/'+exp+'.json').then(r=>r.ok?r.json():null).catch(()=>null));return histCache.get(exp)}

/* ---------- Courbes ---------- */
const charts=new Map();let chartSeq=0;
const ddmm=d=>{const [y,m,j]=d.split('-');return j+'/'+m+'/'+y.slice(2)};
const pct=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';
const chgCls=v=>v>0.05?'up':v<-0.05?'down':'muted';
// Courbe(s) dans le temps. lines : [{name, c (couleur), pts:[["AAAA-MM-JJ", valeur]…]}], une seule échelle.
// Le SVG est dessiné une fois le bloc en place, à sa largeur réelle (le texte garde sa taille).
function lineChart(lines,o={}){lines=lines.filter(l=>l.pts.length);if(lines.flatMap(l=>l.pts).length<2)return'';
 const id='ch'+(++chartSeq);if(charts.size>40)charts.delete(charts.keys().next().value);charts.set(id,{lines,o});
 return `<div class="chart" data-chart="${id}" style="min-height:160px"></div>`}
function drawChart(el){const spec=charts.get(el.dataset.chart);if(!spec)return;const {lines,o}=spec;const all=lines.flatMap(l=>l.pts);
 const W=Math.max(260,Math.round(el.clientWidth||600)),H=o.h||Math.round(Math.min(300,Math.max(170,W*.42))),P={l:52,r:14,t:12,b:24};
 const T=d=>Date.parse(d);const xs=all.map(p=>T(p[0])),ys=all.map(p=>p[1]);
 let x0=Math.min(...xs),x1=Math.max(...xs);if(x1===x0){x0-=864e5;x1+=864e5}
 let y0=o.zero?0:Math.min(...ys),y1=Math.max(...ys);if(y1===y0){y1=y0*1.1+1;if(!o.zero)y0=Math.max(0,y0*.9-1)}const pad=(y1-y0)*.1;y1+=pad;if(!o.zero)y0=Math.max(0,y0-pad);
 const X=t=>P.l+(t-x0)/(x1-x0)*(W-P.l-P.r),Y=v=>H-P.b-(v-y0)/(y1-y0)*(H-P.t-P.b);const f=o.fmt||(v=>v);
 const ticks=[y0,(y0+y1)/2,y1].map(v=>`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${P.l-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${esc(f(v,true))}</text>`).join('');
 const path=l=>l.pts.map((p,i)=>(i?'L':'M')+X(T(p[0])).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('');
 const one=lines.length===1,l0=lines[0],lp=l0.pts[l0.pts.length-1];
 const area=one?`<path d="${path(l0)}L${X(T(lp[0])).toFixed(1)} ${H-P.b}L${X(T(l0.pts[0][0])).toFixed(1)} ${H-P.b}Z" fill="${l0.c}" opacity=".12"/>`:'';
 const ends=lines.map(l=>{const p=l.pts[l.pts.length-1];return `<circle cx="${X(T(p[0])).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${l.c}" stroke="var(--sf)" stroke-width="2"/>`}).join('');
 spec.g={lines,X,Y,T,W,H,P,f,x0,x1};el.style.minHeight='';el.dataset.w=W;
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'Courbe')}">${ticks}${area}${lines.map(l=>`<path d="${path(l)}" fill="none" stroke="${l.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}${ends}<text x="${P.l}" y="${H-6}">${ddmm(new Date(x0).toISOString().slice(0,10))}</text><text x="${W-P.r}" y="${H-6}" text-anchor="end">${ddmm(new Date(x1).toISOString().slice(0,10))}</text><line class="cx" y1="${P.t}" y2="${H-P.b}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/><g class="hov"></g></svg><div class="tip"></div>`}
// dessine les courbes nouvellement insérées, et les redessine si leur largeur change
let chartRaf=0;const drawCharts=()=>{chartRaf=0;for(const el of document.querySelectorAll('.chart[data-chart]')){if(!el.isConnected||!el.clientWidth)continue;if(el.dataset.w!=String(Math.max(260,Math.round(el.clientWidth))))drawChart(el)}};
// setTimeout plutôt que requestAnimationFrame : ce dernier est suspendu quand la page n'est pas affichée
const queueCharts=()=>{if(!chartRaf)chartRaf=setTimeout(drawCharts,30)};
new MutationObserver(queueCharts).observe(document.body,{childList:true,subtree:true});addEventListener('resize',queueCharts);
// Camembert (anneau) : parts [{name, v, c}] ; écart de 2 px entre les parts
function donut(parts,o={}){const tot=parts.reduce((t,p)=>t+p.v,0);if(!tot)return'';const R=80,w=30,C=2*Math.PI*R;let acc=0;
 const segs=parts.map(p=>{const len=p.v/tot*C,gap=parts.length>1?Math.min(2,len/2):0;const s=`<circle r="${R}" cx="110" cy="110" fill="none" stroke="${p.c}" stroke-width="${w}" stroke-dasharray="${(len-gap).toFixed(2)} ${(C-len+gap).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 110 110)" data-tip="${esc(p.name+' : '+p.v+' top'+(p.v>1?'s':'')+' · '+(p.v/tot*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %')}" style="cursor:default"/>`;acc+=len;return s}).join('');
 return `<div class="chart" style="max-width:240px;margin:auto"><svg viewBox="0 0 220 220" role="img" aria-label="${esc(o.label||'Répartition')}">${segs}<text x="110" y="106" text-anchor="middle" style="font:700 34px 'Barlow Condensed';fill:var(--ink)">${tot}</text><text x="110" y="128" text-anchor="middle">${esc(o.unit||'')}</text></svg><div class="tip"></div></div>`}
function chartHover(e){const ch=e.target.closest?.('.chart');if(!ch)return;const tip=ch.querySelector('.tip');const r=ch.getBoundingClientRect();
 const seg=e.target.closest('[data-tip]');if(seg){tip.textContent=seg.dataset.tip;tip.style.display='block';tip.style.left=(e.clientX-r.left)+'px';tip.style.top=(e.clientY-r.top)+'px';return}
 const g=charts.get(ch.dataset.chart)?.g;if(!g){tip.style.display='none';return}const svg=ch.querySelector('svg'),k=g.W/r.width;
 const t=g.x0+((e.clientX-r.left)*k-g.P.l)/(g.W-g.P.l-g.P.r)*(g.x1-g.x0);
 const near=g.lines.map(l=>{let b=l.pts[0];for(const p of l.pts)if(Math.abs(g.T(p[0])-t)<Math.abs(g.T(b[0])-t))b=p;return{l,p:b}});
 const x=g.X(g.T(near[0].p[0]));const cx=svg.querySelector('.cx');cx.setAttribute('x1',x);cx.setAttribute('x2',x);cx.setAttribute('visibility','visible');
 svg.querySelector('.hov').innerHTML=near.map(n=>`<circle cx="${g.X(g.T(n.p[0])).toFixed(1)}" cy="${g.Y(n.p[1]).toFixed(1)}" r="5" fill="${n.l.c}" stroke="var(--sf)" stroke-width="2"/>`).join('');
 tip.innerHTML='<b>'+fmtDate(near[0].p[0])+'</b>'+near.sort((a,b)=>b.p[1]-a.p[1]).map(n=>'<br>'+(g.lines.length>1?esc(n.l.name)+' : ':'')+esc(g.f(n.p[1]))).join('');
 tip.style.display='block';tip.style.left=(x/k)+'px';tip.style.top=(Math.min(...near.map(n=>g.Y(n.p[1])))/k)+'px'}
function chartLeave(e){const ch=e.target.closest?.('.chart');if(!ch||ch.contains(e.relatedTarget))return;ch.querySelector('.tip').style.display='none';const svg=ch.querySelector('svg');svg.querySelector('.cx')?.setAttribute('visibility','hidden');const h=svg.querySelector('.hov');if(h)h.innerHTML=''}
for(const root of [document.getElementById('view'),document.getElementById('dlg')]){root.addEventListener('pointermove',chartHover);root.addEventListener('pointerout',chartLeave)}

/* ---------- Historique des prix ---------- */
const PER=[[7,'1 sem.'],[30,'1 mois'],[90,'3 mois'],[365,'1 an'],[0,'Tout']];
// Bloc courbe + variations sélectionnables. key : clé de S qui garde la période choisie (hp fiche carte, chp collection).
function histBlock(ser,key,label){const sel=+S[key];const last=ser[ser.length-1];
 const ch=PER.map(([d])=>d?YGO.changeOver(ser,d):(ser.length>1?{pct:(last[1]-ser[0][1])/ser[0][1]*100,from:ser[0][0],a:ser[0][1],b:last[1]}:null));
 const i=PER.findIndex(p=>p[0]===sel),c=ch[i];const from=sel?new Date(Date.parse(last[0])-sel*864e5).toISOString().slice(0,10):'';
 /* la courbe part du point de comparaison */const win=ser.filter(p=>!sel||p[0]>=(c&&c.from<from?c.from:from));const pts=win.length>=2?win:ser;
 return `<div class="periods" role="group" aria-label="Période">${PER.map(([d,l],j)=>`<button type="button" data-per="${key}|${d}" aria-pressed="${d===sel}">${l}<b class="${ch[j]?chgCls(ch[j].pct):''}">${ch[j]&&isFinite(ch[j].pct)?pct(ch[j].pct):'—'}</b></button>`).join('')}</div>
 ${c&&isFinite(c.pct)?`<div><span class="chg ${chgCls(c.pct)}">${pct(c.pct)}</span> <span class="small muted">de ${eur(c.a)} à ${eur(c.b)} depuis le ${fmtDate(c.from)}${c.partial?' (historique plus court que la période)':''}</span></div>`:`<p class="small muted">Pas encore assez d'historique pour cette période.</p>`}
 ${lineChart([{name:label,c:'var(--gold)',pts}],{fmt:v=>eur(v),label:label+' : évolution',inset:key==='hp'?90:70,max:key==='hp'?520:900})}`}
let curHist=null;
async function loadHist(cd,r){const el=$('#hist');if(!el)return;const k=pk(cd,r),g=cmg?.map?.[k];curHist={k,g,ser:null};if(!g||!g[4]){el.innerHTML='';return}
 el.innerHTML=histHTML();if(!(g[7]&&canAuto()))return;const sh=await histShard(g[7]);if(curHist?.k!==k)return;curHist.ser=YGO.historySeries(sh,g[4]);const el2=$('#hist');if(el2)el2.innerHTML=histHTML()}
function histHTML(){const {g,ser}=curHist;const avg=[[g[6],'hier'],[g[5],'7 j'],[g[2],'30 j']].filter(x=>x[0]>0);
 const vs=g[2]>0&&g[0]>0?(g[0]-g[2])/g[2]*100:null;
 const avgTxt=avg.length?`<p class="small muted" style="margin:6px 0 0">Moyennes de vente Cardmarket : ${avg.map(([v,l])=>l+' '+eur(v)).join(' · ')}${vs!=null?` · tendance <span class="${chgCls(vs)}">${pct(vs)}</span> par rapport à la moyenne 30 j`:''}</p>`:'';
 if(ser&&ser.length>=2)return `<b>Évolution du prix</b>${histBlock(ser,'hp','Prix tendance')}${avgTxt}`;
 return `<b>Évolution du prix</b><p class="small muted" style="margin:4px 0 0">${!canAuto()?'La courbe est disponible quand l\'appli est ouverte depuis son adresse en ligne (mise à jour automatique).':ser&&ser.length===1?'Historique commencé le '+fmtDate(ser[0][0])+' : la courbe se remplit un peu plus chaque jour.':cmg?.auto?'Chargement de l\'historique…':'L\'historique est tenu par la mise à jour automatique quotidienne.'}</p>${avgTxt}`}
let colHistMemo=null;
async function fillColHist(){const el=$('#colhist');if(!el)return;
 const items=[];for(const e of col){const g=cmg?.map?.[pk(e.code,e.rarity)];if(g&&g[4]&&g[7])items.push({id:g[4],exp:g[7],q:e.qty})}
 if(!items.length){el.innerHTML='<h2>Évolution de la valeur</h2><p class="small muted">Aucune de vos versions n\'est encore reliée au guide des prix.</p>';return}
 const key=cmg.date+'|'+items.map(x=>x.id+'x'+x.q).sort().join(',');
 if(colHistMemo?.key!==key){el.innerHTML='<h2>Évolution de la valeur</h2><p class="small muted">Calcul de l\'évolution…</p>';
  const exps=[...new Set(items.map(x=>x.exp))],shards=new Map();for(let i=0;i<exps.length;i+=6)await Promise.all(exps.slice(i,i+6).map(async x=>shards.set(x,await histShard(x))));
  const per=items.map(x=>({q:x.q,s:YGO.historySeries(shards.get(x.exp),x.id)})).filter(x=>x.s.length);const days=[...new Set(per.flatMap(x=>x.s.map(p=>p[0])))].sort();
  // valeur d'un jour : dernier prix connu de chaque version à cette date (le premier connu avant son entrée dans l'historique)
  const ser=days.map(d=>{let t=0;for(const x of per){let v=x.s[0][1];for(const p of x.s){if(p[0]<=d)v=p[1];else break}t+=v*x.q}return [d,Math.round(t*100)/100]});
  colHistMemo={key,ser,n:per.length,total:items.length}}
 const el2=$('#colhist');if(!el2)return;const {ser,n,total}=colHistMemo;
 el2.innerHTML=`<h2>Évolution de la valeur</h2>${ser.length>=2?histBlock(ser,'chp','Valeur de la collection'):`<p class="small muted">${ser.length?'Historique commencé le '+fmtDate(ser[0][0])+' : la courbe se remplit un peu plus chaque jour.':'Pas encore d\'historique.'}</p>`}<p class="small muted" style="margin:6px 0 0">Prix tendance Cardmarket de chaque version × quantité · ${n} version${n>1?'s':''} sur ${total} avec historique.</p>`}

/* ---------- Méta (decks du top des tournois, YGOPRODeck) ---------- */
let imgIndex=null;
const cardOf=id=>byId.get(+id)||(imgIndex||(imgIndex=new Map(cards.flatMap(c=>c.im.map(i=>[i,c]))))).get(+id);
const metaYdk=d=>['#created by Classeur YGO · '+d.n+' · '+d.t,'#main',...d.m,'#extra',...d.e,'!side',...d.s].join('\n')+'\n';
const PLACE_FR={Winner:'Vainqueur','Runner-Up':'Finaliste'};
const placeTxt=p=>PLACE_FR[p]||p||'—';
const PLACES={all:[99,'Tous les tops'],top8:[8,'Top 8 et mieux'],top4:[4,'Top 4 et mieux'],win:[1,'Vainqueurs']};
// couleur fixe par archétype : les 7 plus joués sur les 90 derniers jours, puis « Autres » (ne dépend pas des filtres)
let metaColors=null;
function metaColor(a){if(!metaColors||metaColors.src!==metaData){const from=ymd(new Date(Date.now()-90*864e5));const top=YGO.metaStats(metaData.decks.filter(d=>d.d>=from));metaColors={src:metaData,m:new Map(top.slice(0,7).map((x,i)=>[x.a,'var(--s'+(i+1)+')']))}}return metaColors.m.get(a)||'var(--other)'}
function metaOwned(d){const need=new Map();for(const id of d.m.concat(d.e,d.s)){const c=cardOf(id);if(c)need.set(c.id,(need.get(c.id)||0)+1)}let tot=0,have=0;for(const [id,n] of need){tot+=n;have+=Math.min(n,ownedCard.get(id)||0)}return tot?Math.round(have/tot*100):0}
/* ---------- Cartes jouées par archétype (Méta, comparaison de deck) ---------- */
// Comme les sites de méta : pour les listes d'un archétype, part des listes qui jouent chaque carte et exemplaires moyens
const USE_GRP=[[.8,'Cœur du deck','dans au moins 80 % des listes'],[.4,'Fréquentes','40 à 79 % des listes'],[.15,'Options','15 à 39 % des listes'],[0,'Rares','moins de 15 % des listes']];
const USE_SEC={m:'Main Deck',e:'Extra Deck',s:'Side Deck'};
const canonId=id=>cardOf(id)?.id||+id;
const fmt1=v=>v.toLocaleString('fr-FR',{maximumFractionDigits:1});
// xs : entrées de YGO.cardUsage ; last(x) : contenu de la dernière colonne (par défaut : possédé)
function usageRows(xs,last){return xs.map(x=>{const c=byId.get(x.id),p=Math.round(x.pct*100),need=Math.max(1,Math.round(x.avg)),own=c?ownedCard.get(c.id)||0:0;
 const dist=[1,2,3].map(i=>x.dist[i]?`${i}× ${Math.round(x.dist[i]/x.decks*100)} %`:'').filter(Boolean).join(' · ');
 return `<tr><td><div class="dcell">${thumb(c)}<div>${c?`<button class="cn" data-open="${c.id}">${esc(nameOf(c))}</button>`:'Carte inconnue #'+esc(x.id)}<div class="small muted">${dist}</div></div></div></td><td class="ubar"><span style="width:${Math.max(1,p)}%"></span></td><td class="r num">${p} %</td><td class="r num">${x.decks?'×'+fmt1(x.avg):'—'}</td><td class="r num">${last?last(x):`<span class="${own>=need?'okc':'noc'}">${own>=need?'✓':own+'/'+need}</span>`}</td></tr>`}).join('')}
function usageTable(xs,_,lastHead){return `<div class="scroll"><table class="tbl utbl"><thead><tr><th>Carte</th><th class="ubar"></th><th class="r">Listes</th><th class="r">Ex. moyens</th><th class="r">${lastHead||'Possédé'}</th></tr></thead><tbody>${xs}</tbody></table></div>`}
function usagePanel(decks,a){if(!decks.length)return '';const u=YGO.cardUsage(decks,canonId),k=S.usec in USE_SEC?S.usec:'m',xs=u[k];
 let body='';for(let i=0;i<USE_GRP.length;i++){const [min,lab,sub]=USE_GRP[i],max=i?USE_GRP[i-1][0]:2,g=xs.filter(x=>x.pct>=min&&x.pct<max);if(!g.length)continue;
  const hide=min===0&&!S.uall&&g.length>0;body+=`<tr class="ugrp"><th colspan="5">${lab} · ${g.length} carte${g.length>1?'s':''} <span class="small muted">${sub}</span>${min===0?` <button class="btn sm" id="uall">${S.uall?'Masquer':'Afficher'}</button>`:''}</th></tr>`+(hide?'':usageRows(g))}
 return `<div class="panel" style="margin-top:16px"><h2>Cartes jouées · ${esc(a)}</h2><p class="small muted" style="margin:0 0 8px">${u.n} liste${u.n>1?'s':''} sur la période et le classement choisis. Listes : part des listes qui jouent la carte ; ex. moyens : exemplaires quand elle est jouée (détail 1×, 2×, 3× sous le nom).</p>
 <div class="bar seg" role="group" aria-label="Partie du deck">${Object.entries(USE_SEC).map(([s,l])=>`<button class="btn sm" data-usec="${s}" aria-pressed="${s===k}">${l} · ${u[s].length}</button>`).join('')}</div>
 ${xs.length?usageTable(body):'<p class="small muted">Aucune carte.</p>'}</div>`}
function viewMeta(){
 if(!metaData)return `<div class="head"><h1>Méta TCG</h1></div><div class="empty" style="margin-top:12px">${canAuto()?(live&&!live.meta?'Les decks du top ne sont pas encore disponibles : ils arrivent avec la prochaine mise à jour automatique quotidienne.':'Chargement des decks du top…'):'Les decks du top des tournois arrivent par la mise à jour automatique quotidienne : ouvrez l\'appli depuis son adresse en ligne (GitHub Pages).'}</div>`;
 const days=+S.mp,lim=PLACES[S.mpl][0],today=ymd(),from=ymd(new Date(Date.now()-days*864e5)),prevFrom=ymd(new Date(Date.now()-2*days*864e5));
 const ok=d=>YGO.placeRank(d.pl)<=lim;const list=metaData.decks.filter(d=>d.d>=from&&d.d<=today&&ok(d));const prev=metaData.decks.filter(d=>d.d>=prevFrom&&d.d<from&&ok(d));
 const st=YGO.metaStats(list),pst=new Map(YGO.metaStats(prev).map(x=>[x.a,x.n]));const tot=list.length;
 // camembert : archétypes colorés + « Autres » regroupés
 const parts=[];let other=0;for(const x of st){const c=metaColor(x.a);if(c==='var(--other)')other+=x.n;else parts.push({name:x.a,v:x.n,c})}if(other)parts.push({name:'Autres archétypes',v:other,c:'var(--other)'});
 // courbe : part de chaque archétype par semaine (5 plus joués de la période)
 let curve='';if(days>=30&&tot){const wk=d=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-((t.getUTCDay()+6)%7));return t.toISOString().slice(0,10)};
  const weeks=[...new Set(list.map(d=>wk(d.d)))].sort();const per=new Map(weeks.map(w=>[w,list.filter(d=>wk(d.d)===w)]));
  const lines=st.slice(0,5).map(x=>({name:x.a,c:metaColor(x.a),pts:weeks.map(w=>{const l=per.get(w);return [w,Math.round(l.filter(d=>d.a===x.a).length/l.length*1000)/10]})}));
  curve=weeks.length>=2?`${lineChart(lines,{zero:true,fmt:(v,ax)=>(ax?Math.round(v):v.toLocaleString('fr-FR'))+' %',label:'Part des tops par semaine',max:900,inset:110})}<div class="legend">${lines.map(l=>`<span><i class="sw" style="--c:${l.c}"></i>${esc(l.name)}</span>`).join('')}</div>`:'<p class="small muted">Une seule semaine de données pour l\'instant.</p>'}
 const sel=S.march&&st.some(x=>x.a===S.march)?S.march:'';const shown=(sel?list.filter(d=>d.a===sel):list).slice(0,S.mn);const nShown=sel?st.find(x=>x.a===sel).n:tot;
 return `<div class="head"><h1>Méta TCG</h1><span class="muted">Decks du top des tournois (YGOPRODeck) · mis à jour le ${new Date(metaData.updated).toLocaleDateString('fr-FR')}</span></div>
 <div class="bar"><select id="mp" aria-label="Période">${opt(7,'7 derniers jours',S.mp)}${opt(30,'30 derniers jours',S.mp)}${opt(90,'3 derniers mois',S.mp)}${opt(365,'12 derniers mois',S.mp)}</select><select id="mpl" aria-label="Classement">${Object.entries(PLACES).map(([k,[,l]])=>opt(k,l,S.mpl)).join('')}</select></div>
 ${tot?`<div class="metagrid viz"><div class="panel"><h2>Archétypes</h2>${donut(parts,{label:'Répartition des tops par archétype',unit:'tops'})}<div class="legend">${parts.map(p=>`<span><i class="sw" style="--c:${p.c}"></i>${esc(p.name)} · ${p.v}</span>`).join('')}</div></div>
 <div class="panel"><h2>Évolution des parts</h2>${curve||'<p class="small muted">Choisissez une période d\'au moins 30 jours pour voir l\'évolution semaine par semaine.</p>'}</div></div>
 <div class="scroll viz" style="margin-top:16px"><table class="tbl atbl"><thead><tr><th>Archétype</th><th class="r">Tops</th><th class="r">Part</th><th class="r">Victoires</th><th class="r opt">Top 4</th><th class="r">Évol.</th></tr></thead><tbody>${st.map(x=>{const p=x.n/tot*100,pp=prev.length?(pst.get(x.a)||0)/prev.length*100:null;return `<tr class="arow${x.a===sel?' sel':''}" data-march="${esc(x.a)}" tabindex="0"><td><span class="an">${thumb(archCover(x.a),'athumb')}<i class="sw" style="--c:${metaColor(x.a)}"></i>${esc(x.a)}</span></td><td class="r num">${x.n}</td><td class="r num">${p.toLocaleString('fr-FR',{maximumFractionDigits:1})} %</td><td class="r num">${x.win}</td><td class="r num opt">${x.top4}</td><td class="r num">${pp==null?'—':`<span class="${chgCls(p-pp)}">${(p-pp>0?'+':p-pp<0?'−':'')+Math.abs(p-pp).toLocaleString('fr-FR',{maximumFractionDigits:1})} pt</span>`}</td></tr>`}).join('')}</tbody></table></div>
 <p class="small muted">Part = nombre de tops de l'archétype ÷ tops de la période. Évolution : écart avec la période précédente de même durée. Archétype déduit des cartes du deck (le plus représenté). Touchez une ligne pour voir les cartes jouées par cet archétype (part des listes, exemplaires) et filtrer les listes.</p>
${sel?usagePanel(list.filter(d=>d.a===sel),sel):''}
 <h2 style="font-size:30px;margin:26px 0 6px">${sel?esc(sel)+' · ':''}${nShown} liste${nShown>1?'s':''}${sel?' <button class="btn sm" id="mall">Tous les archétypes</button>':''}</h2>
 <div class="scroll"><table class="tbl stack"><thead><tr><th>Deck</th><th>Classement</th><th>Tournoi</th><th>Date</th><th class="r">Possédé</th><th></th></tr></thead><tbody>${shown.map(d=>`<tr><td><div class="dcell">${thumb(deckCover(d))}<div><button class="cn" data-mdeck="${d.id}">${esc(d.n)}</button><div class="small muted">${esc(d.a)}</div></div></div></td><td><span class="place${YGO.placeRank(d.pl)===1?' p1':''}">${esc(placeTxt(d.pl))}</span></td><td>${esc(d.t)}${d.pc?` <span class="small muted">· ${d.pc} joueurs</span>`:''}</td><td class="num">${fmtDate(d.d)}</td><td class="r num">${metaOwned(d)} %</td><td><div class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn sm" data-mydk="${d.id}">.ydk</button><button class="btn sm" data-mydke="${d.id}" title="Copier le lien ydke">ydke</button><button class="btn sm" data-mimp="${d.id}">Importer</button></div></td></tr>`).join('')}</tbody></table></div>
 ${nShown>S.mn?'<div class="more"><button class="btn" id="mmore">Afficher plus</button></div>':''}`
 :`<div class="empty" style="margin-top:12px">Aucun deck du top sur cette période${lim<99?' avec ce classement':''}.</div>`}`}
function metaPreview(d){PVD=d;const dl=$('#dlg');const sec=(t,l)=>{const m=new Map();for(const id of l){const c=cardOf(id);const k=c?c.id:'?'+id;const x=m.get(k)||{c,id,n:0};x.n++;m.set(k,x)}const g=[...m.values()].sort((a,b)=>(a.c&&b.c?typeRank(a.c)-typeRank(b.c)||nameOf(a.c).localeCompare(nameOf(b.c),'fr'):0));
  return l.length?`<div class="sec"><h3>${t} <span class="muted num">${l.length}</span></h3><ul class="dlist">${g.map(x=>{const own=x.c?ownedCard.get(x.c.id)||0:0;return `<li><b class="num">${x.n}×</b> ${x.c?`<button data-open="${x.c.id}">${esc(nameOf(x.c))}</button>`:'Carte inconnue #'+esc(x.id)} <span class="${own>=x.n?'own':'no'}">${own>=x.n?'✓':own+'/'+x.n}</span></li>`}).join('')}</ul></div>`:''};
 const cv=deckCover(d);
 dl.innerHTML=`<div style="padding:22px"><button class="x" data-close aria-label="Fermer">×</button><div class="mhead">${cv?`<button class="dcover" data-open="${cv.id}" aria-label="${esc(nameOf(cv))}">${thumb(cv,'')}</button>`:''}<div><span class="muted">${esc(d.a)} · ${fmtDate(d.d)}</span><h2 style="font-size:clamp(28px,4vw,38px)">${esc(d.n)}</h2><p style="margin:6px 0">${d.com?`Communauté YGOPRODeck · ${esc(d.f)} · ${d.v.toLocaleString('fr-FR')} vues`:`<span class="place${YGO.placeRank(d.pl)===1?' p1':''}">${esc(placeTxt(d.pl))}</span> ${esc(d.t)}${d.pc?' · '+d.pc+' joueurs':''}`} · <b>${metaOwned(d)} %</b> dans ma collection</p></div></div>
 <div class="bar"><button class="btn main" data-mimp="${d.id}">Importer dans mes decks</button><button class="btn" data-mydk="${d.id}">Exporter .ydk</button><button class="btn" data-mydke="${d.id}">Copier le lien ydke</button>${d.u?`<a class="btn" href="https://ygoprodeck.com/deck/${encodeURIComponent(d.u)}" target="_blank" rel="noopener" style="text-decoration:none">YGOPRODeck ↗</a>`:''}</div>
 ${sec('Main Deck',d.m)}${sec('Extra Deck',d.e)}${sec('Side Deck',d.s)}<p class="small muted">✓ : vous avez assez d'exemplaires (toutes versions confondues).</p></div>`;
 if(!dl.open)dl.showModal();dl.dataset.card='';hookImgs(dl)}
// Image d'un deck du top : la carte de son archétype la plus jouée dans le Main Deck (à défaut, la plus jouée tout court)
let coverMemo=new Map(),coverSrc=null;
const imgKey=c=>'s'+(c.im[0]||c.id);
function bestCard(counts,a){let best=null,bn=-1;for(const [c,n] of counts){const s=(archsOf(c).includes(a)?1000:0)+n*10+(category(c)==='monster'||category(c)==='extra'?1:0);if(s>bn){bn=s;best=c}}return best}
function deckCover(d){if(coverSrc!==metaData||coverMemo.cards!==cards){coverMemo=new Map();coverMemo.cards=cards;coverSrc=metaData}if(coverMemo.has(d.id))return coverMemo.get(d.id);
 const n=new Map();for(const id of d.m){const c=cardOf(id);if(c)n.set(c,(n.get(c)||0)+1)}const c=bestCard(n,d.a);coverMemo.set(d.id,c);return c}
const thumb=(c,cls='dthumb')=>c?`<img class="${cls}" data-k="${imgKey(c)}" alt="">`:'';
// Ouvre un deck créé dans l'éditeur
function openNewDeck(nd,msg){$('#dlg').close();S.view='decks';S.deck=nd.id;S.dtest=null;if(location.hash!=='#decks')location.hash='decks';else render();scrollTo(0,0);toast(msg)}
async function metaAct(t){const comOf=id=>comCache.get(S.arch)?.decks.find(x=>x.id===+id),deckOf=id=>metaData?.decks.find(x=>x.id===+id)||(PVD&&PVD.id===+id?PVD:null)||comOf(id);
 const cd=t.closest('[data-comdeck]');if(cd){const d=comOf(cd.dataset.comdeck);if(d)metaPreview(d);return true}
 const ci=t.closest('[data-comimp]');if(ci){t=ci;ci.dataset.mimp=ci.dataset.comimp}
 if(t.closest('#genimp')&&GEN){const nd=newDeck(GEN.a+' · proposition','comp');nd.main=GEN.main.slice();nd.extra=GEN.extra.slice();nd.side=GEN.side.slice();nd.note='Proposition générée le '+fmtDate(ymd())+' d\'après '+(GEN.top?GEN.top+' liste(s) du top, ':'')+(GEN.com?GEN.com+' deck(s) de la communauté, ':'')+'les cartes de l\'archétype et les staples du format. À ajuster.';await saveDecks();openNewDeck(nd,'Proposition « '+GEN.a+' » ajoutée à vos decks');return true}
 if(t.closest('#genydke')&&GEN){await copyText(ydkeOf(GEN.main,GEN.extra,GEN.side),'Lien ydke copié');return true}
 const pv=t.closest('[data-mdeck]');if(pv){const d=deckOf(pv.dataset.mdeck);if(d)metaPreview(d);return true}
 const ye=t.closest('[data-mydke]');if(ye){const d=deckOf(ye.dataset.mydke);if(d)await copyText(ydkeOf(d.m,d.e,d.s),'Lien ydke copié');return true}
 const yd=t.closest('[data-mydk]');if(yd){const d=deckOf(yd.dataset.mydk);if(d){saveFile(metaYdk(d),(d.n.replace(/[^\p{L}\p{N} _.-]/gu,'').trim()||'deck')+'.ydk','text/plain');toast('Fichier .ydk exporté')}return true}
 const im=t.closest('[data-mimp]');if(im){const d=deckOf(im.dataset.mimp);if(!d)return true;const {d:nd,unk}=parseYdk(metaYdk(d),d.com?d.n:d.n+' · '+d.t+' ('+placeTxt(d.pl)+')');nd.note=d.com?'Deck de la communauté YGOPRODeck : '+d.f+', '+d.v.toLocaleString('fr-FR')+' vues, '+fmtDate(d.d)+(d.u?' · https://ygoprodeck.com/deck/'+d.u:'')+'.':'Deck du top : '+d.t+(d.pc?' ('+d.pc+' joueurs)':'')+', '+placeTxt(d.pl)+', '+fmtDate(d.d)+'.';await saveDecks();openNewDeck(nd,'« '+d.n+' » ajouté à vos decks'+(unk?' · '+unk+' cartes inconnues':''));return true}
 const us=t.closest('[data-usec]');if(us){S.usec=us.dataset.usec;render();return true}if(t.closest('#uall')){S.uall=!S.uall;render();return true}
 const ar=t.closest('[data-march]');if(ar){S.march=S.march===ar.dataset.march?'':ar.dataset.march;S.mn=50;render();return true}
 return false}

/* ---------- Archétypes ---------- */
// Archétypes YGOPRODeck (champ ar des cartes) : liste avec recherche, puis fiche (cartes, possession, résultats en tournoi)
let archMemo=null,archAliasMemo=null;
// Membres = champ ar de YGOPRODeck + archétypes Yugipedia (c.ax) ; liées / soutien (c.arel) à part. Seuls les noms d'archétypes
// connus de YGOPRODeck sont gardés (Yugipedia a aussi des « séries » de noms qui n'en sont pas).
function archMap(){if(!archMemo||archMemo.cards!==cards){const m=new Map(),sets=new Map(),extra=new Map(),rel=new Map();
  for(const c of cards){if(!c.ar)continue;if(!m.has(c.ar)){m.set(c.ar,[]);sets.set(c.ar,new Set())}m.get(c.ar).push(c);sets.get(c.ar).add(c.id)}
  const canon=new Map([...m.keys()].map(a=>[norm(a),a]));
  for(const c of cards)for(const a of c.ax||[]){const k=canon.get(norm(a));if(!k||sets.get(k).has(c.id))continue;m.get(k).push(c);sets.get(k).add(c.id);if(!extra.has(k))extra.set(k,new Set());extra.get(k).add(c.id)}
  for(const c of cards)for(const a of c.arel||[]){const k=canon.get(norm(a));if(!k||sets.get(k).has(c.id))continue;if(!rel.has(k))rel.set(k,[]);if(!rel.get(k).includes(c))rel.get(k).push(c)}
  const of=new Map();for(const [a,cs] of m)for(const c of cs){if(!of.has(c))of.set(c,[]);of.get(c).push(a)}
  for(const l of of.values())if(l.length>1)l.sort((p,q)=>p.localeCompare(q));
  archMemo={cards,map:m,sets,extra,rel,of,cover:new Map(),meta:null}}return archMemo.map}
// Tous les archétypes d'une carte (une carte peut en avoir plusieurs : Mimighoul Archfiend = Mimighoul + Archfiend),
// celui de YGOPRODeck en premier, puis ceux de Yugipedia
function archsOf(c){if(!c)return [];archMap();const l=archMemo.of.get(c)||[];return c.ar&&l.includes(c.ar)?[c.ar,...l.filter(a=>a!==c.ar)]:l}
// Noms d'archétypes traduits, déduits des noms des cartes : pour chaque langue, le début de mot (5 lettres) présent dans au moins
// la moitié des cartes de l'archétype et rare ailleurs (ex. « marqu » pour Branded en français) ; sert à la recherche.
const archTok=s=>norm(s).split(/[^a-z0-9]+/).filter(t=>t.length>=4).map(t=>t.slice(0,5));
function archAliases(){if(archAliasMemo)return archAliasMemo;const map=archMap(),F=['nf','nd','ni','np','ne'],freq=F.map(()=>new Map()),al=new Map();
 for(const c of cards)F.forEach((f,i)=>{for(const t of new Set(archTok(c[f])))freq[i].set(t,(freq[i].get(t)||0)+1)});
 for(const [a,cs] of map){if(cs.length<3)continue;F.forEach((f,i)=>{const n=new Map();for(const c of cs)for(const t of new Set(archTok(c[f])))n.set(t,(n.get(t)||0)+1);
  for(const [t,k] of n)if(k>=Math.max(3,cs.length*.5)&&freq[i].get(t)<=k*2.5){if(!al.has(t))al.set(t,new Set());al.get(t).add(a)}})}
 return archAliasMemo=al}
// Archétypes visés par une recherche : nom anglais (YGOPRODeck) contenu, ou un de ses noms traduits
function archMatch(txt){const q=norm(txt).trim();if(q.length<4)return [];const out=new Set();for(const a of archMap().keys()){const n=norm(a);if(n.length>=4&&(n.includes(q)||q.includes(n)))out.add(a)}
 const al=archAliases();for(const t of archTok(q))for(const a of al.get(t)||[])out.add(a);return [...out]}
// Résultats en tournoi sur 3 mois, tous classements : {n, win, top4}, et le total des tops de la période
function archMeta(){archMap();if(!metaData)return {m:new Map(),tot:0};if(archMemo.meta&&archMemo.meta.src===metaData)return archMemo.meta;
 const from=ymd(new Date(Date.now()-90*864e5)),list=metaData.decks.filter(d=>d.d>=from);archMemo.meta={src:metaData,m:new Map(YGO.metaStats(list).map(x=>[x.a,x])),tot:list.length,list};return archMemo.meta}
// Image d'un archétype : sa carte la plus jouée dans les decks du top ; sinon son monstre le plus fort (ATK)
function archCover(a){const map=archMap();if(archMemo.cover.has(a))return archMemo.cover.get(a);let c=null;
 if(metaData){const n=new Map();for(const d of metaData.decks)if(d.a===a)for(const id of d.m){const x=cardOf(id);if(x&&archsOf(x).includes(a))n.set(x,(n.get(x)||0)+1)}c=bestCard(n,a)}
 if(!c){const cs=map.get(a)||[];c=cs.filter(x=>x.a!=null).sort((x,y)=>(y.a||0)-(x.a||0))[0]||cs[0]||null}
 archMemo.cover.set(a,c);return c}
const archRank=c=>{const k=category(c);return k==='extra'?1:typeRank(c)};
function viewArchs(){const map=archMap(),mt=archMeta(),q=norm(S.aq);
 let list=[...map].map(([a,cs])=>({a,cs,own:cs.reduce((n,c)=>n+(ownedCard.get(c.id)?1:0),0),t:mt.m.get(a)?.n||0}));
 if(q){const am=new Set(archMatch(S.aq)),byName=list.filter(x=>norm(x.a).includes(q)||am.has(x.a)),seen=new Set(byName.map(x=>x.a));// puis les archétypes dont des cartes contiennent la recherche, du plus grand nombre de cartes trouvées au plus petit
  const byCard=q.length>=3?list.filter(x=>!seen.has(x.a)).map(x=>(x.hit=x.cs.filter(c=>c.k.includes(q)).length,x)).filter(x=>x.hit).sort((x,y)=>y.hit-x.hit||y.t-x.t):[];
  list=byName.sort((x,y)=>y.t-x.t||x.a.localeCompare(y.a,'fr')).concat(byCard)}
 if(S.aown)list=list.filter(x=>x.own);
 const so={meta:(x,y)=>y.t-x.t||y.own-x.own||x.a.localeCompare(y.a,'fr'),name:(x,y)=>x.a.localeCompare(y.a,'fr'),size:(x,y)=>y.cs.length-x.cs.length,own:(x,y)=>y.own/y.cs.length-x.own/x.cs.length||y.own-x.own}[S.asort]||((x,y)=>0);
 if(!q||S.asort!=='meta')list.sort(so);
 return `<div class="head"><h1>Archétypes</h1><span class="muted">${map.size.toLocaleString('fr-FR')} archétypes (YGOPRODeck, complétés par Yugipedia)${metaData?' · tops sur les 3 derniers mois':''}</span></div>
 <div class="bar"><input type="search" id="aq" placeholder="Archétype ou nom d'une de ses cartes (ex. Blue-Eyes, Dragon blanc)" value="${esc(S.aq)}"><select id="asort" aria-label="Tri">${opt('meta','Les plus joués en tournoi',S.asort)}${opt('name','Ordre alphabétique',S.asort)}${opt('size','Le plus de cartes',S.asort)}${opt('own','Les plus complets chez moi',S.asort)}</select><label class="chk"><input type="checkbox" id="aown"${S.aown?' checked':''}> Seulement ceux dont j'ai des cartes</label></div>
 ${q&&list.length?`<p class="small muted">${list.length} archétype${list.length>1?'s':''} : ${q.length>=3?'nom de l\'archétype ou d\'une de ses cartes':'nom de l\'archétype'}.</p>`:''}
 <div class="agrid">${list.slice(0,S.an).map(x=>{const c=archCover(x.a);return `<button class="arch" data-arch="${esc(x.a)}"><span class="pic"${c?` style="--fc:${frameColor(c)}"`:''}><span class="ph">${esc(x.a)}</span>${c?`<img data-k="${imgKey(c)}" alt="" loading="lazy">`:''}</span><span class="aname">${esc(x.a)}</span><span class="small muted num" title="cartes possédées / cartes de l'archétype">${x.own}/${x.cs.length} carte${x.cs.length>1?'s':''}</span><span class="prog"><span class="meter"><i style="width:${x.own/x.cs.length*100}%"></i></span></span>${x.t?`<span class="chip gold">${x.t} top${x.t>1?'s':''}</span>`:''}</button>`}).join('')}</div>
 ${list.length?'':'<div class="empty">Aucun archétype ne correspond.</div>'}${list.length>S.an?'<div class="more"><button class="btn" id="amore">Afficher plus</button></div>':''}`}
function viewArch(){const cs=archMap().get(S.arch);if(!cs){S.arch='';return viewArchs()}
 const mt=archMeta(),st=mt.m.get(S.arch),cover=archCover(S.arch);
 const sorted=[...cs].sort((x,y)=>archRank(x)-archRank(y)||nameOf(x).localeCompare(nameOf(y),'fr'));
 const own=sorted.filter(c=>ownedCard.get(c.id)),miss=sorted.filter(c=>!ownedCard.get(c.id));const show=S.ashow||'all';
 const missCost=miss.reduce((s,c)=>s+(c.p||0),0);
 const decks=metaData?metaData.decks.filter(d=>d.a===S.arch).slice(0,6):[];
 setTimeout(fillArchProps,0);
 const share=st&&mt.tot?(st.n/mt.tot*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'';
 return `<button class="btn sm" id="archback">← Tous les archétypes</button>
 <div class="sethead"><div class="mhead">${cover?`<button class="dcover" data-open="${cover.id}" aria-label="${esc(nameOf(cover))}"><img data-k="${imgKey(cover)}" alt=""></button>`:''}<div><span class="muted">Archétype</span><h1 style="font-size:clamp(28px,4.5vw,42px);margin-top:4px">${esc(S.arch)}</h1></div></div>
 <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:center"><div><div class="big">${own.length}<span class="muted" style="font-size:22px">/${cs.length}</span></div><span class="small muted">cartes possédées</span></div>
 ${miss.length?`<div><div class="big num" style="font-size:30px">${eur(missCost)}</div><span class="small muted">pour les ${miss.length} manquantes (1 ex., prix « dès »)</span></div>`:''}
 ${st?`<div><div class="big">${st.n}</div><span class="small muted">tops en 3 mois · ${share} · ${st.win} victoire${st.win>1?'s':''}</span></div>`:metaData?'<div><div class="big">0</div><span class="small muted">top en 3 mois</span></div>':''}
 ${st?'<button class="btn" id="ameta">Voir dans Méta</button>':''}<button class="btn" id="aimgs">Enregistrer les images</button></div></div>
 <div id="aprop"><h2 style="font-size:26px;margin:18px 0 6px">Propositions de deck</h2><p class="small muted">Préparation…</p></div>
 ${decks.length?`<h2 style="font-size:26px;margin:18px 0 6px">Derniers decks du top</h2><div class="scroll"><table class="tbl stack"><thead><tr><th>Deck</th><th>Classement</th><th>Tournoi</th><th>Date</th><th class="r">Possédé</th></tr></thead><tbody>${decks.map(d=>`<tr><td><div class="dcell">${thumb(deckCover(d))}<button class="cn" data-mdeck="${d.id}">${esc(d.n)}</button></div></td><td><span class="place${YGO.placeRank(d.pl)===1?' p1':''}">${esc(placeTxt(d.pl))}</span></td><td>${esc(d.t)}</td><td class="num">${fmtDate(d.d)}</td><td class="r num">${metaOwned(d)} %</td></tr>`).join('')}</tbody></table></div>`:''}
 <h2 style="font-size:26px;margin:18px 0 6px">Cartes de l'archétype</h2>
 <div class="bar"><select id="ashow" aria-label="Cartes affichées">${opt('all','Toutes les cartes ('+cs.length+')',show)}${opt('own','Seulement celles que j\'ai ('+own.length+')',show)}${opt('miss','Seulement celles qui me manquent ('+miss.length+')',show)}</select></div>
 <div class="grid">${(show==='own'?own:show==='miss'?miss:sorted).map(c=>tile(c,{mark:true})).join('')}</div>
 ${(()=>{const rel=(archMemo.rel.get(S.arch)||[]).filter(c=>show==='own'?ownedCard.get(c.id):show==='miss'?!ownedCard.get(c.id):true).sort((x,y)=>archRank(x)-archRank(y)||nameOf(x).localeCompare(nameOf(y),'fr'));return rel.length?`<h2 style="font-size:26px;margin:18px 0 6px">Cartes liées et de soutien <span class="muted num" style="font-size:20px">${rel.length}</span></h2><p class="small muted" style="margin:0 0 8px">Elles ne font pas partie de l'archétype mais le mentionnent ou le soutiennent (d'après Yugipedia).</p><div class="grid">${rel.map(c=>tile(c,{mark:true})).join('')}</div>`:''})()}
 <p class="small muted">Ordre : monstres, monstres de l'Extra Deck, magies, pièges. Cadre doré : carte possédée (toutes versions confondues). Archétypes : YGOPRODeck${archMemo.extra.get(S.arch)?.size?', complétés par Yugipedia ('+archMemo.extra.get(S.arch).size+' carte'+(archMemo.extra.get(S.arch).size>1?'s':'')+' ajoutée'+(archMemo.extra.get(S.arch).size>1?'s':'')+')':''}. <span id="ypstate">${esc(ypState.msg)}</span> <button class="btn sm" id="ypsync"${ypState.busy?' disabled':''}>Vérifier sur Yugipedia</button></p>`}


/* ---------- Propositions de deck (fiche archétype) ---------- */
// Trois sources : decks du top de l'archétype (meta.json), decks publiés par la communauté (com/<archétype>.json,
// récupérés par la tâche quotidienne car YGOPRODeck n'autorise pas l'appli à les lire), cartes de l'archétype ;
// puis les staples du format (cartes jouées dans au moins 4 archétypes du top sur 3 mois) pour compléter.
const comCache=new Map();let comIdx=null,PVD=null,GEN=null;
async function comDecks(a){if(comCache.has(a))return comCache.get(a);let r={decks:[],state:canAuto()?'none':'offline'};
 if(canAuto())try{if(!comIdx){const x=await fetch(DATA+'com/index.json',{cache:'no-cache'});comIdx=x.ok?await x.json():{}}
  const e=comIdx[a];if(!e)r.state='notyet';else{const y=await fetch(DATA+'com/'+e.k+'.json');if(y.ok){const j=await y.json();r={decks:(j.decks||[]).map(d=>({...d,a,com:true})),u:j.u,state:'ok'}}}}catch(err){console.warn('Decks de la communauté',err);r.state='error'}
 comCache.set(a,r);return r}
let stapleMemo=null;
function formatStaples(){if(stapleMemo&&stapleMemo.src===metaData&&stapleMemo.cards===cards)return stapleMemo;
 const from=ymd(new Date(Date.now()-90*864e5)),ds=metaData?metaData.decks.filter(d=>d.d>=from):[],u=YGO.cardUsage(ds,canonId),arc=new Map();
 for(const d of ds)for(const id of new Set(d.m.concat(d.e,d.s).map(canonId))){if(!arc.has(id))arc.set(id,new Set());arc.get(id).add(d.a)}
 const pick=xs=>xs.map(x=>({...x,na:arc.get(x.id)?.size||0})).filter(x=>byId.get(x.id)&&x.na>=4);
 return stapleMemo={src:metaData,cards,n:ds.length,m:pick(u.m),e:pick(u.e),s:pick(u.s)}}
function genDeck(a,com){const members=(archMap().get(a)||[]).filter(c=>c.ft!=='token'&&c.ft!=='skill'),mem=new Set(members.map(c=>c.id)),rel=(archMemo.rel.get(a)||[]).filter(c=>c.ft!=='token'&&c.ft!=='skill');
 const y=ymd(new Date(Date.now()-365*864e5)),top=metaData?metaData.decks.filter(d=>d.a===a&&d.d>=y):[];
 const ut=top.length?YGO.cardUsage(top,canonId):null,uc=com.length?YGO.cardUsage(com,canonId):null;
 const wt=top.length?.6+.4*Math.min(1,top.length/5):0,wc=com.length?.5*Math.min(1,com.length/3):0;
 const {mentions}=mentIdx(),cited=c=>(mentions.get(norm(c.n))||[]).filter(x=>mem.has(x.id)).length;
 const sc=new Map(),cp=new Map(),why=new Map(),tag=(id,t)=>{if(!why.has(id))why.set(id,[]);if(!why.get(id).includes(t))why.get(id).push(t)};
 const addU=(u,w,k,lab)=>{if(!u)return;for(const x of u[k]){sc.set(x.id,(sc.get(x.id)||0)+w*x.pct);cp.set(x.id,Math.max(cp.get(x.id)||0,Math.round(x.avg)));if(x.pct>=.3)tag(x.id,lab+' '+Math.round(x.pct*100)+' %')}};
 const ok=(c,n)=>Math.min(n,limitOf(c,'comp'));const res={main:[],extra:[],side:[]},cnt=new Map(),put=(k,id,n,max)=>{const c=byId.get(id);if(!c)return 0;n=Math.min(ok(c,n)-(cnt.get(id)||0),max-res[k].length);for(let i=0;i<n;i++)res[k].push(id);if(n>0)cnt.set(id,(cnt.get(id)||0)+n);return Math.max(0,n)};
 // Main : usage (top, communauté) + cartes de l'archétype (les plus citées par les autres d'abord) + liées
 for(const [u,w,l] of [[ut,wt,'top'],[uc,wc,'communauté']])addU(u,w,'m',l);
 const rk=[...members].filter(c=>!isExtra(c)).sort((p,q)=>cited(q)-cited(p)||(category(p)==='monster'?0:1)-(category(q)==='monster'?0:1)||(q.a||0)-(p.a||0));
 rk.forEach((c,i)=>{sc.set(c.id,(sc.get(c.id)||0)+.3-i*.004+Math.min(.2,cited(c)*.03));if(!cp.has(c.id))cp.set(c.id,i<6?3:i<12?2:1);tag(c.id,'archétype')});
 for(const c of rel)if(!isExtra(c)){sc.set(c.id,(sc.get(c.id)||0)+.08);if(!cp.has(c.id))cp.set(c.id,1);tag(c.id,'soutien')}
 const st=formatStaples(),stId=new Set(st.m.map(x=>x.id));
 // cœur : sans données d'usage, environ 28 cartes de l'archétype, puis staples ; avec des listes du top, la liste type d'abord
 const engine=[...sc].filter(([id])=>{const c=byId.get(id);return c&&!isExtra(c)&&(!stId.has(id)||mem.has(id)||ut)}).sort((p,q)=>q[1]-p[1]);
 const cap=ut&&top.length>=3?40:uc?32:28;for(const [id,s] of engine){if(res.main.length>=cap)break;if(s<(ut?.15:.05))continue;put('main',id,cp.get(id)||1,cap)}
 for(const x of st.m){if(res.main.length>=40)break;if(cnt.has(x.id))continue;if(put('main',x.id,Math.max(1,Math.round(x.avg)),40))tag(x.id,'staple '+Math.round(x.pct*100)+' %')}
 for(const [id] of engine){if(res.main.length>=40)break;put('main',id,1,40)}
 // Extra : usage, puis monstres Extra de l'archétype, puis staples
 const se=new Map();for(const [u,w] of [[ut,wt],[uc,wc]])if(u)for(const x of u.e){se.set(x.id,(se.get(x.id)||0)+w*x.pct);cp.set(x.id,Math.max(cp.get(x.id)||0,Math.round(x.avg)))}
 addU(ut,0,'e','top');addU(uc,0,'e','communauté');
 for(const c of members)if(isExtra(c)){se.set(c.id,(se.get(c.id)||0)+.2+Math.min(.2,cited(c)*.03));if(!cp.has(c.id))cp.set(c.id,1);tag(c.id,'archétype')}
 for(const [id] of [...se].sort((p,q)=>q[1]-p[1])){if(res.extra.length>=15)break;put('extra',id,cp.get(id)||1,15)}
 for(const x of st.e){if(res.extra.length>=15)break;if(!cnt.has(x.id)&&put('extra',x.id,Math.max(1,Math.round(x.avg)),15))tag(x.id,'staple '+Math.round(x.pct*100)+' %')}
 // Side : staples de Side les plus joués du format
 for(const x of st.s){if(res.side.length>=15)break;if(put('side',x.id,Math.max(1,Math.round(x.avg)),15))tag(x.id,'staple de Side '+Math.round(x.pct*100)+' %')}
 return {...res,why,top:top.length,com:com.length,st:st.n}}
function genList(ids,why){const m=new Map();for(const id of ids)m.set(id,(m.get(id)||0)+1);
 return [...m].map(([id,n])=>({c:byId.get(id),n})).filter(x=>x.c).sort((p,q)=>typeRank(p.c)-typeRank(q.c)||nameOf(p.c).localeCompare(nameOf(q.c),'fr')).map(({c,n})=>{const own=ownedCard.get(c.id)||0,w=why.get(c.id)||[];
  return `<li><b class="num">${n}×</b> <button data-open="${c.id}">${esc(nameOf(c))}</button> <span class="${own>=n?'own':'no'}">${own>=n?'✓':own+'/'+n}</span>${w.length?` <span class="small muted">${esc(w.join(' · '))}</span>`:''}</li>`}).join('')}
async function fillArchProps(){const el=$('#aprop');if(!el)return;const a=S.arch,r=await comDecks(a);if(S.arch!==a||!$('#aprop'))return;
 const g=GEN=genDeck(a,r.decks);g.a=a;const cost=deckCost({main:g.main,extra:g.extra,side:g.side});
 const src=[g.top?g.top+' liste'+(g.top>1?'s':'')+' du top (12 mois)':'aucune liste du top',g.com?g.com+' deck'+(g.com>1?'s':'')+' de la communauté':'',g.st?'staples de '+g.st+' listes du top (3 mois)':''].filter(Boolean).join(' · ');
 const comRows=r.decks.map(d=>`<tr><td><div class="dcell">${thumb(deckCover(d))}<div><button class="cn" data-comdeck="${d.id}">${esc(d.n)}</button><div class="small muted">${esc(d.f)}${d.t?' · '+esc(d.t):''}</div></div></div></td><td class="r num">${d.v.toLocaleString('fr-FR')}</td><td class="num">${fmtDate(d.d)}</td><td class="r num">${metaOwned(d)} %</td><td><div class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn sm" data-comimp="${d.id}">Importer</button>${d.u?`<a class="btn sm" href="https://ygoprodeck.com/deck/${encodeURIComponent(d.u)}" target="_blank" rel="noopener" style="text-decoration:none">↗</a>`:''}</div></td></tr>`).join('');
 const comTxt={offline:'Disponibles depuis l\'adresse en ligne de l\'appli.',notyet:'Pas encore récupérés pour cet archétype : la tâche quotidienne les cherche par lots, ils arrivent sous quelques jours.',error:'Impossible de les charger pour l\'instant.',none:''}[r.state]||'';
 el.innerHTML=`<h2 style="font-size:26px;margin:18px 0 6px">Propositions de deck</h2>
 <div class="panel"><h3 style="margin:0 0 4px">Proposition générée · ${g.main.length} + ${g.extra.length} + ${g.side.length} cartes</h3>
 <p class="small muted" style="margin:0 0 8px">D'après : ${esc(src)}. Les cartes jouées par les listes passent d'abord, puis les meilleures cartes de l'archétype (les plus citées par les autres), puis les staples du format (cartes jouées dans au moins 4 archétypes du top) pour arriver à 40. Banlist TCG respectée. À ajuster : c'est un point de départ, pas un deck optimisé.</p>
 <div class="bar"><span class="chip">${eur(cost.total)} au total</span><span class="chip ${cost.miss?'':'gold'}">${cost.miss?eur(cost.miss)+' pour compléter':'Tout est dans ma collection'}</span><button class="btn main" id="genimp">Créer ce deck</button><button class="btn" id="genydke">Copier le lien ydke</button></div>
 ${[['Main Deck',g.main],['Extra Deck',g.extra],['Side Deck',g.side]].map(([t,l])=>l.length?`<div class="sec"><h3>${t} <span class="muted num">${l.length}</span></h3><ul class="dlist">${genList(l,g.why)}</ul></div>`:'').join('')}</div>
 <div class="panel" style="margin-top:14px"><h3 style="margin:0 0 4px">Decks publiés par la communauté (YGOPRODeck)</h3>${r.decks.length?`<p class="small muted" style="margin:0 0 8px">Les plus vus parmi les decks dont le nom contient « ${esc(a)} » (formats TCG, Main complet)${r.u?', vérifiés le '+fmtDate(r.u):''}.</p><div class="scroll"><table class="tbl stack"><thead><tr><th>Deck</th><th class="r">Vues</th><th>Date</th><th class="r">Possédé</th><th></th></tr></thead><tbody>${comRows}</tbody></table></div>`:`<p class="small muted">${r.state==='ok'?'Aucun deck publié trouvé pour cet archétype.':comTxt}</p>`}</div>`;
 hookImgs(el)}

/* ---------- Export Excel ---------- */
// Vrai fichier .xlsx (Office Open XML) écrit à la main, sans bibliothèque : feuilles Collection (une ligne par version possédée,
// prix et valeur, total), Par extension, Souhaits, Decks. Zip « stocké » (sans compression) avec CRC32.
const XCRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function xCrc(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=XCRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
// Compression « deflate » du navigateur (CompressionStream) si disponible, sinon fichiers stockés tels quels
async function xDeflate(data){if(typeof CompressionStream==='undefined')return null;try{return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())}catch(e){return null}}
async function xZip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
 for(const [name,txt] of files){const nm=enc.encode(name),raw=enc.encode(txt),crc=xCrc(raw),z=await xDeflate(raw),meth=z?8:0,data=z||raw;
  const loc=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(meth),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(raw.length),...u16(nm.length),...u16(0)]);
  parts.push(loc,nm,data);cen.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(meth),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(raw.length),...u16(nm.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nm);
  off+=loc.length+nm.length+data.length}
 const cl=cen.reduce((s,x)=>s+x.length,0);
 return new Blob([...parts,...cen,new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cl),...u32(off),...u16(0)])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const xEsc=s=>String(s??'').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
const xNum=v=>Math.round((+v||0)*1e4)/1e4;
const xCol=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26}return s};
// Feuille : cols = [{h (titre), w (largeur), t: 's' texte | 'n' nombre | 'e' euros | 'p' pourcentage | 'd' date}], rows = tableaux de valeurs
// (une valeur {f: formule, v} donne une formule) ; ligne de titres en gras, figée, avec filtres.
// Textes dans une table partagée (sharedStrings.xml, sst) : forme la plus répandue, lue par Excel, Google Sheets, Numbers et LibreOffice.
function xSheet(cols,rows,foot,sst){const st={s:0,n:0,e:2,p:3,d:4},si=s=>{s=String(s);let k=sst.idx.get(s);if(k===undefined){k=sst.list.length;sst.list.push(s);sst.idx.set(s,k)}return k};
 const cell=(v,r,c,head)=>{const ref=xCol(c)+r,t=head?'h':cols[c].t;
  if(v&&typeof v==='object'&&'f' in v)return `<c r="${ref}" s="${st[t]??0}"><f>${xEsc(v.f)}</f>${v.v!=null?`<v>${xNum(v.v)}</v>`:''}</c>`;
  if(v==null||v==='')return '';
  if(head)return `<c r="${ref}" s="1" t="s"><v>${si(v)}</v></c>`;
  if(t==='d'){const ms=Date.parse(v);if(ms)return `<c r="${ref}" s="4"><v>${(ms/864e5+25569).toFixed(5)}</v></c>`}
  if((t==='n'||t==='e'||t==='p')&&Number.isFinite(+v))return `<c r="${ref}" s="${st[t]}"><v>${xNum(v)}</v></c>`;
  return `<c r="${ref}" t="s"><v>${si(v)}</v></c>`};
 const all=[cols.map(c=>c.h),...rows,...(foot?[foot]:[])],last=xCol(cols.length-1);
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.w||12}" customWidth="1"/>`).join('')}</cols><sheetData>${all.map((r,i)=>`<row r="${i+1}">${r.map((v,c)=>cell(v,i+1,c,i===0||(foot&&i===all.length-1&&c===0&&typeof v==='string'))).join('')}</row>`).join('')}</sheetData>${rows.length?`<autoFilter ref="A1:${last}${rows.length+1}"/>`:''}</worksheet>`}
async function xBook(sheets,sst){const ws=sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,s.xml]);
 return xZip([['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xEsc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets>${sheets.some(s=>s.filter)?`<definedNames>${sheets.map((s,i)=>s.filter?`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xEsc(s.name)}'!$A$1:$${s.filter.replace(/(\d+)$/,'$$$1')}</definedName>`:'').join('')}</definedNames>`:''}</workbook>`],
  ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${sheets.length+2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
  ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="0%"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3E3B0"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ['xl/sharedStrings.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sst.list.length}" uniqueCount="${sst.list.length}">${sst.list.map(s=>`<si><t xml:space="preserve">${xEsc(s)}</t></si>`).join('')}</sst>`],
  ...ws])}
// Données des 4 feuilles, communes au fichier .xlsx et à la copie pour Google Sheets
function xData(){const nfr=c=>c?.nf||c?.n||'',cond=e=>(CONDS.find(x=>x[0]===e.cond)||['',e.cond||''])[1],edl=e=>(EDS.find(x=>x[0]===e.ed)||['',e.ed||''])[1];
 const ents=col.map(e=>({e,c:byId.get(e.cardId)})).filter(x=>x.c).sort((p,q)=>(p.e.setName||'').localeCompare(q.e.setName||'')||(p.e.code||'').localeCompare(q.e.code||'',undefined,{numeric:true}));
 const C1=[{h:'Extension',w:34},{h:'Code',w:14},{h:'Nom (FR)',w:34},{h:'Nom (EN)',w:34},{h:'Rareté',w:18},{h:'Type',w:26},{h:'Langue',w:8},{h:'Édition',w:13},{h:'État',w:14},{h:'Quantité',w:9,t:'n'},{h:'Prix unitaire',w:12,t:'e'},{h:'Valeur',w:12,t:'e'},{h:'Source du prix',w:16},{h:'En vente',w:9},{h:'Qté en vente',w:11,t:'n'},{h:'Prix de vente',w:12,t:'e'},{h:'Note',w:30},{h:'Ajoutée le',w:12,t:'d'},{h:'Emplacement',w:20},{h:'Prix d\'achat',w:12,t:'e'},{h:'Plus-value',w:12,t:'e'}];
 const KIND={manual:'saisi',guide:'Cardmarket',est:'Cardmarket ≈',min:'dès (YGOPRODeck)'};
 const R1=ents.map(({e,c},i)=>{const u=entCM(e)||0,r=i+2,src=langFrom(e.code,e.rarity,e.lang)?'dès '+e.lang:KIND[cmOf(e.cardId,e.code,e.rarity).kind]||'';return [e.setName||'',e.code||'',nfr(c),c.n,rarFr(e.rarity||''),typeLine(c),e.lang||'',edl(e),cond(e),e.qty,u||'',{f:`J${r}*K${r}`,v:u*e.qty},u?src:'',e.sale?'Oui':'Non',e.sale?(e.saleQty||e.qty):'',e.sale?e.salePrice||'':'',e.note||'',e.added||'',e.loc||'',e.paid??'',e.paid!=null&&u?{f:`(K${r}-T${r})*J${r}`,v:(u-e.paid)*e.qty}:'']});
 const n1=R1.length+1,F1=['Total','','','','','','','','',{f:`SUBTOTAL(9,J2:J${n1})`,v:ents.reduce((s,x)=>s+x.e.qty,0)},'',{f:`SUBTOTAL(9,L2:L${n1})`,v:ents.reduce((s,x)=>s+(entCM(x.e)||0)*x.e.qty,0)},'','','','','','','','',{f:`SUBTOTAL(9,U2:U${n1})`,v:ents.reduce((s,x)=>s+(x.e.paid!=null&&entCM(x.e)?(entCM(x.e)-x.e.paid)*x.e.qty:0),0)}];
 // Par extension : exemplaires, versions possédées / versions de l'extension, valeur
 const bySet=new Map();for(const {e} of ents){const k=e.setName||'—';if(!bySet.has(k))bySet.set(k,{n:0,v:0,p:new Set()});const x=bySet.get(k);x.n+=e.qty;x.v+=(entCM(e)||0)*e.qty;x.p.add(pk(e.code,e.rarity))}
 const tot=new Map();for(const c of cards)for(const p of c.s)if(bySet.has(p[0])){if(!tot.has(p[0]))tot.set(p[0],new Set());tot.get(p[0]).add(pk(p[1],p[2]))}
 const setInfo=new Map(sets.map(s=>[s.set_name,s]));
 const C2=[{h:'Extension',w:40},{h:'Code',w:10},{h:'Sortie',w:12,t:'d'},{h:'Exemplaires',w:12,t:'n'},{h:'Versions possédées',w:18,t:'n'},{h:'Versions de l\'extension',w:20,t:'n'},{h:'Complétion',w:12,t:'p'},{h:'Valeur',w:12,t:'e'}];
 const R2=[...bySet].sort((p,q)=>q[1].v-p[1].v).map(([k,x],i)=>{const s=setInfo.get(k),t=tot.get(k)?.size||0,r=i+2;return [k,s?.set_code||'',s?.tcg_date||'',x.n,x.p.size,t||'',t?{f:`E${r}/F${r}`,v:x.p.size/t}:'',x.v]});
 // Souhaits
 const C3=[{h:'Nom (FR)',w:34},{h:'Nom (EN)',w:34},{h:'Voulues',w:9,t:'n'},{h:'Possédées',w:10,t:'n'},{h:'Prix le moins cher',w:16,t:'e'},{h:'Prix cible',w:12,t:'e'},{h:'Version la moins chère',w:22}];
 const R3=Object.entries(wish).map(([id,n])=>{const c=byId.get(+id);if(!c)return null;const u=cardUnit(c);return [nfr(c),c.n,n,ownedCard.get(c.id)||0,u?.v||'',wishp[id]||'',u?.b?u.b.code+' · '+rarFr(u.b.rar||''):'']}).filter(Boolean).sort((p,q)=>p[0].localeCompare(q[0],'fr'));
 // Decks : une ligne par carte et par zone
 const C4=[{h:'Deck',w:28},{h:'Format',w:12},{h:'Zone',w:8},{h:'Quantité',w:9,t:'n'},{h:'Nom (FR)',w:34},{h:'Nom (EN)',w:34},{h:'Possédées',w:10,t:'n'},{h:'Manquantes',w:11,t:'n'},{h:'Prix unitaire',w:12,t:'e'}];
 const FMT={fun:'Fun',comp:'Compétitif',edison:'Edison',goat:'Goat'},R4=[];
 for(const d of decks)for(const [z,lab] of [['main','Main'],['extra','Extra'],['side','Side']])for(const {c,n} of grouped(d[z]||[])){const own=ownedCard.get(c.id)||0,u=cardUnit(c);R4.push([d.name||'Sans nom',FMT[d.fmt||'comp']||'',lab,n,nfr(c),c.n,own,Math.max(0,n-own),u?.v||''])}
 return {n:ents.length,sheets:[{name:'Collection',cols:C1,rows:R1,foot:R1.length?F1:null},{name:'Par extension',cols:C2,rows:R2},{name:'Souhaits',cols:C3,rows:R3},{name:'Decks',cols:C4,rows:R4}]}}
const xEmpty=()=>!col.length&&!decks.length&&!Object.keys(wish).length;
async function exportXlsx(){if(xEmpty()){toast('Rien à exporter : la collection est vide');return}
 const D=xData(),sst={list:[],idx:new Map()};
 const sh=D.sheets.map(s=>({name:s.name,xml:xSheet(s.cols,s.rows,s.foot,sst),filter:s.rows.length?xCol(s.cols.length-1)+(s.rows.length+1):''}));
 toast('Préparation du fichier Excel…');const blob=await xBook(sh,sst),name='collection-yugioh-'+ymd()+'.xlsx';
 const dl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Fichier Excel exporté : '+D.n+' ligne(s) de collection')};
 // Appli installée : partage natif ; s'il est refusé (délai du geste dépassé pendant la préparation), téléchargement classique
 try{const f=new File([blob],name,{type:blob.type});if(isStandalone()&&navigator.canShare?.({files:[f]})){navigator.share({files:[f],title:'Collection Yu-Gi-Oh!'}).then(()=>toast('Fichier partagé')).catch(e=>{if(e?.name!=='AbortError')dl()});return}}catch(e){}
 dl()}
// Google Sheets : une feuille copiée en texte à tabulations, à coller dans la case A1 (Google Sheets répartit les colonnes).
// Nombres avec la virgule ou le point selon la langue de l'appareil (celle du tableur en général), dates AAAA-MM-JJ, pas de formules
// (leur séparateur dépend de la langue du tableur) : la ligne Total porte les valeurs calculées.
function sheetTsv(name){const s=xData().sheets.find(x=>x.name===name);if(!s)return '';const dec=(1.5).toLocaleString().includes(',')?',':'.';
 const val=(v,t)=>{if(v&&typeof v==='object')v=v.v;if(v==null||v==='')return '';
  if(t==='d'){const ms=Date.parse(v);return ms?new Date(ms).toISOString().slice(0,10):String(v)}
  if((t==='n'||t==='e'||t==='p')&&Number.isFinite(+v)){const x=t==='p'?Math.round(v*1000)/10:t==='e'?Math.round(v*100)/100:+v;return String(x).replace('.',dec)+(t==='p'?'%':'')}
  return String(v).replace(/[\t\r\n]+/g,' ')};
 return [s.cols.map(c=>c.h).join('\t'),...[...s.rows,...(s.foot?[s.foot]:[])].map(r=>s.cols.map((c,i)=>val(r[i],c.t)).join('\t'))].join('\n')}
async function copySheet(name){if(xEmpty()){toast('Rien à copier : la collection est vide');return}const txt=sheetTsv(name);
 try{await navigator.clipboard.writeText(txt);toast('Feuille « '+name+' » copiée ('+(txt.split('\n').length-1)+' lignes) : collez-la dans la case A1 d\'un tableau Google Sheets')}
 catch(e){saveFile(txt,'collection-yugioh-'+name.toLowerCase().replace(/\s+/g,'-')+'-'+ymd()+'.tsv','text/tab-separated-values');toast('Copie refusée par le navigateur : fichier .tsv téléchargé à la place (Google Sheets : Fichier > Importer)')}}

/* ---------- Tournois ---------- */
// Organiser un tournoi entre amis (demande du 08/12/2026) : rondes suisses (3 pts victoire, 1 nul, exempt = victoire) ou élimination directe,
// option « pas de revanche », top 4 / 8 après les rondes suisses. Départage : points, puis % de victoires des adversaires (OMW, plancher 33 %, exempts exclus),
// puis % des adversaires des adversaires (OOMW), comme en tournoi officiel. tourneys = [{id, name, fmt: swiss|elim, nr (rondes prévues, 0 = auto),
// norem, cut (0|4|8), state: reg|run|done, players: [{id, name, drop}], order (ordre aléatoire = dernier départage), rounds: [[{a, b|null, r: A|B|D|null}]],
// top: {seeds, rounds: [[{a, b, r}]]} | null, up}], kv.tourneys, synchronisé avec data/prix.
let tourneys=[];
function tnCur(){return tourneys.find(x=>x.id===S.tn)||null}
async function tnSave(t){if(t)t.up=Date.now();await dput('kv','tourneys',tourneys);syncPrix()}
const tnName=(t,id)=>id==null?'Exempt':(t.players.find(p=>p.id===id)?.name||'?');
const tnAuto=n=>Math.max(1,Math.ceil(Math.log2(Math.max(2,n))));
function tnShuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Classement suisse avec départages
function tnStand(t){const P=new Map(t.players.map(p=>[p.id,{p,pts:0,w:0,l:0,d:0,n:0,opp:[],bye:0}]));
 for(const rd of t.rounds)for(const m of rd){const A=P.get(m.a);if(!A)continue;if(m.b==null){A.w++;A.pts+=3;A.n++;A.bye++;continue}const B=P.get(m.b);if(!B||!m.r)continue;A.n++;B.n++;A.opp.push(m.b);B.opp.push(m.a);
  if(m.r==='A'){A.w++;A.pts+=3;B.l++}else if(m.r==='B'){B.w++;B.pts+=3;A.l++}else{A.d++;B.d++;A.pts++;B.pts++}}
 for(const x of P.values())x.mwp=x.n?Math.max(1/3,x.pts/(3*x.n)):0;
 for(const x of P.values())x.omw=x.opp.length?x.opp.reduce((s,o)=>s+P.get(o).mwp,0)/x.opp.length:0;
 for(const x of P.values())x.oomw=x.opp.length?x.opp.reduce((s,o)=>s+P.get(o).omw,0)/x.opp.length:0;
 const ord=new Map((t.order||[]).map((id,i)=>[id,i]));
 return [...P.values()].sort((a,b)=>b.pts-a.pts||b.omw-a.omw||b.oomw-a.oomw||(ord.get(a.p.id)??0)-(ord.get(b.p.id)??0))}
// Appariement suisse : joueurs dans l'ordre du classement, chacun contre le plus proche qu'il n'a pas encore affronté (retour arrière si besoin)
function tnPairSwiss(t){const st=tnStand(t),played=new Map(st.map(x=>[x.p.id,new Set(x.opp)]));let pool=st.filter(x=>!x.p.drop).map(x=>x.p.id),bye=null;
 if(pool.length%2){const had=new Set(st.filter(x=>x.bye).map(x=>x.p.id));for(let i=pool.length-1;i>=0;i--)if(!had.has(pool[i])){bye=pool[i];break}if(bye==null)bye=pool[pool.length-1];pool=pool.filter(x=>x!==bye)}
 let steps=0;const solve=(rest,avoid)=>{if(!rest.length)return [];if(++steps>200000)return null;const a=rest[0],js=[...rest.keys()].slice(1);if(!avoid)js.sort((x,y)=>(played.get(a)?.has(rest[x])?1:0)-(played.get(a)?.has(rest[y])?1:0)||x-y);for(const j of js){const b=rest[j];if(avoid&&played.get(a)?.has(b))continue;const r=solve(rest.filter((_,k)=>k!==0&&k!==j),avoid);if(r)return [[a,b],...r]}return null};
 let pairs=t.norem?solve(pool,true):null,rematch=false;if(!pairs){steps=0;pairs=solve(pool,false);rematch=!!t.norem}
 const rd=pairs.map(([a,b])=>({a,b,r:null}));if(bye!=null)rd.push({a:bye,b:null,r:'A'});return {rd,rematch}}
// Élimination directe : tableau classique (1 contre 8, 4 contre 5…), exempts pour compléter à une puissance de 2
function tnBracket(seeds){let size=1;while(size<seeds.length)size*=2;let o=[1];while(o.length<size){const m=o.length*2+1;o=o.flatMap(x=>[x,m-x])}
 const rd=[];for(let i=0;i<o.length;i+=2){const a=seeds[o[i]-1]??null,b=seeds[o[i+1]-1]??null;if(a==null&&b==null)rd.push({a:null,b:null,r:'A'});else if(a==null)rd.push({a:b,b:null,r:'A'});else rd.push({a,b,r:b==null?'A':null})}return rd}
const tnWin=m=>m.r==='A'?m.a:m.r==='B'?m.b:null;
function tnTopNext(top){const last=top.rounds[top.rounds.length-1];if(last.length<2||last.some(m=>!m.r))return false;const nx=[];for(let i=0;i<last.length;i+=2){const a=tnWin(last[i]),b=tnWin(last[i+1]);nx.push(a==null?{a:b,b:null,r:'A'}:b==null?{a,b:null,r:'A'}:{a,b,r:null})}top.rounds.push(nx);return true}
function tnChampion(t){const r=t.top?.rounds;if(!r?.length)return null;const last=r[r.length-1];return last.length===1&&last[0].r?tnWin(last[0]):null}
// Classement final de l'élimination : vainqueur, finaliste, puis par tour d'élimination (à égalité, ordre de la tête de série)
function tnTopRank(t){const out=[],seen=new Set(),ch=tnChampion(t);if(ch!=null){out.push([1,ch]);seen.add(ch)}const R=t.top.rounds;let place=2;
 for(let i=R.length-1;i>=0;i--){const lost=R[i].filter(m=>m.r&&m.b!=null).map(m=>m.r==='A'?m.b:m.a).filter(id=>!seen.has(id));lost.sort((a,b)=>t.top.seeds.indexOf(a)-t.top.seeds.indexOf(b));for(const id of lost){out.push([place,id]);seen.add(id)}place+=lost.length}return out}
const tnPct=x=>(x*100).toFixed(1).replace('.',',')+' %';
function viewTournois(){const t=tnCur();
 const tabs=`<div class="periods dfmts" role="group" aria-label="Mes tournois">${tourneys.map(x=>`<button type="button" data-tntab="${esc(x.id)}" aria-pressed="${x.id===t?.id}">${esc(x.name)}<b>${x.players.length}</b></button>`).join('')}<button type="button" id="tnnew"${!t?' aria-pressed="true"':''}>+ Nouveau tournoi</button></div>`;
 const head=`<div class="head"><h1>Tournois</h1><span class="muted">Organisez un tournoi entre amis : inscrits, appariements, résultats et classement.</span></div>`;
 if(!t)return head+tabs+`<div class="panel" style="margin-top:12px"><h2 style="margin-top:0">Nouveau tournoi</h2><div class="form">
  <label class="field full">Nom<input id="tnname" placeholder="ex. Tournoi du samedi" value="Tournoi du ${esc(fmtDate(ymd()))}" autocomplete="off"></label>
  <label class="field">Format<select id="tnfmt">${opt('swiss','Rondes suisses','swiss')}${opt('elim','Élimination directe','')}</select></label>
  <div class="bar full" style="justify-content:flex-end;margin:0"><button class="btn main" id="tncreate">Créer le tournoi</button></div></div>
  <p class="small muted" style="margin:10px 0 0"><b>Rondes suisses</b> : tout le monde joue chaque ronde contre un joueur au même score ; 3 points la victoire, 1 le nul. À égalité de points, le classement se fait sur les résultats des adversaires rencontrés. <b>Élimination directe</b> : le perdant de chaque match est éliminé.</p></div>`;
 let body='';
 if(t.state==='reg'){const n=t.players.length;
  body=`<div class="panel" style="margin:12px 0"><h2 style="margin-top:0">Inscrits <span class="small muted">${n}</span></h2>
  <div class="bar" style="margin:0 0 10px;flex-wrap:nowrap"><input id="tnp" placeholder="Nom du joueur (ou plusieurs, séparés par des virgules)" autocomplete="off"><button class="btn" id="tnpadd">Ajouter</button></div>
  ${n?`<div class="tnplist">${t.players.map(p=>`<span class="chip">${esc(p.name)} <button class="tnx" data-tnrm="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">×</button></span>`).join('')}</div>`:'<p class="small muted">Aucun inscrit pour l\'instant.</p>'}</div>
  <div class="panel" style="margin-bottom:12px"><h2 style="margin-top:0">Options</h2><div class="form">
  <label class="field">Format<select id="tnfmt2">${opt('swiss','Rondes suisses',t.fmt)}${opt('elim','Élimination directe',t.fmt)}</select></label>
  ${t.fmt==='swiss'?`<label class="field">Nombre de rondes<input type="number" id="tnnr" min="1" max="15" inputmode="numeric" value="${t.nr||''}" placeholder="auto : ${tnAuto(n)}"></label>
  <label class="field">Phase finale<select id="tncut">${opt('0','Aucune (classement suisse)',String(t.cut||0))}${opt('4','Top 4 en élimination',String(t.cut||0))}${opt('8','Top 8 en élimination',String(t.cut||0))}</select></label>
  <label class="chk full"><input type="checkbox" id="tnnorem"${t.norem?' checked':''}> Ne jamais faire rejouer deux joueurs qui se sont déjà affrontés</label>`:'<p class="small muted full" style="margin:0">Tableau tiré au hasard ; s\'il manque des joueurs pour une puissance de 2, certains sont exemptés du premier tour.</p>'}
  </div></div>
  <div class="bar"><button class="btn main" id="tnstart"${n<2?' disabled':''}>Lancer le tournoi${n>=2&&t.fmt==='swiss'?' · '+(t.nr||tnAuto(n))+' rondes':''}</button><button class="btn" id="tnren">Renommer</button><button class="btn danger" id="tndel">Supprimer</button></div>`}
 else{const st=t.fmt==='swiss'?tnStand(t):null,ri=t.rounds.length-1,cur=t.rounds[ri],nr=t.nr||tnAuto(t.players.length),ch=tnChampion(t);
  const mrow=(m,k,kind,i)=>m.b==null?`<div class="tnm bye"><span class="tnt">${m.a==null?'—':'Table '+(i+1)}</span><span>${esc(tnName(t,m.a))}</span><span class="small muted">exempt : victoire</span></div>`:`<div class="tnm"><span class="tnt">Table ${i+1}</span><button class="tnb${m.r==='A'?' on':''}" data-tnr="${kind}|${k}|${i}|A">${esc(tnName(t,m.a))}</button>${kind==='s'?`<button class="tnb nul${m.r==='D'?' on':''}" data-tnr="${kind}|${k}|${i}|D">Nul</button>`:'<span class="small muted">contre</span>'}<button class="tnb${m.r==='B'?' on':''}" data-tnr="${kind}|${k}|${i}|B">${esc(tnName(t,m.b))}</button></div>`;
  let phase='';
  if(t.top){const R=t.top.rounds,L=R.length,cur=R[L-1],names=['Finale','Demi-finales','Quarts de finale','Huitièmes de finale'];
   phase=`<div class="card-set"><h2>${t.fmt==='swiss'?'Phase finale : top '+t.top.seeds.length:'Tableau'}</h2>${ch!=null?`<p class="tnwin">Vainqueur : <b>${esc(tnName(t,ch))}</b></p>`:''}
   <div class="tnbr">${R.map((rd,k)=>{const left=Math.round(Math.log2(rd.length*2));return `<div class="tncol"><h3>${names[left-1]||'Tour '+(k+1)}</h3>${rd.map((m,i)=>k===L-1&&ch==null?mrow(m,k,'t',i):`<div class="tnm done"><span class="${tnWin(m)===m.a?'w':''}">${esc(tnName(t,m.a))}</span>${m.b!=null?`<span class="${tnWin(m)===m.b?'w':''}">${esc(tnName(t,m.b))}</span>`:'<span class="small muted">exempt</span>'}</div>`).join('')}</div>`}).join('')}</div>
   ${ch==null?`<div class="bar"><button class="btn main" id="tntopnext"${cur.some(m=>!m.r)?' disabled':''}>${cur.length===1?'Valider la finale':'Tour suivant'}</button></div>`:''}
   ${ch!=null?`<h3>Classement final</h3><table class="tbl"><tbody>${tnTopRank(t).map(([p,id])=>`<tr><td class="num"><b>${p}</b></td><td>${esc(tnName(t,id))}</td></tr>`).join('')}</tbody></table>`:''}</div>`}
  else if(cur){const done=!cur.some(m=>!m.r),noRes=!cur.some(m=>m.r&&m.b!=null);
   phase=`<div class="card-set"><h2>Ronde ${ri+1} <span class="small muted">sur ${nr}</span></h2>${t.rematch?'<p class="small" style="color:var(--bad)">Impossible d\'éviter toutes les revanches cette ronde : certains joueurs se sont déjà affrontés.</p>':''}
   <p class="small muted" style="margin:0 0 8px">Touchez le nom du vainqueur (ou Nul).</p><div class="tnms">${cur.map((m,i)=>mrow(m,ri,'s',i)).join('')}</div>
   <div class="bar">${t.state==='done'?'':ri+1<nr?`<button class="btn main" id="tnnext"${done?'':' disabled'}>Ronde suivante</button>`:t.cut?`<button class="btn main" id="tncutgo"${done?'':' disabled'}>Lancer le top ${t.cut}</button>`:`<button class="btn main" id="tnend"${done?'':' disabled'}>Terminer le tournoi</button>`}${t.state!=='done'&&noRes?'<button class="btn" id="tnrepair">Refaire l\'appariement</button>':''}${t.state!=='done'&&!noRes&&ri>0?'':''}</div></div>`}
  const stand=st?`<div class="card-set"><h2>${t.state==='done'&&!t.top?'Classement final':'Classement'}</h2><div class="scroll"><table class="tbl"><thead><tr><th class="r">#</th><th>Joueur</th><th class="r">Points</th><th class="r">V-D-N</th><th class="r" title="% de victoires des adversaires">Adv.</th><th class="r" title="% de victoires des adversaires des adversaires">Adv. des adv.</th><th></th></tr></thead><tbody>${st.map((x,i)=>`<tr${x.p.drop?' class="muted"':''}><td class="r num"><b>${i+1}</b></td><td>${esc(x.p.name)}${x.p.drop?' <span class="small">(abandon)</span>':''}${x.bye?' <span class="small muted">· exempt ×'+x.bye+'</span>':''}</td><td class="r num"><b>${x.pts}</b></td><td class="r num">${x.w}-${x.l}-${x.d}</td><td class="r num">${x.opp.length?tnPct(x.omw):'—'}</td><td class="r num">${x.opp.length?tnPct(x.oomw):'—'}</td><td>${t.state==='run'&&!t.top?`<button class="btn sm" data-tndrop="${esc(x.p.id)}">${x.p.drop?'Réintégrer':'Abandon'}</button>`:''}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:8px 0 0">À égalité de points : % de victoires des adversaires rencontrés (au moins 33 % chacun, exempts exclus), puis % de leurs propres adversaires.</p></div>`:'';
  const past=t.rounds.length>1?`<details class="panel" style="margin-top:12px"><summary><b>Rondes précédentes</b></summary>${t.rounds.slice(0,t.top?t.rounds.length:-1).map((rd,k)=>`<h3>Ronde ${k+1}</h3>${rd.map(m=>`<div class="small">${esc(tnName(t,m.a))} ${m.b==null?'— exempt':(m.r==='A'?'<b>bat</b>':m.r==='B'?'<b>perd contre</b>':'<b>nul avec</b>')+' '+esc(tnName(t,m.b))}</div>`).join('')}`).join('')}</details>`:'';
  body=`<p class="muted" style="margin:10px 0">${t.fmt==='swiss'?'Rondes suisses'+(t.norem?', sans revanche':'')+(t.cut?', top '+t.cut:''):'Élimination directe'} · ${t.players.length} joueurs${t.state==='done'?' · <b>terminé</b>':''}</p>${t.top&&st?phase+stand:phase+(stand||'')}${past}
  <div class="bar" style="margin-top:12px"><button class="btn" id="tncopy">Copier le classement</button><button class="btn" id="tnren">Renommer</button><button class="btn danger" id="tndel">Supprimer</button></div>`}
 return head+tabs+body}
function tnStart(t){t.order=tnShuffle(t.players.map(p=>p.id));t.rounds=[];t.top=null;t.rematch=false;
 if(t.fmt==='elim'){t.top={seeds:[...t.order],rounds:[tnBracket(t.order)]};t.state='run';return}
 t.state='run';const {rd,rematch}=tnPairSwiss(t);t.rounds.push(rd);t.rematch=rematch}
function tnCopyText(t){if(t.top&&tnChampion(t)!=null)return t.name+'\n'+tnTopRank(t).map(([p,id])=>p+'. '+tnName(t,id)).join('\n');
 if(t.fmt==='swiss')return t.name+'\n'+tnStand(t).map((x,i)=>`${i+1}. ${x.p.name} · ${x.pts} pts (${x.w}-${x.l}-${x.d}) · Adv. ${tnPct(x.omw)} · Adv. des adv. ${tnPct(x.oomw)}`).join('\n');
 return t.name}
async function tnAct(el){
 const tb=el.closest('[data-tntab]');if(tb){S.tn=tb.dataset.tntab;render();return true}
 const t=tnCur();
 const r=el.closest('[data-tnr]');if(r&&t){const [kind,k,i,v]=r.dataset.tnr.split('|'),rd=kind==='s'?t.rounds[+k]:t.top.rounds[+k],m=rd?.[+i];if(!m||t.state==='done'&&kind==='s')return true;m.r=m.r===v?null:v;if(kind==='t'&&tnChampion(t)!=null)t.state='done';await tnSave(t);render();return true}
 const rm=el.closest('[data-tnrm]');if(rm&&t){t.players=t.players.filter(p=>p.id!==rm.dataset.tnrm);await tnSave(t);render();return true}
 const dr=el.closest('[data-tndrop]');if(dr&&t){const p=t.players.find(p=>p.id===dr.dataset.tndrop);if(p){p.drop=!p.drop;await tnSave(t);render();toast(p.drop?p.name+' ne sera plus apparié':p.name+' revient au prochain appariement')}return true}
 const id=el.closest('button')?.id;if(!id||!id.startsWith('tn'))return false;
 if(id==='tnnew'){S.tn=null;render();return true}
 if(id==='tncreate'){const name=($('#tnname')?.value||'').trim()||'Tournoi';const nt={id:uid(),name,fmt:$('#tnfmt')?.value||'swiss',nr:0,norem:true,cut:0,state:'reg',players:[],order:[],rounds:[],top:null,up:Date.now()};tourneys.push(nt);S.tn=nt.id;await tnSave(nt);render();$('#tnp')?.focus();return true}
 if(!t)return true;
 if(id==='tnpadd'){tnAddNames(t);return true}
 if(id==='tnstart'){if(t.players.length<2)return true;tnStart(t);await tnSave(t);render();scrollTo(0,0);return true}
 if(id==='tnnext'){const {rd,rematch}=tnPairSwiss(t);t.rounds.push(rd);t.rematch=rematch;await tnSave(t);render();scrollTo(0,0);return true}
 if(id==='tnrepair'){t.rounds.pop();t.order=t.rounds.length?t.order:tnShuffle(t.players.map(p=>p.id));const {rd,rematch}=tnPairSwiss(t);t.rounds.push(rd);t.rematch=rematch;await tnSave(t);render();toast('Nouvel appariement');return true}
 if(id==='tncutgo'){const seeds=tnStand(t).filter(x=>!x.p.drop).slice(0,t.cut).map(x=>x.p.id);t.top={seeds,rounds:[tnBracket(seeds)]};await tnSave(t);render();scrollTo(0,0);return true}
 if(id==='tntopnext'){if(tnTopNext(t.top)){await tnSave(t)}render();if(tnChampion(t)!=null){t.state='done';await tnSave(t);render()}return true}
 if(id==='tnend'){t.state='done';await tnSave(t);render();return true}
 if(id==='tnren'){const n=(prompt('Nouveau nom :',t.name)||'').trim();if(n){t.name=n;await tnSave(t);render()}return true}
 if(id==='tndel'){const at=tourneys.indexOf(t);tourneys=tourneys.filter(x=>x!==t);S.tn=null;await tnSave();render();toastUndo('Tournoi « '+t.name+' » supprimé',async()=>{tourneys.splice(Math.min(at,tourneys.length),0,t);S.tn=t.id;await tnSave(t);render()});return true}
 if(id==='tncopy'){const txt=tnCopyText(t);try{await navigator.clipboard.writeText(txt);toast('Classement copié')}catch(e){saveFile(txt,'classement.txt','text/plain')}return true}
 return false}
async function tnAddNames(t){const i=$('#tnp');const names=(i?.value||'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);if(!names.length)return;let dup=0;
 for(const n of names){if(t.players.some(p=>p.name.toLowerCase()===n.toLowerCase())){dup++;continue}t.players.push({id:uid(),name:n.slice(0,40)})}
 await tnSave(t);render();$('#tnp')?.focus();if(dup)toast(dup+' nom'+(dup>1?'s':'')+' déjà inscrit'+(dup>1?'s':''))}
async function tnChange(el){const t=tnCur();if(!t||t.state!=='reg')return false;
 if(el.id==='tnfmt2'){t.fmt=el.value;await tnSave(t);render();return true}
 if(el.id==='tnnr'){t.nr=Math.max(0,Math.min(15,+el.value||0));await tnSave(t);render();return true}
 if(el.id==='tncut'){t.cut=+el.value||0;await tnSave(t);return true}
 if(el.id==='tnnorem'){t.norem=el.checked;await tnSave(t);return true}
 return false}
