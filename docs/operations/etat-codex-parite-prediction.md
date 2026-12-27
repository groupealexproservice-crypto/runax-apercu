# Phase II — parité des deux lectures de prédiction Riegel

Branche indépendante `codex/phase2-parite-prediction`, base `1242ef84d58eecf67a06a8c8946e58a1398fd41b`. Aucune modification des branches Grok; aucune troisième formule.

## Correction

`lib/performance-lab/prediction.ts` devient un adaptateur rétrocompatible vers `predireCourseIntelligence` de `lib/intelligence/prediction-course.ts`, méthode `riegel-1981`, version 3. Les mêmes entrées et options produisent le même objet, notamment estimation, bornes, confiance, source et facteurs. L'appelant peut fournir `joursSansSeance` et `source`; si inconnus, une confiance élevée n'est pas inventée. Les seuils existants, l'exposant 1,06 et les marges heuristiques 3/6/8 % ne changent pas. Les fourchettes sont illustratives, ni intervalle statistique calibré ni promesse de résultat. Le dénivelé enregistré n'est pas corrigé par Riegel.

Le choix de l'effort et la lecture directe partagent désormais le même contrôle : provenance Strava exclue, doublon, autre sport déclaré, date civile invalide/future, distance source <1 500 m, allure hors 150–720 s/km, valeurs non finies. Le calcul refuse aussi une cible ou un résultat non représentable et tout temps/bornes arrondis à zéro. Des jours sans séance négatifs, non entiers ou non finis restent inconnus.

## Reproduction et résultats

Jour 25 décembre 2026 ; effort 10 000 m / 2 400 s ; cible 10 000 m.

| Effort / contexte                       | Lab avant | Intelligence avant | Résultat commun après (s)   |
| --------------------------------------- | --------- | ------------------ | --------------------------- |
| 11 décembre, interruption inconnue      | élevée    | moyenne            | 2 400, 2 328–2 472, moyenne |
| 1er septembre, interruption inconnue    | ±3 %      | ±8 %               | 2 400, 2 208–2 592, moyenne |
| 11 décembre, 3 jours sans séance connus | élevée    | élevée             | 2 400, 2 328–2 472, élevée  |
| 11 décembre, 14 jours connus            | élevée    | moyenne            | 2 400, 2 328–2 472, moyenne |

La confiance est une classification descriptive du contexte, jamais une probabilité de réussite. Le test préexistant exigeant confiance élevée conserve son assertion avec un contexte explicite (4 jours sans séance), et une assertion supplémentaire exige moyenne sans ce contexte.

## Preuves locales sur clone isolé, données fictives

- Avant correction : `npm test -- tests/unit/prediction-parite.test.ts` → 6 échecs sur 6.
- Après correction : 59 tests ciblés réussis sur 6 fichiers.
- `npm test` → 2 152 tests réussis, 170 fichiers, 17,52 s.
- `npm run typecheck`, `npm run lint`, `npm run verif` : code 0. Prix 35 CAD HT conforme.
- PostgreSQL et Playwright non exécutés sur ce clone; l'environnement ne dispose pas d'un serveur PostgreSQL ni d'un navigateur Playwright utilisable (voir rapport consentement).
- CI distante non déclenchée par ce lot; aucune PR ou fusion demandée.

## Dépendances d'intégration

Les appels existants du Lab n'acheminent pas la source choisie ni les jours sans séance. Le Lab reste ainsi à confiance moyenne lorsqu'ils sont omis, même si Intelligence peut connaître un contexte permettant confiance élevée. Ne pas fabriquer de contexte ni prendre l'âge du meilleur effort comme interruption réelle.

Une fois les chantiers parallèles de filtrage Strava et fraîcheur livrés, transmettre `choix?.source` et `joursEntre(derniereDateAutorisee, aujourdhui)` (ou null si aucune date) depuis `lib/serveur/performance-lab.ts` vers les options de `predireCourse` dans `lib/performance-lab/moteurs.ts`. Pour `lib/intelligence/assemblage.ts` historique, transmettre `entree.joursSansSeance`; faire suivre la provenance choisie seulement si effectivement connue. Ces fichiers ne sont pas modifiés dans cette branche pour éviter les conflits des agents.

Cas d'acceptation final : mêmes données autorisées/choix/date/cible/contexte → même prédiction réelle Lab/Intelligence, y compris absence de données, reprise, effort ancien, dénivelé et Strava exclu. Rejouer la validation combinée, PostgreSQL et navigateur avant publication produit. Le modèle reste non calibré; ne pas déclarer validation scientifique ou moteur terminé. Aucune mise en production, paiement, dépense ou fusion.
