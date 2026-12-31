# Règle d’intégration des contributions des pôles

Relevé : 26 décembre 2026, 15 h 45 HNE. Ce texte prépare l’intégration. Il n’intègre rien. Le pôle E n’exécute aucune fusion.

## Portée

S’applique aux contributions des pôles A, B, C, D et E. Une contribution est une branche poussée et une pull request ouverte. Une session `RUNNING` sans branche poussée n’est pas une contribution intégrable.

## Ordre

1. Chaque pôle pousse uniquement sa branche : A `feature/grok-super-lab-a` ; B `feature/benex-pole-b-produit` ; C `feature/benex-pole-c-infra` ; D `feature/benex-pole-d-qualite` ; E `feature/benex-pole-e-operations`.
2. Chaque pôle ouvre une pull request depuis sa branche. Le pôle E vise `feature/grok-super-lab-a` (PR nº 25). Les pôles B, C et D visent la base indiquée dans leur mission, sans pousser sur la branche d’un autre pôle.
3. Le pôle D lit les contrôles de la pull request candidate. Une pull request dont un contrôle obligatoire est en cours, en échec ou absent n’entre pas dans l’ordre d’intégration.
4. L’intégration, lorsqu’elle sera autorisée, suit cet ordre : d’abord la mémoire `docs/operations/` si elle n’est pas déjà sur la base ; ensuite A ; ensuite B ; ensuite D ; ensuite C. La production vient après D et après les décisions du fondateur.
5. La réconciliation de `feature/grok-super-lab-a` et de `feature/challenges-and-recap` (`e40afc7`) précède toute intégration unique. Au 26 décembre 2026 vers 15 h 44 HNE, la PR nº 22 était en conflit (`mergeable: false`, `mergeable_state: dirty`). Contrôle de 15 h 54 HNE : branche A encore lue à `ded0c00`. Relecture de 15 h 56 HNE : tête `8dfd4228`, `mergeable: true`, `unstable`, CI non terminée. Cette intégration n’est pas faite dans ce lot.

## Conflits

- Une pull request `dirty` ou `mergeable: false` est bloquée. Personne ne la fusionne.
- Le pôle propriétaire de la branche source résout le conflit sur sa propre branche, par une nouvelle tête, sans réécrire la branche cible.
- Si deux pôles ont modifié le même fichier, le second attend la passation du premier dans `handover-log.md`.
- Les deux dossiers `docs/valuation/` (125 000 $ sur `ded0c00`, 213 750 $ sur `e40afc7`) restent distincts pendant toute résolution. Aucune moyenne.
- Le pôle E documente le conflit. Il ne le résout pas en fusionnant.

## Contrôles obligatoires

Avant toute intégration d’une pull request :

1. `qualite`, `postgres` et `parcours` du workflow `.github/workflows/plateforme-ci.yml` ont conclu `success` sur la tête candidate.
2. La pull request est fusionnable (`mergeable: true`, état distinct de `dirty`).
3. Aucune anomalie bloquante ouverte dans `quality-register.md` pour le périmètre intégré.
4. Aucun secret dans le diff.
5. La passation du pôle est écrite dans `handover-log.md`.

Un contrôle encore en cours n’est pas un succès. Les succès d’un commit antérieur ne sont pas reportés sur une nouvelle tête.

## Interdits

- Pas de fusion dans `main`.
- Pas de fusion de la PR nº 25 par le pôle E.
- Pas d’écrasement : pas de `push --force` sur une branche partagée, pas de réécriture de `feature/grok-super-lab-a`, `feature/challenges-and-recap`, `main` ou `gh-pages` par un autre pôle.
- Pas d’intégration d’une branche absente du distant. Au 26 décembre 2026 vers 15 h 54 HNE, `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` n’étaient pas poussées.
- Pas de modification de `runax.ca`, pas de déploiement, pas de dépense, pas de secret.

## Rôle du pôle E

Le pôle E tient cette règle, le registre et les passations. Il n’intègre pas les contributions des autres pôles. Il ne fusionne pas la PR nº 25.

Le relevé des écarts du 31 décembre 2026 à 10 h 33 HNE est dans `plan-integration.md`. Ce relevé ne change pas l’ordre et n’exécute aucune fusion.
