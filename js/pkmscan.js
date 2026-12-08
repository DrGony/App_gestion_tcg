/* Classeur PKMN : scanner des cartes (caméra + Tesseract.js, chargé au premier scan).
   Chargé avant pkm.js : n'exécute rien au chargement qui dépende de pkm.js (fonctions appelées à l'exécution seulement).
   Une carte Pokémon se reconnaît par le numéro imprimé en bas (« 136/189 », « TG05/TG30 ») : numéro + nombre de cartes de
   l'extension. Depuis Écarlate et Violet, le code de l'extension et la langue sont imprimés devant (« PAL FR 123/193 »).
   Les cartes récentes ont ce texte en bas à gauche, les anciennes (Wizards, ex) en bas à droite : on lit les deux zones.
   Plusieurs cartes possibles (même numéro et même total) : le nom, lu en haut de la carte, départage ; sinon l'utilisateur choisit. */
const PS_TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const PS_WL='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/';
const PS_NW=(navigator.hardwareConcurrency||2)>=4?2:1;
const PS_OUT={text:true,blocks:false,hocr:false,tsv:false};
// Le même scanner sert au Classeur Lorcana (GAME === 'lor') : numéro « 1/204 • FR • 1 » (numéro/total • langue • extension) en bas à gauche, nom au milieu
const PSG=typeof GAME!=='undefined'?GAME:'pkm',LOR=PSG==='lor',CODEG=PSG==='op'||PSG==='rb'||PSG==='dgm',PFX=(PSG==='ygo'?'pkm':PSG)+'-';
const PS_LANG={FR:'FR',F:'FR',EN:'EN',E:'EN',DE:'DE',G:'DE',IT:'IT',I:'IT',ES:'ES',SP:'ES',PT:'PT',P:'PT',JP:'JP',JA:'JP',KR:'KR',ZH:'ZH'};
const PS={stream:null,ws:null,wp:null,timer:0,hit:null,added:[],votes:[],reads:0,since:0,msg:'',starting:false,denied:false,
 auto:localStorage.getItem(PFX+'scauto')==='1',cond:'NM',lang:'',loc:null,qty:1,ab:null,abBusy:false,idx:null,nidx:null,last:'',pause:0};

