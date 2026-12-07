CLASSEUR YU-GI-OH! — APPLICATION À INSTALLER SUR TÉLÉPHONE ET PC

Contenu du dossier
  index.html            la page de l'application
  css/app.css           son apparence
  js/                   son code, en 7 fichiers par thème (base, vues, scan, decks, données, compte, démarrage)
  core.js               règles partagées (prix Cardmarket, historique, decks du top)
  manifest.webmanifest  nom, icônes, mode plein écran
  sw.js                 fonctionnement hors ligne
  icons/                icônes de l'écran d'accueil
  tools/daily.mjs       tâche quotidienne (prix, historique, decks du top)
  .github/workflows/    lancement automatique de cette tâche chaque matin

Mettre l'application en ligne (gratuit, une seule fois) avec GitHub
  1. Créez un compte sur github.com puis un dépôt PUBLIC, par exemple « classeur-ygo ».
  2. Envoyez-y tout le contenu de ce dossier (branche main), y compris les dossiers
     .github et tools.
  3. Dans le dépôt : Settings > Pages > Source : choisissez « GitHub Actions ».
  4. Onglet Actions > « Mise à jour quotidienne » > Run workflow, pour un premier passage
     tout de suite (3 à 5 minutes : il récupère aussi un an de decks du top).
  5. L'adresse s'affiche dans Settings > Pages : https://VOTRE-NOM.github.io/classeur-ygo/

Ce que fait la tâche quotidienne (chaque matin, vers 6 h 30, heure de Paris)
  - télécharge le guide des prix Cardmarket et le relie à chaque version (code + rareté) ;
  - ajoute le prix du jour à l'historique (un point par jour pendant 3 mois, puis un par
    semaine) : c'est ce qui dessine les courbes. L'historique commence au premier passage,
    Cardmarket n'en fournit pas d'ancien ;
  - récupère les nouveaux decks du top des tournois sur YGOPRODeck (onglet Méta) ;
  - publie le tout avec l'application. Les données sont gardées sur la branche « donnees »
    du dépôt (un seul commit, remplacé chaque jour).
  L'appli récupère ces données toute seule à l'ouverture (Réglages > Mise à jour automatique).
  GitHub suspend les tâches planifiées d'un dépôt public resté 60 jours sans activité :
  si c'est le cas, un bouton « Enable workflow » apparaît dans l'onglet Actions.

Installer sur le téléphone
  Android (Chrome) : ouvrez l'adresse, puis Réglages > « Installer l'application »,
                     ou menu ⋮ > « Installer l'application ».
  iPhone (Safari)  : ouvrez l'adresse, touchez Partager puis « Sur l'écran d'accueil ».

Compte (collection sur tous vos appareils, et pour vos amis)
  Réglages > Compte > « Se connecter avec Google » : la collection, les decks et les prix
  saisis sont enregistrés sur le compte et restent à jour tout seuls sur l'ordinateur et le
  téléphone (même après un passage hors ligne). Chaque ami se connecte avec son propre compte
  Google et ne voit que sa collection. Les cartes déjà présentes sur l'appareil sont ajoutées
  au compte à la première connexion.
  Mise en place (une seule fois, gratuit) : un projet Firebase (console.firebase.google.com)
  avec la connexion Google, une base Firestore et les règles du fichier firestore.rules ;
  sa configuration web se colle dans js/compte.js (const FIREBASE=…), et l'adresse du site
  s'ajoute dans Authentication > Settings > Authorized domains.

À savoir
  - Sans compte, chaque appareil garde sa propre collection : utilisez Exporter / Importer
    (Réglages) pour passer la collection du PC au téléphone.
  - Hors ligne : l'appli, la base de cartes, votre collection, les derniers prix et les
    500 dernières images vues restent disponibles.
  - Ouverte comme simple fichier (double-clic sur index.html), l'appli marche aussi, mais
    sans mise à jour automatique : importez alors le guide des prix Cardmarket à la main
    (Réglages > Prix Cardmarket).
  - Pour mettre à jour l'appli : remplacez les fichiers dans le dépôt ; elle est republiée
    automatiquement avec les données existantes.
