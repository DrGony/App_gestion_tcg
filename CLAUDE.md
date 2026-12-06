# Classeur YGO — gestionnaire de collection Yu-Gi-Oh!

Appli web perso (PC + téléphone, installable en PWA) pour gérer une collection Yu-Gi-Oh! TCG : toutes les cartes classées par extension, collection par version (code + rareté), état, mise en vente, prix Cardmarket, decks, achats recommandés. L'utilisateur joue en TCG (cartes physiques, surtout en français).

Langue : l'interface, les commentaires et les messages de commit sont en **français**. Réponds à l'utilisateur en français.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Toute l'appli : HTML, CSS et JS dans un seul fichier (~100 Ko). |
| `sw.js` | Service worker : hors ligne + cache des images. |
| `manifest.webmanifest` | Nom, icônes, mode plein écran. |
| `icons/` | 192, 512, 512 maskable, apple-touch-icon 180. |
| `README.txt` | Marche à suivre pour l'utilisateur (GitHub Pages + installation). |

Il existe aussi une copie PC « Gestionnaire Yu-Gi-Oh.html » (même code sans manifeste ni service worker). **Source de vérité : `index.html`**, qui marche aussi ouvert en `file://` (le service worker ne s'enregistre qu'en http/https). Ne maintiens plus deux copies : si une version PC autonome est nécessaire, génère-la depuis `index.html`.

Pas de build, pas de framework, pas de dépendance npm. Seule ressource externe : Google Fonts (Barlow, Barlow Condensed).

## Organisation du JS (`index.html`)

Un seul `<script>` en fin de page, découpé par commentaires `/* ---------- Section ---------- */` :
IndexedDB · État · Guide des prix Cardmarket · Utilitaires d'affichage · Index de la collection · Base de cartes · Images · Tuile de carte · Vues · Fiche carte · Ajout rapide · Appli installable · Decks · Achats recommandés · Thème · Événements · Démarrage.

- Rendu : chaque onglet est une fonction `viewXxx()` qui renvoie une chaîne HTML ; `render()` remplace `#view`. Navigation par hash : `#extensions`, `#recherche`, `#collection`, `#decks`, `#achats`, `#a-venir`, `#reglages` (`route()`).
- État d'interface dans l'objet `S` (vue, extension ouverte, filtres, deck ouvert…).
- Événements par délégation sur `#view` (`click`, `input` avec anti-rebond puis re-focus, `change`) et sur `#dlg` (fiche carte). Les actions se repèrent par `id` de bouton ou attributs `data-*` (`data-open`, `data-plus`, `data-dadd`…).
- Toute donnée externe passe par `esc()` avant d'entrer dans du HTML. Garde cette règle.
- Fenêtres : `<dialog>` (`#dlg` fiche carte, `#ask` confirmation via `ask()`), notifications via `toast()`.

### Stockage (IndexedDB `classeur-ygo`, version 1)

- Store `col` (keyPath `id`) : entrées de collection.
- Store `img` : blobs d'images (inutilisé en pratique, voir limites).
- Store `kv` : `cards`, `sets`, `meta`, `settings`, `cmguide`, `cmv`, `cml`, `decks`.

Formats compacts :
- Carte : `{id, n (nom EN), nf (nom FR), t, ft (frameType), d, df, a (ATK), f (DEF), l (niveau/rang/lien), r (type), at (attribut), ar (archétype), s: [[set_name, set_code, rareté, prix $]], im: [ids images], p (CM min €), tp (TCGplayer $), dt (1re sortie TCG), bl (banlist TCG)}`.
- Entrée de collection : `{id, cardId, code, rarity, setName, cond (MT…PO), lang, ed (1st|unl|lim), qty, sale, saleQty, salePrice, note, added}`.
- Deck : `{id, name, main: [cardId…], extra: […], side: […], note, updated}`.
- `cmguide` : `{date, map: {"code|rareté": [tendance, bas, moy30, 1=certain|2=déduit, idProduct]}, stats}`.
- `cmv` : prix manuel par version (ancien, toujours lu). `cml` : prix « dès » par langue `{ "code|rareté": {EN, FR} }`.

L'export JSON (Réglages) contient `entries`, `decks`, `cmPrices`, `cmFromByLang`. L'import fusionne par `id`.

## Règles métier (décidées avec l'utilisateur)

- **Version = code d'impression + rareté** (`pk(code, rar)`). Une même carte peut avoir plusieurs raretés sous le même code. La possession se compte par version : posséder la Secret Rare n'allume pas la Common.
- **Vue extension** : les cartes restent dans l'ordre du listing de l'extension. Ne jamais sortir les cartes possédées dans une section à part (demande explicite). Versions possédées = cadre doré + quantité, autres grisées.
- **Prix** : priorité prix saisi à la main > guide Cardmarket relié avec certitude > guide avec rareté déduite (« ≈ ») > prix minimum YGOPRODeck (« dès »). Les liens Cardmarket pointent vers la version exacte : `https://www.cardmarket.com/fr/YuGiOh/Products?idProduct=<id>&language=<1 EN | 2 FR>`.
- **Decks** : Main 40–60, Extra ≤ 15, Side ≤ 15, 3 exemplaires max sur Main + Extra + Side, banlist TCG (`bl` : Forbidden 0, Limited 1, Semi-Limited 2). Fusion/Synchro/Xyz/Lien vont automatiquement en Extra. Import/export `.ydk`.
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
- vérifier la syntaxe du JS (extraire le `<script>` et `node --check`) ;
- tester au moins Extensions, fiche carte, Collection, Decks, Achats, Réglages, et le mode hors ligne en PWA ;
- incrémenter `VERSION` dans `sw.js` pour que les téléphones reçoivent la mise à jour.

## Style d'interface

Classeur de collectionneur : fond gris clair / encre violette la nuit, or `#d6a92e` pour l'action principale et les cartes possédées, couleurs des cadres (monstre orange, magie vert, piège magenta). Barlow Condensed pour les titres, Barlow pour le texte. Thème clair / sombre / automatique (`data-theme`, `light-dark()`). Cibles tactiles de 44 px, barre d'onglets en bas sur mobile (7 onglets, doit tenir sur 360 px), zones sûres iPhone (`env(safe-area-inset-*)`). L'interface vouvoie l'utilisateur ; quelques textes récents tutoient : à harmoniser en vouvoiement.

## Mise en ligne

Hébergement prévu : GitHub Pages (dépôt public, branche `main`, racine). L'adresse est publique, mais les données restent sur chaque appareil. Ne pas publier ni pousser sans l'accord de l'utilisateur.

## Pistes pour la suite (par ordre de priorité proposé)

1. ~~Mesurer et améliorer la correspondance du guide des prix~~ (fait le 06/12/2026, 97,3 %). Reste : faire vérifier par l'utilisateur la liste de souhaits et le filtre de langue sur cardmarket.com.
2. Dépôt git local en place (branche `main`) ; reste GitHub Pages.
3. Découper `index.html` en modules (sans build, `<script type="module">`), en gardant l'appli utilisable hors ligne.
4. Appli Android avec Capacitor (fetch natif, sans CORS) : stocker toutes les images et télécharger le guide Cardmarket automatiquement. Nécessite Android Studio.
5. Synchronisation PC / téléphone sans export manuel ; historique des prix ; liste de souhaits ; banlist OCG / Speed Duel.
