# Passation technique opérationnelle — BENEX ATHLETIC (Grok Bot → ChatGPT / Codex)

**Date et heure du relevé :** 26 décembre 2026, 20 h 09 HNE (`America/Toronto`, UTC-5) — horodatage UTC `2026-12-27T01:09Z`.  
**Direction générale :** Alexandre Ben Amor — Founder & CEO (ALEXON GROUP).  
**Dépôt :** `https://github.com/groupealexproservice-crypto/runax-apercu`  
**Base de référence :** `feature/challenges-and-recap` (`e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`, aucune fusion).

---

## Verrous absolus (non négociables)

1. **Aucune fusion** (`main`, `gh-pages`, `feature/challenges-and-recap`, ou toute PR) sans autorisation explicite d’Alexandre Ben Amor. Ne jamais confondre `mergeable: true` avec une autorisation de fusion.
2. **Aucune mise en production** (`runax.ca`), aucun déploiement public, aucune suppression de données réelles, aucune dépense.
3. **Verrou commercial et paiements maintenu** :
   - `SHOPIFY_CHECKOUT_ENABLED=false`
   - `SHOPIFY_PRODUIT_PUBLIE=false`
   - `SHOPIFY_PLAN_MENSUEL_VERIFIE=false`
   - `STRIPE_PAYMENTS_ENABLED=false`
   - Même avec une configuration Shopify complète, `checkoutShopify` doit retourner `{ ouvert: false, url: null, raison: 'activation-interdite' }`.
   - Prix coaching humain : `35 $ CA/mois` avant taxes (`3500` cents HT). Brouillon de facture : `statut: 'non-emise'`, `numero: null`, `encaisse: false`.
4. **Identité et règles produit** :
   - Préfixe d’environnement conservé : `RUNAX_`. Marque publique : `BENEX ATHLETIC`.
   - Titre du coach : « Athlète et coach ». L’assistant automatisé n’est jamais présenté comme un coach.
   - Données Strava exclues de l’IA, des partages, des classements et des calculs scientifiques ; le journal personnel de l’athlète conserve les sorties légitimes non dupliquées hors périmètre scientifique.
   - Aucune donnée personnelle réelle ni aucun secret dans le dépôt (utiliser `@example.test`).
   - Ne jamais pousser sur `codex/*`, `main` ou `gh-pages` sans coordination/autorisation.
   - Ne jamais retirer une assertion de test pour faire passer une suite artificiellement.
   - Aucun des 8 moteurs ne peut être déclaré « scientifiquement validé » sur la seule base de tests logiciels verts.

---

## 1. État exact du dépôt et des branches

### Branches de référence (gelées / intactes)

