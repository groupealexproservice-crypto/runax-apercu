# UX-E07-TABLET — recette tablette ciblée

Parent immuable : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Branche exclusivement de recette,
sans modification du runtime, de la direction artistique, des CSS, des dépendances ni du harnais global.

## Garanties existantes et écart

- Le harnais dans `playwright.config.ts` dispose des projets Desktop Chrome (1280 × 720) et Pixel 7
  (profil mobile). Les pages publiques et traduites, les parcours membres et la majorité des contrôles
  axe/géométrie sont exécutés dans les deux projets : `parcours.spec.ts`, `langues.spec.ts`,
  `parcours-espaces.spec.ts` et les suites fonctionnelles associées. Les mesures de lecture sont également
  répétées à 320 px pour les petites largeurs via `controles.ts`.
- `entete.spec.ts` vérifie spécifiquement la géométrie de l'en-tête bilingue, anonyme et connecté,
  à de nombreuses largeurs, notamment 760, 761, 900 et 1024 px. Ce n'est pas un parcours complet sur tablette.
- `clavier.spec.ts` parcourt au clavier des pages publiques et privées à plusieurs hauteurs
  (560, 667, 839 px), à la largeur du projet. Cette méthode ne garantit pas la transition tablette
  entre la barre fixe basse et la navigation latérale (point de rupture 861 px dans `produit.css`).
- Les contrôles existants ne constituent donc pas une recette complète des deux orientations retenues.

## Matrice ajoutée

`tests/e2e/ux-e07-tablet-audit.spec.ts` réutilise les deux partitions du harnais sans changer leur
configuration : le projet nommé `mobile` réalise **768 × 1024** (portrait), `chromium` réalise
**1024 × 768** (paysage). Les deux créent explicitement un contexte Chromium tactile tablette
avec ces dimensions CSS, DPR=1. Chaque partition teste FR et EN sur le serveur bilingue de test.
Quatre scénarios indépendants par stockage, aucun compte ni navigateur de production.

Parcours et critères :

1. Accueil (langue HTML et H1), refus des témoins, accès clavier au lien d'évitement,
   activation et fermeture Échap du menu lorsqu'il existe, retour du focus.
2. Navigation de l'en-tête vers Espaces et Apprendre (adresses dans la langue active),
   puis Outils et calculateur d'allure. Saisie fictive 25:00 sur 5 km, résultat exact 5:00/km et tableau.
3. Redirection d'un anonyme depuis Mon espace, formulaire d'inscription bilingue,
   compte fictif unique et accès à Mon espace. Aucun courriel réel, confirmation ni authentification
   externe nécessaire.
4. Navigation au clavier vers l'onglet Performance (état courant), navigation existante vers Intelligence.
   Aucun entraînement, donnée biométrique ou contenu personnel injecté.
5. Sur huit états représentatifs : largeur et hauteur CSS réelles, absence de défilement horizontal
   global (tolérance d'un px de mesure), réutilisation des vérifications existantes de texte coupé,
   chevauchement, espacement, contrôle axe WCAG 2.2 AA, contrastes sombre/clair et mouvement réduit.
   Les tableaux à défilement interne sont distingués du débordement de page par le harnais commun.

Le DOM et les erreurs Playwright fournissent le chemin, l'orientation/projet et les détails des critères
défaillants. Pas de capture de données personnelles. Une défaillance confirmée doit être reproductible
au même SHA et isolée dans une mission distincte ; aucun assouplissement de critère ni correction de
CSS dans ce lot. Ce contrôle ne prétend pas qualifier iPadOS/Safari natif, tous DPR, toutes routes,
tous états de compte, écrans intermédiaires, zoom, matériel physique ou toutes combinaisons d'orientation.

## Exécution

`npx playwright test tests/e2e/ux-e07-tablet-audit.spec.ts` après la compilation standard, avec les
serveurs et bases jetables habituels. Les quatre scénarios doivent être exécutés sur JSON et PostgreSQL
par le diagnostic CI existant. L'absence de Chromium local n'est pas une preuve de réussite ;
seules les exécutions réelles sur le SHA publié permettent de conclure.