/* ---------- Codes d'extension (« PAL », « SVI »…) ---------- */
// TCGdex : tcgOnline pour toutes les extensions en un appel GraphQL ; pour Écarlate et Violet et Méga-Évolution (où il manque),
// abbreviation.official extension par extension pour celles qui n'ont pas de tcgOnline (une soixantaine d'appels la première fois, gardés 30 jours dans kv.pkab).
// Depuis le 08/12/2026, chargés aussi au démarrage pour afficher le sigle à côté du numéro (numOf de pkm.js).
async function psAbs(){if(PS.ab||PS.abBusy)return;if(LOR||CODEG){PS.ab={};PS.idx=null;return}PS.abBusy=true;
 try{let o=await dget('kv','pkab').catch(()=>null);const rec=s=>!o?.m?.[s.id];
  const stale=!o||Date.now()-new Date(o.date).getTime()>30*864e5||sets.some(s=>rec(s)&&!(s.id in o.m));
  if(stale&&navigator.onLine!==false){const m={...(o?.m||{})};
   try{const r=await fetch(TCGDEX+'graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'{sets{id tcgOnline}}'})});const j=await r.json();for(const s of j.data?.sets||[])if(s.tcgOnline)m[s.id]=s.tcgOnline}catch(e){}
   const todo=sets.filter(s=>rec(s)&&!m[s.id]);
   for(let i=0;i<todo.length;i+=3)await Promise.all(todo.slice(i,i+3).map(async s=>{try{const j=await rest('en/sets/'+s.id);m[s.id]=j.abbreviation?.official||''}catch(e){}}));
   o={date:new Date().toISOString(),m};await dput('kv','pkab',o)}
  PS.ab=o?.m||{};PS.idx=null}
 finally{PS.abBusy=false}}

/* ---------- Index : « numéro|total » → cartes ---------- */
const psNum=s=>{const m=/^([A-Z]*)0*(\d+)([A-Z]?)$/.exec(String(s||'').toUpperCase());return m?m[1]+m[2]+m[3]:String(s||'').toUpperCase()};
function psIndex(){if(PS.idx&&PS.idx.n===cards.length&&PS.idx.ab===PS.ab)return PS.idx;const k=new Map(),byAb=new Map(),bySet=new Map();
 const add=(key,c)=>{let l=k.get(key);if(!l)k.set(key,l=[]);if(!l.includes(c))l.push(c)};
 for(const c of cards){const s=setById.get(c.s);if(!s)continue;const n=psNum(c.l);bySet.set(c.s+'|'+n,c);
  for(const t of new Set([s.off,s.tot].filter(Boolean)))add(n+'|'+t,c);
  // sous-séries « TG05/TG30 », « GG12/GG70 », « SV001/SV122 » : le total imprimé est celui de la sous-série
  const p=/^[A-Z]+/.exec(n)?.[0];if(p){const tot=(setCards.get(c.s)||[]).filter(x=>psNum(x.l).startsWith(p)).length;if(tot)add(n+'|'+tot,c)}}
 for(const [id,ab] of Object.entries(PS.ab||{}))if(ab){const u=ab.toUpperCase();if(!byAb.has(u))byAb.set(u,[]);byAb.get(u).push(id)}
 return PS.idx={n:cards.length,ab:PS.ab,k,byAb,bySet}}
// Lettres lues à la place de chiffres
const PS_DIG={O:'0',D:'0',Q:'0',U:'0',I:'1',L:'1',T:'1',J:'1',S:'5',B:'8',Z:'2',G:'6',A:'4'};
const psDigits=s=>{let o='';for(const ch of s){const d=/\d/.test(ch)?ch:PS_DIG[ch];if(d===undefined)return null;o+=d}return o};
// Numéro lu → numéros possibles normalisés (« 050 » → « 50 », « TG05 » → « TG5 »), avec un coût :
// on garde les 3 derniers caractères « chiffres » ; si le premier gardé est une lettre convertie (« I50 », symbole ou marque
// de régulation collés), on essaie aussi sans elle (« 50 », moins cher : c'est le cas le plus fréquent)
function psToks(s){const m=/^(.*?)(TG|GG|SV|RC|SH)?([0-9OILSBZDQ]{1,3})$/.exec(s);if(!m)return [];const p=m[2]||'',d=m[3],out=[];
 const add=(x,c)=>{const v=psDigits(x);if(v!==null&&v.length)out.push({n:p+String(+v),c})};
 if(!/\d/.test(d[0])&&d.length>1){add(d.slice(1),0);add(d,.2)}else add(d,0);return out}
// Total : 3 chiffres, ou les 2 premiers si un symbole collé derrière a été lu comme un chiffre (« 10/1460 »)
function psTots(s){const d=psDigits(s.replace(/^[A-Z]{1,2}(?=[0-9OILSBZDQ]{2})/,'').slice(0,3));if(!d||d.length<2)return [];return d.length===3?[{t:+d,c:0},{t:+d.slice(0,2),c:.3}]:[{t:+d,c:0}]}
// Texte lu → {list (cartes), lang, ab, shown, cost} ; le code d'extension lu (s'il est connu) l'emporte sur le total mal lu
function psParse(txt){const {k,byAb,bySet}=psIndex(),T=String(txt||'').toUpperCase().replace(/[|\\]/g,'/').replace(/[^A-Z0-9/\n ]/g,' ');let best=null;
 const consider=r=>{if(r&&r.list.length&&(!best||r.cost<best.cost))best=r};if(LOR)return psParseLor(T,k,consider,()=>best);if(CODEG)return psParseCode(T,consider,()=>best);
 for(const line of T.split('\n')){const L=line.replace(/\s*\/\s*/g,'/').trim();if(!L)continue;
  const re=/([A-Z0-9]{1,8})\/([A-Z0-9]{2,6})/g;let m;
  while((m=re.exec(L))){re.lastIndex=m.index+m[1].length+1;
   const before=L.slice(0,m.index).trim().split(/\s+/).filter(Boolean),lt=before.at(-1)||'',glued=!PS_LANG[lt]&&/^([A-Z0-9]{2,4}?)(FR|EN|DE|IT|ES|SP|PT|JP)$/.exec(lt),lang=PS_LANG[lt]||(glued?PS_LANG[glued[2]]:''),abT=glued?glued[1]:lang?before.at(-2):lt;
   const sets=abT&&byAb.get(abT);
   for(const {n,c:cn} of psToks(m[1]))for(const {t,c:ct} of psTots(m[2])){let list=k.get(n+'|'+t)||[],cost=1;
    if(sets){const f=list.filter(c=>sets.includes(c.s));if(f.length){list=f;cost=0}else{const g=sets.map(s=>bySet.get(s+'|'+n)).filter(Boolean);if(g.length){list=g;cost=.5}}}
    consider({list,lang,ab:sets?abT:'',num:n,tot:t,cost:cost+cn+ct+(list.length>1?.3:0),shown:(sets?abT+' ':'')+(lang?lang+' ':'')+n+'/'+t})}}
  // saisie à la main sans total : « PAL 123 »
  const q=/^([A-Z0-9]{2,4})\s+(?:([A-Z]{1,2})\s+)?([A-Z]{0,2}\d{1,3})$/.exec(L);if(q&&byAb.get(q[1])){const n=psToks(q[3])[0]?.n,list=n?byAb.get(q[1]).map(s=>bySet.get(s+'|'+n)).filter(Boolean):[];consider({list,lang:PS_LANG[q[2]]||'',ab:q[1],num:n,cost:.5,shown:q[1]+' '+n})}}
 return best}
// Lorcana : « 1/204 • FR • 1 » (les points sont lus comme des espaces ou des lettres isolées), promos « 11/P1 • EN • 1 ».
// Le numéro et le total (ou le code de promo) donnent la carte ; le dernier nombre (extension de jeu) départage les extensions de même total.
function psParseLor(T,k,consider,best){const {bySet}=psIndex();for(const line of T.split('\n')){const L=line.replace(/\s*\/\s*/g,'/').trim();if(!L)continue;
  const re=/([A-Z0-9]{1,4})\//g;let m;
  while((m=re.exec(L))){const rest=L.slice(m.index+m[0].length);
   // total : code de promo (« P1 », « D23 »…) ou 2 à 3 chiffres (souvent collés à la langue : « 204FR1 »)
   const pm=/^(CC\d|PD\d|D23|DIS|RPH|[PC][0-9OI])/.exec(rest),pcode=pm&&[pm[1],pm[1].replace(/[OI]$/,x=>x==='O'?'0':'1')].find(x=>setById.get(x)?.ty==='promo');
   const dm=pcode?null:/^[0-9OILSBZDQ]{2,3}/.exec(rest);if(!pcode&&!dm)continue;
   const rem=rest.slice(pcode?pm[1].length:dm[0].length),lm=/(FR|EN|DE|IT|ES|JA|JP|ZH)/.exec(rem),lang=lm?PS_LANG[lm[1]]:'';
   let sn='';if(lm){const sm=/(Q[0-9OILS]|[0-9OILS]{1,2})(?![0-9])/.exec(rem.slice(lm.index+2));if(sm){const q=sm[1][0]==='Q'?'Q'+psDigits(sm[1].slice(1)):String(+psDigits(sm[1]));if(setById.has(q))sn=q}}
   const tots=pcode?[{t:pcode,c:0}]:psTots(dm[0]);
   // pas de symbole collé devant le numéro sur une carte Lorcana : une lettre lue en tête est un chiffre (« I2 » = 12)
   for(const {n,c:cn} of psToks(m[1]).map((x,i,a)=>a.length>1?{n:x.n,c:i?0:.2}:x))for(const {t,c:ct} of tots){let list=k.get(n+'|'+t)||[],cost=1;
    if(sn){const f=list.filter(c=>(c.sc||c.s)===sn);if(f.length){list=f;cost=0}else{const g=bySet.get(sn+'|'+n);if(g&&!pcode){list=[g];cost=.4}else cost=.8}}
    consider({list,lang,num:n,tot:t,cost:cost+cn+ct+(list.length>1?.3:0),shown:n+'/'+t+(lang?' · '+lang:'')+(sn?' · '+sn:'')})}}
  // saisie à la main : « 12 1 » (numéro, extension)
  const q=/^(\d{1,3})\s+(Q?\d{1,2})$/.exec(L);if(q){const n=String(+q[1]),s=q[2].startsWith('Q')?q[2]:String(+q[2]),list=cards.filter(c=>c.s===s&&psNum(c.l)===n);consider({list,lang:'',num:n,cost:.5,shown:n+' · extension '+s})}}
 return best()}
// One Piece : code imprimé en bas à droite (« OP01-016 », « ST01-012 », « EB01-001 », « PRB01-001 », « P-001 ») ; il désigne la carte et
// ses versions parallèles (même code) : le choix se fait ensuite à l'écran. Riftbound : « OGN • 090/298 » en bas à gauche
// (extension, numéro avec sa lettre d'illustration alternative, total), ou à la main « OGN 90 ».
function psCodeIdx(){if(PS.cidx&&PS.cidx.n===cards.length)return PS.cidx;const m=new Map(),add=(k,c)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(c)};
 for(const c of cards){if(PSG==='op')add(c.l,c);else if(PSG==='dgm'){const x=/^([A-Z]+)0*(\d*)-0*(\d+)$/.exec(c.l);if(x)add(x[1]+x[2]+'-'+x[3],c)}else{const x=/^([A-Z]*)0*(\d+)([a-z]?)/i.exec(c.l);if(x)add(c.s+'|'+x[1].toUpperCase()+x[2]+x[3].toUpperCase(),c)}}
 return PS.cidx={n:cards.length,m}}
function psParseCode(T,consider,best){const {m}=psCodeIdx();
 for(const line of T.split('\n')){const L=line.replace(/\s+/g,' ').trim();if(!L)continue;
  if(PSG==='op'){const re=/(?:^|[^A-Z])(PRB|OP|ST|EB|0P|P)\s?([0-9OILSBZ]{2})?\s?-?\s?([0-9OILSBZDQ]{3})(?![0-9])/g;let x;
   while((x=re.exec(L))){const p=x[1]==='0P'?'OP':x[1],a=x[2]?psDigits(x[2]):'',b=psDigits(x[3]);if(b==null||a==null)continue;if(p!=='P'&&!a)continue;
    const code=p+(p==='P'?'':a)+'-'+b,list=m.get(code)||[];consider({list,lang:'',num:code,cost:(x[1]==='0P'?.2:0)+(list.length>1?.3:0),shown:code})}}
  else if(PSG==='dgm'){const re=/(?:^|[^A-Z])(BT|EX|ST|RB|AD|LM|BD|SD|ED|P)\s?([0-9OILSBZ]{1,2})?\s?-?\s?([0-9OILSBZDQ]{2,3})(?![0-9])/g;let x;
   // Digimon : « BT1-084 », « EX10-012 », « ST1-01 », « P-001 » (en bas à droite) ; clé sans zéros en tête
   while((x=re.exec(L))){const pr=x[1]==='P'||x[1]==='LM',a=x[2]&&!pr?psDigits(x[2]):'',b=psDigits(pr?(x[2]||'')+x[3]:x[3]);if(b==null||a==null)continue;const code=x[1]+(a?+a:'')+'-'+(+b),list=m.get(code)||[];consider({list,lang:'',num:code,cost:list.length>1?.3:0,shown:x[1]+(a?+a:'')+'-'+x[3]})}}
  else{const re=/([A-Z0-9]{3})\s?([A-Z]{0,2}[0-9OILSBZDQ]{1,3}[A-Z]?)\s?\/\s?([0-9OILSBZDQ]{2,3})/g;let x;
   while((x=re.exec(L))){const s=x[1].replace(/0/g,'O'),nm=/^([A-Z]{0,2}?)([0-9OILSBZDQ]{1,3})([A-Z]?)$/.exec(x[2]);if(!nm)continue;const d=psDigits(nm[2]);if(d==null)continue;
    const k=s+'|'+nm[1]+(+d)+nm[3],list=m.get(k)||m.get(s+'|'+nm[1]+(+d))||[];consider({list,lang:'',num:x[2],tot:x[3],cost:(list.length>1?.3:0)+(m.get(k)?0:.3),shown:s+' '+nm[1]+(+d)+nm[3]+'/'+x[3]})}
   const q=/^([A-Z]{3})\s+([A-Z]{0,2}\d{1,3}[A-Z]?)$/.exec(L);if(q){const nm=/^([A-Z]{0,2}?)(\d+)([A-Z]?)$/.exec(q[2]),k=q[1]+'|'+nm[1]+(+nm[2])+nm[3];consider({list:m.get(k)||[],lang:'',num:q[2],cost:.5,shown:q[1]+' '+q[2]})}}}
 return best()}

/* ---------- Noms ---------- */
const psN=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const psBig=s=>{const b=new Set();for(let i=0;i+1<s.length;i++)b.add(s.slice(i,i+2));return b};
const psDice=(a,b)=>{if(!a.size||!b.size)return 0;let n=0;for(const x of a)if(b.has(x))n++;return 2*n/(a.size+b.size)};
// Le nom lu peut être entouré d'autres mots (« BASE », « PV 70 », « ex ») : on compare aussi chaque morceau de la lecture
// de la longueur du nom (fenêtre glissante), seulement si la lecture entière lui ressemble déjà un peu
function psSim(r,rb,k,kb){let s=psDice(rb,kb);if(r.length>k.length+1&&s>=.3)for(let i=0;i+k.length<=r.length;i++)s=Math.max(s,psDice(psBig(r.slice(i,i+k.length)),kb));return s}
function psNameScore(raw,c){const r=psN(raw),rb=psBig(r);let best=0;for(const nm of [c.n,c.nf]){const n=psN(nm);if(n)best=Math.max(best,psSim(r,rb,n,psBig(n)))}return best}
function psNameIdx(){if(PS.nidx&&PS.nidx.n===cards.length)return PS.nidx;const m=new Map();for(const c of cards)for(const nm of [c.n,c.nf]){const k=psN(nm);if(k.length<3)continue;if(!m.has(k))m.set(k,{b:psBig(k),list:[]});const e=m.get(k);if(!e.list.includes(c))e.list.push(c)}
 return PS.nidx={n:cards.length,m}}
// Toute la base (quand aucun numéro n'a été lu) : nom très proche seulement
function psByName(raw){const r=psN(raw),rb=psBig(r);if(r.length<4)return null;const {m}=psNameIdx();let best=null,bs=0;
 for(const [k,e] of m){if(k.length<4)continue;const s=psSim(r,rb,k,e.b);if(s>bs||(s===bs&&best&&k.length>best.k.length)){bs=s;best={...e,k}}}
 return bs>=.8?{list:[...best.list].sort((a,b)=>(setById.get(b.s)?.d||'').localeCompare(setById.get(a.s)?.d||'')),cost:2,byName:true,shown:nameOf(best.list[0]),score:bs}:null}

/* ---------- Caméra et lecture ---------- */
function psSay(t){PS.msg=t;const s=$('#psstatus');if(s)s.textContent=t}
async function psWorkers(){if(PS.ws)return PS.ws;if(PS.wp)return PS.wp;
 PS.wp=(async()=>{if(!window.Tesseract)await new Promise((ok,ko)=>{const s=document.createElement('script');s.src=PS_TESS;s.onload=ok;s.onerror=()=>ko(new Error('Tesseract'));document.head.append(s)});
  const mk=async()=>{const w=await Tesseract.createWorker('eng',1);w.p={};w.busy=false;return w};PS.ws=await Promise.all(Array.from({length:PS_NW},mk));return PS.ws})();
 try{return await PS.wp}catch(e){PS.wp=null;throw e}}
async function psRead(w,img,wl,psm){const p={};if(w.p.wl!==wl)p.tessedit_char_whitelist=wl;if(w.p.psm!==psm)p.tessedit_pageseg_mode=psm;if(Object.keys(p).length){await w.setParameters(p);w.p={wl,psm}}
 const {data}=await w.recognize(img,{},PS_OUT);return data.text||''}
// Zone de la carte agrandie (texte de ~30 px), en gris, contraste étiré (5e–95e centile), inversée pour le texte clair sur fond foncé
function psPrep(src,b,o={}){const s=Math.min(5,Math.max(1,(o.h||120)/b.h)),W=Math.max(8,Math.round(b.w*s)),H=Math.max(8,Math.round(b.h*s));
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,b.x,b.y,b.w,b.h,0,0,W,H);
 const im=g.getImageData(0,0,W,H),d=im.data,L=new Uint8Array(W*H),hist=new Uint32Array(256);for(let i=0;i<W*H;i++){const v=(.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2])|0;L[i]=v;hist[v]++}
 let lo=0,hi=255,acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>=W*H*.05){lo=v;break}}acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>=W*H*.05){hi=v;break}}
 for(let i=0;i<W*H;i++){let v=(L[i]-lo)/Math.max(1,hi-lo);if(o.inv)v=1-v;v=Math.max(0,Math.min(1,(v-.5)*1.5+.5))*255;d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}
 g.putImageData(im,0,0);const out=document.createElement('canvas');out.width=W+40;out.height=H+40;const og=out.getContext('2d');og.fillStyle='#fff';og.fillRect(0,0,W+40,H+40);og.drawImage(c,20,20);return out}
