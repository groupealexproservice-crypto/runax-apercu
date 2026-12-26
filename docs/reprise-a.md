# Reprise A — Performance Lab (équipe Grok Bot Super)

STATUT=PRET

Inventaire de phase 0 : `docs/feature-inventory.md`. Lectures P1 : `lireMoteursLab()` (méthodes, prédiction, signaux, athlète numérique, hub). `LabV1` inchangé.

Branche : `feature/grok-super-lab-a`  
Base : `b25d52c5cd7bbeb0569ca0716711b0bd4d48b32c` (`feature/challenges-and-recap`)  
Date : 26 décembre 2026

Le périmètre A indépendant est vérifié. L’intégration avec l’équipe B n’est pas faite : `feature/grok-pro-experience-b` est absente. La page `app/mon-espace/performance` lit `lireLab()` et `lireMoteursLab()` depuis `d5ea6a0`.

La PR #20 a été fusionnée par le propriétaire dans `feature/challenges-and-recap` (`c914517`), pas dans `main`. La PR #21 a ensuite été fusionnée dans la même branche (`e89caba`), avec la tête `d5ea6a0`. Le commit coach `878a49f` n’est pas dans cette fusion : il est dans la PR #22, avec la suite de ce lot.

## Ce qui existait déjà

Le journal (`lib/serveur/journal.ts`, table `sorties`) est la seule source des séances. Le dédoublonnage (`lib/domain/doublons.ts`, `lib/domain/comptage.ts`) compte une sortie une fois. La page Performance actuelle montre la charge (`lib/domain/performance.ts`, `fenetres.ts`, `charge.ts`), pas le Lab.

Claude a livré l’audit (`claude/runax-audit-dev-8k40nr`, `e1f8cf9`) puis 18 commits challenges/récap jusqu’à BASE. La branche `feature/performance-lab` n’existait pas. Aucun `lireLab`, aucune table Lab.

Le brouillon 0019 resté sur une autre machine n’a pas été rejoué. La migration 0019 du dépôt reste celle déjà appliquée. Dernière migration avant ce travail : `0025`. Suivante réservée : `0026_performance_lab.sql`.

Travail parallèle non fusionné, laissé intact : `claude/magical-mendel-65tgqs`, `claude/benex-direction-technique`, branches Codex et Cursor.

## Contrat v1

`lib/performance-lab/lecture.ts` exporte `lireLab(): Promise<LabV1>`. Session lue côté serveur (`usagerCourant`, cookie `runax-session`). Accès refusé : aucune donnée.

`lireLabDe(usagerId)` sert aux tests de stockage et aux deux adaptateurs.

Semaine : lundi → aujourd’hui (Montréal), fin incluse. Période précédente arrêtée au même jour. Séances de course dédoublonnées, date décroissante puis id croissant. `null` = inconnu.

Cas de recette au 25/12/2026 : 10 000 m en 2 400 s prévus en 2 460 s, 5 000 m en 1 200 s, même 10 km reçu deux fois, 12 000 m la période d’avant. Attendu : 15 km, 4:00/km, premier effort 60 s plus court, +25 %.

## Données (0026)

Tables décrites, cascade à la suppression du compte, export `performanceLab` :

- `lab_profils` — profil évolutif versionné
- `lab_mesures` — mesures horodatées, provenance, correction, suppression logique
- `lab_prevus` — durée prévue, distincte du réalisé
- `lab_courses` — Race Lab (objectif, résultat, passages estimés)
- `lab_tests` — protocole, contexte, validation humaine
- `lab_selection` — sorties partagées avec le coach
- `lab_avis` — brouillon / publié

Parité JSON / PostgreSQL : registre `TABLES_DECRITES`.

## Services (hors pages)

`lib/serveur/performance-lab.ts` : lecture, profil, mesures, prévus, course, tests, sélection, avis coach.

Coach : affectation active et rôle coach. Autre compte, fin du lien, révocation du rôle : refus dès la lecture suivante. Double publication du même avis : idempotente. L’athlète ne voit que l’avis publié. Un plan ne s’applique qu’après `acceptee` (`planApplicable`). Les propositions d’allure existantes (`deciderAllure`) restent la voie de modification du plan.

