/* Classeurs PKMN, LOR, OP et RB : agrandissement d'une carte au survol de la souris (comme #zoom de Yu-Gi-Oh!, main.js).
   Demande du 08/12/2026. Chargé avant pkm.js / tcg.js ; n'utilise qu'à l'exécution byId, imgUrl et settings, définis par eux.
   Une image de carte est une <img> dans .pic d'un élément [data-open] (tuiles, listes) ; la grande image = imgUrl(c,'high'). */
const tzHover=matchMedia('(hover:hover) and (pointer:fine)');
let tzBox=null,tzHost=null,tzT=0;
function tzEl(){if(!tzBox){tzBox=document.createElement('div');tzBox.id='zoom';tzBox.setAttribute('aria-hidden','true');tzBox.innerHTML='<img alt="">';document.body.append(tzBox)}return tzBox}
function tzFind(t){if(!t.closest||t.closest('#dlg,#zoom'))return null;const pic=t.closest('.pic');const im=pic?.querySelector(':scope>img');if(!im)return null;const o=pic.closest('[data-open]');return o?{im,id:o.dataset.open}:null}
function tzHide(){clearTimeout(tzT);tzHost=null;tzBox?.classList.remove('on')}
document.addEventListener('mouseover',e=>{if(!tzHover.matches||settings?.zoom===false)return;const f=tzFind(e.target);if(!f){if(tzHost)tzHide();return}if(f.im===tzHost)return;
 tzHide();tzHost=f.im;
 tzT=setTimeout(()=>{if(tzHost!==f.im||!f.im.isConnected)return;const c=byId.get(f.id);if(!c)return;const z=tzEl(),img=z.firstChild,big=imgUrl(c,'high');
  z.classList.toggle('land',f.im.classList.contains('land'));img.src=f.im.currentSrc||f.im.src; // petite image en attendant la grande
  if(big&&big!==img.src){const pre=new Image();pre.onload=()=>{if(tzHost===f.im)img.src=big};pre.src=big}
  z.classList.add('on')},220)});
document.addEventListener('mouseout',e=>{if(tzHost&&!e.relatedTarget?.closest?.('.pic'))tzHide()});
addEventListener('scroll',()=>{if(tzHost)tzHide()},{passive:true});
document.addEventListener('mousedown',()=>{if(tzHost)tzHide()},true);
