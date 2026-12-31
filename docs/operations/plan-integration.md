# Plan d’intégration en lecture seule

Relevé initial : 31 décembre 2026, 10 h 26 HNE. Relevé précédent : 31 décembre 2026, 10 h 33 HNE. Relecture : 31 décembre 2026, 10 h 42 HNE. Ce texte décrit les écarts et une proposition de résolution. Il n’intègre rien. Le pôle E n’exécute aucune fusion, n’écrit sur aucune autre branche et ne met à jour aucune pull request.

## Têtes lues à 10 h 32 HNE

| Branche                            | Tête                                       | Base commune avec A                        | Commits depuis cette base | Fichiers modifiés depuis cette base |
| ---------------------------------- | ------------------------------------------ | ------------------------------------------ | ------------------------- | ----------------------------------- |
| `feature/benex-pole-e-operations`  | `1f805d21a0d6d35a9c8348f9691360816fa7f213` | `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338` | 27                        | 14                                  |
| `feature/grok-super-lab-a`         | `10b9e85e209054c8cf4de3f6a3b6059c3080249e` | —                                          | 17 depuis `ded0c00`       | 94 depuis `ded0c00`                 |
| `cursor/benex-pole-b-produit-c4ab` | `d938f39024b454ec30d98b69d36ff9e8cf764961` | `150133d054b0b528ff00fb15f0666a65973a980d` | 6                         | 33                                  |
| `cursor/benex-pole-c-infra-ce58`   | `4a2232054567e93f0bfb6b59c1e03da07346ec93` | `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89` | 11                        | 56                                  |
| `feature/challenges-and-recap`     | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | `4b50826aa6c40919b6fec6f9a4d28fa8a4a4b57d` | 27                        | non recomptés ici                   |

`feature/benex-pole-d-qualite` est encore absente. `cursor/pole-d-qualite-securite-perf-d2c6` reste à `64e756e87f1815d4510973617da0638247a07c86`.

La base commune de cette branche E et de A reste `ded0c00`. `10b9e85e` n’est pas ancêtre de E. La base API de la PR nº 25 est encore `089605c0`.

Le relevé de 10 h 26 HNE portait sur A `9f85a63c` et C `e9f66a0c`. Ces deux têtes ont avancé. B est resté à `d938f390`.

## Écarts relus

- E et A : `git merge-tree` entre A `10b9e85e` et E `1f805d21` produit un arbre sans conflit. La PR nº 25 est lue `mergeable: true`, `unstable`.
- B et A : base `150133d0`. A a 37 fichiers modifiés depuis cette base. Sept fichiers sont modifiés des deux côtés : `app/mon-espace/intelligence/page.tsx`, `app/mon-espace/performance/page.tsx`, `lib/i18n/textes/intelligence.ts`, `lib/i18n/textes/performance.ts`, `lib/serveur/performance-lab.ts`, `playwright.config.ts`, `tests/unit/pages-moderation-coach.test.ts`. `git merge-tree` signale encore un conflit de contenu dans `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts`. À la lecture de l’API, la PR nº 34 avait `mergeable: null`, `mergeable_state: unknown` : GitHub n’avait pas encore recalculé la fusionnabilité. Le conflit local reste la preuve lue.
- C et A : base `8dfd4228`. A a 38 fichiers modifiés depuis cette base. Aucun fichier n’est modifié des deux côtés depuis cette base. `git merge-tree` entre A `10b9e85e` et C `4a223205` produit un arbre sans conflit. L’API de la PR nº 29 avait aussi `mergeable_state: unknown` à cette lecture.
- B et C : base commune `8dfd4228`. Un seul fichier est modifié des deux côtés : `tests/unit/langues.test.ts`, blobs distincts (`496a2218` sur B, `2e5757ad` sur C, `0a50c205` sur A). `git merge-tree` entre B et C produit un arbre sans conflit. Ce fichier reste à relire si les deux contributions sont intégrées l’une après l’autre.
- Migrations : A, B, C et `challenges-and-recap` ont 27 fichiers, jusqu’à `0027_coach_intelligence.sql`, blob `412ff6f8`. Cette branche E en a 26 et n’a pas `0027`, parce qu’elle part de `ded0c00`. Aucun blob de migration partagé ne diverge entre A, B et C.

## Conflit A+B lu

Base commune des deux fichiers : `150133d0`. Blobs actuels : page A `60068be2`, page B `e8eeca91` ; textes A `bdcb2288`, textes B `42d3d46f`.

Sur la base, la carte « Athlète numérique » affichait seulement le nombre de séances et les kilomètres. `athleteTexte` était une chaîne.

Le pôle A a ensuite :

- passé `athleteTexte` et `hubTexte` en formes `un` / `plusieurs`, affichées avec `accorder` ;
- ajouté la discipline et l’objectif, avec un tiret si la valeur manque ;
- ajouté le dernier test validé par une personne, ou « Aucun test validé par une personne. » ;
- ajouté « Habitudes, contraintes et préférences : indisponibles. » ;
- ajouté les sources du hub.

