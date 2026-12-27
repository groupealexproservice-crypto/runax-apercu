# BENEX ATHLETIC — matrice de décision Phase II

Direction : Alexandre Ben Amor. Coordination : Dot/Codex. Relevé définitif des CI autonomes du 26 décembre 2026, 21 h 50 Montréal. Périmètre gelé : aucun chantier fonctionnel nouveau ni fusion sans autorisation explicite.

## 1. Quatre PR : versions, dépendances et preuves

| PR | Tête exacte | Base exacte | Fichiers | Contrôles confirmés |
| --- | --- | --- | ---: | --- |
| [41](https://github.com/groupealexproservice-crypto/runax-apercu/pull/41) | `c7fc6d7e43c29177fc97d008a0af6bba50957d90` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | 11 | 4/4 ; 2050 unités, 556 PG, 404 JSON (18 exclus), 420 PG (2 exclus), Docker |
| [39](https://github.com/groupealexproservice-crypto/runax-apercu/pull/39) | `c8cf19c517ae05f21623db3653404b59e2b07fba` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | 82 | 4/4 ; 2117 unités, 556 PG, 400 JSON (18 exclus), 416 PG (2 exclus), Docker 0028 |
| [43](https://github.com/groupealexproservice-crypto/runax-apercu/pull/43) | `a2958a1ed686583e6bab317457927dd79974b190` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | 13 | 4/4 ; 2063 unités, 549 PG, 400 JSON (18 exclus), 416 PG (2 exclus), Docker |
| [44](https://github.com/groupealexproservice-crypto/runax-apercu/pull/44) | `27624a5bcf892f5a7cbe4fc4040c249f61d257ed` | `9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8` (archive #39/#43) | 9 | 4/4 ; 2146 unités, 556 PG, 402 JSON (18 exclus), 418 PG (2 exclus), Docker ; nouveau test consentement vert dans 4 configurations |

Toutes les PR sont ouvertes/non fusionnées. #44 est un **brouillon de validation uniquement**, jamais à fusionner sur l'archive ; auto-merge désactivée. Intégration réelle toujours à e2ec3f66. Les 5 branches de sauvegarde et les 6 branches correctifs Codex recontrôlées, SHA strictement identiques. La base 9681441 contient #39 et #43, PAS #41. CI autonomes et preuve de compatibilité textuelle ne sont pas CI commune.

Sources vérifiées : [#41](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176), [#39](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978), [#43](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767306), [#44 qualité/PG/JSON](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151), [#44 Docker](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342163). [Log JSON #44](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151/job/160920282033) : nouveau test 4,1 s desktop et 4,0 s mobile, tous deux réussis; 402 passés, 18 exclusions, aucun échec. [Log PG #44](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52044342151/job/160920281942) : 33 fichiers/556 tests PG, 418 Playwright réussis/2 exclus, nouveau consentement desktop 5,8 s/mobile 5,4 s, zéro échec. Les 4 contrôles #44 sont verts sur 27624a5. **16/16 CI autonomes sur les quatre PR.** La précédente tête 8d75ccd était rouge uniquement car deux-points typographiques NBSP; 27624a5 modifie 2 lignes de regex, aucune exigence de sécurité affaiblie.

## 2. Dépendances et intégration, uniquement après autorisation

Ordre officiel : base e2ec3f66 → PR41 c7fc6d7e → PR39 c8cf19c5 → PR43 a2958a1 → delta du correctif consentement et tests #44, **sans fusionner #44 ni modifier la sauvegarde**. Puis correctifs indépendants déjà développés avec déduplication d'ancêtres :

| Lot | SHA | Dépendance |
| --- | --- | --- |
| Consentement | `1242ef84d58eecf67a06a8c8946e58a1398fd41b` | 9681441 |
| Strava/dédoublonnage | `68d275d15adf9a7a4f45c03913a0c2b9cc64fed3` | 1242ef84 |
| E2E consentement et NBSP | `27624a5bcf892f5a7cbe4fc4040c249f61d257ed` | delta 1242ef84..27624a5 (ne pas répéter consentement) |
| Couverture charge | `3178671da061322e36a2ae85884ba49933f0f913` | 9681441 |
| Fraîcheur | `49c57dc79f296e8cccf4a5f817761da1fe3fe6cf` | 3178671 |
| Parité prédiction | `9e9c939d204f390badc2f793f10e2923ea42073d` | 1242ef84 |
| Raccord prédiction | `1e4b8db6d9fb7bc0168c7e403ed1b07dabefa5bb` | 9e9c939 |

Intersections des listes de fichiers GitHub : 41/39 = app/mon-espace/performance/page.tsx (hunks graphique responsive vs charge, conserver les deux) ; 39/43 = docs/operations/handover-log.md, master-backlog.md, lib/performance-lab/athlete-numerique.ts (conserver les deux historiques et Strava/finie/non négative) ; 39/44 = lib/serveur/intelligence.ts, tests/unit/intelligence-serveur.test.ts (dépendance #44 dérivée ; porter correctif après #39) ; 43/44 = lib/intelligence/assemblage.ts, tests/unit/audit-8-moteurs-recuperation-distinction.test.ts ; 41/43 et 41/44 sans intersection. Pas de conflit textuel détecté lors des trois git apply --check des deltas #41, couverture/fraîcheur, E2E sur arbre 68d275d ; patch Strava compatible avec raccord prédiction avant/après. Aucune fusion ou application réelle encore. Recontrôler le delta NBSP, aligner fatigue du jour second assembleur (test-only, sans nouveau moteur), puis rejouer validation de **toutes les contributions sur un SHA commun** avec preuve d'identité de l'arbre.

## 3. Matrice de contrôle transverse

| Critère | Preuve acquise | Porte candidat encore nécessaire |
| --- | --- | --- |
| Absence/refus/autorisation/retrait/réaccord | #44 JSON et PG desktop/mobile test réel : indice et signal selon accord, POST anonyme/autre compte/après retrait refusé par absence d'écriture, export no-store, effacement des bilans, mémoire dérivée non ressuscitée | Replay du scénario sur SHA commun |
| Isolation/API/TOTP | #41 quatre comptes, récap API session 401 anonyme, autre 0, accès sortie/admin/coach 404, rôle coach après affectation, TOTP faux refusé ; #44 export forcé au pseudo A conserve données B | Rejouer #41/#44 combinées, tests PG, limites confidentialité |
| Huit espaces | Journal #41 160890663501 : 32/32 checks route /espaces/{athlete,pro,admin,ai,academy,communaute,camps,performance}, FR/EN, desktop/mobile, code 200 et accessibilité. Scénarios journal, plan, coach, communauté, académie, pilotage et perf. | Tous checks sur SHA commun ; page stages n'est pas une preuve d'achat/activité commerciale |
| Historique/intégrité | #39 migration 0028 charge nullable, exact-set 0001–0028, préserve historiques, distingue zéro valide/null, aucune réécriture artificielle. #44 effacement bilans après retrait prévu par droit, pas suppression d'autres historiques. 5 sauvegardes Git vérifiées. | Sauvegarde/restauration base fictive sur candidat, cas migration ancienne/répétition, contrôles comptes/historique avant/après ; aucune lecture prod |
| Verrous commerciaux | Docker #39/#44 et combinaison : STRIPE_PAYMENTS_ENABLED, SHOPIFY_CHECKOUT_ENABLED, SHOPIFY_PRODUIT_PUBLIE, SHOPIFY_PLAN_MENSUEL_VERIFIE = false ; webhooks 404 ; #41 test direct coaching humain non achetable, 35 CAD HT | Tous sur SHA commun, aucune clé/commande réelle |
| Méthode scientifique | Voir matrice huit moteurs ci-dessous | Parité logique et tests terrain distincts, pas de certification clinique |

## 4. Huit moteurs — acceptations techniques et limites

| Moteur | Règle / correction | Limite et preuve requise |
| --- | --- | --- |
| Intelligence sportive | Contrat explicite quatre états; données autorisées, scores et signaux seulement si entrées valides | Parité pipeline page/contrat et tests complets sur candidat |
| Score performance | Pas de renormalisation pour données manquantes; Foster RPE×minutes, valeurs zéro mesurées conservées | Score heuristique, pas mesure de performance physiologique |
| Récupération | Composite 45 et fatigue déclarée 67, finalités distinctes, consentement, date historique, fatigue actuelle seulement si bilan du jour | Ne pas moyenner ni revendiquer calibration; aligner second assembleur avec règle produit fraîcheur |
| Adaptatif | Information manquante ne devient ni zéro ni conseil sûr, fatigue brute autorisée; signal nul sans consentement; couverture quotidienne requise pour comparaison | Régression cas absence/refus/retrait, charge partielle, absence de séance; pas décision médicale |
| Athlète numérique | Distance finie/non négative, course autorisée, exclusion Strava avant dédoublonnage, historique propriétaire intact | Sources exclues ne modifient pas les mesures incluses |
| Prédicteur | Modèle Riegel 1981 version 3, exposant 1,06; gardes communes et provenance réelle, même objet Lab/IA pour mêmes entrées; jours sans séance exclusifs. 2152 tests modèle, 36 raccord services JSON. | Marges 3/6/8 % illustratives non calibrées; confiance descriptive, pas probabilité; pas correction dénivelé, pas extrapolation clinique. PG et candidat à rejouer |
| Risque | Fatigue entière valide 1–5 avec accord explicite, fraîcheur du jour; charge/monotonie/ACWR descriptifs; aucune donnée inconnue convertie en repos | Pas de prédiction individuelle de blessure, pas signal après révocation |
| Hub | Origines autorisées dédoublonnées avant calcul; données Strava exclues ne masquent pas saisies, journal propriétaire inchangé; 2157 tests | Tests partagés PG et parcours commun, déduplication/isolement |

Références et cas numériques : [matrice scientifique d'origine](https://github.com/groupealexproservice-crypto/runax-apercu/blob/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8/docs/science/matrice-validation-8-moteurs.md), [dossier complet](./dossier-phase2-codex.md), [passation](./handover-chatgpt-codex.md). Les tests ne prouvent pas la validité clinique/scientifique de tous les moteurs.

## 5. Protocole de restauration et décision

Après autorisation : candidat **isolé**, aucune écriture production, données fictives uniquement, base et clés jetables. Exécuter le workflow versionné `.github/workflows/preproduction-compose.yml` (rejouer sur le SHA exact du candidat) : Docker build/up nom et port isolés ; santé, noindex, absence secret, 4 flags faux et 404 webhooks ; smoke Chromium. Vérifier `SELECT version FROM schema_migrations ORDER BY version` via `node scripts/verifier-schema-migrations.mjs` ; migration 0028 nullable, scénario 0027→0028 et idempotence. Générer clé éphémère, `npm run preprod:sauvegarder`, `npm run sauvegarde:controler`, restaurer dans base vierge distincte `runax_preprod_restore` via `npm run preprod:restaurer -- --fichier <archive> --base runax_preprod_restore` et URL jetable, comparer manifeste/table/lignes/exact-set. `npm run preprod:retour -- --commit <SHA>` simulation à blanc seulement, revérifier santé/404, arrêter uniquement pile jetable. Conserver logs/SHAs et empreintes ; aucune suppression branche ou données réelles. Sur 9681441 cette procédure a réussi (67 tables/32 lignes, versions exactes, rollback à blanc). Refaire sur candidat; preuve historique ne vaut pas preuve candidate.

**Verdict 21 h 50 : GO CONDITIONNEL pour construire et valider le candidat isolé uniquement après autorisation explicite du fondateur ; NO-GO pour toute fusion actuellement et toute production.** Les quatre PR ont atteint 16/16 CI autonomes vertes, les 4 parcours consentement réels ont réussi et les 5 archives sont intactes. Les tests communs de #41/#39/#43, delta #44 et six correctifs restent à exécuter sur un SHA candidat issu de l'ordre prévu ; aligner second assembleur frais et rejouer les tests PG dédiés. Aucun ajout de fonctionnalité, aucune fusion sans accord, aucune production ni dépense. Si anomalie réelle, correction ciblée avec preuve, sans nouveau chantier fonctionnel.
