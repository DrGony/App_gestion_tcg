# Classeur YGO — gestionnaire de collection Yu-Gi-Oh!

Appli web perso (PC + téléphone, installable en PWA) pour gérer une collection Yu-Gi-Oh! TCG : toutes les cartes classées par extension, collection par version (code + rareté), état, mise en vente, prix Cardmarket, decks, achats recommandés. L'utilisateur joue en TCG (cartes physiques, surtout en français).

Langue : l'interface, les commentaires et les messages de commit sont en **français**. Réponds à l'utilisateur en français.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | L'appli : HTML, CSS et JS (~120 Ko). |
| `core.js` | Fonctions pures partagées par l'appli et la tâche quotidienne (objet global `YGO`) : `norm`, `pk`, `rarInfo`, `attachPrints`, `linkGuide`, historique (`addHistoryDay`, `historySeries`, `changeOver`), decks du top (`compactDeck`, `mergeDecks`, `metaStats`). Script classique, chargé avant le script de `index.html` ; Node le charge avec `require`. |
| `tools/daily.mjs` | Tâche quotidienne (Node 20, sans dépendance) : télécharge YGOPRODeck + guide Cardmarket + decks du top, écrit le dossier de données. Ne fait que des entrées/sorties : toute la logique est dans `core.js`. |
| `.github/workflows/quotidien.yml` | Lance `daily.mjs` chaque matin (5 h 30 UTC) et à la demande, garde les données sur la branche `donnees` (un seul commit, force-push), assemble appli + `data/` et publie sur GitHub Pages (source « GitHub Actions »). Un push sur `main` republie sans retélécharger. |
| `sw.js` | Service worker : hors ligne + cache des images et des scripts Firebase et Tesseract. |
| `firestore.rules` | Règles de la base Firestore (chaque compte ne lit et n'écrit que `users/{son id}/…`), à coller dans la console Firebase. |
| `manifest.webmanifest` | Nom, icônes, mode plein écran. |
| `icons/` | 192, 512, 512 maskable, apple-touch-icon 180. |
| `README.txt` | Marche à suivre pour l'utilisateur (GitHub Pages + installation). |

**Source de vérité : `index.html` + `core.js`**, qui marchent aussi ouverts en `file://` (sans service worker ni données quotidiennes). L'ancienne copie PC « Gestionnaire Yu-Gi-Oh.html » et le sous-dossier « Classeur YGO - appli mobile » sont des restes ignorés par git (suppression refusée par les permissions, à supprimer par l'utilisateur).

Pas de build, pas de framework, pas de dépendance npm. Ressources externes : Google Fonts (Barlow, Barlow Condensed), Firebase (gstatic, si compte) et Tesseract.js 5.1.1 (jsDelivr, chargé seulement au premier scan, avec ses données « eng »).

## Données quotidiennes (`data/` sur le site publié)

Produites par `tools/daily.mjs`, lues par l'appli (`syncDaily()`, au démarrage et au retour sur l'appli après 3 h) :
- `latest.json` : `{built, errors[], prices: {date, day, stats, built}, meta: {updated, count}}` ; l'appli ne retélécharge le reste que si les dates changent.
- `prices.json` : même format que `cmguide`, avec `map[pk] = [tendance, bas, moy30, 1|2, idProduct, moy7, moy1, idExpansion]`. Remplace un guide importé à la main de même date ou plus ancien (`cmg.auto = true`).
- `hist/<idExpansion Cardmarket>.json` : `{days: ["AAAA-MM-JJ"…], p: {idProduct: [centimes|null…]}}`, prix tendance ; quotidien sur 92 jours puis un point par lundi. Un fichier par extension pour que la courbe d'une carte ou d'une collection ne charge que ses extensions. Taille mesurée avec un an d'historique simulé : ~24 Mo au total, 600 fichiers, le plus gros ~0,5 Mo.
- `meta.json` : `{updated, decks: [{id (deckNum), n, a (archétype), t (tournoi), pc (joueurs), pl (classement), d (date AAAA-MM-JJ), u (pretty_url), m, e, s (ids)}]}`, 400 jours, du plus récent au plus ancien.

