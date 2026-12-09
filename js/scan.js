/* Classeur YGO : scan des cartes (caméra, Tesseract) et appli installable (scripts classiques chargés dans l'ordre par index.html, qui partagent la même portée globale) */
/* ---------- Scan des cartes ---------- */
// La caméra lit le code imprimé sous l'illustration (ex. LOB-FR001) avec Tesseract.js, chargé à la demande (jsDelivr, mis en cache par sw.js).
// Le code régional (FR, EN, DE…) donne la langue ; le préfixe + numéro retrouve la carte dans la base (codes YGOPRODeck, en anglais).
const TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const SC_LANG={FR:'FR',F:'FR',EN:'EN',E:'EN',DE:'DE',G:'DE',D:'DE',IT:'IT',I:'IT',SP:'ES',S:'ES',ES:'ES',PT:'PT',P:'PT',JP:'JP',J:'JP',AE:'EN',KR:'KR'};
const SC={stream:null,worker:null,wp:null,timer:0,busy:false,hit:null,added:[],lang:'FR',ed:'unl',cond:'NM',last:'',reads:0,mode:localStorage.getItem('scmode')||'carte',auto:!!localStorage.getItem('scauto')};
let codeIdx=null;
function scanIndex(){if(codeIdx&&codeIdx.n===cards.length)return codeIdx.m;const m=new Map();
 for(const c of cards)for(const s of c.s){const r=/^([A-Z0-9]+)-[A-Z]{0,2}(\d{3})$/i.exec(s[1]||'');if(!r||YGO.NOT_RAR.test(s[2]||''))continue;const k=r[1].toUpperCase()+'|'+r[2];let a=m.get(k);if(!a)m.set(k,a=[]);const o=a.find(x=>x.c===c&&x.rar===s[2]);if(!o)a.push({c,code:s[1],rar:s[2],set:s[0]});else if(/-EN\d/.test(s[1])&&!/-EN\d/.test(o.code)){o.code=s[1];o.set=s[0]}} // même version sous plusieurs codes régionaux : le code -EN
 codeIdx={n:cards.length,m};return m}
// Texte lu → meilleur code existant {prefix, num, lang, shown, list, cost}, ou null.
// Tolère les confusions de la police des cartes (0/O/D/U, 1/I/L/T, 5/S, 8/B, 2/Z, 6/G, 4/A), un tiret ou des espaces perdus,
// un caractère en trop dans le numéro, une langue mal lue ; chaque correction coûte, le code doit exister dans la base.
const SC_CONF={'0':'0OD','O':'O0D','D':'D0O','Q':'Q0O','U':'U0','1':'1IL','I':'I1L','L':'L1I','T':'T1','5':'5S','S':'S5','8':'8B','B':'B8','2':'2Z','Z':'Z2','6':'6G','G':'G6','4':'4A','A':'A4'};
const SC_DIG={O:'0',D:'0',Q:'0',U:'0',I:'1',L:'1',T:'1',J:'1',S:'5',B:'8',Z:'2',G:'6',A:'4'},SC_LET={'0':'O','1':'I','5':'S','8':'B','2':'Z','6':'G','4':'A'};
function scanParse(txt){const m=scanIndex(),T=String(txt||'').toUpperCase().replace(/[—–_~=]/g,'-');let best=null;
 const strs=new Set();for(const line of T.split(/\n/)){strs.add(line.replace(/[^A-Z0-9-]/g,''));for(const w of line.split(/\s+/))strs.add(w.replace(/[^A-Z0-9-]/g,''))}
 const variants=p=>{let out=[['',0]];for(const ch of p){const o=SC_CONF[ch]||ch,n=[];for(const [s,c] of out)for(const x of o)n.push([s+x,c+(x===ch?0:1)]);out=n}return out};
 const langOf=lg=>{if(SC_LANG[lg])return [SC_LANG[lg],0];if(lg.length===2)for(const k of ['FR','EN','DE','IT','SP','PT'])if(k[0]===lg[0]||k[1]===lg[1])return [SC_LANG[k],.8];return ['',lg?1:.5]};
 for(const s of strs){if(s.length<5)continue;
  for(let i=2;i+3<=s.length;i++)for(const del of [-1,0,1,2]){
   const win=del<0?s.slice(i,i+3):s.slice(i,i+4);if(del>=0&&win.length<4)continue;const w3=del<0?win:win.slice(0,del)+win.slice(del+1);
   let num='',cost=del<0?0:1.5;for(const ch of w3){if(/\d/.test(ch))num+=ch;else if(SC_DIG[ch]){num+=SC_DIG[ch];cost+=.5}else{num=null;break}}if(!num)continue;
   const nxt=s[i+(del<0?3:4)];if(nxt&&/[0-9OUDQ]/.test(nxt))cost+=2; // un chiffre de plus après : sans doute pas la fin du numéro
   for(const ll of [2,1,0]){const j=i-ll;if(j<1)continue;const lg=[...s.slice(j,i)].map(ch=>SC_LET[ch]||ch).join('');if(/[^A-Z]/.test(lg))continue;
    const dash=s[j-1]==='-',pe=dash?j-1:j,[lang,lc]=langOf(lg);const c0=cost+(dash?0:1)+lc+(lang&&lang!==SC.lang?.3:0);
    for(let pl=5;pl>=2;pl--){const ps=pe-pl;if(ps<0)continue;const p=s.slice(ps,pe);if(p.includes('-'))continue;
     for(const [v,cv] of variants(p)){const list=m.get(v+'|'+num);if(!list)continue;const c=c0+cv-pl*.01;
      if(!best||c<best.cost)best={cost:c,prefix:v,num,lang,shown:v+'-'+(lang==='ES'?'SP':lang||lg)+num,list}}}}}}
 return best&&best.cost<=4?best:null}
