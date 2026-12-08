/* Digimon (Classeur DGM, v62) : réglages et fonctions propres à ce jeu (demande du 08/12/2026 : « sépare chaque classeur dans divers fichiers de travail »).
   Chargé juste avant js/tcg.js, qui contient tout ce qui est commun aux classeurs Lorcana, One Piece, Riftbound et Digimon et lit ces
   réglages dans GM = GMS[jeu]. Les fonctions ne servent qu'à l'exécution : elles peuvent appeler celles de tcg.js. */
var GMS=self.GMS||{};
const DG_IMG='https://images.digimoncard.io/images/cards/',DG_BIG='https://world.digimoncard.com/images/cardlist/card/';
// Digimon (v62, demande du 08/12/2026 : « un onglet pour Digimon sur la base Poké ») : cartes en anglais seulement ; « Autre version » =
// réédition ou illustration alternative, prix du 2e produit Cardmarket du même code (champs « brillante » des prix, voir YGO.dgPrices)
GMS.dgm={name:'Digimon',short:'Digimon',slug:'digimon',cm:'Digimon',colL:'Couleur',costL:'Coût',
  col:{Red:['Rouge','#c62f2f'],Blue:['Bleu','#2b6cb3'],Yellow:['Jaune','#d4b02a'],Green:['Vert','#2f8a4a'],Black:['Noir','#3a3a42'],Purple:['Violet','#7d4a9e'],White:['Blanc','#c9c9cf']},
  types:{Digimon:'Digimon','Digi-Egg':'Digi-Œuf',Tamer:'Dresseur',Option:'Option',Dual:'Double'},
  rar:{C:'Commune',U:'Peu commune',R:'Rare',SR:'Super rare',SEC:'Secrète rare',UR:'Ultra rare',P:'Promo'},
  ab:{C:['C','#7d7d86'],U:['U','#3f8a5a'],R:['R','#2b6cb3'],SR:['SR','#b5652d'],SEC:['SEC','#9a4fb0'],UR:['UR','#c2582f'],P:['P','#555']},
  rank:['SEC','UR','SR','R','U','C','P'],
  vars:[['normal','Normale',1],['foil','Autre version',2]],varTxt:'versions (normale et autre version : réédition ou illustration alternative)',langs:['EN','JP','ZH','KR'],lang:'EN',
  grp:{booster:'Boosters',extra:'Boosters extra, thème et spéciaux',starter:'Decks de démarrage',promo:'Cartes promo',other:'Autres produits'},
  img:(c,big)=>big?DG_BIG+c.id+'.png':DG_IMG+c.id+'.webp',
  num:c=>c.l,
  key:c=>[c.l,c.sb,c.at,c.fm],
  line:c=>[GM.types[c.t]||c.t,colFr(c),c.lv!=null?'niveau '+c.lv:'',c.ct!=null?'coût '+c.ct:''],
  kv:c=>[['DP',c.dp],['Digivolution',c.ec!=null?'coût '+c.ec+(c.elv!=null?' depuis le niveau '+c.elv:'')+(c.ecol?' ('+(INK[c.ecol]?.[0]||c.ecol)+')':''):null],['Forme',c.fm],['Attribut',c.at],['Types',c.sb],['Illustration',c.il]],
  ph:'Nom, type (ex. Royal Knight) ou code (ex. BT1-084)',setPh:"Nom ou code d'extension (ex. BT1, New Evolution)",
  src:"l'API de digimoncard.io (cartes en anglais : le jeu n'est pas imprimé en français), les images de digimoncard.io et du site officiel Bandai, et le guide des prix Cardmarket",
  hero:'Votre collection Digimon, classée par extension',
  pts:['Tous les boosters, decks de démarrage et promos, carte par carte avec code, rareté, couleur et niveau','Prix Cardmarket de chaque carte (version normale et autre version : réédition ou illustration alternative), mis à jour chaque jour, avec historique'],
  size:'environ 3 Mo',upTxt:"Extensions arrivées récemment sur digimoncard.io · mis à jour chaque jour"};
