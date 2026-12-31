# Plan d’intégration en lecture seule

Relevé : 31 décembre 2026, 10 h 26 HNE. Ce texte décrit les écarts. Il n’intègre rien. Le pôle E n’exécute aucune fusion et ne met à jour aucune pull request.

## Têtes lues

| Branche                            | Tête                                       | Base commune avec A                        | Commits depuis cette base | Fichiers modifiés depuis cette base |
| ---------------------------------- | ------------------------------------------ | ------------------------------------------ | ------------------------- | ----------------------------------- |
| `feature/benex-pole-e-operations`  | `994250997ab437c8dd63bf7119430b9935270378` | `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338` | 26                        | 13                                  |
| `feature/grok-super-lab-a`         | `9f85a63cf45395b2bdf91ef59d275457b76b858d` | —                                          | 16 depuis `ded0c00`       | 94 depuis `ded0c00`                 |
| `cursor/benex-pole-b-produit-c4ab` | `d938f39024b454ec30d98b69d36ff9e8cf764961` | `150133d054b0b528ff00fb15f0666a65973a980d` | 6                         | 33                                  |
| `cursor/benex-pole-c-infra-ce58`   | `e9f66a0cdc469ae7a250ffe59ef7a95b215d042f` | `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89` | 10                        | 52                                  |
| `feature/challenges-and-recap`     | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | `4b50826aa6c40919b6fec6f9a4d28fa8a4a4b57d` | 27                        | non recomptés ici                   |

`feature/benex-pole-d-qualite` est encore absente. `cursor/pole-d-qualite-securite-perf-d2c6` reste à `64e756e87f1815d4510973617da0638247a07c86`.

La base commune de cette branche E et de A reste `ded0c00`. `9f85a63c` n’est pas ancêtre de E. La base API de la PR nº 25 est encore `089605c0`.

## Écarts

- E et A : aucun fichier modifié des deux côtés depuis `ded0c00`. `git merge-tree` entre A `9f85a63c` et E `99425099` produit un arbre sans conflit. La PR nº 25 est lue `mergeable: true`, `unstable`.
- B et A : base `150133d0`. A a 37 fichiers modifiés depuis cette base. Sept fichiers sont modifiés des deux côtés : `app/mon-espace/intelligence/page.tsx`, `app/mon-espace/performance/page.tsx`, `lib/i18n/textes/intelligence.ts`, `lib/i18n/textes/performance.ts`, `lib/serveur/performance-lab.ts`, `playwright.config.ts`, `tests/unit/pages-moderation-coach.test.ts`. `git merge-tree` signale un conflit de contenu dans `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts`. La PR nº 34 est lue `mergeable: false`, `dirty`, tête `d938f390`, base API encore `150133d0`.
- C et A : base `8dfd4228`. A a 38 fichiers modifiés depuis cette base. Aucun fichier n’est modifié des deux côtés depuis cette base. `git merge-tree` entre A et C produit un arbre sans conflit. La PR nº 29 est lue `mergeable: true`, `unstable`, tête `e9f66a0c`.
- B et C : base commune `8dfd4228`. Un seul fichier est modifié des deux côtés : `tests/unit/langues.test.ts`, blobs distincts (`496a2218` sur B, `2e5757ad` sur C, `0a50c205` sur A). `git merge-tree` entre B et C produit un arbre sans conflit. Ce fichier reste à relire si les deux contributions sont intégrées l’une après l’autre.
- `docs/a-confirmer.md` : C a modifié une ligne depuis `8dfd4228`. A, B et E gardent le blob `93c7c822`. `feature/challenges-and-recap` a le blob de C, `25fb8b9c`. Ce fichier n’est pas un brouillon de `docs/juridique/`.

## Ordre décrit, non exécuté

L’ordre déjà écrit dans `integration-rules.md` reste : mémoire `docs/operations/` si elle n’est pas déjà sur la base, puis A, puis B, puis D, puis C. La production vient après D et après les décisions d’Alexandre Ben Amor, athlète et coach.

Avant toute intégration : `qualite`, `postgres` et `parcours` en `success` sur la tête candidate ; pull request fusionnable ; aucune anomalie bloquante ouverte pour le périmètre. Un contrôle en cours n’est pas un succès.

## Ce que ce plan ne fait pas

- Il ne fusionne aucune branche.
- Il ne résout pas le conflit de la PR nº 34.
- Il n’additionne pas 125 000 $ et 213 750 $.
- Il ne présente pas 500 000 $ comme acquis.
- Il ne déclare aucun titulaire juridique.
