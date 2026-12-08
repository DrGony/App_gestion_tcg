/* Riftbound (Classeur RB, v51) : réglages et fonctions propres à ce jeu (demande du 08/12/2026 : « sépare chaque classeur dans divers fichiers de travail »).
   Chargé juste avant js/tcg.js, qui contient tout ce qui est commun aux classeurs Lorcana, One Piece, Riftbound et Digimon et lit ces
   réglages dans GM = GMS[jeu]. Les fonctions ne servent qu'à l'exécution : elles peuvent appeler celles de tcg.js. */
var GMS=self.GMS||{};
const RB_IMG='https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/';
// Riftbound : symboles écrits « :rb_might: », « :rb_energy_2: », « :rb_rune_fury: » dans le texte officiel
const RB_SYM={might:['⚔','puissance'],exhaust:['⟳','épuiser']};
const rbText=t=>txtHtml(t).replace(/:rb_([a-z0-9_]+):/g,(m,k)=>{if(RB_SYM[k])return `<b title="${RB_SYM[k][1]}">${RB_SYM[k][0]}</b>`;
 const e=/^energy_(\d+)$/.exec(k);if(e)return `<b class="rbe" title="énergie">${e[1]}</b>`;
 const r=/^rune_(\w+)$/.exec(k);if(r){const c=GMS.rb.col[r[1]];return `<span class="ink" style="--ic:${c?c[1]:'#999'}" title="rune ${c?c[0]:'au choix'}"></span>`}return m});
GMS.rb={name:'Riftbound',short:'Riftbound',slug:'riftbound',cm:'Riftbound',colL:'Domaine',costL:'Énergie',
  col:{fury:['Fureur','#c8323c'],calm:['Calme','#3d8f5a'],mind:['Esprit','#2f6fb5'],body:['Corps','#d9822b'],chaos:['Chaos','#7a3f9e'],order:['Ordre','#c9a227'],colorless:['Incolore','#8a8a92']},
  types:{unit:'Unité',spell:'Sort',gear:'Équipement',legend:'Légende',battlefield:'Champ de bataille',rune:'Rune'},
  rar:{common:'Commune',uncommon:'Peu commune',rare:'Rare',epic:'Épique',showcase:'Vitrine (showcase)'},
  ab:{common:['C','#7d7d86'],uncommon:['PC','#3f8a5a'],rare:['R','#2b6cb3'],epic:['ÉP','#9a4fb0'],showcase:['SH','#c0901b']},
  rank:['showcase','epic','rare','uncommon','common'],
  vars:[['normal','Normale',1],['foil','Brillante',2]],varTxt:'versions (normales et brillantes)',langs:['EN','ZH','FR'],lang:'EN',
  grp:{expansion:'Extensions',starter:'Decks et coffrets'},
  img:(c,big)=>c.im?RB_IMG+c.im+'?w='+(big?744:300)+'&fm=webp':'',
  num:c=>c.s+'-'+c.l,
  key:c=>[c.s+'-'+c.l,c.tg],
  line:c=>[(GM.types[c.t]||c.t)+(c.sp?' '+c.sp.split('-').map(x=>({champion:'champion',signature:'signature',token:'jeton',basic:'de base'}[x]||x)).join(' '):''),colFr(c),c.ct!=null?'énergie '+c.ct:'',c.pw!=null?'essence '+c.pw:''],
  kv:c=>[['Puissance',c.mt],['Tags',c.tg]],
  ph:'Nom, tag (champion, région) ou numéro (ex. OGN-066)',setPh:"Nom ou code d'extension (ex. Origins, OGN)",
  src:'la galerie officielle Riftbound (cartes en anglais : le jeu n\'est pas imprimé en français) et le guide des prix Cardmarket',
  hero:'Votre collection Riftbound, classée par extension',
  pts:['Toutes les extensions, carte par carte avec numéro, rareté, domaine, illustrations alternatives et signées','Prix Cardmarket de chaque carte (normale et brillante), mis à jour chaque jour, avec historique'],
  size:'environ 1 Mo',upTxt:"Extensions arrivées récemment sur la galerie officielle · mis à jour chaque jour"};
GMS.rb.text=rbText;GMS.rb.hasImg=c=>!!c.im;
