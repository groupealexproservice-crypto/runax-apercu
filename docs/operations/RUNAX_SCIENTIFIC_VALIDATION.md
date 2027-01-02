# RUNAX — Validation scientifique

Relevé : 2 janvier 2027. Base : `40e88079bf2db1178805debbca239fbb92a28c53`.

**Aucun moteur n’est déclaré scientifiquement validé.** Les tests logiciels prouvent que le code calcule la formule écrite. Ils ne prouvent pas que la formule dit vrai d’un athlète (`docs/feature-inventory.md`, `docs/science/validation-scientifique-moteurs.md`).

## Huit moteurs

| Moteur            | Fichier                                 | État  | Preuve logicielle                   | Manque scientifique                           |
| ----------------- | --------------------------------------- | ----- | ----------------------------------- | --------------------------------------------- |
| Intelligence      | `lib/intelligence/moteur.ts`            | Testé | instantané déterministe             | Dépend des sept autres                        |
| Digital Athlete   | `lib/intelligence/athlete-numerique.ts` | Testé | habitudes sans donnée inventée      | Comparaison à des athlètes réels, avec accord |
| Race Predictor    | `lib/intelligence/prediction-course.ts` | Testé | Riegel et abstentions               | Comparaison à des résultats réels             |
| Performance Score | `lib/intelligence/performance-score.ts` | Testé | score borné, pas de renormalisation | Poids choisis par une personne qualifiée      |
| Recovery Index    | `lib/intelligence/recovery-index.ts`    | Testé | accord exigé, abstention            | Relecture santé ; deux lectures               |
| Risk Monitor      | `lib/intelligence/risque.ts`            | Testé | `diagnostic: false`                 | Relecture santé                               |
| Adaptive Training | `lib/intelligence/adaptatif.ts`         | Testé | `appliquee` reste faux              | Décision du coach dans la boucle              |
| Data Hub          | `lib/intelligence/hub.ts`               | Testé | unités, sources, doublons           | Montres réelles                               |

Versions citées dans `docs/science/matrice-validation-8-moteurs.md` (relecture du 27 décembre 2026) : Intelligence 7, Performance Score 5, Recovery Index 6, Adaptive Training 4, Digital Athlete 6, Race Predictor 6, Risk Monitor 3, Data Hub 5. Les versions actuelles du candidat sont **à vérifier** dans `lib/intelligence/version.ts` avant toute communication externe.

## Écart d’indice de récupération 45 vs 67 (PR #43)

Source : `docs/operations/etat-phase2-audit-8-moteurs.md`, PR [#43](https://github.com/groupealexproservice-crypto/runax-apercu/pull/43), SHA `a2958a1ed686583e6bab317457927dd79974b190`.

45 et 67 ne mesurent pas le même indicateur. Aucune source canonique unique n’est choisie. 67 n’est pas retenu parce qu’il serait plus favorable.

|                         | Indice composite du dernier bilan        | Indice de fatigue déclarée                  |
| ----------------------- | ---------------------------------------- | ------------------------------------------- |
| Fichier                 | `lib/intelligence/recovery-index.ts`     | `lib/intelligence/recuperation.ts`          |
| Jeu identique documenté | 45                                       | 67                                          |
| Appellation contrat     | titre de page « Indice de récupération » | `appellation: 'Indice de fatigue déclarée'` |

Sans accord, les deux lectures rendent `null`. L’adaptation ne lit ni 45 ni 67 ; elle lit la fatigue brute. Sur le jeu identique, l’adaptation reste `aucune`.

Les deux fichiers existent encore sur le candidat `40e88079`. Le départage scientifique n’est pas fait.

## Tâche

| Champ                 | Valeur                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| Identifiant           | P4-SCI-01                                                                             |
| Priorité              | P1                                                                                    |
| Responsable           | GROK-19 non lancé ; relecture externe requise                                         |
| Description           | Documenter l’état scientifique sans déclarer de validation                            |
| État                  | Testé                                                                                 |
| Dépendances           | Personne qualifiée sciences du sport ; personne qualifiée santé                       |
| Branche               | `feature/claude-runax-candidat-2027`                                                  |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                            |
| Résultat des tests    | CI 4/4 du candidat ; cela ne vaut pas validation scientifique                         |
| Preuve de livraison   | ce fichier ; PR #43 ; `docs/science/dossier-validation-externe.md`                    |
| Critère de validation | Rapport signé d’une personne qualifiée, distinct des tests logiciels                  |
| Prochaine action      | Mandater la relecture ; départager 45 et 67 sans choisir le chiffre le plus favorable |
