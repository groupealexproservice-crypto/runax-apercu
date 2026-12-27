# BENEX ATHLETIC — dossier candidat Phase II (provisoire)

Direction : Alexandre Ben Amor, Founder & CEO. Coordination : Dot/Codex. Date du relevé : 26 décembre 2026, Montréal. **Dossier de validation, pas de mise en production. Verdict actuel : NO-GO tant que les preuves communes et les correctifs restants ne sont pas validés.**

## 1. Périmètre gelé et sauvegardes

- Intégration : `feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.
- Cinq références de sauvegarde vérifiées par nom et SHA intégral : [inventaire et passation](./handover-chatgpt-codex.md#9-sauvegarde-complète-vérifiée--26-décembre-2026-20-h-22-hne). Aucune perte de commit constatée. Les archives restent intactes.
- [Combinaison 9681441](https://github.com/groupealexproservice-crypto/runax-apercu/commit/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8) contient #39/#43, **pas #41**. Ne pas confondre cette branche de travail sauvegardée avec le candidat des trois PR.

## 2. Preuves CI exactes (avant intégration)

| Lot | Tête | Qualité/unitaires | PG | Playwright JSON/PG | Docker |
| --- | --- | --- | --- | --- | --- |
| [#41](https://github.com/groupealexproservice-crypto/runax-apercu/pull/41) parcours & sécurité | c7fc6d7e | 2050, vert | 556 | 404/420 (+18/+2 exclusions techniques) | Vert |
| [#39](https://github.com/groupealexproservice-crypto/runax-apercu/pull/39) Scientific Core & 0028 | c8cf19c5 | 2117, vert | 556 | 400/416 (+18/+2 exclusions techniques) | Vert |
| [#43](https://github.com/groupealexproservice-crypto/runax-apercu/pull/43) huit moteurs | a2958a1 | 2063, vert | 549 | 400/416 (+18/+2 exclusions techniques) | Vert |
| Combinaison 9681441 | 9681441 | Local 2138 déclaré sur prédécesseur; non réexécuté CI sur cette tête | 556 déclarés sur prédécesseur | Non attesté sur ce SHA | Vert |

Journaux : [#41 qualité/parcours/PG](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176), [#41 Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142268), [#39 qualité/parcours/PG](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978), [#39 migration/restauration](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702917), [#43 qualité/parcours/PG](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767306), [#43 Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767345), [combinaison Docker log](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52037202646/job/160897343371).

**12/12 contrôles CI des trois PR autonomes verts** au 26 décembre, 20 h 38 HNE. [Journal PostgreSQL #43](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767306/job/160895933649) : 32 fichiers/549 tests PG, 416 parcours réussis, 2 exclusions ; fin 01:38:04 UTC. Aucun verdict sur le SHA commun.

La CI Docker de 9681441 prouve la présence exacte des migrations 0001-0028 avant et après restauration, 67 tables/32 lignes restaurées, santé healthy, les quatre drapeaux faux, deux webhooks 404, 1 smoke navigateur réussi et retour arrière à blanc. Elle ne prouve pas les parcours complets ni la cohérence à trois têtes.

## 3. Correctifs Codex hors branches Grok

| Périmètre | Base | Publication | Tests réellement exécutés | Validation manquante |
| --- | --- | --- | --- | --- |
| Consentement, garde serveur, dérivées, cache, séances manquées | 9681441 | [1242ef84](https://github.com/groupealexproservice-crypto/runax-apercu/commit/1242ef84d58eecf67a06a8c8946e58a1398fd41b) | 36 ciblés; 2146 unités; typecheck/lint/verif | Browser/Postgres réel, test concurrent retrait et accès |
| Couverture de charge, null/repos et monotonie/ACWR | 9681441 | [3178671](https://github.com/groupealexproservice-crypto/runax-apercu/commit/3178671da061322e36a2ae85884ba49933f0f913) | 200 ciblés; 2142 unités; typecheck/lint ciblé/format | Tests communs sur candidat |
| Dédoublonnage Strava avant calcul IA | 1242ef84 | [68d275d](https://github.com/groupealexproservice-crypto/runax-apercu/commit/68d275d15adf9a7a4f45c03913a0c2b9cc64fed3) | 6 rouges, 11/11 ciblés, 2157 unitaires, typecheck/lint/format | PG réel / candidat |
| Fraîcheur bilan | 3178671 | [49c57dc](https://github.com/groupealexproservice-crypto/runax-apercu/commit/49c57dc79f296e8cccf4a5f817761da1fe3fe6cf) | 3 rouges, 142 ciblés, 2147 unitaires, typecheck/lint | Second assembleur et candidat |
| Parité moteur prédiction | 1242ef84 | [9e9c939](https://github.com/groupealexproservice-crypto/runax-apercu/commit/9e9c939d204f390badc2f793f10e2923ea42073d) | 6 régressions rouges, 59 ciblés, 2152 unitaires, typecheck/lint/verif | Raccord publié ci-dessous ; tests communs |
| Raccord prédiction des services | 9e9c939 | [1e4b8db](https://github.com/groupealexproservice-crypto/runax-apercu/commit/1e4b8db6d9fb7bc0168c7e403ed1b07dabefa5bb) | 6 rouges, 36 ciblés, typecheck; parité services réel JSON | PG, navigateur et suite commune |
| Consentement E2E réel | 1242ef84 | [8d75ccd](https://github.com/groupealexproservice-crypto/runax-apercu/commit/8d75ccd265274a913ce2d12da36f38b3a4accaeb) / [PR44 brouillon](https://github.com/groupealexproservice-crypto/runax-apercu/pull/44) | TS/lint/Prettier/build; 2 lancements échoués avant assertions (Chromium indisponible / CDN403) | CI réelle [52038959500](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52038959500) qualité 2146, PostgreSQL unitaire 556 verts ; parcours JSON/PG 2 échecs chacun (NBSP), correctif test en cours ; [Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52038959269) vert |

Les deux branches 68d275d et 49c57dc contiennent respectivement 1242ef84 et 3178671 dans leur historique. Ne pas les porter deux fois. PR44 est ouverte **uniquement pour diagnostic**, base archive 9681441, jamais à fusionner, auto-merge désactivé. Runners GitHub standard public gratuits. Tests locaux exécutés sur clones isolés, aucune prétention de CI pour les commits marqués `[skip ci]`. Pas d'activation commerciale, fusion, dépense ni suppression de branche.

## 4. Direction scientifique et critères

Les huit moteurs sont maintenus : intelligence sportive, score performance, récupération, entraînement adaptatif, athlète numérique, prédicteur de course, moniteur de risque, hub de données. Aucun n'est certifié scientifiquement par les seuls tests.

- 45 = indice composite du dernier bilan, 67 = score inversé de fatigue déclarée ; modèles distincts, sans unité, non calibrés. Aucun arbitrage vers la valeur favorable, ni moyenne entre eux. Le conseil utilise fatigue brute autorisée et pertinente dans le temps. Un consentement absent, refusé, périmé ou retiré doit empêcher lecture ou utilisation des dérivées.
- Foster : RPE × minutes, charge partielle/inconnue non comparable, valeur nulle mesurée distincte de l'absence de saisie. Monotonie/strain non calculés si couverture quotidienne inconnue. ACWR descriptif uniquement avec données nécessaires; pas prédiction individuelle de blessure.
- Même entrées autorisées, même calcul, indépendamment des doublons Strava; conserver journal propriétaire et export. Un ancien bilan historique ne déclenche pas conseil de fatigue actuelle.
- Réserve de parité du prédicteur : divergence de confiance/marges entre Lab et Intelligence selon âge de l'effort et interruption. Modèle commun et raccord publiés, égalité de résultats complets démontrée sur JSON fictif; vérifier sur le candidat sans inventer de calibration des intervalles.
- Voir [matrice et sources scientifiques](https://github.com/groupealexproservice-crypto/runax-apercu/blob/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8/docs/science/matrice-validation-8-moteurs.md) et passation pour références, tests et limites.

## 5. Procédure séquentielle (aucune exécution de fusion autorisée à ce stade)

1. Figer SHA de la base et des trois PR + correctifs. Exiger les preuves CI exactes. Conserver cinq archives. Demander autorisation explicite du fondateur avant intégration.
2. Candidat dédié après approbation : #41 → #39 → #43 ; préserver graphe responsive et charge scientifique de #41/#39, filtre Strava et distance finie/non négative + deux journaux/backlog #39/#43. Porter ensuite les correctifs indépendants à partir de leur diff contrôlé; dédoublonner les commits ancestraux, ne pas fusionner archive ou branche de travail entière sans revue. Ne pas mélanger d'autres PR.
   Compatibilité prouvée sans fusion ni application : trois commandes `git apply --check` (deltas e2ec3f66..c7fc6d7, 9681441..49c57dc et 1242ef84..8d75ccd) sur arbre 68d275d réussissent, code 0 ; aucun chevauchement entre ces lots. Conserver ordre officiel depuis e2ec3f66. Après 3 PR, porter 1242ef84, 68d275d, delta E2E seul 1242ef84..8d75ccd, 3178671, 49c57dc, 9e9c939 puis raccord 1e4b8db (ne pas répéter consentement ancestral), et aligner le second assembleur sur la fatigue du jour. Second assembleur test-only à aligner sur fatigue du jour ; Le raccord 1e4b8db distingue désormais jours d'historique inclusifs/jours sans séance exclusifs, source réelle ; `git apply --check` du patch Strava avant/après, code 0. Ces contrôles de patch ne valent pas preuve de build commun.
3. Sur un SHA candidat commun : workflows versionnés `.github/workflows/plateforme-ci.yml` et `.github/workflows/preproduction-compose.yml` ; Node22/Postgres16, npm ci, lint/typecheck/format/test/verif/build ; migration deux fois et exact-set, test:postgres, sauvegarde:exercice, donnees:repetition, Playwright Chromium bureau/mobile JSON et PostgreSQL avec données fictives et exclusions justifiées. Tests négatifs de consentement via actions réelles, isolation A/B, retrait, cache; vérifier aucune recommandation dérivée et aucune fuite. Aucune donnée réelle.
4. Compose nom/port jetables, 4 flags faux, santé, paiement 404, noindex, navigateur, backup/restauration base jetable distincte, manifeste et ensemble migrations exact, rollback dry-run, arrêter pile jetable. Aucune production.
5. Rapporter résultat des quatre jobs et des tests supplémentaires sur SHA commun, toutes erreurs réelles, anomalies et incertitudes, puis décision de préproduction. Validation clinique et terrain séparée. Ne pas annoncer version finale sans preuve.

## 6. Restrictions et décision

Aucune fusion (même locale candidat) ni mise en production, activation Shopify/Stripe, encaissement, dépense, suppression de branche, force push ou réactivation auto-merge sans autorisation explicite. Ne pas solliciter Grok sauf nécessité technique. Le verrou commercial reste fermé.

Le dossier est actualisé en fonction des preuves vérifiées ; le fondateur n'est sollicité que lorsqu'une décision réelle est nécessaire.

### Relevé PR44 — 21 h 00

[JSON](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52038959500/job/160902941514): 400 réussis, 18 exclusions, 2 échecs. [PG](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52038959500/job/160902941046): 556 tests unitaires PG verts ; parcours 416 réussis/2 exclus/2 échecs. Qualité et Docker verts. Les 4 échecs navigateur concernent exactement la même ligne du nouveau test (regex avant deux-points ASCII alors que rendu NBSP « Indice estimé : 40/100 »). Ne pas conclure à une régression du produit ni à la validation du test complet : les assertions serveur/retrait/isolation après cette étape n'ont pas encore été exercées. Correction typographique seule en cours sur branche PR44, aucune fusion. Le dossier demeure NO-GO.

Correction vérifiée à distance : [27624a5bcf892f5a7cbe4fc4040c249f61d257ed](https://github.com/groupealexproservice-crypto/runax-apercu/commit/27624a5bcf892f5a7cbe4fc4040c249f61d257ed), nouveau SHA PR44 base archive inchangée, brouillon non fusionné. Seulement lignes 73 et 78 du fichier E2E : espace ASCII remplacé par classe `[ \u00a0]` avant deux-points, autres caractères/score/contrôles sécurité conservés. Nouvelle [CI qualité/PG/parcours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151) et [Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342163) en file à ce relevé, sans résultat attribué à la nouvelle tête. Le dossier reste NO-GO.

## Verdict CI autonome final — 26 décembre, 21 h 50 HNE

PR44 tête définitive actuelle **27624a5bcf892f5a7cbe4fc4040c249f61d257ed**, base archive 9681441, brouillon non fusionné, auto-merge faux. [Qualité/PG/parcours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151) + [Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342163) 4/4 verts. 2146 unitaires, 556 tests PG (33 fichiers), 402 parcours JSON/18 exclus, 418 parcours PostgreSQL/2 exclus, zéro échec. Nouveau test consentement réel : JSON desktop 4,1s/mobile 4,0s ; PG desktop 5,8s/mobile 5,4s. [Log PG](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151/job/160920281942) confirme passage du scénario complet. Docker : migrations exactes/restauration, health, 4 drapeaux faux, webhooks 404, smoke, retour à blanc. **16/16 CI autonomes** #41/#39/#43/#44 verts. [Matrice et décision](https://github.com/groupealexproservice-crypto/runax-apercu/blob/925474d1f097e39043a447ba9c3fb840b2b47137/docs/operations/matrice-decision-phase2-codex.md).

GO conditionnel pour préparer et valider candidat isolé selon manifeste, **uniquement après autorisation écrite du fondateur**. Ne jamais fusionner PR44 à sa base archive. NO-GO pour production et activation commerciale. Le candidat à SHA commun n'existe pas encore; aucune fusion n'a été effectuée. Les résultats autonomes ne dispensent pas de tous les tests communs, consentement, isolation, historiques, 8 espaces, migration/restauration et conformité scientifique (pas validation clinique).
