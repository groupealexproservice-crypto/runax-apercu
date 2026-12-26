# Registre des incidents et des blocages

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 15 h 44 HNE. Un blocage externe est écrit ici. Les missions indépendantes continuent.

## Ouverts

### INC-001 — Divergence des branches A et challenges après la PR nº 24

- Gravité : bloquant pour une intégration unique.
- Fait : la PR nº 24 a été fusionnée à 15 h 39 HNE dans `feature/challenges-and-recap` (`e40afc7`). Relecture à 15 h 44 HNE : PR nº 22 toujours ouverte, `mergeable: false`, `mergeable_state: dirty`, tête `ded0c00`. `feature/grok-super-lab-a` est encore `ded0c00`.
- Les deux têtes ne sont pas ancêtres l’une de l’autre.
- Action interdite ici : fusionner, réécrire `feature/challenges-and-recap` ou `feature/grok-super-lab-a`.
- Suite : le pôle A et le fondateur décident de la réconciliation. Le pôle E conserve les deux historiques.

### INC-002 — PR nº 23, contrôles en échec

- Gravité : bloquant pour `main`.
- Fait : brouillon `docs/asset-value-assurance` vers `main`. Jobs `qualite`, `postgres` et `parcours` en échec le 26 décembre 2026 vers 15 h 04–15 h 05 HNE.
- Suite : le pôle D peut lire les journaux. Personne ne fusionne cette PR depuis ce registre.

### INC-003 — `runax.ca` sert encore Shopify

- Gravité : bloquant pour la mise en production de la plateforme.
- Fait : le 26 décembre 2026 à 15 h 42 HNE, `https://runax.ca` répond 200 avec `powered-by: Shopify`.
- Action interdite ici : modifier le site, le DNS ou la boutique.

### INC-004 — Contrôle toutes les cinq minutes : un passage consigné, surveillance non déclarée vérifiée

- Gravité : un passage réel est maintenant écrit. Cela ne déclare pas la surveillance vérifiée au-delà de ce passage.
- Briefing initial : programmé, aucun passage à 15 h 41 HNE.
- Passage consigné : automatisation « BENEX ATHLETIC — disponibilité toutes les 5 minutes », identifiant `6e85dbc8-4385-5e46-a1b2-7f7f606fd1c0`, déclenchée le 26 décembre 2026 à 15 h 47 min 15 s HNE (20:47:15 UTC).
- Relecture de cet agent : `get-automation` pour cet identifiant a répondu « Automation not found (or not accessible to this run's principal) ». Le passage ci-dessous reprend les faits du contrôle de 15 h 47 HNE, sans activité inventée.
- Pôle A : `bc-3ef4c87e-2ba0-5f51-b856-be4c15cb4f84`, `RUNNING`, `feature/grok-super-lab-a` à `ded0c00`, PR nº 22 ouverte. Doublon évité.
- Pôle B : `bc-e7b49bc6-fc01-5606-a625-d4b83727c4ab`, `RUNNING` ; `feature/benex-pole-b-produit` absente du distant. Doublon évité.
- Pôle C : `bc-8c6ac24d-717d-5be7-ba0c-002979dace58`, `RUNNING` ; `feature/benex-pole-c-infra` absente du distant. Doublon évité.
- Pôle D : `bc-9d9f0da0-c49c-5ebc-b389-6bd51f5691a0`, `RUNNING` ; `feature/benex-pole-d-qualite` absente du distant. Doublon évité.
- Pôle E : `bc-4bc2c7dd-c725-5d6a-ae19-e3cbdeed37a0`, terminé à 15 h 47 HNE après la consolidation, tête `11ca9704`, PR nº 25 ouverte, non fusionnée. La mission suivante est la reprise.
- Branche nouvelle observée, non modifiée par le pôle E : `cursor/pole-a-moteurs-science`, tête `cc5dd6979db66492897195e48b6967f41feb634e`, commit « Pôle A : approfondir les huit moteurs d’intelligence et leur validation » à 15 h 48 HNE.
- Relecture locale à 15 h 49 HNE : `feature/grok-super-lab-a` encore `ded0c00` ; branches B, C et D toujours absentes ; PR nº 22 toujours ouverte et `dirty`.

### INC-005 — Estimations internes de valorisation non consolidables en un seul chiffre

- Gravité : bloquant pour tout discours de valorisation unique.
- Fait : 125 000 $ sur `ded0c00` ; 213 750 $ sur `e40afc7` ; « Non estimé » sur `3e142bc` (PR nº 23).
- Action : les garder séparées. Ne pas additionner. Ne pas présenter 500 000 $ comme acquis. Détail : `docs/valuation/consolidation-sources.md`.

### INC-006 — Branches des pôles B, C et D absentes au lancement

- Gravité : suivi, pas un échec de mission.
- Fait : sessions B, C et D `RUNNING` au relevé de 15 h 42 HNE. Relecture `git ls-remote` à 15 h 44 HNE : `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` toujours non poussées.
- Suite : chaque pôle pousse sa propre branche. Le pôle E ne les crée pas à leur place.

## Clos dans ce lot

Aucun incident de production n’a été clos. La création de `docs/operations/` traite le manque de mémoire commune ; elle ne clôt pas INC-001 à INC-005.