// Préparation reprise du scanner Yu-Gi-Oh! (scanPrep de scan.js) : seuil local dans les deux sens, recadrage sur la meilleure ligne de texte,
// sortie texte foncé sur blanc (o.gray : gris normalisé, sinon noir et blanc), ligne de ~48 px
function psLine(src,box,o={}){
 const s=Math.min(6,Math.max(1,140/box.h)),W=Math.max(8,Math.round(box.w*s)),H=Math.max(8,Math.round(box.h*s));
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,box.x,box.y,box.w,box.h,0,0,W,H);
 const d=g.getImageData(0,0,W,H).data,L=new Float32Array(W*H);for(let i=0;i<W*H;i++)L[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
 const I=new Float64Array((W+1)*(H+1));for(let y=0;y<H;y++){let r=0;for(let x=0;x<W;x++){r+=L[y*W+x];I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+r}}
 const R=Math.max(4,Math.round(H*(o.win||.22))),C=o.C||14,M=new Float32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=Math.max(0,x-R),b=Math.max(0,y-R),e=Math.min(W,x+R+1),f=Math.min(H,y+R+1);M[y*W+x]=(I[f*(W+1)+e]-I[b*(W+1)+e]-I[f*(W+1)+a]+I[b*(W+1)+a])/((e-a)*(f-b))}
 let best=null;for(const dark of [true,false]){const B=new Uint8Array(W*H);for(let i=0;i<W*H;i++)B[i]=(dark?L[i]<M[i]-C:L[i]>M[i]+C)?1:0;
  const rowT=new Array(H).fill(0),rowF=new Array(H).fill(0);for(let y=0;y<H;y++){let t=0,f=0;for(let x=1;x<W;x++){if(B[y*W+x]!==B[y*W+x-1])t++;f+=B[y*W+x]}rowT[y]=t;rowF[y]=f/W}
  const isTxt=y=>rowT[y]>=10&&rowF[y]<.5;let bs=null,bl=0;
  for(let y=0;y<H;){if(!isTxt(y)){y++;continue}let e=y;while(e<H&&(isTxt(e)||(e+1<H&&isTxt(e+1))))e++;const hg=e-y,sc=hg*(rowT.slice(y,e).reduce((a,b)=>a+b,0)/hg)*(hg>H*.12?1:.3);if(sc>bl){bl=sc;bs=[y,e]}y=e}
  if(!best||bl>best.bl)best={dark,B,bs,bl}}
 const B=best.B,pad=o.gray?4:3;let y0=0,y1=H;if(best.bs){y0=Math.max(0,best.bs[0]-pad);y1=Math.min(H,best.bs[1]+pad)}
 const colN=new Array(W).fill(0);for(let y=y0;y<y1;y++)for(let x=0;x<W;x++)colN[x]+=B[y*W+x];let x0=0,x1=W-1;while(x0<W&&colN[x0]===0)x0++;while(x1>0&&colN[x1]===0)x1--;if(x1<=x0){x0=0;x1=W-1}
 if(o.gray){x0=Math.max(0,x0-4);x1=Math.min(W-1,x1+4)}
 const lh=y1-y0,tw=x1-x0+1;let lo=255,hi=0;if(o.gray)for(let y=y0;y<y1;y++)for(let x=x0;x<=x1;x++){const v=L[y*W+x];if(v<lo)lo=v;if(v>hi)hi=v}
 const tmp=document.createElement('canvas');tmp.width=tw;tmp.height=lh;const tg=tmp.getContext('2d'),im=tg.createImageData(tw,lh);
 for(let y=0;y<lh;y++)for(let x=0;x<tw;x++){let v;if(o.gray){v=(L[(y+y0)*W+x+x0]-lo)/Math.max(1,hi-lo);if(!best.dark)v=1-v;v=Math.max(0,Math.min(1,(v-.5)*1.4+.5))*255}else v=B[(y+y0)*W+x+x0]?0:255;
  const j=(y*tw+x)*4;im.data[j]=im.data[j+1]=im.data[j+2]=v;im.data[j+3]=255}
 tg.putImageData(im,0,0);const k=Math.min(3,Math.max(.4,48/lh)),ow=Math.round(tw*k)+40,oh=Math.round(lh*k)+40;
 const out=document.createElement('canvas');out.width=ow;out.height=oh;const og=out.getContext('2d');og.fillStyle='#fff';og.fillRect(0,0,ow,oh);og.drawImage(tmp,20,20,ow-40,oh-40);return out}
