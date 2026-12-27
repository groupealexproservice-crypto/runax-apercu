# Phase II — raccord des services de prédiction

Branche `codex/phase2-raccord-prediction` ; base exacte `9e9c939d204f390badc2f793f10e2923ea42073d` (adaptateur de parité Riegel). Travail indépendant, sans fusion.

## Raccord

- `lib/serveur/performance-lab.ts` calcule les jours depuis la dernière course autorisée selon le filtre `seancesAutorisees` et la date civile exclusive `joursEntre` de `lib/intelligence/dates.ts` : même jour = 0, aucune course = null. Ne pas confondre avec l'âge de l'effort choisi ni avec le compteur inclusif `joursJournal`.
- La provenance du choix (`choix?.source`, test humain validé ou effort du journal) et les jours sans séance sont transmis à `assemblerMoteurs`, puis à la fonction canonique.
- `lib/intelligence/assemblage.ts` historique transmet également les jours sans séance et la source fournie explicitement par son appelant. Aucun changement aux règles de récupération, à la fraîcheur ou aux seuils Riegel.

## Validation réelle locale

Suite partagée sur deux appels réels `lireIntelligenceDe` et `lireMoteursDe`, stockage JSON jetable, jour de référence 25/12/2026. Elle exige une égalité de l'objet de prédiction complet (temps, bornes, confiance, source, facteurs).

- Avant raccord, `npm test -- tests/unit/parite-prediction-services.test.ts` : 6 échecs, 1 succès. La source de test validé était perdue, et les facteurs/confiance de reprise divergeaient.
- Après raccord, tests ciblés services + canonique + moteur Lab + serveur intelligence + convergence + récupération : **36 tests réussis sur 6 fichiers**. Couvre cible/effort absents; test validé seul avec interruption inconnue; dernière course à 0, 9 et 10 jours; effort ancien; journal seul; Strava/marche n'influençant pas la date d'interruption; transmission historique explicite.
- `npm run typecheck` : code 0.
- PostgreSQL : même suite partagée référencée dans `tests/postgres/parite-prediction-services.test.ts`, non exécutée (serveur local indisponible). Navigateur non exécuté.
- Validation indépendante du patch du chantier Science : `git diff 68d275d^ 68d275d | git apply --check` réussie avant et après le raccord. Patch **non appliqué**. Aucun changement au helper de dédoublonnage Science, ni à leurs tests. La compatibilité textuelle ne constitue pas une validation intégrée.

## Suite

Intégrer les lots Codex et Science uniquement après décision explicite; le test anti-interférence des doublons Strava reste un lot indépendant. Rejouer la totalité des tests sur la version candidate, notamment PostgreSQL et navigateur. La parité informatique n'est pas une calibration scientifique des marges et de la confiance, qui restent des heuristiques. Aucune fusion, PR, CI distante, production, activation commerciale ou dépense demandée.