Decks du top : `https://ygoprodeck.com/api/decks/getDecks.php?format=Tournament%20Meta%20Decks&offset=N` (non documenté, 20 decks par page, **pas de CORS**). Listes en chaînes JSON d'ids (ids d'illustration alternative possibles → `cardOf()`). Pas de date structurée : `deckDate()` lit « Tournament: … – December 5th 2026 » dans `deck_description`, sinon `submit_date` relatif. Pas d'archétype : `deckArchetype()` prend l'archétype YGOPRODeck le plus représenté dans Main + Extra (≥ 3 cartes), sinon le nom du deck. ≈ 200 decks par mois ; 1er passage 130 pages (1,5 s entre deux), ensuite jusqu'à 10 pages en s'arrêtant sur des decks connus.

**Premier passage réussi le 06/12/2026** sur GitHub (jamais lancé en local, pas de Node sur ce PC) : aucune erreur, YGOPRODeck et Cardmarket répondent aux serveurs GitHub, même correspondance qu'en local (30 633 + 12 938 versions). Les 130 pages du 1er passage (2 600 decks) ne couvrent qu'à peu près avril → décembre 2026, pas un an complet.

## Organisation du JS (`index.html`)

Un seul `<script>` en fin de page, découpé par commentaires `/* ---------- Section ---------- */` :
IndexedDB · État · Guide des prix Cardmarket · Utilitaires d'affichage · Index de la collection · Base de cartes · Images · Tuile de carte · Vues · Fiche carte · Ajout rapide · Scan des cartes · Appli installable · Decks · Achats recommandés · Données quotidiennes · Courbes · Historique des prix · Méta · Archétypes · Compte et synchronisation · Thème · Événements · Démarrage.

- Rendu : chaque onglet est une fonction `viewXxx()` qui renvoie une chaîne HTML ; `render()` remplace `#view`. Navigation par hash : `#extensions`, `#recherche`, `#archetypes`, `#collection`, `#decks`, `#achats`, `#meta`, `#a-venir`, `#reglages` (`route()`).
- Courbes : `lineChart()` renvoie un bloc vide `.chart[data-chart]` ; un MutationObserver le dessine en SVG à sa largeur réelle (`drawChart`, via `setTimeout`, pas `requestAnimationFrame` qui est suspendu page masquée) ; survol = réticule + infobulle. `donut()` pour le camembert (infobulles `data-tip`). Palette catégorielle validée (8 teintes, classe `.viz`, clair et sombre) ; la couleur suit l'archétype (7 plus joués sur 90 jours), jamais son rang dans le filtre.
- Périodes des courbes : boutons `data-per="clé|jours"` (`S.hp` fiche carte, `S.chp` collection) ; variation = dernier point / point le plus proche du début de la fenêtre (`changeOver`).
- État d'interface dans l'objet `S` (vue, extension ouverte, filtres, deck ouvert…).
- Événements par délégation sur `#view` (`click`, `input` avec anti-rebond puis re-focus, `change`) et sur `#dlg` (fiche carte). Les actions se repèrent par `id` de bouton ou attributs `data-*` (`data-open`, `data-plus`, `data-dadd`…).
- Toute donnée externe passe par `esc()` avant d'entrer dans du HTML. Garde cette règle.
- Fenêtres : `<dialog>` (`#dlg` fiche carte, `#ask` confirmation via `ask()`), notifications via `toast()`.

### Stockage (IndexedDB `classeur-ygo`, version 1)

- Store `col` (keyPath `id`) : entrées de collection.
- Store `img` : blobs d'images (inutilisé en pratique, voir limites).
- Store `kv` : `cards`, `sets`, `meta`, `settings`, `cmguide`, `cmv`, `cml`, `decks`, `metadecks` (copie de `meta.json` pour le hors ligne), `syncq` (file d'attente de la synchronisation). `settings` porte aussi `owner` (compte lié à l'appareil), `syncTs` (dernier `ts` serveur vu), `pricesUp`.