// Zones dans la carte cadrée : bas gauche (cartes récentes), bas droite (anciennes), nom (en haut)
const PS_T={op:{ex:'OP01-016, ST01-012, P-001',intro:'La caméra lit le code imprimé en bas à droite de la carte (ex. OP01-016) et l’ajoute à votre collection.',nm:'en bas',v:'version de base ou parallèle'},rb:{ex:'OGN 090/298 ou OGN 90',intro:'La caméra lit le numéro imprimé en bas à gauche de la carte (ex. OGN • 090/298) et l’ajoute à votre collection.',nm:'au milieu',v:'normale, brillante'}}[PSG]||(PSG==='dgm'?{ex:'BT1-084, EX10-012, P-001',intro:'La caméra lit le code imprimé en bas à droite de la carte (ex. BT1-084) et l’ajoute à votre collection.',nm:'en haut',v:'normale ou autre version'}:{});
// One Piece : code en bas à droite, nom en bas au centre ; Riftbound : numéro en bas à gauche, nom au milieu à gauche (mesurés sur les images officielles)
const PS_Z=PSG==='op'||PSG==='dgm'?{bl:{x:.73,y:.962,w:.22,h:.034},br:{x:.68,y:.952,w:.3,h:.046},nm:{x:.25,y:.865,w:.5,h:.05}}:PSG==='rb'?{bl:{x:.018,y:.953,w:.24,h:.032},br:{x:.012,y:.946,w:.32,h:.044},nm:{x:.08,y:.565,w:.6,h:.06}}:LOR?{bl:{x:.028,y:.951,w:.21,h:.036},br:{x:.022,y:.948,w:.26,h:.04},nm:{x:.04,y:.54,w:.62,h:.08}}:{bl:{x:.03,y:.93,w:.38,h:.045},br:{x:.6,y:.922,w:.38,h:.053},nm:{x:.03,y:.025,w:.65,h:.07}};
const psZone=(card,z)=>{const o=PS_Z[z];return {x:card.x+card.w*o.x,y:card.y+card.h*o.y,w:card.w*o.w,h:card.h*o.h}};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='pscode'){e.preventDefault();psManual()}});
function psBox(){const v=$('#psvid'),b=$('#psband');if(!v||!b||!v.videoWidth)return null;const vr=v.getBoundingClientRect(),br=b.getBoundingClientRect();
 const s=Math.max(vr.width/v.videoWidth,vr.height/v.videoHeight),ox=(vr.width-v.videoWidth*s)/2,oy=(vr.height-v.videoHeight*s)/2;
 return {x:(br.left-vr.left-ox)/s,y:(br.top-vr.top-oy)/s,w:br.width/s,h:br.height/s}}