## Analyse

Prévu / réalisé seulement si un seul prévu et une seule course ce jour-là, distance compatible. Durée d’effort = `dureeS` du journal. Temps écoulé inconnu sans départ. Séances compatibles : sport, terrain, type, distance ±2 %.

Dimanche et lundi restent distincts. Une semaine incomplète lundi–vendredi n’inclut pas le dimanche précédent dans la période d’avant, arrêtée au même jour. Unités km/mi : 15 000 m = 15 km ≈ 9,320568 mi.

Race Lab : 10 000 m, 21 097,5 m, 42 195 m. Passages à allure constante = estimation. Résultat saisi = mesure.

Aucun diagnostic, aucun score.

## Connecteurs

Matrice : `lib/performance-lab/connecteurs-matrice.ts`. Garmin, COROS, Polar, Suunto, Fitbit : `non_connecte`. HealthKit et Health Connect : `non_prevu`. Strava : restrictions du dépôt. Aucun fournisseur simulé comme connecté. Priorité proposée : Garmin Activity API, à confirmer selon les accès.

## Vérifications ajoutées

- `lireLab()` exercé avec cookie, empreinte et `usagerCourant` ; refus sans cookie, jeton inconnu, session expirée, politique ancienne.
- Réimport du même fichier : volume et séances inchangés.
- Suppression d’une sortie : totaux recalculés.
- Démonstration chargée sur un stockage JSON vide dédié hors dépôt, puis refusée dès qu’un compte existe. Aucune base réelle.

## Interfaces pour l’intégration (équipe B / réunion finale)

- `lireLab()` / `LabV1`
- `selectionPourCoach`, `proposerAvisLab`, `publierAvisLab`
- `enregistrerCourseLab`, `enregistrerTestLab`, `enregistrerPrevuLab`
- Ne pas modifier `LabV1` sans accord des deux équipes
- Brancher `VueLab` seulement à l’intégration

## Limites

- Thème et styles non modifiés. L’équipe B est absente : `/mon-espace/performance` lit le Lab, et le suivi coach montre les séances que l’athlète a partagées.
- `lireLab()` est appelé par `/mon-espace/performance` et par le tableau de bord `/mon-espace`
- Le tableau de bord montre l’objectif, les disponibilités, l’historique, la prochaine séance, le volume du mois, la progression et les records lus dans le journal
- L’aide au plan préremplit la durée de départ avec le journal ; le plan reste un exemple
- Le pilotage dit si le paiement est coupé et quels connecteurs restent `non_connecte`
- `/mon-espace/intelligence` lit les moteurs et le coach déterministe de la PR nº 24
- Pas de montre réelle
- Pas de fusion dans `main`
- Les huit moteurs de la section 10 ont des lectures sur `/mon-espace/intelligence` et une interface dans `lib/intelligence/`. Aucun n’est déclaré terminé.
- Deux dossiers de valorisation restent distincts : `docs/valuation/` (213 750 $ CA, PR nº 24) et `docs/valuation/equipe-a-ded0c00/` (125 000 $ CA, équipe A). Ces montants ne s’additionnent pas. On ne retient pas le plus élevé. Les revenus vérifiés sont 0 $. La cible de 500 000 $ CA n’est pas une valeur acquise.

## Mise en ligne

Rien de cette branche n’est publié. `gh-pages` sert encore l’aperçu RUNAX du 12 décembre 2026, qui n’est pas cette plateforme : il n’a pas été écrasé. `runax.ca` sert encore la boutique Shopify. Le DNS n’a pas été touché. Shopify ne peut pas exécuter ce serveur Next.js. Le produit de coaching à 35 $ est en brouillon : le checkout est préparé et reste fermé. La marche à suivre est dans `docs/mise-en-ligne-runax-ca.md`. Aucune dépense.

## Reprise intégration

Si la branche B n’est pas prête : « Reprends la section Réunion finale avec les deux SHA livrés ».
