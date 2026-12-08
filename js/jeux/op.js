/* One Piece (Classeur OP, v51) : réglages et fonctions propres à ce jeu (demande du 08/12/2026 : « sépare chaque classeur dans divers fichiers de travail »).
   Chargé juste avant js/tcg.js, qui contient tout ce qui est commun aux classeurs Lorcana, One Piece, Riftbound et Digimon et lit ces
   réglages dans GM = GMS[jeu]. Les fonctions ne servent qu'à l'exécution : elles peuvent appeler celles de tcg.js. */
var GMS=self.GMS||{};
const OP_IMG='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/one-piece/';
GMS.op={name:'One Piece',short:'One Piece',slug:'one-piece',cm:'OnePiece',colL:'Couleur',costL:'Coût',
  col:{Red:['Rouge','#c62f2f'],Green:['Vert','#2f8a4a'],Blue:['Bleu','#2b6cb3'],Purple:['Violet','#7d4a9e'],Black:['Noir','#3a3a42'],Yellow:['Jaune','#d4b02a']},
  types:{LEADER:'Leader',CHARACTER:'Personnage',EVENT:'Événement',STAGE:'Lieu'},
  rar:{L:'Leader',C:'Commune',UC:'Peu commune',R:'Rare',SR:'Super rare',SEC:'Secrète rare',P:'Promo',TR:'Trésor rare','SP CARD':'Carte spéciale'},
  ab:{L:['L','#c0901b'],C:['C','#7d7d86'],UC:['UC','#3f8a5a'],R:['R','#2b6cb3'],SR:['SR','#b5652d'],SEC:['SEC','#9a4fb0'],P:['P','#555'],TR:['TR','#c2582f'],'SP CARD':['SP','#c2283a']},
  rank:['TR','SP CARD','SEC','SR','L','R','UC','C','P'],
  vars:[['normal','Normale',1]],varTxt:'versions (parallèles comprises)',langs:['FR','EN','JP','ZH','KR'],lang:'FR',
  grp:{booster:'Boosters',extra:'Boosters extra et premium',starter:'Decks de démarrage',promo:'Cartes promo',other:'Autres produits'},
  img:c=>OP_IMG+(c.id.split('-')[0]||'P')+'/'+c.id+'_EN.webp',
  num:c=>c.l+(c.pa?' · parallèle'+(c.pa>1&&c.pa<9?' '+c.pa:''):''),
  key:c=>[c.l,c.sb,c.sf],
  line:c=>[GM.types[c.t]||c.t,colFr(c),c.lf!=null?'vie '+c.lf:c.ct!=null?'coût '+c.ct:'',c.at],
  kv:c=>[['Puissance',c.pw],['Contre',c.cn?'+'+c.cn:null],['Attribut',c.at],['Types',c.sf||c.sb],['Bloc',c.bk]],
  ph:'Nom (français ou anglais), type, ou code (ex. OP09-001)',setPh:"Nom ou code d'extension (ex. OP-09, Romance Dawn)",
  src:'le site officiel One Piece Card Game (noms et textes anglais, et français depuis OP-09), les images de Limitless et le guide des prix Cardmarket',
  hero:'Votre collection One Piece, classée par extension',
  pts:['Tous les boosters, decks de démarrage et promos, carte par carte avec code, rareté, couleur, et les versions parallèles','Prix Cardmarket de chaque carte, mis à jour chaque jour, avec historique'],
  size:'environ 5 Mo',upTxt:"Extensions arrivées récemment sur le site officiel · mis à jour chaque jour"};