Le pôle B a ensuite :

- gardé `athleteTexte` et `hubTexte` en chaîne simple ;
- affiché le profil du laboratoire, avec le libellé de `DISCIPLINES` selon la langue ;
- affiché « Aucun profil de laboratoire n’est encore enregistré. » seulement si discipline et objectif sont tous deux absents.

Les cinq autres fichiers modifiés des deux côtés se fusionnent sans marqueur de conflit. Ils restent à relire après résolution, parce que chaque pôle y a écrit.

## Proposition de résolution, non appliquée

Le pôle B applique cette résolution sur `cursor/benex-pole-b-produit-c4ab` seulement, après avoir repris la tête actuelle de A. Le pôle E ne l’applique pas.

1. Garder les imports de A : `accorder` et `lectureComposante` restent. Ajouter l’import de B : `DISCIPLINES` depuis `@/lib/domain/onboarding`.
2. Dans `lib/i18n/textes/intelligence.ts`, garder le type de A : `athleteTexte: Formes`, `hubTexte: Formes`, `athleteProfil`, `athleteTest`, `athleteSansTest`, `athleteAbsents`, `hubSources`. Ajouter `athleteSansProfil: string`.
3. Textes français à conserver ensemble :
   - formes de A pour `athleteTexte` et `hubTexte` ;
   - `athleteProfil` de B : `Profil du laboratoire : {discipline} · {objectif}.` ;
   - `athleteSansProfil` de B ;
   - `athleteTest`, `athleteSansTest` et `athleteAbsents` de A ;
   - `hubSources` de A.
4. Mêmes ajouts en anglais : formes de A, `Lab profile: {discipline} · {objectif}.`, `No lab profile is saved yet.`, puis les trois phrases de test et d’indisponibilité de A.
5. Dans la page, afficher la carte ainsi :
   - le paragraphe des séances avec `accorder(t.athleteTexte, instantane.athlete.seancesJournal, langue)` et `formaterKm` ;
   - le profil : si `discipline` ou `objectif` est présent, `remplir(t.athleteProfil, …)` avec le libellé `DISCIPLINES` de B ; sinon `t.athleteSansProfil` ;
   - le dernier test validé de A, ou `t.athleteSansTest` ;
   - `t.athleteAbsents`.
6. Garder le hub de A : `accorder(t.hubTexte, …)`, sources et `hubAbsents`.
7. Ne pas retirer la saisie du laboratoire, la validation humaine d’un test, ni la lecture coach déjà livrées par B sur les autres pages.
8. Après résolution, le pôle B relit les sept fichiers modifiés des deux côtés, puis relance ses contrôles. Un test ne doit pas être affaibli pour faire disparaître le conflit.

Cette proposition conserve l’accord en nombre et le test validé du pôle A, et le libellé de discipline ainsi que l’état « profil absent » du pôle B.

## Ordre décrit, non exécuté

L’ordre déjà écrit dans `integration-rules.md` reste : mémoire `docs/operations/` si elle n’est pas déjà sur la base, puis A, puis B, puis D, puis C. La production vient après D et après les décisions d’Alexandre Ben Amor, athlète et coach.

Avant toute intégration : `qualite`, `postgres` et `parcours` en `success` sur la tête candidate ; pull request fusionnable ; aucune anomalie bloquante ouverte pour le périmètre. Un contrôle en cours n’est pas un succès.

## Relecture du conflit A+B à 10 h 41 HNE

Têtes relues : A `7a82bd71ad427a9d49a6bf9d93bcb9bf63b85f74`, « Ne pas compter une sortie Strava comme séance prévue réalisée » ; B `6b1808c9e9b45cfc11e8c0d61585b7b36e965255`, « Dégager le bouton de mesure à 375 px et montrer au coach les séances prévues du jour ». Base commune encore `150133d0`.

Les deux fichiers en conflit ont les mêmes blobs qu’à 10 h 33 HNE : page A `60068be2`, page B `e8eeca91` ; textes A `bdcb2288`, textes B `42d3d46f`. Le commit de B depuis `d938f390` ne touche ni `app/mon-espace/intelligence/page.tsx` ni `lib/i18n/textes/intelligence.ts`. `git merge-tree` entre A `7a82bd71` et B `6b1808c9` signale encore un conflit de contenu dans ces deux fichiers.

Cette relecture ne conclut pas que le pôle B a fini d’examiner le conflit. La proposition écrite plus haut reste non appliquée. Le pôle E ne l’applique pas.

## Ce que ce plan ne fait pas

- Il ne fusionne aucune branche.
- Il n’applique pas la proposition sur la branche du pôle B.
- Il n’additionne pas 125 000 $ et 213 750 $.
- Il ne présente pas 500 000 $ comme acquis.
- Il ne déclare aucun titulaire juridique.
