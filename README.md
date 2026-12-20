# Ma garde-robe

Appli web gratuite, sans IA et qui marche hors ligne : on prend ses vêtements en photo et elle compose des tenues assorties.

- **Ajout automatique** : tu prends la photo, l'appli devine le type de vêtement (d'après sa forme) et ses couleurs, l'enregistre et propose tout de suite des tenues avec. Un toucher suffit pour corriger le type.
- **Tenues** : selon l'occasion et la météo, avec des règles de style (base neutre, 3 couleurs maximum, un seul motif, styles cohérents, adapté à la météo).
- **Finitions** : chapeaux et casquettes, sacs, bijoux, autres accessoires et sous-vêtements sont ajoutés aux tenues quand ils s'accordent (couleur, occasion ; sous-vêtement chair sous un haut clair). Les bodys comptent comme des hauts.
- **Favoris**, et **sauvegarde / restauration** dans un fichier.

Les données restent sur le téléphone (IndexedDB) : chaque personne a sa propre garde-robe.

## Mise en ligne

Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
Ensuite, ouvre l'adresse sur ton téléphone puis « Ajouter à l'écran d'accueil ».

## IA Claude (facultatif)

Dans l'onglet Garde-robe, section « IA Claude », colle une clé API créée sur console.anthropic.com.
Claude reconnaît alors chaque photo (type, nom, couleurs, style, chaleur) et compose les tenues lui-même.
La clé reste dans le navigateur du téléphone (localStorage) et les appels partent directement du téléphone vers l'API.
C'est payant à l'utilisation : fixe une limite de dépenses dans la Console. Sans clé, ou en cas d'erreur, l'appli revient à ses règles de style.

`vendor/anthropic-sdk.js` est le SDK officiel `@anthropic-ai/sdk` (1.23.0) empaqueté pour le navigateur avec esbuild :
`npx esbuild entry.js --bundle --format=esm --minify --platform=browser`, où `entry.js` contient `export { default as Anthropic } from "@anthropic-ai/sdk";`.