// Onglet « Scanner » (#scanner) : la caméra ne tourne que sur cet onglet, appli visible ; elle s'arrête en changeant d'onglet ou en quittant l'appli.
function viewScanner(){return `<div class="head"><h1>Scanner des cartes</h1><span class="muted">La caméra lit le code imprimé sous l'illustration (ex. LOB-FR001) et ajoute la carte à votre collection, avec sa langue.</span></div>
 <div class="scwrap${SC.hit?' hashit':''}${SC.mode==='carte'?' carte':''}" id="scanpage"><div class="scmain">
  <div class="scmode" role="group" aria-label="Cadrage"><button class="btn sm" data-scmode="carte" aria-pressed="${SC.mode==='carte'}">Carte entière</button><button class="btn sm" data-scmode="code" aria-pressed="${SC.mode!=='carte'}">Code seul (de près)</button><label class="scauto small" title="Ajoute sans confirmation les cartes dont la rareté est sûre (rareté unique, ou même rareté que la carte précédente de l'extension), avec la langue, l'édition et l'état choisis"><input type="checkbox" id="scauto"${SC.auto?' checked':''}> Ajout automatique (série)</label></div>
  <div class="scv"><video id="scvid" playsinline muted></video><div class="scband${SC.hit?' ok':''}" id="scband"><i></i><b title="Cartes Pendule"></b></div><span class="schint">${SC.mode==='carte'?'Toute la carte dans le cadre, droite et nette : le code (pointillés) est lu tout seul':"Le code seul dans le cadre (sous l'illustration, à droite), assez près pour qu'il le remplisse"}</span><button class="btn main" id="scstart"${SC.stream?' hidden':''}>Activer la caméra</button></div>
  <div class="sctools" id="sctools">${scanToolsHtml()}</div>
  <p class="small muted" id="scstatus" role="status">${esc(SC.msg||'Ouverture de la caméra…')}</p>
  <div class="scdbg" title="Ce que l'appli lit dans le cadre"><canvas id="scprev" width="1" height="1"></canvas><span id="scraw" class="small muted"></span></div>
  <div id="schit"></div></div>
  <div class="scside"><div class="bar" style="margin:0;flex-wrap:nowrap"><input id="sccode" type="text" placeholder="Ou tapez le code : LOB-FR001" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:0"><button class="btn" id="scgo">Chercher</button></div>
  <label class="btn sm scphoto">Prendre une photo à la place<input type="file" id="scfile" accept="image/*" capture="environment" hidden></label>
  <div id="scadded"></div>
  <p class="small muted">Astuce : bonne lumière, code bien net et horizontal. Les cartes à cadre sombre (Xyz, Lien) se lisent aussi. Vous confirmez toujours la rareté avant l'ajout.</p></div></div>`}
// Après chaque affichage de l'onglet : rebrancher la caméra sur la nouvelle balise vidéo, ou la démarrer
function scanAttach(){if(S.view!=='scanner'||!$('#scvid'))return;scanHit();scanList();
 if(SC.stream){const v=$('#scvid');v.srcObject=SC.stream;v.play().catch(()=>{});if(!SC.timer&&!SC.busy)scanLoop()}else if(!SC.starting&&!SC.denied&&!document.hidden)scanStart()}
function scanSay(t){SC.msg=t;const s=$('#scstatus');if(s)s.textContent=t}
async function scanStart(){SC.reads=0;SC.denied=false;
 if(!navigator.mediaDevices?.getUserMedia){SC.denied=true;scanSay('Caméra indisponible ici : tapez le code ou prenez une photo.');return}
 SC.starting=true;scanSay('Ouverture de la caméra…');
 // lecteurs de texte chargés pendant que la caméra s'ouvre (avant : l'un après l'autre)
 const wp=scanWorker().catch(()=>null);
 // carte entière : 2560 × 1440 (avant 3840 × 2160) ; une carte qui remplit le cadre y fait ~1 100 px de haut, plus que les scans
 // de mesure (550–1 000 px), et l'image est 2,25 fois plus légère à décoder et à découper
 try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:SC.mode==='carte'?2560:1920},height:{ideal:SC.mode==='carte'?1440:1080}},audio:false});
  if(S.view!=='scanner'||document.hidden){st.getTracks().forEach(t=>t.stop());return}
  SC.stream=st;const v=$('#scvid');if(v){v.srcObject=st;await v.play().catch(()=>{})}$('#scstart')?.setAttribute('hidden','');await scanCaps(st)}
 catch(e){SC.denied=true;$('#scstart')?.removeAttribute('hidden');scanSay('Caméra refusée ou indisponible : autorisez-la dans le navigateur puis touchez « Activer la caméra », ou tapez le code / prenez une photo.');return}
 finally{SC.starting=false}
 if(!SC.worker)scanSay('Chargement de la lecture de texte…');if(!await wp){scanSay('Lecture automatique indisponible (connexion ?) : tapez le code.');return}
 scanSay('Cadrez le code de la carte : il est lu automatiquement.');scanLoop()}
