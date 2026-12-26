# Huit moteurs nommés — état réel

Date : 26 décembre 2026. Page : `/mon-espace/intelligence`, lecture `lireIntelligenceDe()` de la PR #24. Contrat des huit fiches : `assemblage.ts`, tests `tests/unit/intelligence-moteurs.test.ts`. Le score affiché vient de `performance-score.ts`. L’adaptation affichée vient de `proposerAdaptation()`. L’indice de récupération affiché vient de `recovery-index.ts`. La fiche contrat `recuperation.ts` reste une lecture distincte, elle aussi non terminée.

Aucun de ces moteurs n’est terminé (`termine: false`). Le journal reste la source des séances. Les sorties Strava sont écartées du calcul. `LabV1` n’est pas modifié. Aucune montre n’est branchée.

| Id                  | État      | Algorithme réel                                                                                                                                    | Limite                                                                         |
| ------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `intelligence`      | incomplet | Agrège les lectures et reprend une proposition d’adaptation, sans l’appliquer                                                                      | Pas de décision autonome                                                       |
| `performance-score` | incomplet | Pondération documentée : régularité 25 %, progression 20 %, performance 20 %, endurance 15 %, qualité 10 %, tolérance 10 %. Nul sous trois courses | Pas une validation scientifique. Tests et discipline absents de la pondération |
| `recovery-index`    | incomplet | Indice 0–100 sur bilans déclarés, référence personnelle, seulement avec l’accord récupération                                                      | Pas de fréquence cardiaque ni de variabilité. Pas un avis médical              |
| `adaptive-training` | incomplet | Propose reprendre, récupérer ou alléger. `appliquee: false`                                                                                        | Ne modifie ni séance ni semaine                                                |
| `digital-athlete`   | incomplet | Séances dédoublonnées, mètres, profil, dernier test validé                                                                                         | Habitudes, contraintes et préférences absentes                                 |
| `race-predictor`    | incomplet | Riegel, fourchette, confiance, passages à allure constante                                                                                         | Conditions, dénivelé, physiologie absents. Aucun chrono promis                 |
| `risk-monitor`      | incomplet | Signaux prudents, `diagnostic: false`                                                                                                              | Pas de diagnostic. Une absence de signal n’est pas une assurance               |
| `data-hub`          | incomplet | Mètres, secondes, America/Montreal, sources, doublons                                                                                              | Pas de synchronisation montre                                                  |

## Méthode du score

Chaque composante est ramenée entre 0 et 1, puis pondérée. Le résultat est arrondi sur 100. Sous huit courses récentes, la confiance de la fiche contrat suit `performance-score.ts` : moyenne, puis élevée à partir de huit courses. Ce n’est pas une validation scientifique.