Formats compacts :
- Carte : `{id, n (nom EN), nf (nom FR), t, ft (frameType), d, df, a (ATK), f (DEF), l (niveau/rang/lien), r (type), at (attribut), ar (archétype), s: [[set_name, set_code, rareté, prix $]], im: [ids images], p (CM min €), tp (TCGplayer $), dt (1re sortie TCG), bl (banlist TCG), bg (banlist Goat), fm (formats : 1 Goat, 2 Edison, d'après `misc_info.formats`)}`. `bg`/`fm` absents d'une base téléchargée avant le 06/12/2026 : « Mettre à jour la base ».
- Entrée de collection : `{id, cardId, code, rarity, setName, cond (MT…PO), lang, ed (1st|unl|lim), qty, sale, saleQty, salePrice, note, added}`.
- Deck : `{id, name, fmt (fun|comp|edison|goat, absent = comp), starters ([cardId] cochées « carte de départ »), combos ([{id, name, steps, groups: [{ids, min}], path: [{c, a, t}]}]), main: [cardId…], extra: […], side: […], note, updated}`.
- `cmguide` : `{date, map: {"code|rareté": [tendance, bas, moy30, 1=certain|2=déduit, idProduct]}, stats}`.
- `cmv` : prix manuel par version (ancien, toujours lu). `cml` : prix « dès » par langue `{ "code|rareté": {EN, FR} }`.

L'export JSON (Réglages) contient `entries`, `decks`, `cmPrices`, `cmFromByLang`. L'import fusionne par `id`.

### Compte et synchronisation (Firebase, ajouté le 06/12/2026)

But : l'utilisateur et ses amis retrouvent chacun leur collection sur ordinateur et téléphone sans manipulation. Connexion Google (Firebase Auth, `signInWithPopup`, repli `signInWithRedirect`), données dans Firestore, offre gratuite (Spark). Scripts Firebase chargés par `import()` depuis `https://www.gstatic.com/firebasejs/13.4.0/` (CORS ouvert), donc sans npm ni build. `FIREBASE=null` dans `index.html` = pas de compte, l'appli marche comme avant.
- Firestore : `users/{uid}/col/{id entrée}`, `users/{uid}/decks/{id deck}`, `users/{uid}/data/prix` (`{cml, cmv}`). Chaque document porte `up` (ms, heure de l'appareil, pour les conflits : le plus récent gagne) et `ts` (`serverTimestamp`, pour ne relire que les changements). Suppression = `{id, del:true}` (jamais d'effacement réel).
- L'appareil reste la référence locale (IndexedDB). `saveEntry`/`removeEntry`/`saveDecks` (décks comparés à `deckSent`, seuls les modifiés partent)/`syncPrix` mettent le changement dans `SY.q`, enregistré dans `kv.syncq`, puis `syncFlush()` l'envoie par lots (`writeBatch`, 400 max) ; la file survit hors ligne et au rechargement. Rien n'est mis en file si aucun compte n'est lié à l'appareil (`settings.owner`).
- Premier passage d'un compte sur un appareil : lecture complète, fusion par `up`, envoi de ce qui manque (collection d'avant les comptes comprise). Ensuite : `onSnapshot` sur `ts > settings.syncTs` (temps réel, ne lit que les changements) ; nouveau rendu sauf pendant une saisie ou fiche ouverte (`syncRefresh`).
- Déconnexion : vide la collection de l'appareil (elle reste sur le compte). Autre compte sur un appareil qui a des données : demande avant de remplacer.
- **Jamais testé avec le vrai Firebase** au 06/12/2026 : testé avec un faux Firebase de même interface (voir Tester). À vérifier avec le vrai projet : connexion Google (popup, iPhone en appli installée), règles, quotas.

## Règles métier (décidées avec l'utilisateur)