function scanStop(){clearTimeout(SC.timer);SC.timer=0;if(SC.stream){SC.stream.getTracks().forEach(t=>t.stop());SC.stream=null}SC.caps=null;SC.torch=false;const v=$('#scvid');if(v)v.srcObject=null}
// Réglages de la caméra quand le téléphone les permet (surtout Android/Chrome) : mise au point continue, lampe, zoom
async function scanCaps(st){const tr=st.getVideoTracks()[0],cap=tr?.getCapabilities?.()||{};
 if(cap.focusMode?.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
 SC.caps={torch:!!cap.torch,zoom:cap.zoom&&cap.zoom.max>cap.zoom.min?cap.zoom:null};SC.zoom=tr.getSettings?.().zoom||cap.zoom?.min||1;const el=$('#sctools');if(el)el.innerHTML=scanToolsHtml()}
function scanToolsHtml(){const c=SC.caps;if(!c||(!c.torch&&!c.zoom))return '';
 return `${c.torch?`<button class="btn sm" id="sctorch" aria-pressed="${!!SC.torch}">Lampe</button>`:''}${c.zoom?`<label class="sczoom small">Zoom <input type="range" id="sczoom" min="${c.zoom.min}" max="${c.zoom.max}" step="${c.zoom.step||.1}" value="${SC.zoom}"></label>`:''}`}
function scanTorch(){const tr=SC.stream?.getVideoTracks()[0];if(!tr)return;SC.torch=!SC.torch;tr.applyConstraints({advanced:[{torch:SC.torch}]}).catch(()=>{SC.torch=false;toast('Lampe indisponible')}).finally(()=>{const b=$('#sctorch');if(b)b.setAttribute('aria-pressed',SC.torch)})}
function scanZoom(v){const tr=SC.stream?.getVideoTracks()[0];if(!tr)return;SC.zoom=+v;tr.applyConstraints({advanced:[{zoom:SC.zoom}]}).catch(()=>{})}
// Lecteurs Tesseract : 2 en parallèle si l'appareil a au moins 4 cœurs (presque tous les téléphones récents), sinon 1.
// Chaque lecteur garde ses réglages courants (liste de caractères, mode de page) pour ne les renvoyer que s'ils changent.
const SC_NW=(navigator.hardwareConcurrency||2)>=4?2:1;
async function scanWorker(){if(SC.worker)return SC.worker;if(SC.wp)return SC.wp;
 SC.wp=(async()=>{if(!window.Tesseract)await new Promise((ok,ko)=>{const s=document.createElement('script');s.src=TESS;s.onload=ok;s.onerror=()=>ko(new Error('Tesseract'));document.head.append(s)});
  const mk=async()=>{const w=await Tesseract.createWorker('eng',1);await w.setParameters({tessedit_char_whitelist:SC_WL,tessedit_pageseg_mode:'7'});w.p={wl:SC_WL,psm:'7'};w.busy=false;return w};
  const ws=await Promise.all(Array.from({length:SC_NW},mk));SC.workers=ws;SC.worker=ws[0];return ws[0]})();
 try{return await SC.wp}catch(e){SC.wp=null;throw e}}
async function scanSet(w,wl,psm){const p={};if(w.p.wl!==wl)p.tessedit_char_whitelist=wl;if(w.p.psm!==psm)p.tessedit_pageseg_mode=psm;if(Object.keys(p).length){await w.setParameters(p);w.p={wl,psm}}}
// Texte seul : sans les formats hocr / tsv / blocs que Tesseract.js calcule sinon (−30 % de temps mesuré)
const SC_OUT={text:true,blocks:false,hocr:false,tsv:false};
async function scanRead(w,img,wl,psm){await scanSet(w,wl,psm);const {data}=await w.recognize(img,{},SC_OUT);return data.text||''}
// Image du cadre préparée pour Tesseract (mesuré le 07/12/2026 sur 9 vrais scans FR × 5 conditions : 4/45 codes lus avant, 30/45 avec ceci + le vote) :
// 1. découpe agrandie (~140 px de haut) ; 2. seuil local (moyenne du voisinage, fenêtre ~ hauteur du texte) dans les deux sens,
// on garde le sens (texte foncé ou clair) dont la meilleure bande de lignes ressemble le plus à du texte (beaucoup de transitions, pas de trait plein) ;
// 3. recadrage sur cette ligne de texte ; 4. sortie texte foncé sur blanc, en gris normalisé (o.gray) ou en noir et blanc, ligne de ~48 px, marge blanche.
function scanPrep(src,box,o={}){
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
// Mode carte entière : trouve la bande du code dans la carte cadrée (card = {x,y,w,h} dans l'image source).
// Le code est imprimé entre le bord bas de l'illustration et le haut du cadre de texte (y ≈ 0,70–0,76), à droite.
// Ces deux bords sont des traits horizontaux nets sur presque toute la largeur : on les repère par le contraste vertical,
// puis on renvoie la bande entre eux (partie droite). Plusieurs candidats, le plus probable d'abord ; sinon zone fixe.
function scanLocate(src,card){
 const y0=.6,y1=.84,s=Math.min(2,900/card.h),W=Math.max(8,Math.round(card.w*.84*s)),H=Math.max(8,Math.round(card.h*(y1-y0)*s));
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(src,card.x+card.w*.08,card.y+card.h*y0,card.w*.84,card.h*(y1-y0),0,0,W,H);
 const d=g.getImageData(0,0,W,H).data,L=new Float32Array(W*H);for(let i=0;i<W*H;i++)L[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
 const k=Math.max(1,Math.round(H*.012)),E=new Float32Array(H);
 for(let y=k;y<H-k;y++){let n=0;for(let x=0;x<W;x++)if(Math.abs(L[(y+k)*W+x]-L[(y-k)*W+x])>22)n++;E[y]=n/W}
 // pics de contraste (bords), du plus fort au plus faible
 const pk=[];for(let y=k+1;y<H-k-1;y++)if(E[y]>=.45&&E[y]>=E[y-1]&&E[y]>=E[y+1])pk.push(y);
 const fy=y=>y0+y/s/card.h,mk=(a,b)=>{const m=card.y+card.h*(a+b)/2;return {x:card.x+card.w*.52,y:m-card.h*.03,w:card.w*.44,h:card.h*.06}};
 const cand=[];for(const a of pk)for(const b of pk){const ga=fy(b)-fy(a);if(ga>=.022&&ga<=.07)cand.push({sc:E[a]+E[b]-Math.abs(fy(a)-.705)*4,a:fy(a)+.002,b:fy(b)-.002})}
 cand.sort((p,q)=>q.sc-p.sc);const out=[];for(const o of cand){if(out.some(p=>Math.abs(p.a-o.a)<.01))continue;out.push(mk(o.a,o.b));if(out.length>=2)break}
 if(!out.length){const a=pk.map(fy).filter(v=>v>.66&&v<.77).sort((p,q)=>Math.abs(p-.705)-Math.abs(q-.705))[0];out.push(a?mk(a+.002,a+.04):mk(.695,.765))}
 return out}
// Cartes Pendule : le code est en bas à gauche, sur la ligne ATK/DEF (x 0,07–0,27 ; y ≈ 0,917), lu une image sur trois
function scanPend(card){return {x:card.x+card.w*.04,y:card.y+card.h*.899,w:card.w*.32,h:card.h*.042}}
// Variantes essayées tour à tour sur les images successives (elles ne ratent pas les mêmes cartes)
const SC_VAR=[{gray:1,psm:'7'},{psm:'7'},{gray:1,psm:'13'},{gray:1,psm:'7',C:20}];
function scanBox(){const v=$('#scvid'),b=$('#scband');if(!v||!b||!v.videoWidth)return null;const vr=v.getBoundingClientRect(),br=b.getBoundingClientRect();
 const s=Math.max(vr.width/v.videoWidth,vr.height/v.videoHeight),ox=(vr.width-v.videoWidth*s)/2,oy=(vr.height-v.videoHeight*s)/2;
 return {x:(br.left-vr.left-ox)/s,y:(br.top-vr.top-oy)/s,w:br.width/s,h:br.height/s}}
// Boucle de lecture : chaque lecteur libre reprend l'image courante dès qu'il a fini (avant : 250 ms d'attente fixe entre deux lectures).
// Avec 2 lecteurs en mode carte entière, le 1er lit toujours la bande du code (variantes en rotation, 2e bande candidate 1 fois sur 4) et le 2e
// alterne nom de la carte, zone Pendule et 2e bande candidate ; avec 1 lecteur, l'ancien roulement (nom 1 fois sur 5, Pendule 1 sur 3).
// Vote : un code est retenu tout de suite si la lecture est très propre, sinon quand 2 des 8 dernières lectures donnent le même
function scanLoop(){clearTimeout(SC.timer);SC.timer=0;if(S.view!=='scanner'||!SC.stream)return;
 (SC.workers||[]).forEach((w,i)=>{if(!w.busy)scanJob(w,i)});
 SC.timer=setTimeout(scanLoop,150)}
async function scanJob(w,wi){if(w.busy||SC.hit||document.hidden||Date.now()<=(SC.pause||0)||S.view!=='scanner'||!SC.stream)return;const v=$('#scvid'),box=scanBox();if(!box)return;w.busy=true;
 try{const n=SC.reads++,k=w.k=(w.k||0)+1,loc=()=>scanLocate(v,box);let task;
  if(SC.mode!=='carte')task={bx:box,va:SC_VAR[n%SC_VAR.length]};
  else if(SC_NW>1&&wi===0){const bs=loc();task={bx:bs[k%4===3&&bs[1]?1:0],va:SC_VAR[k%SC_VAR.length]}}
  else if(SC_NW>1){const r=k%3;if(r===1){await scanNameTry(v,box,w);return}task=r===2?{bx:scanPend(box),va:SC_VAR[((k/3)|0)%SC_VAR.length]}:(()=>{const bs=loc();return {bx:bs[1]||bs[0],va:SC_VAR[(k+2)%SC_VAR.length]}})()}
  else{if(n%5===4){await scanNameTry(v,box,w);return}let bx;if(n%3===2)bx=scanPend(box);else{const bs=loc();bx=bs[n%4===3&&bs[1]?1:0]}task={bx,va:SC_VAR[n%SC_VAR.length]}}
  const img=scanPrep(v,task.bx,task.va),txt=await scanRead(w,img,SC_WL,task.va.psm);if(SC.hit||!SC.stream)return;
  const raw=txt.replace(/\s+/g,' ').trim(),r=scanParse(txt);scanDebug(img,raw,r);
  // vote sur les lectures qui donnent un code, des 4 dernières secondes (avant : les 8 dernières lectures, vides comprises ; avec 2 lecteurs,
  // les lectures vides de la bande principale chassaient les bonnes lectures de la zone Pendule)
  const now=Date.now(),h=(SC.votes||[]).filter(x=>now-x.t<4000);if(r)h.push({k:r.prefix+'|'+r.num,r,t:now});while(h.length>(SC.auto?12:8))h.shift();SC.votes=h;SC.since=(SC.since||0)+1;
  const same=r?h.filter(x=>x&&x.k===r.prefix+'|'+r.num).length:0,cnt=new Map();for(const x of h)if(x)cnt.set(x.k,(cnt.get(x.k)||0)+1);
  // en série (ajout sans confirmation) : lectures concordantes et aucun autre code lu deux fois ; si le désaccord dure, on demande
  const conflict=r&&[...cnt].some(([k,n])=>k!==r.prefix+'|'+r.num&&n>=2),ok=r&&(SC.auto?((r.cost<=.5&&same>=2)||same>=3)&&!conflict:(r.cost<=.5||same>=2)),ask=!ok&&SC.auto&&r&&same>=2&&SC.since>=16;
  if(ok||ask){const alts=[...new Map(h.filter(x=>x&&x.k!==r.prefix+'|'+r.num).map(x=>[x.k,x.r])).values()];SC.votes=[];SC.since=0;navigator.vibrate?.(60);scanShow(ask?{...r,noAuto:true}:r,alts)}
  else if(n%3===0)scanSay(r?'Lecture en cours : '+r.shown+' ? Tenez la carte immobile…':'Cadrez le code de la carte : il est lu automatiquement.')}
 catch(e){}
 finally{w.busy=false;if(!SC.hit&&SC.stream&&S.view==='scanner')setTimeout(()=>scanJob(w,wi),10)}}
// Reconnaissance par le nom (mode carte entière, une image sur cinq) : utile quand le code est abîmé ou masqué par un reflet.
// Le nom est lu dans la barre du haut puis rapproché des noms FR et EN de la base (bigrammes, index inversé).
// Accepté si très proche (≥ 0,85) ou lu deux fois de suite ; on choisit ensuite la version (le nom ne dit pas l'extension).
const SC_WL='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-';
const scNrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const scBig=s=>{const b=new Set();for(let i=0;i+1<s.length;i++)b.add(s.slice(i,i+2));return b};
function scanNameIdx(){if(SC.nidx&&SC.nidx.n===cards.length)return SC.nidx;const names=[],inv=new Map();
 for(const c of cards)for(const nm of new Set([c.nf,c.n].filter(Boolean))){const b=scBig(scNrm(nm));if(b.size<3)continue;const i=names.length;names.push({c,len:b.size});for(const g of b){let l=inv.get(g);if(!l)inv.set(g,l=[]);l.push(i)}}
 return SC.nidx={n:cards.length,names,inv}}
function scanNameMatch(raw){const q=scBig(scNrm(raw));if(q.size<4)return null;const {names,inv}=scanNameIdx(),cnt=new Uint16Array(names.length);
 for(const g of q)for(const i of inv.get(g)||[])cnt[i]++;
 const pre=[];for(let i=0;i<names.length;i++)if(cnt[i])pre.push([2*cnt[i]/(q.size+names[i].len),i]);pre.sort((a,b)=>b[0]-a[0]);
 // affinage lettre à lettre sur les 30 meilleurs ; un nom long lu tronqué est comparé au début du nom
 const qs=scNrm(raw),best=new Map();for(const [,i] of pre.slice(0,30)){const c=names[i].c;for(const nm of [c.nf,c.n]){if(!nm)continue;const t=scNrm(nm);
  let s=1-scLev(qs,t)/Math.max(qs.length,t.length);if(t.length>qs.length+2&&qs.length>=10)s=Math.max(s,(1-scLev(qs,t.slice(0,qs.length))/qs.length)*.95);if(s>(best.get(c)||0))best.set(c,s)}}
 const top=[...best].sort((a,b)=>b[1]-a[1]);if(!top.length||top[0][1]<.72)return null;
 return {c:top[0][0],s:top[0][1],alt:top.slice(1,3).filter(x=>x[1]>=top[0][1]-.08&&(top[0][1]<.97||x[1]>=.97)).map(x=>x[0])}}
function scLev(a,b){let p=Array.from({length:b.length+1},(_,j)=>j);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[b.length]}
function scanByName(c,raw,alt=[]){const lg=SC.lang,reg=x=>{const m=/-([A-Z]{1,2})\d/.exec(x.code);return m&&SC_LANG[m[1]]===lg?0:1};
 const list=[c,...alt].flatMap(c=>c.s.filter(s=>s[1]&&!YGO.NOT_RAR.test(s[2]||'')).map(s=>({c,code:s[1],rar:s[2],set:s[0]}))).sort((a,b)=>(a.c===b.c?0:a.c===c?-1:b.c===c?1:0)||reg(a)-reg(b));
 return list.length?{byName:true,shown:raw.slice(0,40),list,prefix:'',num:'',lang:lg,cost:0}:null}
async function scanNameTry(v,box,w=SC.worker){const nb={x:box.x+box.w*.06,y:box.y+box.h*.035,w:box.w*.74,h:box.h*.065},img=scanPrep(v,nb,{gray:1});
 const txt=await scanRead(w,img,'','7');if(SC.hit)return;
 const raw=txt.replace(/\s+/g,' ').trim(),m=scanNameMatch(raw);scanDebug(img,raw,m?{shown:nameOf(m.c)}:null);if(!m)return;
 const nv=SC.nvotes||(SC.nvotes=[]);nv.push(m.c.id);if(nv.length>3)nv.shift();
 // le code donne la version exacte, le nom seulement la carte : le nom n'est retenu qu'après une dizaine de lectures sans code
 if((SC.since||0)<10)return;
 if(m.s>=.85||nv.filter(x=>x===m.c.id).length>=2){const r=scanByName(m.c,raw,m.alt);if(r){SC.nvotes=[];SC.votes=[];SC.since=0;navigator.vibrate?.(60);scanShow(r)}}}
// Aperçu de ce que l'appli lit (image préparée + texte brut), pour aider à cadrer
function scanDebug(img,raw,r){const c=$('#scprev'),t=$('#scraw');if(!c||!t)return;const k=Math.min(1,260/img.width);c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);t.textContent=raw?'« '+raw.slice(0,30)+' »'+(r?' → '+r.shown:''):'(rien de lisible)'}
async function scanImage(file){scanSay('Lecture de la photo…');try{const w=await scanWorker();const bmp=await createImageBitmap(file),k=Math.min(1,2000/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');cv.width=bmp.width*k;cv.height=bmp.height*k;cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
 while(w.busy)await sleep(50);w.busy=true;let txt;try{txt=await scanRead(w,cv,SC_WL,'11')}finally{w.busy=false}const r=scanParse(txt);
 if(r)scanShow(r);else scanSay('Aucun code trouvé sur la photo : rapprochez-vous du code, ou tapez-le.')}catch(e){scanSay('Lecture de la photo impossible : tapez le code.')}}
function scanFix(){const i=$('#scfixin'),r=scanParse(i?.value);if(r&&SC.hit)scanShow(r,[SC.hit,...(SC.hit.alts||[])].filter(x=>x.prefix+x.num!==r.prefix+r.num));else scanSay('Code inconnu : vérifiez-le (ex. LOB-FR001).')}
function scanManual(){const i=$('#sccode'),r=scanParse(i?.value);if(r){scanShow(r);i.value=''}else scanSay('Code inconnu : vérifiez-le (ex. LOB-FR001, RA01-FR054).')}
// Rareté proposée quand un code existe en plusieurs raretés : celle choisie la dernière fois pour la même extension
// (on scanne souvent un paquet d'une même extension), sinon la moins chère au guide (en général la Commune). Toujours signalée.
const scRarMem=(()=>{try{return JSON.parse(localStorage.getItem('scrar')||'{}')}catch(e){return{}}})();
function scanRarGuess(prefix,rs){if(rs.length===1)return{rar:rs[0].rar,why:'one'};const m=scRarMem[prefix];if(m&&rs.some(x=>x.rar===m))return{rar:m,why:'mem'};
 const pr=rs.map(x=>({x,v:cmOf(x.c.id,x.code,x.rar).v||Infinity})).sort((a,b)=>a.v-b.v);return pr[0].v<Infinity?{rar:pr[0].x.rar,why:'cheap'}:{rar:null,why:''}}
function scanShow(r,alts=[]){const cs=[...new Set(r.list.map(x=>x.c))];SC.hit={...r,alts:alts.slice(0,4),card:cs[0],q:1,lang:r.lang||SC.lang,rar:null};const rs=r.list.filter(x=>x.c===cs[0]);
 if(!r.byName){const gs=scanRarGuess(r.prefix,rs);SC.hit.rar=gs.rar;SC.hit.why=gs.why}else if(rs.length===1){SC.hit.code=rs[0].code;SC.hit.rar=rs[0].rar}
 // Scan en série : ajout direct si la carte et la rareté sont sûres (rareté unique ou mémorisée pour cette extension)
 if(SC.auto&&!r.noAuto&&cs.length===1&&!r.byName&&(SC.hit.why==='one'||SC.hit.why==='mem')){const k=r.prefix+'|'+r.num+'|'+SC.hit.rar;
  if(SC.lastAuto&&SC.lastAuto.k===k){SC.hit=null;SC.votes=[];SC.pause=Date.now()+800;scanSay('Même carte que la précédente : posez la suivante (pour un autre exemplaire identique, touchez +1 dans la liste).');return}
  SC.lastAuto={k,t:Date.now()};scanAdd();return}
 scanSay(cs.length>1?'Plusieurs cartes portent ce code : choisissez la bonne.':SC.hit.why==='cheap'||SC.hit.why==='mem'?'Carte trouvée : la rareté est proposée, vérifiez-la puis ajoutez.':'Carte trouvée : vérifiez la rareté puis ajoutez-la.');scanHit()}
function scanHit(){const el=$('#schit');if(!el)return;const h=SC.hit;$('#scband')?.classList.toggle('ok',!!h);$('#scanpage')?.classList.toggle('hashit',!!h);if(!h){el.innerHTML='';return}
 const cs=[...new Set(h.list.map(x=>x.c))],c=h.card,rs=h.list.filter(x=>x.c===c),pr=h.rar?rs.find(x=>x.rar===h.rar&&(!h.code||x.code===h.code)):null,own=pr?ownedPrint.get(pk(pr.code,pr.rar))||0:0,ready=!!pr&&(!h.byName||!!h.code);
 el.innerHTML=`<div class="schit">${cs.length>1?`<div class="bar" style="margin:0 0 8px">${cs.map(x=>`<button class="btn sm" data-sccard="${x.id}" aria-pressed="${x===c}">${esc(nameOf(x))}</button>`).join('')}</div>`:''}
  <div class="schitc"><div class="pic" style="--fc:${frameColor(c)}"><img data-k="s${c.im[0]||c.id}" alt=""></div><div><b>${esc(nameOf(c))}</b><div class="small muted">${h.byName?'Reconnue par son nom (lu : « '+esc(h.shown)+' ») : choisissez la version':esc(h.shown)+' · '+esc(rs[0].set)}</div>${ready?`<div class="small">Déjà possédée dans cette version : ×${own}</div>`:''}</div></div>
  <div class="scfix"><label class="small muted" for="scfixin">Pas le bon code ? Corrigez-le :</label><div class="bar" style="margin:0;flex-wrap:nowrap"><input id="scfixin" value="${esc(h.shown)}" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn sm" id="scfixgo">Corriger</button></div>
   ${h.alts?.length?`<div class="small muted" style="margin-top:4px">Aussi lu : ${h.alts.map((a,i)=>`<button class="btn sm" data-scalt="${i}">${esc(a.shown)}</button>`).join(' ')}</div>`:''}</div>
  ${h.byName?`<div class="small muted" style="margin:8px 0 4px">Version (code imprimé sous l'illustration)</div><div class="bar scvers" style="margin:0">${rs.map((x,i)=>`<button class="btn sm" data-scver="${i}" aria-pressed="${x.code===h.code&&x.rar===h.rar}">${esc(x.code)} · ${esc(rarFr(x.rar))}</button>`).join('')}</div>`
  :`<div class="small muted" style="margin:8px 0 4px">Rareté${h.why==='mem'?' <span class="tag">proposée : la même que la carte précédente de cette extension</span>':h.why==='cheap'?' <span class="tag">proposée : la plus courante, vérifiez</span>':''}</div><div class="bar" style="margin:0">${rs.map(x=>`<button class="btn sm" data-scrar="${esc(x.rar)}" aria-pressed="${x.rar===h.rar}">${esc(rarFr(x.rar))}</button>`).join('')}</div>`}
  <div class="scopts"><label class="field">Langue<select data-scf="lang">${LANGS.map(l=>opt(l,l,h.lang)).join('')}</select></label><label class="field">Édition<select data-scf="ed">${EDS.map(([k,l])=>opt(k,l,SC.ed)).join('')}</select></label><label class="field">État<select data-scf="cond">${CONDS.map(([k,l])=>opt(k,l,SC.cond)).join('')}</select></label><label class="field">Emplacement<input data-scf="loc" list="scloclist" value="${esc(scLoc())}" placeholder="facultatif" autocomplete="off"><datalist id="scloclist">${locList().map(l=>`<option value="${esc(l)}">`).join('')}</datalist></label>${drafts.length?`<label class="field">Ajouter aussi au draft<select data-scf="draft">${opt('','Non',SC.draft||'')}${drafts.map(x=>opt(x.id,x.name,SC.draft||'')).join('')}</select></label>`:''}
   <label class="field">Quantité<span class="scq"><button class="btn sm" data-scq="-1" aria-label="Moins">−</button><b class="num">${h.q}</b><button class="btn sm" data-scq="1" aria-label="Plus">+</button></span></label></div>
  <div class="bar" style="margin:10px 0 0"><button class="btn main" id="scadd"${ready?'':' disabled'}>${ready?'Ajouter à ma collection':h.byName?'Choisissez la version':'Choisissez la rareté'}</button><button class="btn" id="scskip">Pas la bonne carte</button></div></div>`;
 hookImgs(el)}
function scanList(){const el=$('#scadded');if(!el)return;el.innerHTML=SC.added.length?`<h3 class="small muted" style="margin:6px 0 4px">Ajoutées pendant ce scan (${SC.added.reduce((t,x)=>t+x.q,0)})</h3><ul class="sclist">${SC.added.map((x,i)=>`<li><span>${x.q>1?x.q+'× ':''}${esc(x.name)} <span class="muted small">${esc(x.code)} · ${esc(rarFr(x.rar))} · ${x.lang}</span></span><span class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn sm" data-scplus="${i}" aria-label="Un exemplaire de plus">+1</button><button class="btn sm" data-scundo="${i}">Annuler</button></span></li>`).join('')}</ul>`:''}
async function scanAdd(){const h=SC.hit;if(!h?.rar)return;const p=h.list.find(x=>x.c===h.card&&x.rar===h.rar&&(!h.code||x.code===h.code)),c=h.card;SC.lang=h.lang;
 if(!h.byName&&h.list.filter(x=>x.c===c).length>1){scRarMem[h.prefix]=h.rar;localStorage.setItem('scrar',JSON.stringify(scRarMem))}
 let e=col.find(x=>x.cardId===c.id&&x.code===p.code&&x.rarity===p.rar&&x.cond===SC.cond&&x.lang===h.lang&&(x.ed||'unl')===SC.ed&&(x.loc||'')===scLoc()&&!x.sale);
 e=e?{...e,qty:e.qty+h.q}:{id:uid(),cardId:c.id,code:p.code,rarity:p.rar,setName:p.set,cond:SC.cond,lang:h.lang,ed:SC.ed,qty:h.q,sale:false,saleQty:1,salePrice:0,note:'',added:new Date().toISOString(),...(scLoc()?{loc:scLoc()}:{})};
 await saveEntry(e);if(SC.draft&&drafts.some(x=>x.id===SC.draft))await drAdd(c.id,p.code,p.rar,h.q,false,SC.draft);SC.added.unshift({id:e.id,q:h.q,name:nameOf(c),code:p.code,rar:p.rar,lang:h.lang,cid:c.id,dr:SC.draft||''});toast('Ajoutée : '+nameOf(c)+(h.q>1?' ×'+h.q:''));SC.hit=null;scanHit();scanList();scanSay('Cadrez la carte suivante.');SC.pause=Date.now()+1500}
async function scanClick(t){
 if(t.closest('#scstart')){scanStart();return}
 {const m=t.closest('[data-scmode]');if(m){if(m.dataset.scmode!==SC.mode){SC.mode=m.dataset.scmode;localStorage.setItem('scmode',SC.mode);SC.votes=[];scanStop();render()}return}}
 if(t.closest('#scgo')){scanManual();return}
 if(t.closest('#scfixgo')){scanFix();return}
 if(t.closest('#sctorch')){scanTorch();return}
 {const al=t.closest('[data-scalt]');if(al&&SC.hit){const a=SC.hit.alts[+al.dataset.scalt];if(a)scanShow(a,[SC.hit,...SC.hit.alts.filter(x=>x!==a)]);return}}
 if(t.closest('#scadd')){await scanAdd();return}
 if(t.closest('#scskip')){SC.hit=null;scanHit();scanSay('Cadrez le code de la carte : il est lu automatiquement.');SC.pause=Date.now()+1200;return}
 const b=t.closest('[data-sccard],[data-scrar],[data-scver],[data-scq],[data-scundo],[data-scplus]');if(!b)return;const ds=b.dataset,h=SC.hit;
 if(ds.scplus!==undefined){const x=SC.added[+ds.scplus],e=x&&col.find(y=>y.id===x.id);if(e){await saveEntry({...e,qty:e.qty+1});x.q++;if(x.dr&&drafts.some(y=>y.id===x.dr))await drAdd(x.cid,x.code,x.rar,1,false,x.dr);scanList();toast(x.name+' : un exemplaire de plus')}return}
 if(ds.scver!==undefined&&h){const x=h.list.filter(y=>y.c===h.card)[+ds.scver];if(x){h.code=x.code;h.rar=x.rar}scanHit();return}
 if(ds.sccard&&h){h.card=byId.get(+ds.sccard);const rs=h.list.filter(x=>x.c===h.card);const gs=h.byName?{rar:rs.length===1?rs[0].rar:null,why:''}:scanRarGuess(h.prefix,rs);h.rar=gs.rar;h.why=gs.why;h.code=h.byName&&rs.length===1?rs[0].code:null}
 else if(ds.scrar!==undefined&&h){h.rar=ds.scrar;h.why='user'}
 else if(ds.scq&&h)h.q=Math.max(1,Math.min(99,h.q+(+ds.scq)));
 else if(ds.scundo!==undefined){const x=SC.added[+ds.scundo],e=x&&col.find(y=>y.id===x.id);if(e){if(e.qty>x.q)await saveEntry({...e,qty:e.qty-x.q});else await removeEntry(e.id)}{const dd=x?.dr&&drafts.find(y=>y.id===x.dr),k=x&&drKey(x.cid,x.code,x.rar);if(dd&&dd.cards[k]){dd.cards[k]-=x.q;if(dd.cards[k]<=0)delete dd.cards[k];dd.up=Date.now();await drSave()}}SC.added.splice(+ds.scundo,1);scanList();toast('Ajout annulé');return}
 scanHit()}
// Emplacement des cartes scannées : le dernier utilisé (fiche ou scan)
function scLoc(){return SC.loc??(localStorage.getItem('lastloc')||'')}
function scanChange(t){if(t.id==='sczoom'){scanZoom(t.value);return}if(t.id==='scauto'){SC.auto=t.checked;localStorage.setItem('scauto',SC.auto?'1':'');scanSay(SC.auto?'Série : chaque carte reconnue avec certitude est ajoutée seule, posez-les l’une après l’autre.':'Chaque carte attend votre confirmation.');return}if(t.id==='scfile'){const f=t.files?.[0];if(f)scanImage(f);t.value='';return}const k=t.dataset.scf;if(!k||!SC.hit)return;if(k==='lang')SC.hit.lang=t.value;else if(k==='loc'){SC.loc=t.value.trim();localStorage.setItem('lastloc',SC.loc)}else SC[k]=t.value}

/* ---------- Appli installable ---------- */
let installEvt=null;
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(S.view==='reglages')render()});
addEventListener('appinstalled',()=>{installEvt=null;toast('Application installée');if(S.view==='reglages')render()});
if(!BETA&&'serviceWorker' in navigator&&location.protocol.startsWith('http')){const swHad=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(swHad&&Date.now()-(+sessionStorage.swr||0)>6e4){sessionStorage.swr=Date.now();location.reload()}});navigator.serviceWorker.register('sw.js').catch(e=>console.warn('SW',e))};

