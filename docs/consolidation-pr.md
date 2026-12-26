# Consolidation des PR 18, 19, 23 et 24

Date : 26 décembre 2026. Branche de travail : `feature/grok-super-lab-a`. La PR #24 a été fusionnée par le propriétaire dans `feature/challenges-and-recap` à `e40afc7`. Cette branche l’a reprise par une fusion normale. Aucune branche tierce n’a été écrasée. Pas de fusion dans `main`. Le dossier `docs/operations/` appartient au pôle E, PR #25. Il n’est pas recréé ici.

## Déjà présent, donc non réimporté

Les PR 18 et 19 datent du 19 décembre 2026. Sur cette branche, le rognage GPS, les bilans de récupération, le suivi en direct, les clubs et les migrations `0016` à `0026` existent déjà.

## PR 23

Conservé : la règle de `lib/domain/valorisation.ts` — identifiant unique, coût compté seulement avec une preuve de coût et une preuve technique.

Laissé de côté : les documents courts de cette PR, basés sur `main`. La PR ne doit pas être fusionnée dans `main`.

## PR 24

Conservé tel quel après comparaison : migration `0027_coach_intelligence.sql`, `moteur.ts`, `performance-score.ts`, `recovery-index.ts`, `coach.ts`, `version.ts`, page `/mon-espace/intelligence`, `lib/valorisation/`, `/administration/valorisation`, chiffrement du second facteur, délai Stripe de 10 secondes.

Conservé aussi, sans remplacer le calcul affiché : le contrat des huit fiches (`contrat.ts`, `assemblage.ts`, `score.ts`, `recuperation.ts`, `central.ts`). `score.ts` lit `performance-score.ts`. `adaptatif.ts` garde `proposerAdaptation()` et expose `entrainementAdaptatif()` pour le contrat.

Le dossier `docs/valuation/` détaillé de cette branche est conservé. L’estimation 213 750 $ CA de la PR #24 n’est ni additionnée ni substituée à 125 000 $ CA.

## Estimations

125 000 $ CA et 213 750 $ CA sont deux estimations internes différentes. Aucune n’est une valeur de marché. La cible de 500 000 $ CA n’est pas acquise.
