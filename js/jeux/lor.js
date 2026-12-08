/* Disney Lorcana (Classeur LOR, v50) : réglages et fonctions propres à ce jeu (demande du 08/12/2026 : « sépare chaque classeur dans divers fichiers de travail »).
   Chargé juste avant js/tcg.js, qui contient tout ce qui est commun aux classeurs Lorcana, One Piece, Riftbound et Digimon et lit ces
   réglages dans GM = GMS[jeu]. Les fonctions ne servent qu'à l'exécution : elles peuvent appeler celles de tcg.js. */
var GMS=self.GMS||{};
const LOR_IMG='https://api.lorcana.ravensburger.com/images/';
// Symboles du texte : ⟳ (épuiser), ◊ (éclat), ¤ (force), ⛉ (volonté), ⬡ (encre) restent tels quels ; les retours à la ligne sont gardés
const lorText=t=>esc(t).replace(/\n/g,' ').replace(/(^|\s)([A-ZÀ-ÖØ-Þ'’!?\- ]{3,}?)(?=\s[A-ZÀ-Ö]?[a-zà-ÿ(0-9⟳{])/g,'$1<b>$2</b>');
GMS.lor={name:'Disney Lorcana',short:'Lorcana',slug:'lorcana',cm:'Lorcana',colL:'Encre',costL:'Coût',
  col:{Amber:['Ambre','#e0a32e'],Amethyst:['Améthyste','#7d4a9e'],Emerald:['Émeraude','#2f8a4a'],Ruby:['Rubis','#c2283a'],Sapphire:['Saphir','#2b6cb3'],Steel:['Acier','#7d8790']},
  types:{Character:'Personnage',Action:'Action',Item:'Objet',Location:'Lieu'},
  rar:{Common:'Commune',Uncommon:'Inhabituelle',Rare:'Rare','Super Rare':'Très rare',Legendary:'Légendaire',Epic:'Épique',Enchanted:'Enchantée',Iconic:'Iconique',Special:'Spéciale'},
  ab:{Common:['C','#7d7d86'],Uncommon:['I','#3f8a5a'],Rare:['R','#b5652d'],'Super Rare':['TR','#6f7f8c'],Legendary:['L','#c0901b'],Epic:['ÉP','#2f7fc9'],Enchanted:['EN','#9a4fb0'],Iconic:['IC','#c2582f'],Special:['SP','#555']},
  rank:['Iconic','Enchanted','Epic','Legendary','Super Rare','Rare','Uncommon','Common','Special'],
  vars:[['normal','Normale',1],['foil','Brillante',2]],varTxt:'versions (normales et brillantes)',langs:['FR','EN','DE','IT','ES','JP','ZH'],lang:'FR',
  grp:{expansion:'Extensions',quest:'Quêtes des Illumineurs',promo:'Cartes promo'},
  img(c,big,force){const i=c.i||[],L=force||(settings.img!=='en'&&i[0]?'fr':i[2]?'en':i[0]?'fr':'');if(!L)return '';const p=L==='fr'?(big?i[1]||i[0]:i[0]):(big?i[3]||i[2]:i[2]);return p?LOR_IMG+p:''},
  num:c=>c.l+'/'+(setById.get(c.s)?.off||'?'),
  key:c=>[c.sy,c.sb],
  line:c=>[GM.types[c.t]||c.t,colFr(c),c.ct!=null?'coût '+c.ct:'',c.t?(c.iw?'encrable':'non encrable'):''],
  kv:c=>[['Force',c.st],['Volonté',c.w],['Éclat',c.lo],['Déplacement',c.mv],['Classifications',c.sb],['Film',c.sy]],
  ph:'Nom (français ou anglais), film, classification, ou numéro (ex. 12/204)',setPh:"Nom d'extension (ex. Premier Chapitre, Ursula)",
  src:'LorcanaJSON (noms, textes et numéros en français et en anglais, images officielles Ravensburger) et le guide des prix Cardmarket',
  hero:'Votre collection Disney Lorcana, classée par extension',
  pts:["Toutes les extensions, de Premier Chapitre à aujourd'hui, les quêtes et les promos, carte par carte avec numéro, rareté, encre et versions (normale, brillante)",'Prix Cardmarket de chaque carte (normale et brillante), mis à jour chaque jour, avec historique'],
  size:'environ 3 Mo',upTxt:"Extensions annoncées et cartes déjà dévoilées · d'après LorcanaJSON, mis à jour chaque jour"};
GMS.lor.text=lorText;GMS.lor.hasImg=c=>!!(c.i?.[0]||c.i?.[2]);
