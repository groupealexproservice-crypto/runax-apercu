# Validation scientifique

Date : 26 décembre 2026.

Aucune validation scientifique indépendante n’existe. Les méthodes ci-dessous sont des réimplémentations documentées, testées dans le dépôt, pas des études cliniques.

## Registre

Source : `lib/performance-lab/methodes.ts`, révision indiquée 2026-12-26.

| Id                          | Méthode                           | Limite déjà écrite                     | Validation externe |
| --------------------------- | --------------------------------- | -------------------------------------- | ------------------ |
| `riegel-1981`               | T2 = T1 × (D2 / D1)^1,06          | Ce n’est pas un chrono promis          | aucune             |
| `charge-rpe`                | RPE × minutes                     | Sans RPE, la charge reste inconnue     | aucune             |
| `monotonie-foster`          | moyenne / écart-type sur 7 jours  | Refus si moins de 3 jours ou écart nul | aucune             |
| `acwr-journal`              | charge 7 jours / moyenne 28 jours | Pas un prédicteur fiable de blessure   | aucune             |
| `passages-allure-constante` | allure constante                  | Ignore relief, vent et variations      | aucune             |

## Lectures dérivées

- Prédiction : `lib/performance-lab/prediction.ts`. Fourchette 3 % si le rapport des distances est entre 0,5 et 2, sinon 6 %. Confiance insuffisante sans effort source.
- Signaux : `lib/performance-lab/signaux.ts`. `diagnostic: false`.
- Athlète numérique : `lib/performance-lab/athlete-numerique.ts`. Nature statistique. Un test non validé par un humain est exclu.
- Indice de récupération : `lib/intelligence/recuperation.ts`. Bilans déclarés seulement. Fréquence cardiaque et variabilité absentes, non inventées. Pas un avis médical.
- Score de performance : `lib/intelligence/score.ts`. Aucun score, faute de pondération documentée.

## Ce qui n’est pas validé

- Aucun protocole d’essai sur une cohorte.
- Aucune comparaison avec un laboratoire.
- Les huit moteurs nommés ne sont pas terminés.
- L’aide au plan reste un exemple, à valider par un entraîneur avant usage.

## Tests internes

Les tests unitaires du Lab et de `tests/unit/intelligence-moteurs.test.ts` vérifient les formules, les refus et l’absence de diagnostic. Ils ne constituent pas une validation scientifique externe.
