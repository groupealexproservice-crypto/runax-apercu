# Consolidation des branches et des pull requests

Relevé GROK-01, 2 janvier 2027. Branche `grok/runax-candidat-commun`. Base D1 `40e88079bf2db1178805debbca239fbb92a28c53`.

Aucune branche n’a été supprimée. Aucune pull request n’a été fermée.

Catégories : **intégrée** · **doublon** · **obsolète** · **à récupérer** · **réservée par un autre agent**.

## Pull requests ouvertes

65 pull requests ouvertes au relevé GitHub (l’inventaire P0 en citait 64).

| PR  | Branche                                        | SHA            | Catégorie                   | Motif                                                                                                                                         |
| --- | ---------------------------------------------- | -------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| #80 | `grok/runax-master-finalization-production`    | `1dd903aac184` | réservée par un autre agent | Tableau de commande GROK-00, docs RUNAX_* ; ne pas réécrire.                                                                                  |
| #79 | `grok/runax-integration`                       | `d6f39b32868a` | intégrée                    | Candidat Grok d6f39b32 intégré par avance rapide, y compris le délai PostgreSQL 45 min.                                                       |
| #78 | `grok/runax-athlete-coach`                     | `89b979212a17` | à récupérer                 | Le SHA figé 4f74e855 est dans d6f39b32. La tête 89b97921 ajoute la lecture calendrier/journal des séances à répétitions, hors de ce candidat. |
| #77 | `grok/runax-securite`                          | `99ade545391c` | à récupérer                 | Preuves SEC de GROK-05 ; chevauche SEC2 réservé à Claude. Non intégré dans ce candidat.                                                       |
| #76 | `grok/runax-science-lab`                       | `16883f4de297` | à récupérer                 | Le SHA figé 40977c86 est dans d6f39b32. La tête 16883f4d ajoute des preuves moteurs, hors de ce candidat.                                     |
| #75 | `grok/runax-web-bureau`                        | `cd7b186d2a6c` | intégrée                    | Améliorations compatibles reprises ; tableau de bord Codex 2388b009 conservé (D3).                                                            |
| #74 | `grok/runax-ecosysteme`                        | `fd6e89c5b3a0` | à récupérer                 | GROK-04 écosystème / Data Hub, hors du périmètre d’intégration de cette mission.                                                              |
| #73 | `dot/runax-relais-valide-2139`                 | `66337a082432` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #72 | `codex/charge-journal-resume-01-verification`  | `6c5a5a533e3a` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #71 | `codex/charge-activites-01-verification`       | `a66f1c444e68` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #70 | `codex/records-allure-egalite-01-recipe-fix`   | `07f1c1fddc72` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #69 | `codex/records-allure-egalite-01-verification` | `c1dd0b419340` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #68 | `codex/allure-arrondi-01-verification`         | `e1a5fd505622` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #67 | `codex/chrono-minutes-01-recipe-fix`           | `4f5ba0a6a9ac` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #66 | `codex/chrono-minutes-01-verification`         | `aff3891bfa17` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #65 | `codex/sec-p1d-coach-mutations-fix`            | `bcbdf51c1465` | réservée par un autre agent | PR diagnostique Codex/Dot encore hors D1 ; lecture seule, ne pas fusionner.                                                                   |
| #64 | `codex/ux-e07-tablet-audit`                    | `55562120742e` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #63 | `codex/career-mvp02-selecteurs`                | `4986b6493fa2` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #62 | `codex/reports-e2e-selecteurs`                 | `b3c4f34daf41` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #61 | `codex/sec-p1d-coach-mutations`                | `03d5976c24c2` | réservée par un autre agent | PR diagnostique Codex/Dot encore hors D1 ; lecture seule, ne pas fusionner.                                                                   |
| #60 | `codex/reports-mvp03-minimal-query`            | `0d827690671c` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #59 | `codex/race-mvp02-apercu-prive`                | `9b62663e53db` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #58 | `codex/reports-mvp02-prive`                    | `3740a6531a03` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #57 | `codex/career-mvp02-brouillon-prive`           | `f5b99301d4b4` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #56 | `codex/sec-p1c-coach-revocation`               | `b257c3eb2def` | réservée par un autre agent | PR diagnostique Codex/Dot encore hors D1 ; lecture seule, ne pas fusionner.                                                                   |
| #55 | `codex/ingest01-fixtures-imports`              | `72d9a794b4c1` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #54 | `codex/sec-p0b-reprise-failclosed`             | `5da01fea37c4` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #53 | `codex/ux-e05a-premier-parcours`               | `0c2539aa972e` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #52 | `codex/sci03-pg-validation`                    | `45a06a9acd64` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #51 | `codex/sec-p0a-consentement-alertes`           | `20b21b5df1ed` | réservée par un autre agent | PR diagnostique Codex/Dot encore hors D1 ; lecture seule, ne pas fusionner.                                                                   |
| #50 | `codex/sec-p0b-reprise-consentement`           | `59a6831b771d` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #49 | `codex/sci01-validation-operationnelle`        | `1c020af754c7` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #48 | `codex/eng01-bornes-calculateur`               | `ba9e29e42f31` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #45 | `codex/phase2-candidat-integre`                | `937bbe30a32a` | doublon                     | PR diagnostique ; le contenu utile est déjà dans D1 ou déjà couvert. Ne pas fusionner.                                                        |
| #44 | `codex/phase2-consentement-e2e`                | `27624a5bcf89` | réservée par un autre agent | PR diagnostique Codex/Dot encore hors D1 ; lecture seule, ne pas fusionner.                                                                   |
| #43 | `cursor/phase2-audit-8-moteurs-841a`           | `a2958a1ed686` | intégrée                    | Déjà contenue dans 40e88079 ; exclusion Strava et refus de distance non finie/négative conservés.                                             |
| #42 | `cursor/phase2-integration-lot3`               | `f56bd90a83d5` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #41 | `cursor/phase2-parcours-securite`              | `c7fc6d7e43c2` | intégrée                    | Déjà contenue dans 40e88079.                                                                                                                  |
| #39 | `cursor/phase2-scientific-core-moteurs`        | `c8cf19c517ae` | intégrée                    | Déjà contenue dans 40e88079 ; les deux protections athlete-numerique.ts et les deux entrées handover-log.md restent.                          |
| #37 | `feature/benex-tests-integration`              | `5d9c517f2df7` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #36 | `codex/benex-donnees-absentes`                 | `f7bc620ce219` | réservée par un autre agent | Branche d’un autre agent, hors intégration de ce candidat.                                                                                    |
| #35 | `codex/benex-specifications-scientifiques`     | `3bed0316f198` | réservée par un autre agent | Branche d’un autre agent, hors intégration de ce candidat.                                                                                    |
| #34 | `cursor/benex-pole-b-produit-c4ab`             | `c3e7dd677b65` | à récupérer                 | Contribution encore hors du candidat commun ; à examiner après ce raccord.                                                                    |
| #33 | `codex/benex-parcours-espaces`                 | `653e2378b1c2` | réservée par un autre agent | Branche d’un autre agent, hors intégration de ce candidat.                                                                                    |
| #32 | `codex/benex-coaching-35`                      | `9b26b75ecc21` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #31 | `feature/benex-revue-securite`                 | `6c447b274076` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #30 | `feature/benex-revue-moteurs`                  | `9d4168668a72` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #29 | `cursor/benex-pole-c-infra-ce58`               | `9db0c4b5369c` | à récupérer                 | Contribution encore hors du candidat commun ; à examiner après ce raccord.                                                                    |
| #28 | `cursor/pole-c-infra-mobile-preprod`           | `6a2ae98fe415` | à récupérer                 | Contribution encore hors du candidat commun ; à examiner après ce raccord.                                                                    |
| #26 | `cursor/pole-a-moteurs-science`                | `cc5dd6979db6` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #25 | `feature/benex-pole-e-operations`              | `c796bd0fa176` | à récupérer                 | Contribution encore hors du candidat commun ; à examiner après ce raccord.                                                                    |
| #23 | `docs/asset-value-assurance`                   | `3e142bcf61e5` | à récupérer                 | Contribution encore hors du candidat commun ; à examiner après ce raccord.                                                                    |
| #19 | `cursor/benex-moteur-entrainement-3ed8`        | `ee1c0dc56470` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #18 | `cursor/benex-interface-claire-3ed8`           | `f39a72aa39be` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #17 | `cursor/benex-architecture-futuriste-3ed8`     | `15cf38662379` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #16 | `cursor/benex-jalon-coeur-3ed8`                | `c820b16e7c86` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #14 | `cursor/benex-v1-paiement-3ed8`                | `baf7ceef68c1` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #13 | `cursor/benex-second-facteur-3ed8`             | `f34e4883f6c3` | intégrée                    | La tête est un ancêtre du candidat commun (déjà dans D1).                                                                                     |
| #9  | `plateforme-internationale`                    | `77964bab4db7` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |
| #8  | `cursor/moteur-debordement-mobile-9b14`        | `0870259f227c` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |
| #7  | `cursor/athlete-coach-55ba`                    | `a0762c6353dd` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |
| #6  | `plateforme-v1-theme`                          | `17dcd424327a` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |
| #5  | `plateforme-v1-moteur`                         | `51d0099f7dbc` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |
| #3  | `claude/magical-mendel-65tgqs`                 | `deed5ef8c9a8` | réservée par un autre agent | Branche d’un autre agent, hors intégration de ce candidat.                                                                                    |
| #2  | `cursor/comeback-road-to-la-2028-fc90`         | `30f53091a144` | obsolète                    | Ancienne lignée plateforme / BENEX, antérieure à D1 ; le produit actuel ne part plus de cette tête.                                           |