async function psStart(){if(PS.starting||PS.stream)return;PS.denied=false;
 if(!navigator.mediaDevices?.getUserMedia){PS.denied=true;psSay('Caméra indisponible ici : tapez le numéro ou prenez une photo.');return}
 PS.starting=true;psSay('Ouverture de la caméra…');const wp=psWorkers().catch(()=>null);psAbs();
 try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}},audio:false});
  if(S.view!=='scanner'||document.hidden){st.getTracks().forEach(t=>t.stop());return}
  PS.stream=st;const v=$('#psvid');if(v){v.srcObject=st;await v.play().catch(()=>{})}$('#psstart')?.setAttribute('hidden','');
  const tr=st.getVideoTracks()[0],cap=tr?.getCapabilities?.()||{};if(cap.focusMode?.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
  PS.torchOk=!!cap.torch;const tb=$('#pstorch');if(tb)tb.hidden=!PS.torchOk}
 catch(e){PS.denied=true;$('#psstart')?.removeAttribute('hidden');psSay('Caméra refusée ou indisponible : autorisez-la dans le navigateur puis touchez « Activer la caméra », ou tapez le numéro / prenez une photo.');return}
 finally{PS.starting=false}
 if(!PS.ws)psSay('Chargement de la lecture de texte…');if(!await wp){psSay('Lecture automatique indisponible (connexion ?) : tapez le numéro.');return}
 psSay('Toute la carte dans le cadre : le numéro en bas est lu automatiquement.');psLoop()}
function psStop(){clearTimeout(PS.timer);PS.timer=0;if(PS.stream){PS.stream.getTracks().forEach(t=>t.stop());PS.stream=null}PS.torch=false}
function psAttach(){if(S.view!=='scanner'||!$('#psvid'))return;psHitUI();psList();psAbs();
 if(PS.stream){const v=$('#psvid');v.srcObject=PS.stream;v.play().catch(()=>{});if(!PS.timer)psLoop()}else if(!PS.denied&&!document.hidden)psStart()}
