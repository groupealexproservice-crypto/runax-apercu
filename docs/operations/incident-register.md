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

### INC-004 — Contrôle toutes les cinq minutes sans preuve de passage

- Gravité : bloque la déclaration « surveillance automatisée vérifiée ».
- Briefing : programmé, aucun passage à 15 h 41 HNE.
- Relecture de ce lot : aucune session cloud de source `automations` visible ; l’agent du pôle E n’a aucune souscription d’événement ; l’identifiant de l’automatisation n’était pas fourni, donc `get-automation` n’a pas été appelé.
- Preuves de déclenchement, de reprise et d’anti-doublon : non obtenues.
- Suite : le coordinateur qui détient l’identifiant doit relire l’automatisation et coller ici l’heure du premier passage réel.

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
