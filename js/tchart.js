/* Classeur PKMN : courbes des prix « comme sur Yu-Gi-Oh! » (demande du 08/12/2026) — copie adaptée de lineChart / drawChart /
   chartHover / histBlock de donnees.js (réticule, infobulle, variation par période), plusieurs séries (normale, reverse, 1re édition).
   Chargé avant pkm.js ; n'utilise qu'à l'exécution esc, eur, fmtDate et S, définis par lui. */
const charts=new Map();let chartSeq=0;
const ddmm=d=>{const [y,m,j]=d.split('-');return j+'/'+m+'/'+y.slice(2)};
// Axe du temps (demande du 08/12/2026 : « pour les courbes d'évolution, garde en compte les années ») : repères de mois
// (« janv. 27 » au changement d'année, en gras) sur moins de 18 mois, sinon un repère par année ; aux deux bouts, la date avec l'année.
const MOIS_C=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
function xAxis(x0,x1,X,H,P,W){const span=(x1-x0)/864e5,yr=span>540,step=yr?12:span>270?3:1,a=new Date(x0),out=[];
 let d=new Date(Date.UTC(a.getUTCFullYear(),yr?0:Math.floor(a.getUTCMonth()/step)*step,1));
 for(let i=0;i<200;i++){d=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+step,1));const t=d.getTime();if(t>=x1)break;if(t<=x0)continue;
  const x=X(t),m=d.getUTCMonth(),y=d.getUTCFullYear();if(x-P.l<62||W-P.r-x<62||(out.length&&x-out[out.length-1].x<50))continue;
  out.push({x,j:m===0,lb:yr?String(y):m===0?'janv. '+String(y).slice(2):MOIS_C[m]})}
 return out.map(o=>`<line x1="${o.x.toFixed(1)}" x2="${o.x.toFixed(1)}" y1="${P.t}" y2="${H-P.b}" stroke="var(--line)" stroke-width="1"${o.j?'':' stroke-dasharray="2 4"'}/><text x="${o.x.toFixed(1)}" y="${H-6}" text-anchor="middle"${o.j?' font-weight="600"':''}>${o.lb}</text>`).join('')}
// Valeur d'un bouton de période : nombre de jours, ou « y2027 » pour une année civile
const perV=v=>/^y\d{4}$/.test(v)?v:+v;
const perYears=pts=>{const y=[...new Set(pts.map(p=>p[0].slice(0,4)))];return y.length>1?y.map(v=>['y'+v,v]):[]};
const pctS=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';
const chgCls=v=>v>0.05?'up':v<-0.05?'down':'muted';
// variation sur `days` jours : dernier point comparé au point le plus proche du début de la fenêtre (YGO.changeOver de core.js)
function changeOver(series,days){if(series.length<2)return null;const last=series[series.length-1],from=new Date(Date.parse(last[0])-days*864e5).toISOString().slice(0,10);
 let base=null;for(const p of series){if(p[0]<=from)base=p;else{if(!base)base=p;break}}
 if(!base||base===last||!(base[1]>0))return null;return{pct:(last[1]-base[1])/base[1]*100,from:base[0],to:last[0],a:base[1],b:last[1],partial:base[0]>from}}
// lines : [{name, c (couleur), pts:[["AAAA-MM-JJ", valeur]…]}], une seule échelle ; dessinée à sa largeur réelle une fois en place
function lineChart(lines,o={}){lines=lines.filter(l=>l.pts.length);if(lines.flatMap(l=>l.pts).length<2)return'';
 const id='ch'+(++chartSeq);if(charts.size>40)charts.delete(charts.keys().next().value);charts.set(id,{lines,o});
 return `<div class="chart" data-chart="${id}" style="min-height:160px"></div>`}