document.addEventListener('visibilitychange',()=>{if(typeof S==='undefined'||S.view!=='scanner')return;if(document.hidden)psStop();else psAttach()});
function psLoop(){clearTimeout(PS.timer);PS.timer=0;if(S.view!=='scanner'||!PS.stream)return;(PS.ws||[]).forEach((w,i)=>{if(!w.busy)psJob(w,i)});PS.timer=setTimeout(psLoop,150)}
// Variantes de lecture, essayées tour à tour (mesuré sur 7 cartes de 5 époques : elles ne ratent pas les mêmes) :
// ligne de texte recadrée en gris (mode ligne), en noir et blanc, et zone entière au contraste étiré (mode bloc)
const PS_VAR=[{f:'line',o:{gray:1},psm:'7'},{f:'prep',o:{h:100},psm:'6'},{f:'line',o:{},psm:'7'}];
// Roulement : avec 2 lecteurs, le 1er lit le bas gauche (cartes depuis 2011 environ), le 2e alterne bas droit (anciennes cartes) et nom ;
// avec 1 lecteur, bas gauche ×2, bas droit, nom. Vote sur les 4 dernières secondes.
async function psJob(w,wi){if(w.busy||PS.hit||document.hidden||Date.now()<=PS.pause||S.view!=='scanner'||!PS.stream)return;const v=$('#psvid'),box=psBox();if(!box)return;w.busy=true;
 try{const k=w.k=(w.k||0)+1,n=PS.reads++;let z,vi;
  if(PS_NW>1){if(wi===0){z='bl';vi=k}else{z=k%3===0?'nm':'br';vi=(k/3*2|0)+(k%3)}}else{z=['bl','bl','br','nm'][n%4];vi=n>>1}
  if(z==='nm'){await psNameJob(v,box,w);return}
  const va=PS_VAR[vi%PS_VAR.length],img=(va.f==='line'?psLine:psPrep)(v,psZone(box,z),va.o),txt=await psRead(w,img,PS_WL,va.psm);if(PS.hit||!PS.stream)return;
  const r=psParse(txt);psDebug(img,txt.replace(/\s+/g,' ').trim(),r);const ok=psVote(r);
  // plusieurs cartes pour ce numéro : le nom est lu tout de suite sur la même image, s'il ne l'a pas été depuis 3 s
  if(ok){if(ok.list.length>1&&!(PS.lastName&&Date.now()-PS.lastName.t<3000))await psNameRead(v,box,w);if(PS.hit||!PS.stream)return;navigator.vibrate?.(60);psShow(ok)}}
 catch(e){}
 finally{w.busy=false;if(!PS.hit&&PS.stream&&S.view==='scanner')setTimeout(()=>psJob(w,wi),10)}}
function psVote(r){const now=Date.now(),key=r?r.list.map(c=>c.id).join(','):'',h=PS.votes.filter(x=>now-x.t<4000);if(r)h.push({key,r,t:now});PS.votes=h;PS.since++;
 const same=r?h.filter(x=>x.key===key).length:0;
 if(r)PS.nums=[...(PS.nums||[]).filter(x=>now-x.t<8000),{num:r.num,tot:r.tot,t:now}].slice(-12);
 if(r&&(r.cost<=.5||same>=2)){PS.votes=[];PS.since=0;return r}
 if(PS.since%4===0)psSay(r?'Lecture en cours : '+r.shown+' ? Tenez la carte immobile…':'Toute la carte dans le cadre : le numéro en bas est lu automatiquement.');return null}
// Nom : sert à départager une lecture à plusieurs cartes, ou à trouver la carte quand le numéro ne se lit pas (24 lectures sans numéro, 2 à 3 s)
async function psNameRead(v,box,w){PS.nk=(PS.nk||0)+1;const img=PS.nk%2?psPrep(v,psZone(box,'nm'),{h:90}):psLine(v,psZone(box,'nm'),{gray:1}),txt=(await psRead(w,img,'','7')).replace(/\s+/g,' ').trim();PS.lastName={t:Date.now(),txt};return {img,txt}}
async function psNameJob(v,box,w){const {img,txt}=await psNameRead(v,box,w);if(PS.hit||!PS.stream)return;
 if(PS.since>=24&&!PS.votes.length){const r=psByName(txt);if(r){psDebug(img,txt,r);const prev=PS.nameVote;PS.nameVote=r.shown;if(r.score>=.9||prev===r.shown){PS.since=0;psShow(r)}}}}
function psDebug(img,raw,r){const c=$('#psprev'),t=$('#psraw');if(!c||!t)return;const k=Math.min(1,260/img.width);c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);t.textContent=(raw||'…')+(r?' → '+r.shown:'')}
// Plusieurs cartes pour un même numéro : le nom lu (récent) choisit celle qui ressemble le plus, s'il y a un écart net
function psPickByName(list){const ln=PS.lastName;if(!ln||Date.now()-ln.t>5000||list.length<2)return null;const sc=list.map(c=>[c,psNameScore(ln.txt,c)]).sort((a,b)=>b[1]-a[1]);return sc[0][1]>=.5&&sc[0][1]-sc[1][1]>=.12?sc[0][0]:null}
function psShow(r){
 // trouvée par le nom : les impressions dont le numéro a été entrevu ces 8 dernières secondes passent devant (et seule si une seule correspond)
 if(r.byName&&PS.nums?.length){const now=Date.now(),ns=PS.nums.filter(x=>now-x.t<8000),sc=c=>{const s=setById.get(c.s),n=psNum(c.l);return ns.some(x=>x.num===n&&(x.tot===s?.off||x.tot===s?.tot))?2:ns.some(x=>x.num===n)?1:0};
  const l=[...r.list].sort((a,b)=>sc(b)-sc(a));const top=l.filter(c=>sc(c)===2);r={...r,list:top.length===1?top:l,pre:sc(l[0])>0}}
 const pick=r.list.length===1?r.list[0]:psPickByName(r.list)||(r.pre?r.list[0]:null);const c=pick||null;
 PS.hit={...r,card:c?.id||null,var:c?defVar(c):'',lang:r.lang||PS.lang||settings.lang||'FR'};
 if(PS.auto&&c&&!r.byName&&varsOf(c).length<=1&&PS.last!==c.id){psAdd();return}
 psSay(c?'Carte trouvée : vérifiez la variante puis ajoutez-la.':'Plusieurs cartes possibles : touchez la bonne.');psHitUI();$('#pshit')?.scrollIntoView({block:'nearest',behavior:'smooth'})}
