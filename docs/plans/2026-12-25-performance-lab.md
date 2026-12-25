# Plan : Performance Lab

**But :** permettre à chaque athlète de mesurer, comprendre et suivre sa progression, puis de préparer ses courses avec son entraîneur. Chaque nombre dit d'où il vient ; aucune proposition ne s'applique sans décision.

**Architecture :** un module du programme existant, pas une application à part. Règles pures dans `lib/domain`, transactions dans `lib/serveur`, tables décrites (`lib/serveur/depots/decrites.ts`) sur les deux stockages, pages en français et en anglais sous `/mon-espace/lab`.

**Référence :** `docs/performance-lab.md` (audit, correspondance des modèles, méthodes et sources, décisions).

## Contraintes générales

- Branche `feature/performance-lab`, à partir de `feature/challenges-and-recap`. Aucune fusion, aucune mise en production, aucun service payant.
- Trois natures, toujours visibles : **mesurée**, **déclarée**, **estimée**. La nature vient du serveur, d'après la source ; personne ne la choisit.
- Aucune note globale, aucune prédiction donnée comme certaine : une estimation a une fourchette, une méthode et une source.
- Aucun diagnostic. Une valeur hors des bornes connues est refusée ou signalée, jamais interprétée.
- Les données de santé demandent l'accord `performance-lab`, sont chiffrées, et partent au retrait de l'accord. Rien de Strava n'entre dans un partage.
- Un coach ou un professionnel ne lit que les rubriques que la personne a ouvertes, jusqu'à la date choisie.
- Un protocole ne se propose qu'une fois approuvé par un professionnel nommé, à une date, avec la référence de son accord.
- Français et anglais ; 320 à 1 440 px ; clavier ; mouvement réduit ; deux thèmes. Chaque graphique a son tableau.

## Points à surveiller

1. Une sortie sans terrain, sans température ou sans effort noté : la comparaison le dit et ne conclut pas.
2. Deux tests du même protocole, l'un sur piste et l'autre sur tapis : l'écran dit qu'ils ne se comparent pas.
3. Un coach dont le suivi se termine pendant qu'il lit : la page suivante n'existe plus pour lui.
4. Une allure acceptée, puis regrettée : le retour rend exactement les allures d'avant.
5. Une clé de chiffrement perdue ou changée : l'application refuse de démarrer ou lit avec l'ancienne clé, elle n'affiche jamais une valeur fausse.

## Phase 1 : audit et architecture

- [x] Références publiques lues ; sources scientifiques des méthodes relues (`docs/performance-lab.md`).
- [x] Audit : ce qui existe, ce qui manque, ce qui change.
- [x] Branche dédiée, plan, feuille de route.

## Phase 2 : profil, mesures, comparaisons, rapports

- [x] `lib/serveur/coffre.ts` : `chiffrer(texte, contexte)`, `dechiffrer(jeton, contexte)`, AES-256-GCM, clé `RUNAX_CLE_DONNEES`, ancienne clé lisible pendant un changement ; contrôle au démarrage. Essais : aller-retour, contexte différent refusé, jeton altéré refusé, ancienne clé lue, clé absente refusée en production.
- [x] Accord `performance-lab` : texte dans les deux langues, retrait qui efface.
- [x] Migration `0026_performance_lab.sql` : `mesures`, `conditions_sorties`, `comparaisons`, `rapports`.
- [x] `lib/domain/mesures.ts` : indicateurs, unités, bornes, `natureDeMesure(indicateur, source)`, lecture d'une saisie, ancienneté.
- [x] `lib/domain/comparateur.ts` : `comparerSorties(a, b)` → niveau, raisons, écarts ; `sortiesComparables(cible, journal)`.
- [x] `lib/domain/qualite-donnees.ts` : `examinerJournal(sorties, mesures, aujourdhui)`.
- [x] `lib/domain/blocs.ts` : `comparerBlocs(sorties, debutA, debutB, semaines)`.
- [x] `lib/domain/estimations.ts` : temps estimé avec fourchette ; au marathon, l'avertissement publié.
- [x] `lib/domain/rapports.ts` et `lib/serveur/lab.ts` : profil, mesures (ajout, correction qui garde l'ancienne valeur, retrait), comparaisons gardées, rapports figés, CSV.
- [x] Pages : `/performance-lab` (publique, avec les méthodes), `/mon-espace/lab`, `…/mesures`, `…/comparer`, `…/blocs`, `…/rapports`, `…/rapports/[id]` ; conditions d'une sortie sur sa page.

## Phase 3 : entraîneurs, protocoles, allures

- [ ] Migration `0027_tests_et_acces.sql` : `protocoles`, `tests_sportifs`, `acces_lab`, `revues`, `references_allure`.
- [ ] Protocoles : brouillons prêts à relire, versions, approbation par l'équipe avec le nom, la qualité, la date et la référence ; aucune approbation inventée.
- [ ] Tests : préparation, conditions, résultats, valeurs calculées en « estimée » ; `comparabilite(testA, testB)` avec ses raisons.
- [ ] Accès : rubriques, but, date de fin, dernière lecture, retrait immédiat.
- [ ] Allures : référence en vigueur, proposition expliquée, niveau de risque, versions, retour ; séances futures d'un plan suivies de la même façon.
- [ ] Coach : tableau des athlètes qui lui ont ouvert l'accès, données à examiner, revue d'un test, d'une comparaison ou d'une proposition, blocs, rapport commenté.

## Phase 4 : Race Lab et réseau

- [ ] Migration `0028_race_lab.sql` : `courses`, `strategies_course`, `ravitaillements`.
- [ ] Calendrier, objectif, profil de dénivelé tiré d'un fichier sur l'appareil (aucune position envoyée).
- [ ] Scénarios : régulier, seconde moitié plus rapide, effort constant selon la pente ; versions ; somme exacte des kilomètres.
- [ ] Ravitaillement : essais, apports par heure, taux de sudation, tolérance.
- [ ] Après la course : objectif, exécution et résultat, kilomètre par kilomètre.
- [ ] Professionnel : espace des personnes qui lui ont ouvert un accès ; architecture du réseau décrite.

## Phase 5 : qualité et livraison

- [ ] Erreurs volontaires, deux stockages, parcours complets, accessibilité, téléphone, sécurité, migration et retour, démonstration, textes juridiques, critères démontrés un par un.
