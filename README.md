# Ma garde-robe

Appli web gratuite, sans IA et qui marche hors ligne : on prend ses vêtements en photo et elle compose des tenues assorties.

- **Ajout** : photo depuis l'appareil photo ou la galerie. L'appli détecte les couleurs, tu choisis le type de vêtement, le motif, le style et la chaleur.
- **Tenues** : selon l'occasion et la météo, avec des règles de style (base neutre, 3 couleurs maximum, un seul motif, styles cohérents, adapté à la météo).
- **Favoris**, et **sauvegarde / restauration** dans un fichier.

Les données restent sur le téléphone (IndexedDB) : chaque personne a sa propre garde-robe.

## Mise en ligne

Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
Ensuite, ouvre l'adresse sur ton téléphone puis « Ajouter à l'écran d'accueil ».
