# Photos de l'application

Chaque domaine a sa propre photo : aucune n'est réutilisée sur un autre écran. Les seules exceptions sont
les quatre bannières des onglets (Accueil, Entraînement, Communauté, Vous), qui restent à part. Les photos
sont décrites dans `web/js/ui.mjs` (`VISUELS`). Les fichiers sont dans `web/img/visuels/` en grand format,
1200 px au plus. Les vignettes de 160 × 160 px sont dans `web/img/visuels/vignettes/`.

Aucune photo ne représente des membres, des sorties réelles ou des résultats. L'écran le rappelle toujours :

- visuels du site RUNAX : « Visuel d'ambiance RUNAX, ne représente pas des membres ». La mention
  « · rendu IA » s'ajoute quand le site RUNAX présente lui-même l'image comme un rendu IA ;
- photos Pexels : « Photo Pexels, ne représente pas des membres ».

## Visuels du site RUNAX

Ils viennent des paquets du site RUNAX fournis (`_paquet*`), dans `assets/img/`.

| Clé | Écran | Fichier d'origine | Rendu IA |
|---|---|---|---|
| `bienvenue` | Écran d'accueil (avant connexion) | `boutique/campagne-athletes-1200.webp` | non indiqué |
| `seances` | Séances guidées | `editorial/telephone.webp` | non indiqué |
| `sans-plan` | Entraînement sans plan | `editorial/programmes.webp` | non indiqué |
| `coaching` | Coaching | `editorial/coaching.webp` | oui |
| `club` | Club RUNAX | `editorial/groupe-piste.webp` | oui |
| `communaute` | Accueil, encart Club RUNAX | `editorial/coureurs-sur-piste.webp` | oui |
| `boutique` | Boutique | `boutique/collection-982.webp` | non indiqué |
| `obj-premier5k` | Objectif « Mon premier 5 km » | `editorial/preparation-5-km.webp` | non indiqué |
| `obj-10k` | Objectif « 10 km » | `editorial/preparation-10-km.webp` | non indiqué |
| `obj-trail` | Objectif « Trail » | `editorial/runax-foret-3840.webp` | oui |

## Photos Pexels

Elles sont publiées sous la [licence Pexels](https://www.pexels.com/license/). Cette licence permet un usage
gratuit, y compris commercial, sans attribution obligatoire. Elle interdit de vendre la photo telle quelle
et de laisser croire que les personnes photographiées soutiennent RUNAX. C'est pour cette raison que la
mention reste affichée. Les fichiers ont été téléchargés depuis `images.pexels.com`, en 1600 px, puis
convertis en WebP.

| Clé | Écran | Photo |
|---|---|---|
| `objectif-accueil` | Accueil, « Choisis ton objectif » | https://www.pexels.com/photo/selective-focus-photography-of-woman-in-pink-shirt-1199590/ |
| `obj-reprise` | Objectif « Reprendre la course » | https://www.pexels.com/photo/woman-about-to-run-during-golden-hour-347134/ |
| `obj-5k` | Objectif « 5 km » | https://www.pexels.com/photo/people-running-in-street-race-18408962/ |
| `obj-semi` | Objectif « Semi-marathon » | https://www.pexels.com/photo/people-doing-marathon-2770408/ |
| `obj-marathon` | Objectif « Marathon » | https://www.pexels.com/photo/people-running-on-street-2526885/ |
| `obj-piste` | Objectif « Piste » | https://www.pexels.com/photo/people-doing-marathon-618612/ |
| `obj-general` | Objectif « Entraînement général » | https://www.pexels.com/photo/woman-doing-morning-exercise-3989314/ |
| `obj-renfo` | Objectif « Renforcement et mobilité » | https://www.pexels.com/photo/pretty-women-stretching-in-the-athletic-field-4348637/ |
| `obj-recuperation` | Objectif « Récupération progressive » | https://www.pexels.com/photo/athlete-using-roll-to-massage-his-leg-after-training-19070991/ |
| `niveau-debutant` | Niveau « Débutant » | https://www.pexels.com/photo/man-and-woman-in-blue-shirt-running-8447268/ |
| `niveau-intermediaire` | Niveau « Intermédiaire » | https://www.pexels.com/photo/person-jogging-3601094/ |
| `niveau-avance` | Niveau « Avancé » | https://www.pexels.com/photo/runner-at-the-starting-line-12659357/ |
| `recuperation` | Récupération | https://www.pexels.com/photo/a-woman-in-blue-tights-stretching-her-leg-8456127/ |
| `materiel` | Matériel (chaussures) | https://www.pexels.com/photo/a-close-up-shot-of-a-jogger-s-legs-5310739/ |
| `progression` | Progression | https://www.pexels.com/photo/crop-sportswoman-checking-information-on-tracker-4426515/ |
| `cartes` | Cartes et parcours | https://www.pexels.com/photo/a-woman-running-at-a-park-8985622/ |
| `segments` | Segments | https://www.pexels.com/photo/trail-runner-in-green-mountain-landscape-30932860/ |
| `connexions` | Connexions | https://www.pexels.com/photo/young-sportswoman-listening-to-music-in-park-3776837/ |

Critères de choix : photos liées au domaine de l'écran, pas d'athlète célèbre reconnaissable et pas de
marque de sponsor mise en avant. La photo du coach n'est pas utilisée comme décor, pour ne pas présenter
une personne comme un coach RUNAX sans vérification.

## Remplacer une photo

1. Placer le fichier en grand format (`<clé>.webp`, 1200 px au plus) et sa vignette
   (`vignettes/<clé>.webp`, 160 × 160 px).
2. Mettre à jour `alt`, `source` et `ia` dans `VISUELS` (`web/js/ui.mjs`) et compléter ce tableau.
3. Lancer `node scripts/generer-coquille.mjs` pour que l'application hors ligne prenne le nouveau fichier.

Les photos réelles fournies par RUNAX (avec droits et consentement des personnes) restent à privilégier.
Elles pourront remplacer ces visuels un à un, sans autre changement de code.