function psPicTile(c,on){return `<button class="pspc${on?' on':''}" data-pspick="${esc(c.id)}" title="${esc(nameOf(c)+' · '+setName(setById.get(c.s))+' · '+numOf(c))}"><span class="pic pk"><span class="ph">${esc(nameOf(c))}</span>${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="" loading="lazy" onerror="this.remove()">`:''}</span><span class="small">${esc(setName(setById.get(c.s)))}<br>${esc(numOf(c))}</span></button>`}
function psHitUI(){const el=$('#pshit'),h=PS.hit;$('#psband')?.classList.toggle('ok',!!h);$('#pscan')?.classList.toggle('hashit',!!h);if(!el)return;if(!h){el.innerHTML='';return}
 const c=h.card&&byId.get(h.card),s=c&&setById.get(c.s),vs=c?varsOf(c):[],owned=c?ownedCard.get(c.id)||0:0;
 const list=h.list.slice(0,30);
 el.innerHTML=`<div class="schit">${c?`<div class="schitc"><button class="pic pk" data-open="${esc(c.id)}" style="width:84px;flex:0 0 84px" aria-label="Voir la fiche">${c.i||c.fi?`<img src="${esc(imgUrl(c))}" alt="">`:`<span class="ph">${esc(nameOf(c))}</span>`}</button><div><b>${esc(nameOf(c))}</b>${c.nf&&c.nf!==c.n?`<div class="small muted">${esc(c.n)}</div>`:''}<div class="small">${esc(setName(s))} · ${esc(numOf(c))}${c.r?' · '+esc(rarFr(c.r)):''}</div><div class="small muted">${h.byName?'Reconnue par le nom : vérifiez l\'extension':'Lu : '+esc(h.shown)}${owned?' · déjà ×'+owned+' dans la collection':''}</div></div></div>`
  :`<p style="margin:0 0 4px"><b>${h.byName?'Nom reconnu : '+esc(h.shown):'Numéro lu : '+esc(h.shown)}</b></p><p class="small muted" style="margin:0">${h.list.length} cartes possibles : touchez la bonne.</p>`}
  ${h.list.length>1?`<div class="pspick">${list.map(x=>psPicTile(x,x.id===h.card)).join('')}</div>${h.list.length>30?`<p class="small muted">${h.list.length-30} autres non affichées : cherchez plutôt dans Recherche.</p>`:''}`:''}
  ${c?`<div class="scopts"><label class="field">Variante<select id="psvar">${vs.map(v=>opt(v[0],v[1],h.var)).join('')}</select></label>
  <label class="field">État<select id="pscond">${CONDS.map(([k,l])=>opt(k,k+' · '+l,PS.cond)).join('')}</select></label>
  <label class="field">Langue<select id="pslang">${LANGS.map(l=>opt(l,l,h.lang)).join('')}</select></label>
  <label class="field">Quantité<input id="psqty" type="number" min="1" max="99" value="${PS.qty}"></label>
  <label class="field">Emplacement<input id="psloc" type="text" list="psloclist" value="${esc(psLoc())}" placeholder="Classeur 1 · p. 3"><datalist id="psloclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label></div>
  <div class="bar" style="margin:10px 0 0"><button class="btn main" id="psadd">Ajouter à la collection</button><button class="btn" id="psskip">Pas la bonne carte</button></div>`
  :`<div class="bar" style="margin:10px 0 0"><button class="btn" id="psskip">Reprendre le scan</button></div>`}</div>`}
function psLoc(){return PS.loc??(localStorage.getItem(PFX+'lastloc')||'')}
async function psAdd(){const h=PS.hit;if(!h?.card)return;const c=byId.get(h.card);if(!c)return;
 const v=$('#psvar')?.value||h.var||defVar(c),cond=$('#pscond')?.value||PS.cond,lang=$('#pslang')?.value||h.lang,qty=Math.max(1,+($('#psqty')?.value||PS.qty)||1),loc=($('#psloc')?.value??psLoc()).trim();
 PS.cond=cond;PS.lang=lang;PS.loc=loc;if(loc)localStorage.setItem(PFX+'lastloc',loc);
 const e=col.find(x=>x.cardId===c.id&&x.var===v&&!x.fe&&x.cond===cond&&x.lang===lang&&!x.sale&&!x.gr&&(x.loc||'')===loc);let eid;
 if(e){eid=e.id;await saveEntry({...e,qty:e.qty+qty})}else{const n={id:uid(),cardId:c.id,var:v,cond,lang,qty,sale:false,saleQty:1,salePrice:0,note:'',added:new Date().toISOString()};if(loc)n.loc=loc;eid=n.id;await saveEntry(n)}
 PS.added.unshift({eid,cardId:c.id,var:v,qty});PS.last=c.id;PS.hit=null;PS.qty=1;PS.pause=Date.now()+1800;priceQueue([c.id]);
 toast('Ajoutée : '+nameOf(c)+' · '+varName(v)+(qty>1?' ×'+qty:''));psHitUI();psList();psSay('Carte suivante : cadrez-la entièrement.');psLoop()}
function psList(){const el=$('#psadded');if(!el)return;el.innerHTML=PS.added.length?`<h3 class="small muted" style="margin:6px 0">Ajoutées pendant ce scan (${PS.added.reduce((a,x)=>a+x.qty,0)})</h3><ul class="sclist">${PS.added.slice(0,40).map((a,i)=>{const c=byId.get(a.cardId);return `<li><span><button class="lnk" data-open="${esc(a.cardId)}">${esc(nameOf(c))}</button> <span class="small muted">${esc(numOf(c))} · ${esc(varName(a.var))}${a.qty>1?' ×'+a.qty:''}</span></span><span style="display:flex;gap:4px"><button class="btn sm" data-psone="${i}" title="Un exemplaire de plus">+1</button><button class="btn sm" data-psundo="${i}">Annuler</button></span></li>`}).join('')}</ul>`:''}
async function psUndo(i){const a=PS.added[i];if(!a)return;const e=col.find(x=>x.id===a.eid);if(e){if(e.qty>a.qty)await saveEntry({...e,qty:e.qty-a.qty});else await removeEntries([e.id])}PS.added.splice(i,1);if(PS.last===a.cardId)PS.last='';psList();toast('Ajout annulé')}
async function psOne(i){const a=PS.added[i];if(!a)return;const e=col.find(x=>x.id===a.eid);if(!e)return;await saveEntry({...e,qty:e.qty+1});a.qty++;psList();toast('×'+(e.qty+1)+' · '+nameOf(byId.get(a.cardId)))}
async function psPhoto(file){psSay('Lecture de la photo…');try{const ws=await psWorkers(),w=ws[0];await psAbs();const bmp=await createImageBitmap(file);
  // la photo est prise comme une carte entière ; si elle est bien plus large que haute, on garde le centre au format carte
  let box={x:0,y:0,w:bmp.width,h:bmp.height};if(bmp.width/bmp.height>.8){const cw=bmp.height*63/88;box={x:(bmp.width-cw)/2,y:0,w:cw,h:bmp.height}}
  const tries=['bl','br'].flatMap(z=>PS_VAR.map(va=>[z,va]));
  for(const [z,va] of tries){const img=(va.f==='line'?psLine:psPrep)(bmp,psZone(box,z),va.o),txt=await psRead(w,img,PS_WL,va.psm),r=psParse(txt);psDebug(img,txt.replace(/\s+/g,' ').trim(),r);
   if(r){const nimg=psPrep(bmp,psZone(box,'nm'),{h:90});PS.lastName={t:Date.now(),txt:(await psRead(w,nimg,'','7')).trim()};psShow(r);return}}
  const nimg=psPrep(bmp,psZone(box,'nm'),{h:90}),nt=(await psRead(w,nimg,'','7')).trim(),r=psByName(nt);if(r){psShow(r);return}
  psSay(CODEG?'Rien de lisible sur la photo : tapez le code (ex. '+PS_T.ex+').':LOR?'Rien de lisible sur la photo : tapez le numéro (ex. 12/204 FR 1).':'Rien de lisible sur la photo : tapez le numéro (ex. 136/189 ou PAL 123).')}
 catch(e){psSay('Lecture de la photo impossible : tapez le numéro.')}}
function psManual(){const i=$('#pscode');const r=psParse(i?.value||'');if(r){i.value='';PS.lastName=null;psShow(r)}else psSay(CODEG?'Code introuvable : écrivez-le comme sur la carte, ex. '+PS_T.ex+'.':LOR?'Numéro introuvable : écrivez-le comme sur la carte, ex. 12/204 FR 1, ou « 12 1 » (numéro, extension).':'Numéro introuvable : écrivez-le comme sur la carte, ex. 136/189, TG05/TG30 ou PAL 123.')}

/* ---------- Vue ---------- */
function viewScanner(){return `<div class="head"><h1>Scanner des cartes</h1><span class="muted">${CODEG?PS_T.intro:LOR?'La caméra lit le numéro imprimé en bas à gauche de la carte (ex. 1/204 • FR • 1) et l\'ajoute à votre collection.':'La caméra lit le numéro imprimé en bas de la carte (ex. 136/189, ou PAL FR 123/193 sur les cartes récentes) et l\'ajoute à votre collection.'}</span></div>
 <div class="scwrap carte pscan${PS.hit?' hashit':''}" id="pscan"><div class="scmain">
  <div class="scmode"><button class="btn sm" id="pstorch" aria-pressed="${!!PS.torch}"${PS.torchOk?'':' hidden'}>Lampe</button><label class="scauto small" title="Ajoute sans confirmation les cartes reconnues sans hésitation qui n'existent qu'en une variante, avec l'état, la langue et l'emplacement choisis"><input type="checkbox" id="psauto"${PS.auto?' checked':''}> Ajout automatique (série)</label></div>
  <div class="scv"><video id="psvid" playsinline muted></video><div class="scband${PS.hit?' ok':''}" id="psband"><i></i></div><span class="schint">Toute la carte dans le cadre, droite et nette : le numéro (pointillés) est lu tout seul</span><button class="btn main" id="psstart"${PS.stream?' hidden':''}>Activer la caméra</button></div>
  <p class="small muted" id="psstatus" role="status">${esc(PS.msg||'Ouverture de la caméra…')}</p>
  <div class="scdbg" title="Ce que l'appli lit sur la carte"><canvas id="psprev" width="1" height="1"></canvas><span id="psraw" class="small muted"></span></div>
  <div id="pshit"></div></div>
  <div class="scside"><div class="bar" style="margin:0;flex-wrap:nowrap"><input id="pscode" type="text" placeholder="${CODEG?'Ou tapez : '+PS_T.ex+'…':LOR?'Ou tapez : 12/204, 12 1 (n°, extension)…':'Ou tapez : 136/189, PAL 123…'}" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:0"><button class="btn" id="psgo">Chercher</button></div>
  <label class="btn sm scphoto">Prendre une photo à la place<input type="file" id="psfile" accept="image/*" capture="environment" hidden></label>
  <div id="psadded"></div>
  <p class="small muted">Astuce : bonne lumière, sans reflet sur le bas de la carte. Quand plusieurs cartes ont le même numéro, le nom lu ${CODEG?PS_T.nm:LOR?'au milieu':'en haut'} de la carte départage, sinon vous choisissez. Vous confirmez la variante (${CODEG?PS_T.v:LOR?'normale, brillante':'normale, reverse, holo'}) avant l'ajout.</p></div></div>`}