| Branche                               | SHA exact                                  | Date                 | État                                                                            |
| ------------------------------------- | ------------------------------------------ | -------------------- | ------------------------------------------------------------------------------- |
| `origin/main`                         | `f0ab6e4e47bceef0ec535086a06dfbde30572519` | 2026-12-18 21:09 HNE | Intacte, gelée (PR #12)                                                         |
| `origin/gh-pages`                     | `8b8e227e7917ba36f2532be692d7c9b796210271` | 2026-12-12 13:23 UTC | Intacte, gelée (PR #9)                                                          |
| `origin/feature/challenges-and-recap` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | 2026-12-26 18:55 HNE | **Référence opérationnelle Phase II** (PR #40 + PR #22 fusionnées, 4/4 CI vert) |

### Branches actives Phase II (PR ouvertes ciblant `feature/challenges-and-recap`)

| PR                                                                         | Mission                                        | Branche                                 | Dernier commit (SHA complet)               | Base       | État                                                                                       |
| -------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------- | ------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------ |
| [#41](https://github.com/groupealexproservice-crypto/runax-apercu/pull/41) | Mission 1 — Parcours & sécurité                | `cursor/phase2-parcours-securite`       | `c7fc6d7e43c29177fc97d008a0af6bba50957d90` | `e2ec3f66` | `mergeable: true`, CI `qualite` + `docker-preprod` verts, `postgres` + `parcours` en cours |
| [#39](https://github.com/groupealexproservice-crypto/runax-apercu/pull/39) | Mission 2 — Scientific Core & migration `0028` | `cursor/phase2-scientific-core-moteurs` | `c8cf19c517ae05f21623db3653404b59e2b07fba` | `e2ec3f66` | `mergeable: true`, CI relancée sur `c8cf19c5`                                              |
| [#43](https://github.com/groupealexproservice-crypto/runax-apercu/pull/43) | Mission 3 — Audit & harmonisation 8 moteurs    | `cursor/phase2-audit-8-moteurs-841a`    | `6d3967f391e351e8d734705f334bd83a9e3ae894` | `e2ec3f66` | `mergeable: true`, agent Cloud `bc-37e2b4b6` encore actif sur l’harmonisation récupération |

### Branches Codex (lecture seule, intactes)

- `origin/codex/benex-donnees-absentes` (`f7bc620ce21948d14d62bc2283c4eabba22a1d95`) — PR #36
- `origin/codex/benex-parcours-espaces` (`653e2378b1c2f00455feb7d58d83ac404067be3a`) — PR #33
- `origin/codex/benex-coaching-35` (`9b26b75ecc21f7c2949057bc747fa9b6a0968ba0`) — PR #32
- `origin/codex/benex-specifications-scientifiques` (`3bed0316f1984110a9a79f63bace2e43420dd735`) — PR #35

### Autres PR ouvertes (hors périmètre Phase II actif ou historiques)

- `#42` (`cursor/phase2-integration-lot3` `f56bd90a` → `feature/challenges-and-recap`) : lot 3 antérieur
- `#23` (`docs/asset-value-assurance` `3e142bcf` → `main`) : Asset Value Assurance (`docs/valuation/`)
- `#25`, `#26`, `#28`, `#29`, `#30`, `#31`, `#34`, `#37` : PR pôles/revues antérieures (correctifs clés repris dans PR #40, #22, #39, #41)
- `#2` à `#19` : PR historiques antérieures à la Phase II

---

## 2. Derniers commits des PR nº 39, nº 41 et nº 43

### PR nº 41 — `cursor/phase2-parcours-securite`

- **Commit :** `c7fc6d7e43c29177fc97d008a0af6bba50957d90` (`2026-12-27 01:00:51 UTC`)
- **Message :** `Corriger les dates du graphique Performance au téléphone`
- **Périmètre :** +625 / -12 sur 11 fichiers contre `e2ec3f66`.
- **Contenu clé :** rebase sur `e2ec3f66`, conflit `playwright.config.ts` résolu (`admin-espaces-…` + `admin-refus-…`), correctif graphique mobile Performance 7 jours (`axe--dense`), audit complet des 20 tests Playwright ignorés dans `docs/operations/etat-phase2-parcours-securite.md` (18 JSON exécutés sur PostgreSQL, 2 PostgreSQL exécutés sur JSON — justification technique **acceptée par Alexandre Ben Amor**).
- **Preuves locales vérifiées :** `lint`, `typecheck`, `format:check`, `verif` (35 $ CA HT), `npm test` (158/2 050), `tests/securite` (8/38), `test:postgres` (33/556), `build` (103 pages), Playwright JSON (404 passés, 18 ignorés), Playwright PostgreSQL (420 passés, 2 ignorés).

### PR nº 39 — `cursor/phase2-scientific-core-moteurs`

- **Commit :** `c8cf19c517ae05f21623db3653404b59e2b07fba` (`2026-12-27 01:05:56 UTC`)
- **Commits récents depuis `7a3d4272` :**
  - `0aeeb37` : `CORE : auditer les écrivains de syntheses_hebdo et documenter le périmètre`
  - `c8cf19c` : `CORE : consigner le fichier de test ajouté à l’audit de périmètre`
- **Périmètre :** +6 125 / -588 sur **82 fichiers** contre `e2ec3f66` (audit complet dans `docs/operations/reconciliation-pr39.md` : 0 fichier étranger à la Mission 2 ; le 82e fichier ajouté après `7a3d4272` est `tests/partages/journal-serveur.ts`).
- **Contenu clé :** contrat 4 états (`vide`, `indisponible`, `partielle`, `complete`), charge Foster (`RPE × minutes`, durée/RPE absent = `null`), score sans renormalisation par `poidsConnus`, convergence Intelligence/Performance Lab, migration `0028_synthese_charge_nullable.sql`, contrôleur dynamique `scripts/verifier-schema-migrations.mjs`, inventaire exhaustif et tests de non-régression de tous les écrivains de `syntheses_hebdo`.

### PR nº 43 — `cursor/phase2-audit-8-moteurs-841a`

- **Commit :** `6d3967f391e351e8d734705f334bd83a9e3ae894` (`2026-12-27 00:58:33 UTC`)
- **Message :** `Consigner la validation combinée PR 39 et PR 43`
- **Périmètre :** +1 321 / -23 sur 12 fichiers contre `e2ec3f66`.
- **Contenu clé :** matrice d’audit des 8 moteurs (`docs/science/matrice-validation-8-moteurs.md`), état détaillé (`docs/operations/etat-phase2-audit-8-moteurs.md`), non-régression Strava + journal personnel (`tests/unit/audit-8-moteurs-journal-strava.test.ts`), première validation combinée sur branche locale `cursor/validation-combinee-pr39-pr43` (`0a2a0418`).
- **Travail en cours :** agent Cloud `bc-37e2b4b6-8f5a-567d-9baf-05efd531841a` (`running`) sur l’écart récupération (`45` vs `67`) + poussée de `origin/cursor/validation-combinee-pr39-pr43` (sans PR).

---

## 3. Résultats CI GitHub et liens directs (relevé `2026-12-27T01:08Z`)

### PR nº 41 (`c7fc6d7e43c29177fc97d008a0af6bba50957d90`)

- `qualite` : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176/job/160890663079
- `docker-preprod` (1) : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035140057/job/160890656348
- `docker-preprod` (2) : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142268/job/160890663362
- `postgres` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176/job/160890663532
- `parcours` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176/job/160890663501
- `Cursor Security Reviewer` / `Cursor Approval Agent` : `neutral` (`[failed_precondition]`, non bloquant).

### PR nº 39 (`c8cf19c517ae05f21623db3653404b59e2b07fba`)

_(Sur `7a3d4272`, `qualite`, `docker-preprod` 2/2, `Security Reviewer` et `Approval Agent` étaient déjà verts avant `0aeeb37`/`c8cf19c5`.)_

- `qualite` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978/job/160892488175
- `postgres` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978/job/160892489151
- `parcours` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978/job/160892488450
- `docker-preprod` (1) : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035698400/job/160892472709
- `docker-preprod` (2) : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702917/job/160892487748
- `Cursor Security Reviewer` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/runs/160892476355
- `Cursor Approval Agent` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/runs/160892484352

### PR nº 43 (`6d3967f391e351e8d734705f334bd83a9e3ae894`)

- `qualite` : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52034883873/job/160889843302
- `docker-preprod` (1) : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52034880641/job/160889831290
- `docker-preprod` (2) : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52034883891/job/160889843522
- `Cursor Security Reviewer` : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/runs/160889831626
- `Cursor Approval Agent` : **success** — https://github.com/groupealexproservice-crypto/runax-apercu/runs/160889840972
- `postgres` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52034883873/job/160889843081
- `parcours` : **in_progress** — https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52034883873/job/160889843346

---

## 4. Modifications locales non poussées (machine Grok Bot)

Aucune modification non commitée (`working tree clean`), aucun stash. Trois commits locaux antérieurs à la Phase II existent uniquement sur `/workspace/alexon-group/` (hors PR #39/#41/#43) :

1. **`feat/ia-fondations`** (`/workspace/alexon-group/repos/runax-apercu`) — SHA `91f475431ce5948b2d565be5aaf2fabce2e85442` (24 déc. 2026 15:27 HNE) : fondations déterministes IA F1/F2, garde-fous santé et fournisseur désactivé (6 fichiers, +833 lignes). Hors Phase II immédiate.
2. **`veille/benex-nocturne-20261224`** (`/workspace/alexon-group/worktrees/veille-benex-nocturne-20261224`) — SHA `8f4da43be9ef78786a0412f672342a8ab7fdde0a` (24 déc. 2026 02:30 HNE, `ahead 1` sur `origin/claude/runax-audit-dev-8k40nr`) : correctif mineur titre onglet `/contact` FR/EN (3 fichiers, +47/-1).
3. **`veille/benex-nocturne-20261223`** (`/workspace/alexon-group/worktrees/veille-benex-nocturne`) — SHA `3714da7598ed3b5fccb89996da52d7b936e18792` (23 déc. 2026 02:33 HNE) : version FR précédente du même correctif `/contact` (2 fichiers, +26/-1).

**Branche combinée temporaire (VM CloudAgent `bc-37e2b4b6`) :**

- `cursor/validation-combinee-pr39-pr43` (`0a2a0418`) était locale dans la VM au 1er essai ; `bc-37e2b4b6` a reçu l’instruction de la pousser sur `origin` (sans PR). Vérifier `origin/cursor/validation-combinee-pr39-pr43` après fin du run.

---

## 5. État des missions : terminés, incomplets et non commencés

### Terminés (code + preuves locales, attente fin CI GitHub)

- **Mission 1 (PR #41 — `c7fc6d7e`) :** rebase sur `e2ec3f66`, conflit `playwright.config.ts` résolu, correctif graphique mobile Performance, audit des 20 tests Playwright ignorés accepté par le CEO.
- **Mission 2 (PR #39 — `c8cf19c5`) :** Scientific Core 4 états, Foster, score non renormalisé, convergence Intelligence/Lab, migration `0028` (7 scénarios 1a–1g), `scripts/verifier-schema-migrations.mjs`, audit des 82 fichiers (0 étranger), inventaire et tests de tous les écrivains de `syntheses_hebdo`.

### Incomplets / en cours

- Fin de la CI GitHub 4/4 sur PR #41 (`c7fc6d7e`), PR #39 (`c8cf19c5`) et PR #43 (`6d3967f3` ou commit suivant de `bc-37e2b4b6`).
- **Mission 3 — Harmonisation scientifique de l’indice de récupération (45 vs 67)** : en cours dans `bc-37e2b4b6-8f5a-567d-9baf-05efd531841a` (`https://cursor.com/agents/bc-37e2b4b6-8f5a-567d-9baf-05efd531841a`).
- **Mission 3 — Branche combinée reproductible poussée** (`origin/cursor/validation-combinee-pr39-pr43`, sans PR) sur les 3 commits définitifs.
- **Vérification croisée des Missions 2 et 3** (sans dupliquer les développements).
- **Dossier consolidé définitif** avant toute demande d’autorisation de fusion.

### Non commencés (gelés jusqu’à autorisation explicite)

- **Mission 4 — Version candidate préproduction intégrée** sur `feature/challenges-and-recap`.
- **Validation scientifique clinique/terrain des 8 moteurs.**
- **Mise en production `runax.ca` et activation paiements.**

---

## 6. Anomalies non résolues

1. **Écart de 22 points sur l’indice de récupération (PRIORITÉ SCIENTIFIQUE)** : `lib/performance-lab/recovery-index.ts` renvoie **45** et `lib/science/recuperation.ts` renvoie **67** sur le même jeu combiné. Identifier formules, coefficients, variables, références scientifiques et domaines de validité ; unifier vers une seule source canonique si même indicateur ou distinguer explicitement les deux concepts en UI ; ne jamais choisir arbitrairement la valeur la plus favorable à l’athlète ; ajouter des tests de convergence/distinction et vérifier l’impact sur les recommandations d’entraînement adaptatif.
2. **Conflits prévisibles PR #39 / PR #43** : `lib/performance-lab/athlete-numerique.ts` (garder exclusion Strava PR #39 + refus distance non finie/négative PR #43) et `docs/operations/handover-log.md` (garder les deux entrées).
3. **CI `postgres` et `parcours` en cours** sur les 3 PR.
4. **Ambiguïtés historiques `syntheses_hebdo`** : les anciennes lignes pré-`0028` avec `charge = 0` et `suffisant = false` restent `0` sans conversion arbitraire (masquées à l’affichage car `suffisant === false`).

---

## 7. Dépendances entre les contributions

- **PR #41** : indépendante des moteurs scientifiques (`playwright.config.ts`, parcours E2E, RBAC, isolation, graphique mobile).
- **PR #39** : socle scientifique (`lib/science/*`, Foster nullable, score non renormalisé, migration `0028`, contrôleur dynamique).
- **PR #43** : dépend de **PR #39** (l’intégrer avant PR #39 laisserait le score affiché renormalisé et casserait l’alignement Foster/score).

---

## 8. Commandes pour reproduire les tests

```bash
npm run lint
npm run typecheck
npm run format:check
npm run verif
npm test
npx vitest run tests/securite
RUNAX_STOCKAGE=postgres npm run test:postgres
npx vitest run tests/postgres/migration-0028.test.ts
node scripts/verifier-schema-migrations.mjs
npm run build
npx playwright test
RUNAX_STOCKAGE=postgres npx playwright test
```

---

## 9. État de la migration PostgreSQL `0028`

- `db/migrations/0028_synthese_charge_nullable.sql` : `syntheses_hebdo.charge` passe à `INTEGER NULL`, aucun `UPDATE` historique.
- `scripts/verifier-schema-migrations.mjs` : compare l’ensemble exact des fichiers de `db/migrations/` à `schema_migrations` (`EXIT_TROU:1` sur trou `0027` même si `MAX=0028` ; `EXIT_VIDE:1` sur table vide).
- 7 scénarios automatisés (`1a`–`1g`) dans `tests/postgres/migration-0028.test.ts` + tests unitaires `charge-nullable-compat.test.ts`, `verifier-schema-migrations.test.ts`, `pilotage.test.ts`, `journal-serveur.ts`.
- Tous les écrivains de `syntheses_hebdo` audités (`docs/operations/reconciliation-pr39.md`) : aucune nouvelle charge inconnue écrite à `0`.

---

## 10. État de l’harmonisation de l’indice de récupération

- En cours dans `bc-37e2b4b6-8f5a-567d-9baf-05efd531841a`. À la reprise, inspecter tout nouveau commit sur `origin/cursor/phase2-audit-8-moteurs-841a` postérieur à `6d3967f3`, vérifier l’analyse scientifique des deux formules (`recovery-index.ts` vs `recuperation.ts`), les tests de convergence/distinction et l’impact sur l’entraînement adaptatif.

---

## 11. Validation combinée des moteurs

- 1er passage exécuté (`cursor/validation-combinee-pr39-pr43` `0a2a0418` = `e2ec3f66` + PR #39 `78b9c605` + PR #43 `95bd51dd`, jeu identique 8 sorties `2026-12-26`) : score **78** convergent (`null` si composante absente) ; Foster **525**/**700** (`30 min × RPE 5 = 150`, durée absente `null`) ; athlète **5 séances / 55 000 m** ; hub **7 séances** (Strava exclu, autres origines conservées ; journal personnel conserve les 5 origines dont Strava) ; prédiction **2 917 s** ; récupération sans accord `null` ; suites `npm test` 165/2 122, `test:postgres` 32/551, `build` 103 pages, `schema_migrations=0028`, `charge` nullable.
- À rejouer et pousser sur `origin/cursor/validation-combinee-pr39-pr43` (sans PR) avec les 3 commits définitifs (`PR #41` + `PR #39 c8cf19c5` + `PR #43` final).

---

## 12. Ordre d’intégration recommandé et protocole de restauration

1. **PR nº 41** (`cursor/phase2-parcours-securite` → `feature/challenges-and-recap`)
2. **PR nº 39** (`cursor/phase2-scientific-core-moteurs` → `feature/challenges-and-recap`)
3. **PR nº 43** (`cursor/phase2-audit-8-moteurs-841a` → `feature/challenges-and-recap`)
4. **Mission 4** : validation globale en préproduction intégrée sur `feature/challenges-and-recap`.

**Restauration en cas de régression :**

- Git : `git revert -m 1 <merge_sha>` dans l’ordre inverse (`PR #43` → `PR #39` → `PR #41`) sur `feature/challenges-and-recap`, sans `force-push`.
- Base de données : `pg_dump` complet obligatoire avant application en préproduction ; en cas de régression post-`0028`, restaurer le dump pré-`0028` (ne jamais exécuter `SET NOT NULL` aveugle si des lignes `NULL` existent).

---

## 13. Risques résiduels

- Aucun des 8 moteurs n’est scientifiquement validé.
- Écart récupération `45` vs `67` en cours de résolution dans `bc-37e2b4b6`.
- CI `postgres` et `parcours` en cours sur les 3 têtes actuelles.
- Lignes historiques pré-`0028` (`charge = 0`, `suffisant = false`) conservées intentionnellement à `0` (masquées à l’affichage).
- Habitudes, contraintes, montres et physiologie absentes du périmètre actuel.
- Routine de fusion automatique GitHub désactivée (à garder désactivée).

---

## 14. Prochaines actions techniques précises pour ChatGPT / Codex

1. Confirmer 4/4 CI verts sur **PR #41** (`c7fc6d7e`) et **PR #39** (`c8cf19c5`) → classer chacune **prête pour autorisation d’intégration**.
2. Vérifier la sortie de `bc-37e2b4b6` sur **PR #43** (`cursor/phase2-audit-8-moteurs-841a`) : finaliser l’harmonisation scientifique récupération (`45` vs `67`), vérifier l’impact adaptatif et obtenir 4/4 CI verts sur le commit définitif.
3. Rejouer et vérifier la branche combinée poussée `origin/cursor/validation-combinee-pr39-pr43` (sans PR) sur les 3 commits définitifs (`PR #41` + `PR #39 c8cf19c5` + `PR #43` final).
4. Soumettre le dossier consolidé définitif à Alexandre Ben Amor pour autorisation explicite avant toute fusion.
