CLASSEUR YU-GI-OH! — APPLICATION À INSTALLER SUR TÉLÉPHONE

Contenu du dossier
  index.html            l'application
  manifest.webmanifest  nom, icônes, mode plein écran
  sw.js                 fonctionnement hors ligne
  icons/                icônes de l'écran d'accueil

Mettre l'application en ligne (gratuit, une seule fois) avec GitHub Pages
  1. Créez un compte sur github.com puis un dépôt public, par exemple « classeur-ygo ».
  2. Dans le dépôt : Add file > Upload files, déposez TOUT le contenu de ce dossier
     (index.html, manifest.webmanifest, sw.js et le dossier icons), puis Commit.
  3. Settings > Pages > Source : « Deploy from a branch », branche main, dossier / (root), Save.
  4. Après une minute, l'adresse s'affiche : https://VOTRE-NOM.github.io/classeur-ygo/

Installer sur le téléphone
  Android (Chrome) : ouvrez l'adresse, puis Réglages > « Installer l'application »,
                     ou menu ⋮ > « Installer l'application ».
  iPhone (Safari)  : ouvrez l'adresse, touchez Partager puis « Sur l'écran d'accueil ».

À savoir
  - Chaque appareil garde sa propre collection : utilisez Exporter / Importer (Réglages)
    pour passer la collection du PC au téléphone.
  - Hors ligne : l'appli, la base de cartes, votre collection et les 500 dernières images
    vues restent disponibles.
  - Prix Cardmarket : Réglages > Prix Cardmarket. Si le téléchargement direct est refusé,
    enregistrez les deux fichiers proposés et importez-les.
  - Pour mettre à jour l'appli : remplacez index.html (et les autres fichiers) dans le dépôt.