- **Version = code d'impression + rareté** (`pk(code, rar)`). Une même carte peut avoir plusieurs raretés sous le même code. La possession se compte par version : posséder la Secret Rare n'allume pas la Common.
- **Vue extension** : les cartes restent dans l'ordre du listing de l'extension. Ne jamais sortir les cartes possédées dans une section à part (demande explicite). Versions possédées = cadre doré + quantité, autres grisées.
- **Prix** : priorité prix saisi à la main > guide Cardmarket relié avec certitude > guide avec rareté déduite (« ≈ ») > prix minimum YGOPRODeck (« dès »). Les liens Cardmarket pointent vers la version exacte : `https://www.cardmarket.com/fr/YuGiOh/Products?idProduct=<id>&language=<1 EN | 2 FR>`.
- **Decks** : Main 40–60, Extra ≤ 15, Side ≤ 15, 3 exemplaires max sur Main + Extra + Side, banlist TCG (`bl` : Forbidden 0, Limited 1, Semi-Limited 2). Fusion/Synchro/Xyz/Lien vont automatiquement en Extra. Import/export `.ydk` et liens `ydke://` (`ydkeOf`, `parseYdke` : base64 d'entiers 32 bits petit-boutistes Main!Extra!Side!, demande du 07/12/2026) : import par le presse-papiers ou un champ à coller dans Decks, « Copier le lien ydke » dans l'éditeur et dans Méta. Coût (demande du 06/12/2026, `deckCost`) : coût total Main + Extra + Side, déjà possédé, coût pour compléter ; chaque carte au prix de sa version la moins chère du guide (`cardUnit` → `cheapestPrint`, tendance, comme Achats), sinon prix « dès » ; aussi en pastilles dans la liste des decks. Les montants peuvent être élevés : vérifié sur un vrai deck du top (Side ≈ 389 € à cause de cartes à 60 € pièce, confirmé par le prix « dès »).
- **Formats de deck** (demande du 06/12/2026) : sous-onglets Tous / Fun / Compétitif / Edison / Goat dans Decks (`S.dfmt`), sélecteur dans l'éditeur (`#dfmt`), « Nouveau deck » et import `.ydk` prennent le format affiché, import Méta = Compétitif. Règles par `ruleOf(c, fmt)` : Compétitif = banlist TCG actuelle ; Goat = cartes du format Goat de YGOPRODeck (`fm&1`) + `ban_goat` ; Edison = cartes du format Edison (`fm&2`) + banlist TCG de mars 2010 (`EDISON_BL`, tirée de l'API de formatlibrary.com, 132 cartes, car YGOPRODeck n'a pas de `ban_edison`) ; Fun = règles TCG affichées pour information, rien n'est bloqué (sauf Extra Deck réservé aux Fusion/Synchro/Xyz/Lien et tailles max). Vérifié : Pot de Cupidité limitée en Goat, interdite en Edison ; Ash Blossom hors format.
- **Tests de deck** (demande du 07/12/2026, section « Test de deck » du JS, `S.dtest` = hand|play) : « Tester une main » (5 ou 6 cartes, nouvelle main, pioche ; probabilités exactes par loi hypergéométrique `pAtLeast` pour chaque carte et pour le groupe des cartes de départ cochées, `d.starters`) ; « Terrain d'essai » (refait le 07/12/2026, demande « plus complet, à la YGO Omega » mais au style de l'appli ; partie solo `PT`, une situation sauvegardable par deck dans `kv.ptsaves`) : 5 Zones Monstre, 2 Zones Monstre Extra, 5 Magie/Piège, Zone Terrain, Deck, Extra, Cimetière, Bannies, côté adverse (monstres, magies/pièges, terrain, cimetière, bannies) ; glisser-déposer (souris : après 6 px ; tactile : appui long 300 ms), clic droit ou toucher → barre d'actions (invoquer, poser, activer, position, retourner, matériel Xyz, compteurs, ATK/DEF ±, révéler, bannir face cachée, dessus/dessous du deck, donner à l'adversaire…), « Activer l'effet » partout sauf Deck et Extra (main, terrain, cimetière, bannies ; « Activer » retourne une magie/piège posée) avec surlignage `.fxflash` et chaîne `PT.chain` (maillons numérotés, « Résoudre », vidée au changement de phase ou de tour), panneau de texte de la carte, phases DP→EP, jetons, recherche/défausse dans le deck, mélanger deck et main, ajout de n'importe quelle carte (effets, adversaire), annuler (Ctrl+Z, pile `PTU`), PV, pile ou face, dé, journal. Pas de règles du jeu automatisées (bac à sable). « Combos » (demande du 07/12/2026, `S.dtest='combo'`) : `d.combos=[{id,name,steps (notes),groups:[{ids,min}],path:[{c (cardId),a (action, liste `CB_ACT`),t (précision)}]}]` (synchronisés avec le deck) ; trajet en images (`comboTrail`, demande du 07/12/2026) : cartes du deck reliées par des flèches, action en pastille dorée, réordonnables ; un combo est jouable si chaque condition « au moins min parmi ces cartes » est réunie en main, un exemplaire ne comptant que pour une condition ; probabilité exacte en 5 et 6 cartes (`comboProb` : énumération hypergéométrique multivariée + répartition `comboFeasible`, vérifiée à la main) ; calculateur générique N/n/K/m (`S.calc`) avec tableau exactement / au moins.
- **Prix par langue** : aucune source libre (le guide mélange les langues ; l'API Cardmarket n'accepte plus de demandes, 12/2026). Les prix « dès » EN/FR restent saisis à la main ; idée proposée et non faite : un favori qui lit le prix affiché sur cardmarket.com et le renvoie à l'appli.
- **Historique / courbes** : sur toutes les versions reliées (choix de l'utilisateur), fiche carte et valeur de la collection ; périodes 1 sem., 1 mois, 3 mois, 1 an, tout.
- **Méta** : decks du top YGOPRODeck, mis à jour chaque jour ; camembert des archétypes, courbe des parts par semaine, tableau (tops, part, victoires, top 4, évolution vs période précédente), listes avec aperçu, export `.ydk`, import direct dans Decks. Image d'un deck (`deckCover`) = la carte de son archétype la plus jouée dans son Main Deck (à défaut la plus jouée) ; vignettes dans le tableau des archétypes, les listes et l'aperçu.
- **Archétypes** (onglet ajouté le 06/12/2026, demande de l'utilisateur) : les archétypes YGOPRODeck (`c.ar`, ~675), recherche par nom d'archétype ou d'une de ses cartes (FR/EN, ≥ 3 lettres, classés par nombre de cartes trouvées), tri (plus joués en tournoi sur 3 mois, alphabétique, taille, complétion), filtre « dont j'ai des cartes » ; image (`archCover`) = sa carte la plus jouée dans les decks du top, sinon son monstre au plus fort ATK. Fiche : cartes (monstres, Extra, magies, pièges ; cadre doré = possédée toutes versions), coût des manquantes (prix « dès »), tops/part/victoires sur 3 mois, 6 derniers decks du top, bouton « Voir dans Méta » (filtre l'archétype sur 3 mois).
- **Scan des cartes** (demande du 07/12/2026, bouton « Scanner des cartes » dans Collection, fenêtre `#scan` créée à la demande) : la caméra arrière (`getUserMedia`) filme, le cadre doré est découpé (`scanBox`/`scanCrop` : agrandi, gris, inversé si texte clair) et lu toutes les ~0,5 s par Tesseract.js (ligne unique, caractères A-Z 0-9 -) ; `scanParse` cherche `PRÉFIXE-[langue]NNN` en corrigeant O/0, I/1, S/5, B/8, Z/2, et retrouve la carte par préfixe + numéro (`scanIndex`, code -EN préféré quand une version a plusieurs codes régionaux ; plusieurs cartes possibles → choix). Le code régional donne la langue (FR, EN/E, DE/G, IT/I, SP/S, PT/P, JP). Confirmation : rareté, langue, édition, état, quantité, puis ajout (fusion avec une entrée identique) ; liste des ajouts du scan avec « Annuler ». Repli : code tapé à la main, ou photo (`capture`, lecture de toute l'image). Testé le 07/12/2026 avec un faux flux caméra (`canvas.captureStream`) et une photo générée : carte trouvée en 2,5 à 4 s ; **jamais testé avec une vraie caméra ni de vraies cartes** (iPhone, cadres sombres, codes petits : à vérifier).
- **Achats** : cartes manquantes (decks + extensions commencées), triées de la moins chère à la plus chère, sans doublon ; budget ; liste au format « liste de souhaits » Cardmarket (`3x Nom anglais (Extension)`) pour l'Assistant d'achat et « Vendeurs avec le plus de cartes ».

## Sources de données et limites testées (06/12/2026)

- **YGOPRODeck API** (`https://db.ygoprodeck.com/api/v7/`) : `cardinfo.php?misc=yes`, `cardinfo.php?language=fr` (noms/textes FR), `cardsets.php`. CORS OK depuis un navigateur. Respecter la limite de requêtes (quelques appels seulement, pas de boucle).
- **Images** `images.ygoprodeck.com` : s'affichent en `<img>`, mais **pas de CORS** → impossible de les stocker en IndexedDB. En PWA, `sw.js` met en cache les réponses opaques (500 max, car Chrome compte ~7 Mo de quota par réponse opaque). Le code détecte le blocage (`corsBlocked`).
- **Cardmarket** : guide des prix gratuit et quotidien
  - `https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json` (idProduct, avg, low, trend, avg1/7/30, variantes -foil)
  - `https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json` (idProduct, name, idExpansion, idMetacard, dateAdded — **ni code, ni rareté, ni nom d'extension**)
  - **Pas de CORS** → depuis le navigateur, l'utilisateur télécharge les deux fichiers puis les importe (Réglages).
  - Correspondance dans `linkGuide()` :
    - extension par recoupement des noms de cartes (Dice ≥ 0,5). À égalité (Cardmarket a plusieurs expansions identiques pour LOB, MRD… : originale + rééditions), la plus ancienne (plus petit idProduct). Sinon, petite réédition (≥ 8 cartes) entièrement contenue dans une expansion ajoutée à moins de 120 jours de la sortie TCG ;
    - carte par nom anglais normalisé (`nn()` : lettres grecques Ω/β/α en toutes lettres, suffixes « (Skill) » / « (Skill Card) » retirés), puis noms restants de l'extension appariés par ressemblance (bigrammes ≥ 0,6, marqués « ≈ ») ;
    - versions regroupées par rareté (un produit couvre les codes régionaux LOB-EN / LOB-E / LOB-) ; pseudo-raretés YGOPRODeck (« New », « Reprint », « European debut »…, `NOT_RAR`) jamais reliées ;
    - plusieurs produits : rareté déduite par le prix (la plus rare = la plus chère) ; une seule rareté pour plusieurs produits (variantes d'édition ou de couleur) → le moins cher ; plus de produits que de raretés → extrêmes appariés. Tout cela marqué « ≈ ».
  - Le guide ne distingue pas les langues : les prix « dès » EN/FR sont saisis par l'utilisateur.
  - **Mesuré sur les vraies données (guide du 05/12/2026)** : 14 711 cartes, 44 992 versions ; 671/1035 extensions reconnues ; 30 633 versions reliées avec certitude + 12 938 déduites = 97,3 % des versions (81,8 % avant les règles ci-dessus). Contrôle : sur les cartes à version unique, 98 % des prix « certains » sont à moins d'un facteur 2 du prix Cardmarket de YGOPRODeck. Restent non reliés surtout les promos éparpillées sur plusieurs expansions Cardmarket (THANK YOU PACK, Duelist League…). Le prix par version de YGOPRODeck (`set_price`, TCGplayer) n'est pas un repère fiable.
  - Les noms Cardmarket ont parfois des guillemets doublés (`""A"" Cell Breeding Device`) : sans effet, `nn()` retire la ponctuation.
- Le site cardmarket.com est protégé par Cloudflare (case anti-robot) : ne pas tenter de le lire ni de l'automatiser.

**Jamais vérifié sur les vraies données** : le format de liste de souhaits accepté par Cardmarket, le filtre de langue des liens (site protégé, à faire vérifier par l'utilisateur). La correspondance du guide a été mesurée le 06/12/2026 (voir ci-dessus).

## Tester

Pas de suite de tests dans le dépôt. Sur ce PC, ni Node ni Python ne sont installés : on sert le dossier avec un petit `HttpListener` PowerShell (127.0.0.1) et on teste dans le navigateur intégré de Claude, où le service worker ne s'enregistre pas (mode hors ligne à tester sur téléphone). Méthode utilisée auparavant : Playwright (Chromium) en servant le dossier (`python -m http.server`), en simulant les réponses de l'API, des images et de Cardmarket, sur ordinateur (1280 px) et téléphone (390 px), clair et sombre, avec vérification des erreurs de page. Après chaque modification :
- vérifier la syntaxe du JS (extraire le `<script>` et `node --check`, ou à défaut charger la page et lire la console) ;
- données quotidiennes : un dossier `data/` de test se fabrique dans le navigateur avec les fonctions de `core.js` et les fichiers téléchargés (YGOPRODeck, Cardmarket, quelques pages de decks), historique passé simulé ;
- compte et synchronisation sans vrai projet : faux modules `firebase-app.js` / `firebase-auth.js` / `firebase-firestore.js` (même interface ; « base » = un fichier JSON posté au serveur de test, connexion immédiate stockée dans `localStorage`), copie de `index.html` où `FIREBASE` et `FB` pointent vers eux ; deux appareils = deux origines (`127.0.0.1:8765` et `localhost:8765`, stockages séparés). Testé le 06/12/2026 : envoi initial d'une collection existante, temps réel dans les deux sens, file hors ligne qui survit au rechargement (1 lecture à la réouverture), prix saisis, déconnexion, changement de compte ;
- tester au moins Extensions, fiche carte, Collection, Decks, Achats, Réglages, et le mode hors ligne en PWA ;
- incrémenter `VERSION` dans `sw.js` pour que les téléphones reçoivent la mise à jour.

## Style d'interface

Classeur de collectionneur : fond gris clair / encre violette la nuit, or `#d6a92e` pour l'action principale et les cartes possédées, couleurs des cadres (monstre orange, magie vert, piège magenta). Barlow Condensed pour les titres, Barlow pour le texte. Thème clair / sombre / automatique (`data-theme`, `light-dark()`). Cibles tactiles de 44 px, 9 onglets alignés dans l'en-tête au-dessus de 1100 px (resserrés entre 1101 et 1300 px, vérifié sans débordement) ; jusqu'à 1100 px (téléphone, tablette), menu déroulant dans l'en-tête (`#menubtn` montre l'onglet en cours, `setMenu()`, liste de 340 px max alignée à droite, fermeture au choix, en touchant ailleurs ou avec Échap ; nom « Classeur YGO » masqué sous 440 px ; vérifié sur 360 px). Demande de l'utilisateur, 06/12/2026 : il remplace l'ancienne barre d'onglets en bas. Zones sûres iPhone (`env(safe-area-inset-*)`). Zoom au survol (demande du 07/12/2026) : avec une souris (`(hover:hover) and (pointer:fine)`), toute image de carte `img[data-k^="s"]` s'agrandit en `#zoom` (grande image `cards/<id>.jpg`, petite affichée en attendant) après 220 ms, au centre de l'écran sur 86 % de la hauteur (demande du 07/12/2026), désactivé pendant un glisser du terrain d'essai ; option Réglages `settings.zoom`. Textes des cartes en français à l'affichage (demande du 07/12/2026) : `trType` (types de monstre), `trRace` (types et icônes de magie/piège), `rarFr` (raretés, noms façon Fullset : Commune, Secrète Rare…), les données restent en anglais (clés `pk`, filtres). Noms et textes FR des cartes : `nf`/`df` de YGOPRODeck, absents pour ~3 000 cartes sur 14 711 (récentes, Compétences…), qui restent en anglais ; noms d'extensions et d'archétypes en anglais (pas de source libre). L'interface vouvoie l'utilisateur ; quelques textes récents tutoient : à harmoniser en vouvoiement.

## Mise en ligne

En ligne depuis le 06/12/2026 : dépôt public `DrGony/App_gestion_tcg` (branche `main`), site https://drgony.github.io/App_gestion_tcg/ publié par le workflow (Settings > Pages > Source : « GitHub Actions »). Le tout premier commit du dépôt (envoi manuel d'une ancienne version v4) a été fusionné en gardant la version locale. L'adresse est publique, mais la collection reste sur chaque appareil. Ne pas publier ni pousser sans l'accord de l'utilisateur.

## Pistes pour la suite (par ordre de priorité proposé)

1. ~~Mesurer et améliorer la correspondance du guide des prix~~ (fait le 06/12/2026, 97,3 %). Reste : faire vérifier par l'utilisateur la liste de souhaits et le filtre de langue sur cardmarket.com.
2. ~~Mettre sur GitHub et lancer le workflow~~ (fait le 06/12/2026, premier passage réussi). Reste : vérifier les jours suivants que l'historique s'allonge (un point par jour dans `hist/`).
3. Découper `index.html` en modules (sans build, `<script type="module">`), en gardant l'appli utilisable hors ligne.
4. Appli Android avec Capacitor (fetch natif, sans CORS) : stocker toutes les images et télécharger le guide Cardmarket automatiquement. Nécessite Android Studio.
5. ~~Synchronisation PC / téléphone sans export manuel~~ (codée le 06/12/2026, comptes Firebase ; reste à créer le projet Firebase et tester en vrai). Partage en lecture d'une collection entre amis (échanges) ; liste de souhaits ; banlist OCG / Speed Duel.