function drawChart(el){const spec=charts.get(el.dataset.chart);if(!spec)return;const {lines,o}=spec;const all=lines.flatMap(l=>l.pts);
 const W=Math.max(260,Math.round(el.clientWidth||600)),H=o.h||Math.round(Math.min(260,Math.max(160,W*.42))),P={l:52,r:14,t:12,b:24};
 const T=d=>Date.parse(d);const xs=all.map(p=>T(p[0])),ys=all.map(p=>p[1]);
 let x0=Math.min(...xs),x1=Math.max(...xs);if(x1===x0){x0-=864e5;x1+=864e5}
 let y0=Math.min(...ys),y1=Math.max(...ys);if(y1===y0){y1=y0*1.1+1;y0=Math.max(0,y0*.9-1)}const pad=(y1-y0)*.1;y1+=pad;y0=Math.max(0,y0-pad);
 const X=t=>P.l+(t-x0)/(x1-x0)*(W-P.l-P.r),Y=v=>H-P.b-(v-y0)/(y1-y0)*(H-P.t-P.b);const f=o.fmt||(v=>v);
 const ticks=[y0,(y0+y1)/2,y1].map(v=>`<line x1="${P.l}" x2="${W-P.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${P.l-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${esc(f(v,true))}</text>`).join('');
 const path=l=>l.pts.map((p,i)=>(i?'L':'M')+X(T(p[0])).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('');
 const one=lines.length===1,l0=lines[0],lp=l0.pts[l0.pts.length-1];
 const area=one?`<path d="${path(l0)}L${X(T(lp[0])).toFixed(1)} ${H-P.b}L${X(T(l0.pts[0][0])).toFixed(1)} ${H-P.b}Z" fill="${l0.c}" opacity=".12"/>`:'';
 const ends=lines.map(l=>{const p=l.pts[l.pts.length-1];return `<circle cx="${X(T(p[0])).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${l.c}" stroke="var(--sf)" stroke-width="2"/>`}).join('');
 spec.g={lines,X,Y,T,W,H,P,f,x0,x1};el.style.minHeight='';el.dataset.w=W;
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'Courbe')}">${ticks}${xAxis(x0,x1,X,H,P,W)}${area}${lines.map(l=>`<path d="${path(l)}" fill="none" stroke="${l.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}${ends}<text x="${P.l}" y="${H-6}">${ddmm(new Date(x0).toISOString().slice(0,10))}</text><text x="${W-P.r}" y="${H-6}" text-anchor="end">${ddmm(new Date(x1).toISOString().slice(0,10))}</text><line class="cx" y1="${P.t}" y2="${H-P.b}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/><g class="hov"></g></svg><div class="tip"></div>`}
let chartT=0;const drawCharts=()=>{chartT=0;for(const el of document.querySelectorAll('.chart[data-chart]')){if(!el.isConnected||!el.clientWidth)continue;if(el.dataset.w!=String(Math.max(260,Math.round(el.clientWidth))))drawChart(el)}};
const queueCharts=()=>{if(!chartT)chartT=setTimeout(drawCharts,30)};
new MutationObserver(queueCharts).observe(document.body,{childList:true,subtree:true});addEventListener('resize',queueCharts);
function chartHover(e){const ch=e.target.closest?.('.chart');if(!ch)return;const tip=ch.querySelector('.tip');const r=ch.getBoundingClientRect();
 const g=charts.get(ch.dataset.chart)?.g;if(!g||!tip){if(tip)tip.style.display='none';return}const svg=ch.querySelector('svg'),k=g.W/r.width;
 const t=g.x0+((e.clientX-r.left)*k-g.P.l)/(g.W-g.P.l-g.P.r)*(g.x1-g.x0);
 const near=g.lines.map(l=>{let b=l.pts[0];for(const p of l.pts)if(Math.abs(g.T(p[0])-t)<Math.abs(g.T(b[0])-t))b=p;return{l,p:b}});
 const x=g.X(g.T(near[0].p[0]));const cx=svg.querySelector('.cx');cx.setAttribute('x1',x);cx.setAttribute('x2',x);cx.setAttribute('visibility','visible');
 svg.querySelector('.hov').innerHTML=near.map(n=>`<circle cx="${g.X(g.T(n.p[0])).toFixed(1)}" cy="${g.Y(n.p[1]).toFixed(1)}" r="5" fill="${n.l.c}" stroke="var(--sf)" stroke-width="2"/>`).join('');
 tip.innerHTML='<b>'+fmtDate(near[0].p[0])+'</b>'+near.sort((a,b)=>b.p[1]-a.p[1]).map(n=>'<br>'+(g.lines.length>1?esc(n.l.name)+' : ':'')+esc(g.f(n.p[1]))).join('');
 tip.style.display='block';tip.style.left=(x/k)+'px';tip.style.top=(Math.min(...near.map(n=>g.Y(n.p[1])))/k)+'px'}
