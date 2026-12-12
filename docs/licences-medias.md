# Registre des licences médias

Version publique : `/fr/legal/licences`. Chaque média de tiers est ajouté ici **avant** son intégration.

| Média                    | Type   | Source           | Auteur        | Licence     | Usage commercial | Ajouté le  | Lien                          | Utilisé sur      |
| ------------------------ | ------ | ---------------- | ------------- | ----------- | ---------------- | ---------- | ----------------------------- | ---------------- |
| Barlow, Barlow Condensed | Police | Fontsource (npm) | Jeremy Tribby | SIL OFL 1.1 | Oui              | 2026-12-12 | https://github.com/jpt/barlow | Toutes les pages |

Aucune vidéo ni photographie de tiers à ce jour. L'accueil utilise une composition graphique dessinée en SVG dans le code (aucun média tiers) en attendant la vidéo (voir `docs/a-confirmer.md`, point 18). Règles : Mixkit, Pexels ou Coverr seulement, licence commerciale, de préférence sans visage identifiable, jamais de vidéo YouTube de tiers.

## Fichiers d'exemple des outils

`plateforme/public/exemples/exemple-sortie.gpx`, `.tcx` et `.fit` sont des traces synthétiques produites par `plateforme/scripts/generer-exemples.mjs` (une boucle calculée autour d'un point fictif de Montréal). Elles ne viennent d'aucune personne ni d'aucun appareil, portent la mention « EXEMPLE RUNAX » et s'affichent avec l'étiquette « Exemple ».

## Vidéo de démonstration du lecteur

`plateforme/public/videos/demo-lecteur/` (vidéo WebM et MP4 de 30 secondes, affiche, sous-titres `fr.vtt`) est une composition graphique produite par `plateforme/scripts/generer-video-demo.sh` avec ffmpeg et la police Barlow Condensed (SIL OFL 1.1). Aucune personne, aucun son, aucun média de tiers. Elle sert seulement à essayer le lecteur, porte l'étiquette « Exemple » et le texte « Exemple, aucune leçon de course ». Elle n'est jamais présentée comme un cours donné par Alexandre Ben Amor.

Toutes les autres leçons affichent « Vidéo RUNAX à produire » avec leur texte complet.

## Images de partage (`plateforme/public/og/`)

Composées par `plateforme/scripts/generer-images-og.sh` à partir du logo officiel RUNAX, des polices Barlow et Barlow Condensed (SIL Open Font License 1.1) et de la palette de la charte. Aucune photo ni image tierce. `public/logo/runax-logo-512.png` est une simple conversion du logo officiel en image matricielle, pour les données structurées.
