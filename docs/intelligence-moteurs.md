# Huit moteurs nommés — état réel

Date : 26 décembre 2026. Page : `/mon-espace/intelligence`, lecture `lireIntelligenceDe()` de la PR #24. Contrat des huit fiches : `assemblage.ts`, tests `tests/unit/intelligence-moteurs.test.ts`. Le score affiché vient de `performance-score.ts`. L’adaptation affichée vient de `proposerAdaptation()`. L’indice de récupération affiché vient de `recovery-index.ts`. La fiche contrat `recuperation.ts` reste une lecture distincte, elle aussi non terminée.

Aucun de ces moteurs n’est terminé (`termine: false`). Le journal reste la source des séances. Les sorties Strava sont écartées du calcul. `LabV1` n’est pas modifié. Aucune montre n’est branchée. Un RPE absent laisse la charge de la fenêtre indisponible. Sans course cible enregistrée, aucune distance de 10 km n’est inventée. Un bilan sans fatigue, sans sommeil et sans qualité de sommeil ne produit pas un indice de 50. Sans journal, le nombre de jours n’est pas ramené à zéro. Une séance sans effort ressenti laisse la monotonie et le rapport de charge indisponibles. L’athlète numérique déclare habitudes, contraintes et préférences absentes. Sans volume sur les 14 jours d’avant, la progression du score reste indisponible. Sans assez de sorties, la comparaison d’allure reste indisponible. Sans séance sur les 14 jours d’avant, la tolérance reste indisponible. Un dénivelé absent n’est pas traité comme un parcours plat. Un test daté après le jour lu n’entre ni dans la prédiction ni dans l’athlète numérique.

| Id                  | État      | Algorithme réel                                                                               | Limite                                                                         |
| ------------------- | --------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `intelligence`      | incomplet | Agrège les lectures et reprend une proposition d’adaptation, sans l’appliquer                 | Pas de décision autonome                                                       |
| `performance-score` | incomplet | Pondération documentée. La page montre les six composantes. Nul sous trois courses            | Pas une validation scientifique. Tests et discipline absents de la pondération |
| `recovery-index`    | incomplet | Indice 0–100 sur bilans déclarés. La page montre les facteurs lus                             | Pas de fréquence cardiaque ni de variabilité. Pas un avis médical              |
| `adaptive-training` | incomplet | Compte les séances Lab prévues, passées, sans sortie le même jour. Propose sans appliquer     | Ne modifie ni séance ni semaine                                                |
| `digital-athlete`   | incomplet | La page montre discipline, objectif et dernier test validé s’ils existent                     | Habitudes, contraintes et préférences absentes                                 |
| `race-predictor`    | incomplet | Préfère un test validé. Un dénivelé enregistré baisse la confiance et n’entre pas dans Riegel | Conditions et physiologie absents. Aucun chrono promis                         |
| `risk-monitor`      | incomplet | Signaux prudents, dont une allure médiane ralentie d’au moins 8 %. `diagnostic: false`        | Pas de diagnostic. Une absence de signal n’est pas une assurance               |
| `data-hub`          | incomplet | La page montre les sources saisie, fichier et autre                                           | Pas de synchronisation montre                                                  |

## Méthode du score

Chaque composante est ramenée entre 0 et 1, puis pondérée. Le résultat est arrondi sur 100. Sous huit courses récentes, la confiance de la fiche contrat suit `performance-score.ts` : moyenne, puis élevée à partir de huit courses. Ce n’est pas une validation scientifique.