// Renvoie true si l'événement a été traité
async function psClick(t){const b=t.closest('button,[data-pspick]');if(!b)return false;
 if(b.dataset.pspick){const c=byId.get(b.dataset.pspick);if(c&&PS.hit){PS.hit.card=c.id;PS.hit.var=defVar(c);psHitUI()}return true}
 if(b.dataset.psundo!==undefined){await psUndo(+b.dataset.psundo);return true}
 if(b.dataset.psone!==undefined){await psOne(+b.dataset.psone);return true}
 const a={psstart:()=>{PS.denied=false;psStart()},psadd:psAdd,psskip:()=>{PS.hit=null;PS.votes=[];PS.since=0;PS.pause=Date.now()+800;psHitUI();psSay('Cadrez la carte : le numéro est lu automatiquement.');psLoop()},psgo:psManual,
  pstorch:()=>{const tr=PS.stream?.getVideoTracks()[0];if(!tr)return;PS.torch=!PS.torch;tr.applyConstraints({advanced:[{torch:PS.torch}]}).catch(()=>{PS.torch=false;toast('Lampe indisponible')}).finally(()=>b.setAttribute('aria-pressed',PS.torch))}}[b.id];
 if(a){await a();return true}return false}
function psChange(t){if(t.id==='psauto'){PS.auto=t.checked;localStorage.setItem(PFX+'scauto',t.checked?'1':'0');toast(t.checked?'Ajout automatique activé':'Confirmation avant chaque ajout');return true}
 if(t.id==='psfile'){const f=t.files?.[0];t.value='';if(f)psPhoto(f);return true}
 if(t.id==='psvar'&&PS.hit){PS.hit.var=t.value;return true}if(t.id==='pslang'&&PS.hit){PS.hit.lang=t.value;return true}
 if(t.id==='pscode')return true;return !!t.closest('#pscan')}
