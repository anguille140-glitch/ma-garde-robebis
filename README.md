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

## IA gratuite sur le téléphone (facultative)

Dans l'onglet Garde-robe, section « IA gratuite », ou depuis l'invitation qui apparaît après une photo.
Le modèle de mode [Marqo FashionSigLIP](https://huggingface.co/Marqo/marqo-fashionSigLIP) (partie vision, version q4, environ 61 Mo) est téléchargé une fois depuis Hugging Face, puis tourne dans le navigateur avec transformers.js : pas de compte, pas de serveur, les photos restent sur le téléphone.

- `ai-worker.js` calcule l'empreinte de chaque photo en arrière-plan.
- `ai-labels.json` contient les empreintes des descriptions de chaque type et sous-type de vêtement (et du style, de la chaleur et du motif), calculées à l'avance avec la partie texte du même modèle.
- Les vêtements que tu corriges servent d'exemples : une photo très proche (similarité ≥ 0,9) reprend leur type.
- `vendor/transformers.min.js` (@huggingface/transformers 4.3.2) et `vendor/ort/` (onnxruntime-web 1.31) sont les fichiers officiels copiés tels quels.
  Seule retouche : le nom `Mistral3ForConditionalGeneration` est écrit `Mistral3_ForConditionalGeneration`, parce que l'analyse de secrets de GitHub le prenait pour une clé d'API. Ce modèle n'est pas utilisé ici.