### Totaux des pull requests

- intégrée : 17
- doublon : 23
- obsolète : 6
- à récupérer : 9
- réservée par un autre agent : 10

## Branches distantes actives hors tête de pull request

Les branches `backup/*` sont des copies de sûreté. Les branches déjà têtes de PR sont classées ci-dessus.

| Branche                                               | SHA            | Catégorie                   | Motif                                                              |
| ----------------------------------------------------- | -------------- | --------------------------- | ------------------------------------------------------------------ |
| ``                                                    | `f0ab6e4e47bc` | intégrée                    | Ancêtre du candidat commun.                                        |
| `archive-avant-refonte-application`                   | `36ebab712be7` | intégrée                    | Ancêtre du candidat commun.                                        |
| `backup/claude-candidat-20261230`                     | `68ac37ba8f73` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/claude-performance-lab-20261225`              | `697a266c06f8` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/claude-ux-pannes-20261230`                    | `acd2b7675964` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/feat-ia-fondations-91f4754`                   | `91f475431ce5` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/validation-combinee-pr39-pr43-0a2a0418`       | `0a2a04181810` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/validation-combinee-pr39-pr43-9681441`        | `9681441382ba` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/veille-benex-nocturne-20261223-3714da7`       | `3714da7598ed` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `backup/veille-benex-nocturne-20261224-8f4da43`       | `8f4da43be9ef` | obsolète                    | Copie de sûreté ; ne pas fusionner, ne pas supprimer.              |
| `chatgpt/coordination-execution-2027`                 | `852f4269c8aa` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `chatgpt/master-blueprint-2027`                       | `0a64dfa3c8e3` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `chatgpt/runax-reprise-2027`                          | `1651440a802f` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `chatgpt/sci03-lab-contract`                          | `e8d66b3e470e` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `chatgpt/science-rpe-01`                              | `d6e370876aa0` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `chatgpt/science-validation-matrix`                   | `87f35da185f6` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `claude/benex-candidat-unifie`                        | `e3a1d45daaae` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/benex-direction-technique`                    | `4c1aeeecf262` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/busy-pasteur-tz72ra`                          | `1635929fc30d` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/essai-disque-postgres`                        | `339e7a495df1` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/essai-postes-4`                               | `c8d76e98c8ae` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/relaxed-hamilton-r62znv`                      | `5027d3ab4e28` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/runax-audit-dev-8k40nr`                       | `ea5977b41944` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `claude/runax-l06-export-lisible`                     | `84cd323df6e1` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `codex/academy-mvp01-progress`                        | `7a391c80c034` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/adapter-contract01-fixtures`                   | `9901c9dcb5d4` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/api-mvp01-scopes`                              | `4818f978195a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/benex-athletic-20261218`                       | `5428ae7dd18c` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/benex-handover-continuite`                     | `aab09d005ed9` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/benex-v1-paiements`                            | `81186e0446d1` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/benex-v1-securite`                             | `f336d19d29c6` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/camps-mvp01-interest`                          | `881a8cff4041` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/career-mvp01-passport`                         | `c2187822cd00` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/charge-journal-resume-01-diagnostic-base`      | `a66f1c444e68` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/chrono-minutes-01-recipe-base`                 | `aff3891bfa17` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/coordination-reference-phase2`                 | `f03a3f6eb99b` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/eng01-diagnostic-base`                         | `937bbe30a32a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/enterprise-mvp01-roles`                        | `72a9f9b587dd` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/events-mvp01-calendar`                         | `1d32a127e469` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/integrations-readiness-2027`                   | `f7b487840063` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/ip-fonts-notices-2027`                         | `95b049c9b268` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/nutrition-mvp01-declared`                      | `70361f2e5896` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/perf01-selection-riegel`                       | `2d808996fe26` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/phase2-candidat-base`                          | `e2ec3f66f3c1` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/phase2-consentement-risque`                    | `1242ef84d58e` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase2-couverture-charge`                      | `3178671da061` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase2-fraicheur-bilan`                        | `49c57dc79f29` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase2-parite-prediction`                      | `9e9c939d204f` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase2-raccord-prediction`                     | `1e4b8db6d9fb` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase2-strava-dedoublonnage`                   | `68d275d15adf` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase3-architecture-ops`                       | `035141529ed6` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/phase3-performance-fixtures`                   | `0f1b7a677028` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/raccord-2027-02`                               | `9ea112991039` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/race-mvp01-splits`                             | `003af1a80a68` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/race-mvp02-diagnostic-base`                    | `003af1a80a68` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/records-allure-egalite-01-recipe-base`         | `c1dd0b419340` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/reports-e2e-selecteurs-diagnostic-base`        | `0d827690671c` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/reports-mvp01-charge-volume`                   | `0a491c2c23b9` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/reports-mvp02-diagnostic-base`                 | `0a491c2c23b9` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/reports-mvp03-diagnostic-base`                 | `3740a6531a03` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-datahub-import-refus-taille`             | `076550184c41` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-nav-sans-js-en`                          | `5cf19b30674f` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-qa-finalisation-2027`                    | `283cf546956a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-qa-pg-pool-300`                          | `6405b450b93d` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-qa-recap-en-json`                        | `47119ee9a60a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-qa-reponses-formulaires-2027`            | `74e370997d9d` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-reprise-claude-2027`                     | `3a66e24b1b30` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-sci-lecture-coherente`                   | `0d763bf8ee9a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-sci-rapprochement-revocation-lab`        | `44e4b5fbedbc` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-science-provenance-domaine-7j`           | `bdc0d0b53633` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-science-provenance-native`               | `cf50afd55d01` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-sec-accord-version-journal`              | `c6e3e863e53e` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-sec-p0-b-pg-conservation`                | `218a6622e4bf` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-ux-plus-destinations-bilingues`          | `9de0fdc0876b` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/runax-web-bureau-01`                           | `2388b00954d7` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sci02-riegel-references`                       | `49ead571d99c` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sci03-charge-references`                       | `662474bceb20` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-deploy-migration-guard`                    | `f92af3113a3c` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-deploy-startup-errors`                     | `546253980fd2` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-p0b-durable-proof-reference`               | `d6cd8d613ebb` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-p0b-durable-restart-fixture`               | `f03751f4f41a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-p0b-fix-diagnostic-base`                   | `59a6831b771d` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `codex/sec-p1c-diagnostic-base`                       | `20b21b5df1ed` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/sec-p1d-diagnostic-base`                       | `b257c3eb2def` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/sec-privacy-a-reference`                       | `7e7aa071750b` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/sec-privacy-b-reference`                       | `3ff2ce48fa67` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/startup-dataroom-01`                           | `735047345b78` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/strategy-competition-2027`                     | `6762acba25dd` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/strategy-ip-licences-2027`                     | `6a153730a0d6` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/strategy-ip-sbom-2027`                         | `7d6afd4b142a` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/strategy-privacy-readiness-2027`               | `6bc032aaae3d` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/strategy-unit-economics-2027`                  | `8b77064ebc65` | réservée par un autre agent | Travail Codex hors de ce raccord ; ne pas écraser.                 |
| `codex/ux-e07-tablet-diagnostic-base`                 | `937bbe30a32a` | doublon                     | Tête déjà ancêtre du candidat, ou diagnostic déjà absorbé dans D1. |
| `cursor/benex-athletic-reprise-3ed8`                  | `e67d6bf0ca38` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `cursor/benex-ecosysteme-p0-p1-20f1`                  | `483ec06d188c` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `cursor/benex-pole-d-qualite-91a0`                    | `bd1fe49c7026` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `cursor/handover-chatgpt-codex-630c`                  | `8f4b2c7803f9` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `cursor/phase2-reconciliation-v2`                     | `5ed165bca520` | intégrée                    | Ancêtre du candidat commun.                                        |
| `cursor/pole-d-qualite-securite-perf-d2c6`            | `64e756e87f18` | intégrée                    | Ancêtre du candidat commun.                                        |
| `cursor/validation-combinee-pr39-pr43`                | `9681441382ba` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `dot/runax-datahub-parse-invariants`                  | `2c3dd34d9542` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `dot/runax-datahub-trace-segments`                    | `9df5d0403023` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `dot/runax-dossier-decision-2027`                     | `51169d71f4fa` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-maturite-preuves-2027`                     | `02042f27631e` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-recovery-couverture`                       | `f98700feba09` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-relais-base-2139a759`                      | `2139a7592080` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `dot/runax-sci-risk-abstention`                       | `6bfef92b6bd5` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `dot/runax-sci03-v05`                                 | `23b91770efb6` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-ux-ci-relais-01`                           | `a68375c76042` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-ux-prototype-2027`                         | `2990ec9efae5` | à récupérer                 | Contribution Dot/ChatGPT à relire avant tout raccord ultérieur.    |
| `dot/runax-ux-raccord-2027`                           | `d56a93d6a0c5` | doublon                     | Déjà contenue ou recouverte par D1.                                |
| `feature/benex-reconciliation`                        | `6190cc40809c` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/challenges-and-recap`                        | `e2ec3f66f3c1` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/claude-runax-candidat-2027`                  | `40e88079bf2d` | réservée par un autre agent | Réservations Claude PUBLIC, SEC2, LAB2, ECO et lots bureau Claude. |
| `feature/codex-runax-qa-finalisation-2027-ci`         | `283cf546956a` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/codex-runax-qa-reponses-formulaires-2027-ci` | `74e370997d9d` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/codex-runax-reprise-claude-2027-ci`          | `3a66e24b1b30` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/codex-runax-web-bureau-01-ci`                | `2388b00954d7` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-audit-consentement-2027`           | `83d60471c179` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-carte-lectures-2027`               | `9b8f8f5bc4e4` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-consentement-historique-2027`      | `29b382927ac0` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-finalisation-2027`                 | `9b8f8f5bc4e4` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-finalisation-suite-2027`           | `a00bad89129c` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-finalisation-suite2-2027`          | `b6647ff66e54` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `feature/dot-runax-finalisation-suite3-2027`          | `3d3f5c41395b` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `feature/dot-runax-finalisation-suite4-2027`          | `1781248d1460` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-l06-candidat-2027`                 | `0baa89d78889` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-lab-conflit-affichage-2027`        | `904485895b25` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-recette-alias-2027`                | `92ecab83ac86` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-recette-railway-2027`              | `0621819fd1db` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-sci-date-tests-lab-2027`           | `7f9098dafde3` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-science-explication-2027`          | `9d452995891a` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-sec-p0a-http-lectures-2027`        | `976e797b78a1` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-sec-p0a-organisations-2027`        | `732c34f599c2` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-panne-bilan-dom-reel-2027`      | `56317454b99e` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-panne-parite-reelle-2027`       | `be367624b492` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-panne-pg-acquisition-2027`      | `5fad151c8a18` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-panne-pg-client-actif-2027`     | `764545d7afda` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-panne-recuperation-2027`        | `c4ec9468f217` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-plan-objectif-2027`             | `0797e842179b` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-profil-onboarding-2027`         | `6633ffb969d0` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/dot-runax-ux-recette-2027`                   | `98863abc2df2` | intégrée                    | Ancêtre du candidat commun.                                        |
| `feature/grok-super-lab-a`                            | `76ba38269989` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |
| `feature/runax-accord-journal-ordre-scientifique`     | `ffdc000e19a9` | intégrée                    | Ancêtre du candidat commun.                                        |
| `gh-pages`                                            | `8b8e227e7917` | réservée par un autre agent | Branche protégée ; aucune écriture GROK-01.                        |
| `grok/runax-candidat-commun`                          | `a9b160026ff5` | intégrée                    | Branche de ce candidat commun.                                     |
| `grok/runax-web-bureau-attente-claude`                | `d086c33c843e` | à récupérer                 | Lot Grok encore hors du candidat commun.                           |
| `main`                                                | `f0ab6e4e47bc` | réservée par un autre agent | Branche protégée ; aucune écriture GROK-01.                        |
| `plateforme-v1`                                       | `9163c332531f` | obsolète                    | Lignée ancienne sans pull request de raccord vers D1.              |

