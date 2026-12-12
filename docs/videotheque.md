# Vidéothèque (lot 6)

## Ajouter un cours

1. Créer `plateforme/src/content/cours/fr/<slug>.md`.
2. Remplir l'en-tête : `titre`, `resume` (200 caractères au plus), `discipline` (`toutes`, `piste`, `route`, `trail`), `theme` (`prise-en-main`, `technique`, `steeple-piste`, `route`, `trail`, `renforcement`, `mobilite`, `recuperation`, `prevention`), `niveau` (`tous`, `debutant`, `intermediaire`, `avance`), `ordre`, `publieLe` et la liste des `lecons`.
3. Chaque leçon : `slug`, `titre`, `resume`, `dureeMin`, `video`, `chapitres` (facultatif, `debutS` et `titre`) et `transcription` (un paragraphe par élément).
4. Le corps du fichier est la présentation du cours.

Aucun composant n'est à modifier : le catalogue, la page du cours et les pages de leçons sont générées au build. Le schéma (`plateforme/src/content.config.ts`) refuse un cours mal formé.

## Brancher une vidéo

Une leçon référence sa vidéo sans connaître le fournisseur :

```yaml
video:
  statut: disponible # a-produire, demonstration ou disponible
  fournisseur: local
  id: foulee-posture
  credit: "Vidéo RUNAX"
```

- **Fichiers locaux (V1)** : `public/videos/<id>/video.webm`, `video.mp4`, `fr.vtt` et `affiche.jpg`.
- **Autre fournisseur** : ajouter un objet `FournisseurVideo` dans `plateforme/src/domain/videos/fournisseurs.ts` (méthode `resoudre(id)` qui renvoie sources, pistes de texte et affiche), puis l'inscrire dans la table `fournisseurs`. Les composants ne changent pas. Penser à ajouter le domaine du fournisseur dans `media-src` de la politique de sécurité (`public/_headers`) et dans l'EFVP s'il traite des données hors Québec.

Tant qu'une vidéo n'est pas tournée, `statut: a-produire` affiche l'emplacement « Vidéo RUNAX à produire » et le texte complet de la leçon. Une vidéo de banque ne doit jamais être présentée comme un cours donné par Alexandre Ben Amor ; elle doit être inscrite au registre `docs/licences-medias.md` avant d'être branchée.

## Lecteur

Lecteur natif du navigateur, plus :

- sous-titres WebVTT (bouton « Sous-titres » et touche C) ;
- chapitres cliquables, chapitre en cours signalé ;
- transcription complète sous la vidéo ;
- vitesse de 0,75 à 1,5 fois ;
- clavier : Espace ou K pour lire et mettre en pause, flèches pour reculer ou avancer de 5 secondes ;
- position gardée sur l'appareil (`runax.cours`) toutes les 5 secondes, à la pause et en quittant la page ; reprise proposée au retour avec « Recommencer au début » ;
- leçon terminée à la fin de la vidéo ou passé 90 %, ou par « J'ai lu cette leçon » quand la vidéo est à produire.

## Filtres

Discipline, thème, niveau et durée se combinent avec la recherche (sans accents) et le tri. Un cours « toutes disciplines » ou « tous niveaux » reste visible dans chaque sélection. Les filtres sont recopiés dans l'adresse pour pouvoir partager une sélection.