function chartLeave(e){const ch=e.target.closest?.('.chart');if(!ch||ch.contains(e.relatedTarget))return;const tip=ch.querySelector('.tip');if(tip)tip.style.display='none';const svg=ch.querySelector('svg');svg?.querySelector('.cx')?.setAttribute('visibility','hidden');const h=svg?.querySelector('.hov');if(h)h.innerHTML=''}
for(const root of [document.getElementById('view'),document.getElementById('dlg')]){root.addEventListener('pointermove',chartHover);root.addEventListener('pointerout',chartLeave)}

// Bloc des périodes + courbe(s) d'une fiche : ser = [{name, c, pts, fmt?}] ; la variation des boutons est celle de la 1re série.
// La période choisie est gardée dans S[key].
const PER=[[7,'1 sem.'],[30,'1 mois'],[90,'3 mois'],[365,'1 an'],[0,'Tout']];
function histBlock(ser,key,fmt){ser=ser.filter(s=>s.pts.length);if(!ser.length)return '';let sel=S[key]??0;const main=ser[0].pts,last=main[main.length-1];
 const PP=PER.concat(perYears(main));if(typeof sel==='string'&&!PP.some(p=>p[0]===sel))sel=0;
 const inY=(pts,y)=>pts.filter(p=>p[0].startsWith(y.slice(1)));
 const chOf=(pts,d)=>{if(typeof d==='string'){pts=inY(pts,d);d=0}return d?changeOver(pts,d):(pts.length>1&&pts[0][1]>0?{pct:(pts[pts.length-1][1]-pts[0][1])/pts[0][1]*100,from:pts[0][0],a:pts[0][1],b:pts[pts.length-1][1]}:null)};
 const ch=PP.map(([d])=>chOf(main,d)),from=typeof sel==='number'&&sel?new Date(Date.parse(last[0])-sel*864e5).toISOString().slice(0,10):'';
 const lines=ser.map(s=>{const c=chOf(s.pts,sel);let w;if(typeof sel==='string')w=inY(s.pts,sel);else{const st=c&&c.from<from?c.from:from;w=s.pts.filter(p=>!sel||p[0]>=st)}return{name:s.name,c:s.c,pts:w.length>=2?w:s.pts,chg:c}});
 const f=fmt||(v=>eur(v));
 return `<div class="periods" role="group" aria-label="Période">${PP.map(([d,l],j)=>`<button type="button" data-per="${key}|${d}" aria-pressed="${d===sel}">${l}<b class="${ch[j]?chgCls(ch[j].pct):''}">${ch[j]&&isFinite(ch[j].pct)?pctS(ch[j].pct):'—'}</b></button>`).join('')}</div>
 <div class="phleg">${lines.map(l=>`<span><i style="background:${l.c}"></i>${esc(l.name)} <b>${f(l.pts[l.pts.length-1][1])}</b>${l.chg&&isFinite(l.chg.pct)?` <span class="chg ${chgCls(l.chg.pct)}">${pctS(l.chg.pct)}</span>`:''}</span>`).join('')}</div>
 ${lineChart(lines,{fmt:v=>f(v),label:'Évolution du prix'})||'<p class="small muted">Pas encore assez de relevés pour tracer la courbe.</p>'}`}
