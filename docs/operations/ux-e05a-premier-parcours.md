# UX-E05A — premier parcours de Mon espace

Mission attribuée dans le registre #46, commentaire 8112029997, réservation 8112063003. Branche indépendante `codex/ux-e05a-premier-parcours` depuis `937bbe30a32aa706906d29ee9a587b0e81dba5be`, arbre du candidat `86457442bdcdbef8af22593f1aa10cd64c1547f0` vérifié. Aucun autre espace, moteur, stockage, permission ou état santé modifié. Données de test fictives exclusivement.

## Décisions d'interface

Une seule carte existante « Séance du jour » ; aucun doublon de « Ajouter une sortie » (ni de lien profil dans le contenu de la page). Les trois booléens proviennent des lectures existantes `tableau.profil`, `sorties.length` et `plans.length` : aucune nouvelle requête, aucune écriture, aucun score ni activité inventés, aucune progression mémorisée dans un nouveau champ.

| Situation réellement enregistrée                       | Indication / action prioritaire                                                                                                                       |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profil absent, même si journal/plan existent           | Premiers pas, états explicites, lien profil existant déplacé et promu. Ajouter/Importer restent accessibles, sans obligation de renseigner le profil. |
| Profil présent, journal vide                           | Premiers pas : Ajouter une sortie est prioritaire ; Importer reste disponible.                                                                        |
| Profil et au moins une sortie enregistrés, plan absent | Mention compacte « Un plan reste facultatif » ; Ajouter conserve sa priorité habituelle et Mes plans offre l'accès aux plans d'exemple.               |
| Les trois enregistrements existent                     | Panneau absent, actions habituelles et accès de correction du profil conservés.                                                                       |

Le nombre de sorties désigne toute sortie enregistrée au journal, non la performance du jour ; aucun critère physiologique n'entre dans l'orientation. Un plan sauvegardé n'est pas un plan validé ni un prérequis. La suppression d'un enregistrement fait revenir l'état approprié. Tous les boutons d'ajout/import/plan/coaching/intelligence/coach existants restent présents et leurs destinations inchangées. Aucun nouveau bouton d'inscription, aucune modification des cartes santé, droits, planification ou de l'espace entraîneur.

Textes FR/EN dans le dictionnaire existant, hiérarchie native `h2/h3`, vrais liens (sans nouvel événement client), style `.pile`, `.small`, `.carte-titre`, `.btn`, `.btn--primary` et `.btn--ghost` existants, aucun CSS global ni mouvement ajouté. Le parcours vise l'orientation et l'accessibilité ; il ne remplace pas une revue visuelle de design premium externe ni ne certifie WCAG.

## Validation

- Unitaires : huit combinaisons des booléens, sans mutation de l'objet reçu. Régression locale complète : **2 196 tests / 177 fichiers réussis** (2 188 à la base + 8), typecheck, lint, format, vérification marque et build 103 pages réussis. Environnement de build isolé, stockage JSON, quatre verrous commerciaux faux, aucune migration hébergée.
- [Nouveau parcours réel](../../tests/e2e/premier-parcours.spec.ts) : A et B, FR/EN × desktop/mobile, inscription réelle, passage clavier au profil, formulaire enregistré, CTA Ajouter/Importer, sortie enregistrée, plan facultatif puis plan d'exemple enregistré, disparition de l'orientation, B toujours séparé (peut enregistrer une sortie avant son profil), aucun titre A rendu à B. Vérification des quatre gabarits 320/390/768/1280 px et helper existant axe, clavier, contrastes, espacement, lecture et reduced motion. Quatre cas découverts par Playwright. Les scénarios seront aussi joués contre PG avec la CI commune.
- Limite locale : aucun binaire Chromium attendu par Playwright (`chromium.executablePath()` absent), `/usr/bin/chromium --version` retourne 127 car `/usr/lib/chromium/chromium` absent. Donc **pas d'exécution navigateur ni de capture visuelle locale attestée**. Validation réelle à faire en PR diagnostique DRAFT isolée, quatre CI standard du dépôt public, sans dépense. Ne pas confondre découverte des quatre scénarios avec succès du navigateur.

### Correction du harnais FR, après la première CI

Sur 6b649516, [JSON job 160965752268](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481009/job/160965752268) : FR bureau/mobile et retries dépassent 180 s ; EN réussit en 14,1 s et 13,6 s. Les quatre snapshots de [l'artefact 17955853342](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481009/artifacts/17955853342) montrent Nouvelle sortie, titre A, distance 5,5 km, durée 30:00, bouton « Enregistrer la sortie ». Les deux traces retry s'arrêtent au clic exact `internal:role=button[name="Enregistrer"s]`, qui ne trouve aucun élément. Le nom accessible réel est également confirmé dans le dictionnaire et les tests comptes existants. La fermeture du contexte après timeout est une conséquence, pas la cause. Le test attend désormais le libellé complet FR et sa visibilité avant clic, sans toucher à EN, aux délais, à l'interface, ni aux contrôles après saisie (journal, plan facultatif, compte B et gabarits). La CI du nouveau SHA devra exécuter la suite réellement jusqu'au bout ; aucune réussite présumée. Uniquement test et document modifiés, réservation #46 8112513833.

## Restrictions

Le candidat Phase II et les PR 45/48/49 demeurent intacts. Aucun changement de workflow, autre branche, automatisation, production, déploiement, paiement ou activation. Aucune fusion de la PR diagnostique. Le registre #46 et les résultats à SHA exact feront foi pour la recette.
