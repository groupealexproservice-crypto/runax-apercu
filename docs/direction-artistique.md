# Direction artistique RUNAX

## Intention : « Couloir »

RUNAX se lit comme une piste vue d'en haut. Des couloirs numérotés, des lignes fines, des chiffres très grands, un seul signal orange. Le noir graphite porte tout. La craie écrit. L'orange marque la chose à faire, une seule fois par écran.

Trois idées guident chaque écran :

1. **Le chiffre est le héros.** Allures, temps, distances et numéros de couloir sont composés en Barlow Condensed très grand, chiffres tabulaires, interligne serré. On lit un écran de minuteur à bout de bras, en courant.
2. **Le couloir structure la page.** Les sections sont des couloirs numérotés `01`, `02`, `03`, séparés par une ligne de 1 px. Cette numérotation remplace les icônes décoratives et rend RUNAX reconnaissable sans logo.
3. **Le calme avant l'effort.** Beaucoup d'air, trois idées au plus par vue, mouvement court et précis. Pas de carte à ombre molle, pas de dégradé, pas de pictogramme de banque.

## Palette finale

La palette de départ est conservée. J'ajoute des neutres pour les surfaces, le texte secondaire et les bordures de champs, et une encre orange foncée pour les liens sur fond craie, parce que l'orange vif n'atteint que 2,73:1 sur la craie.

| Jeton | Valeur | Usage | Contraste vérifié |
|---|---|---|---|
| `--graphite` | `#111114` | Fond principal | — |
| `--graphite-2` | `#1A1B1F` | Surfaces | — |
| `--graphite-3` | `#24262B` | Surfaces élevées, champs | — |
| `--ligne` | `#34373E` | Lignes décoratives de couloir | décoratif |
| `--craie` | `#F5F4F1` | Texte principal sur graphite, fond clair | 17,14:1 sur graphite |
| `--craie-2` | `#C9C7C1` | Texte secondaire | 11,15:1 sur graphite |
| `--gris` | `#A3A6AD` | Texte discret, légendes | 7,73:1 sur graphite, 6,21:1 sur graphite-3 |
| `--bord-champ` | `#8E9199` | Bordures de champs et de contrôles | 5,98:1 sur graphite (≥ 3:1 exigé) |
| `--signal` | `#FF6038` | L'accent unique : action principale, état actif | 6,27:1 sur graphite ; texte graphite sur signal 6,27:1 |
| `--encre-signal` | `#B8401F` | Liens et accent sur fond craie | 5,04:1 sur craie |
| `--gris-craie` | `#5E616A` | Texte discret sur fond craie | 5,63:1 sur craie |

Règles : jamais de texte craie sur fond orange (2,73:1) ; un seul élément orange plein par écran ; les états « Exemple » et « À confirmer » utilisent un contour, pas une couleur nouvelle. Les ratios sont vérifiés par un test unitaire (`tests/unit/contraste.test.ts`).

## Typographies

- **Titres et chiffres : Barlow Condensed** 600 et 800, en capitales pour les titres d'affichage, interligne 0,9, approche légèrement resserrée. Chiffres tabulaires.
- **Texte : Barlow** 400, 500 et 600. Même famille, dessin plus ouvert, excellente lisibilité en petit corps. Une seule famille au total : moins d'octets, plus de cohérence.
- Les deux sont sous licence SIL Open Font License, auto-hébergées en WOFF2 (sous-ensemble latin, accents français compris), `font-display: swap`, deux fichiers préchargés.
- Échelle fluide (`clamp`) : affichage 3,5 rem à 9 rem, titres 2 rem à 4,5 rem, texte 1 rem à 1,125 rem.

## Grille

- Mobile d'abord, conçue à 360 px : 4 colonnes, marges de 20 px.
- Tablette (768 px) : 8 colonnes. Bureau (1024 px et plus) : 12 colonnes, largeur de lecture limitée à 68 caractères.
- Espacements sur une base de 4 px : 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Rayons très faibles (2 px, 4 px) : RUNAX est tracé, pas arrondi. Les boutons sont des rectangles.
- Cibles tactiles de 44 px minimum.

## Mouvement

- Durées : 120 ms (micro-interactions), 240 ms (apparitions), 400 ms (transitions de page).
- Courbe : `cubic-bezier(0.2, 0, 0, 1)`, départ franc et arrivée douce, comme une foulée.
- Seulement `transform` et `opacity`, pour rester à 60 images par seconde.
- Tout mouvement s'arrête avec `prefers-reduced-motion: reduce`, y compris la vidéo du héros, qui affiche alors son image fixe.

## Iconographie et images

- Pas de banque d'icônes. Quelques pictogrammes maison au trait de 1,5 px (lecture, pause, flèche, fermeture), dessinés sur une grille de 24 px.
- Photographie et vidéo cadrées comme un film de sport : mouvement, grain léger, de préférence sans visage identifiable. Source libre de droits uniquement, avec registre des licences.
- Le logo officiel est utilisé tel quel, en blanc, toujours sur fond graphite. Il ne contient qu'une déclinaison blanche : il n'apparaît donc jamais sur fond craie.

## Trois écrans clés

Esquissés en code sur la page interne `/design` :

1. **Accueil** : plein écran, image, signature « BEYOND YOUR LIMITS », une phrase, deux actions, bouton pause.
2. **Minuteur** : chiffres géants, couloir de progression, étape en cours et suivante, contrôles de 64 px.
3. **Abonnement** : une seule offre, prix HT et TTC dits tout de suite, bouton « Bientôt disponible ».