### Totaux des autres branches

- intégrée : 34
- doublon : 53
- obsolète : 17
- à récupérer : 11
- réservée par un autre agent : 34

## Intégrations de ce candidat

| Ordre | Élément                | SHA                                        | Résultat                                                            |
| ----- | ---------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| D1    | Base Claude            | `40e88079bf2db1178805debbca239fbb92a28c53` | Branche créée depuis ce SHA exact.                                  |
| a     | Candidat Grok          | `d6f39b32868ada1ff9a0e15f803fd8ca8842568e` | Avance rapide.                                                      |
| —     | P0-CI-01               | dates du 1er                               | Horloge figée ; « 1er » vérifié.                                    |
| b     | Tableau de bord Codex  | `2388b00954d74ee3488f3dae5679488a26c27d66` | Fusion sans conflit.                                                |
| c     | PR nº 75               | `cd7b186d2a6c6007bc94ff2c567fa55aa61ec6ac` | Fusion ; `app/mon-espace/page.tsx` garde Codex, histogramme ajouté. |
| d     | PR nº 41, nº 39, nº 43 | `c7fc6d7e`, `c8cf19c5`, `a2958a1e`         | Déjà dans 40e88079 ; rien à fusionner.                              |

Conflit PR nº 75 : `app/mon-espace/page.tsx` résolu en conservant la grille Codex (`runax-aujourdhui-grille`) et la pluralisation `{courses}`. `lib/i18n/textes/espace.ts` a fusionné tout seul : clés Codex et clés PR 75.
