# BENEX ATHLETIC — décision technique finale Phase II

27 décembre 2026, 03 h 46 UTC / 26 décembre, 22 h 46 HNE. Responsable : Dot, coordination Codex.

**Verdict : GO technique pour soumettre le candidat à une intégration officielle contrôlée et expressément autorisée ; NO-GO pour toute fusion immédiate, production, activation commerciale ou dépense.** Le candidat est stabilisé et figé ; aucun commit supplémentaire nécessaire pour les critères approuvés. Les risques scientifiques et de robustesse listés ci-dessous ne constituent pas une validation clinique ni une certification de lancement.

## 1. Identité et intégrité

- Branche : `codex/phase2-candidat-integre`. SHA définitif [937bbe30a32aa706906d29ee9a587b0e81dba5be](https://github.com/groupealexproservice-crypto/runax-apercu/commit/937bbe30a32aa706906d29ee9a587b0e81dba5be), arbre `86457442bdcdbef8af22593f1aa10cd64c1547f0`.
- [PR 45 diagnostique](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45), ouverte, brouillon, non fusionnée. Elle ne doit jamais être fusionnée. Base isolée `codex/phase2-candidat-base` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.
- GitHub Actions a réellement testé le merge-ref virtuel `8e4f4d662ecf58e55ecb74ecd7ef8949251814a0` dans les quatre journaux. [Comparaison du head au checkout](https://github.com/groupealexproservice-crypto/runax-apercu/compare/937bbe30a32aa706906d29ee9a587b0e81dba5be...8e4f4d662ecf58e55ecb74ecd7ef8949251814a0) : +1/0, **zéro fichier modifié**. Même arbre, aucun merge de branche réelle. Candidate vs base officielle +40/0, 121 fichiers changés.
- Ancêtres PR 41/39/43 conservés dans trois merges du candidat, puis deltas Codex, correctifs et test de #44. Voir [matrice de dépendances préparatoire](https://github.com/groupealexproservice-crypto/runax-apercu/blob/925474d1f097e39043a447ba9c3fb840b2b47137/docs/operations/matrice-decision-phase2-codex.md) et [journal intégral](./validation-candidat-phase2-codex.md).

| PR | SHA exact précédent | Qualité | PG | JSON navigateur | PG navigateur |
|---|---|---:|---:|---:|---:|
| 41 sécurité/parcours | c7fc6d7e43c29177fc97d008a0af6bba50957d90 | 2050 | 556 | 404 | 420 |
| 39 contrat scientifique/migration | c8cf19c517ae05f21623db3653404b59e2b07fba | 2117 | 556 | 400 | 416 |
| 43 huit moteurs | a2958a1ed686583e6bab317457927dd79974b190 | 2063 | 549 | 400 | 416 |
| 44 consentement | 27624a5bcf892f5a7cbe4fc4040c249f61d257ed | 2146 | 556 | 402 | 418 |
| **45 candidat final** | **937bbe30a32aa706906d29ee9a587b0e81dba5be** | **2188** | **581** | **406** | **422** |

Les résultats autonomes sont historiques ; seules les preuves communes de la dernière ligne fondent le verdict. Les inventaires attendus sont atteints sans retirer de tests. PR 44 demeure diagnostique, ne jamais fusionner vers l'archive.

## 2. Matrice finale — 4/4 contrôles CI communs

| Contrôle | Résultat vérifié sur le même arbre | Preuve |
|---|---|---|
| Qualité | 2188/2188 unitaires, 176 fichiers, TypeScript/lint/format/verif et 103 pages compilées | [job 160939351177](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939351177) |
| PostgreSQL | 581/581 tests (36 fichiers), migrations, restauration chronométrée, migration historique répétée, contrôle démarrage ; 422 parcours PG, 2 exclusions techniques, zéro échec | [job 160939351227](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939351227) |
| Navigateur JSON | 406 parcours, 18 exclusions techniques, zéro échec | [job 160939350885](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939350885) |
| Docker isolé | santé, noindex, verrous false, webhooks 404, smoke 1/1, 28 migrations exactes, restauration manifeste et retour arrière à blanc, pile détruite | [job 160939351004](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250974/job/160939351004) |

828 parcours JSON/PG réussis ; 20 exclusions prévues par partition entre stockages, non des échecs ignorés. Les quatre contrôles individuels sont success, les deux workflows [52050250957](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957) et [52050250974](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250974) completed/success.

### Huit moteurs : vérification informatique, non validation clinique

| Moteur | Invariants et preuve |
|---|---|
| Intelligence | agrégation, filtres autorisés avant projections, cohérence tests moteur 32/32, service 4/4, convergence 6/6 |
| Score de progression | pas de renormalisation ; null si couverture incomplète ; unité 6/6 invariants comparabilité et E2E 4/4 état métier |
| Récupération | consentement, rapport actuel seulement, valeurs 45 et 67 distinctes ; distinction 6/6, fraîcheur 5/5 |
| Entraînement adaptatif | couverture charge 4/4, journal autorisé, pas d'application de décision autonome |
| Athlète numérique | sport/origine/doublons autorisés avant lecture, volume 1/5,5 km confirmé E2E, non-interférence 11 JSON + 11 PG |
| Prédiction | Riegel commun versionné, 6 parité, 8 services JSON/7 PG, limites et bornes, pas de probabilité clinique |
| Risque | charge disponible seulement, consentement et signalements filtrés ; tests du noyau 9/9, correctifs huit moteurs 14/14, aucun diagnostic |
| Hub | journal autorisé par compte, compte A 1 séance/5500 m, compte B 0/0, Strava exclu sans masquer les sorties autorisées |

Compléments : la matrice historique d'audit est conservée comme baseline, non comme attestation de code finale ; les tests ci-dessus sont lus dans les logs finaux. Les formules, pondérations, catégories et intervalles sont des estimations heuristiques nécessitant validation empirique et revue indépendante. Aucun moteur déclaré cliniquement validé ou entièrement terminé.

### Huit espaces, sécurité, consentement

- 64 contrôles de réponse 200 et WCAG automatisés sur les huit espaces (8 × FR/EN × desktop/mobile × JSON/PG). Ce n'est pas un audit exhaustif de conformité accessibilité.
- 4/4 parcours consentement : absence, refus, accord, retrait, rejeu direct serveur, réaccord sans résurrection de mémoire, dernier état, isolation A/B et export. 4/4 parcours renforcés Athlète/Lab/Intelligence/admin/coaching et 4/4 TOTP, PG RBAC 7/7.
- Q : le test renforcé vérifie-t-il seulement du texte ? Non. Le scénario crée une vraie sortie, contrôle 1 séance et 5,5 km, récap API 1/5500, puis `data-etat=indisponible` relié à l'état du moteur, vérifie le texte et l'absence de /100 ; l'autre compte vérifie vide, 0/0, absence /100, URL 404. Le test unitaire direct exige `valeur=null`, facteur journal-insuffisant, état indisponible et diagnostic false. [Moteur](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/intelligence/performance-score.ts#L97-L142), [test unitaire](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/tests/unit/intelligence-moteurs.test.ts#L128-L135), [E2E](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/tests/e2e/parcours-espaces.spec.ts#L139-L170).
- Premier candidat b47a4f32 : 2/4 contrôles verts, JSON 404/18/2 et PG 420/2/2 ; même assertion historique sur quatre combinaisons, retries inclus. Corrigée uniquement via assertion métier renforcée + document ; aucun moteur modifié, 35 ciblés locaux réussis, navigateur local bloqué avant assertions, quatre CI ultérieures réelles vertes.

## 3. Restauration et intégrité des données

- Postgres 16 : migration 0028 rend charge nullable sans réécrire zéros historiques ; cinq tests spécifiques, passage vide et transition 0027→0028. Migration complète, seconde application sans effet.
- Exercice `npm run sauvegarde:exercice -- --sorties 50000` : **67 tables, 50 333 lignes fictives**, sauvegarde chiffrée 1 413 803 octets ; restauration en 1,04 s sur runner et contenu identique au manifeste. Base non vide, mauvaise clé, altération du fichier refusées. Cible du fichier altéré restée vierge.
- `npm run donnees:repetition` : deux répétitions, cinq empreintes égales, empreinte globale `65753564ed3fc4732c41facf1b9d54c6eeba1a91ebe1e48e08c4d06169e272ab`, second import refusé. Données fictives uniquement.
- Docker : sauvegarde chiffrée SHA256 `b223aa285199255fccf21b891314c63dcadf54743c009bdade7ff3a94339e223`, **67 tables/32 lignes** vérifiées, versions 0001–0028 avant et après, 4 flags false, webhooks 404, smoke 1/1, rollback simulé uniquement. Mesure en CI, pas engagement de temps de restauration production.
- Les quatre drapeaux `STRIPE_PAYMENTS_ENABLED`, `SHOPIFY_CHECKOUT_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE` restent false ; prix de référence 35 CAD HT vérifié, aucun paiement.

## 4. Risques résiduels et missions séparées

1. Calibration : score, signaux de charge/risque, fatigue et prédiction ne sont pas des évaluations médicales ; les marges 3/6/8 % sont descriptives, pas des intervalles probabilistes ; pas d'inférence de repos sur journal absent.
2. Validation infrastructure : uniquement fixtures et préproduction jetable, pas de preuve de données historiques réelles ni de charge réelle, ni de reprise d'une production. RTO mesuré sur fixtures seulement.
3. Qualité : 20 exclusions techniques explicites, tests automatisés d'accessibilité non exhaustifs, sécurité testée selon scénarios et non audit externe.
4. COORD-01 a examiné les entrées hors domaine [backlog indépendant](https://github.com/groupealexproservice-crypto/runax-apercu/blob/a01932c7bfb60886621e891c21d8a26470f254b8/docs/science/research-backlog.md). Revue de portée Codex : prédicteur sportif filtre source/cible non finies et résultat non entier sûr ; Lab appelle même méthode. Calculateur d'allure public : reproduction lecture seule avec 309 chiffres « 9 » produit Infinity interne et affiche « — » ; avec 307 chiffres la durée finie astronomique produit un texte incohérent (notation scientifique dans les heures). Il s'agit d'une anomalie UX hors domaine réelle et préexistante, non d'une régression du candidat ni d'une erreur des huit moteurs ; aucune donnée persistée ni valeur non finie rendue. ENG-01 : correction indépendante du bornage, garde Riegel et message explicite à réaliser avant production ; ne pas modifier le candidat figé uniquement pour une réserve périphérique de ce type. Aucun GO production. RPE 0 rejeté par validation entrée 1–10, migration JSON et contrainte PG ; chargeSeance null, lecture canonique conserve état, synthèse persistée null si insuffisante/incomplète ; aucun zéro artificiel démontré. SCI-01 reste revue scientifique indépendante (échelle et interprétation). Ne pas réécrire données historiques.

## 5. Branches protégées et procédure d'intégration future

Refs revérifiées après quatre CI : main `f0ab6e4e47bceef0ec535086a06dfbde30572519`, gh-pages `8b8e227e7917ba36f2532be692d7c9b796210271`, intégration officielle `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`, base diagnostique idem. PRs 39/41/43/44 non fusionnées, têtes originales inchangées, 44 et 45 brouillons.

Les cinq archives exactes demeurent : 91f475431ce5948b2d565be5aaf2fabce2e85442 ; 8f4da43be9ef78786a0412f672342a8ab7fdde0a ; 3714da7598ed3b5fccb89996da52d7b936e18792 ; 0a2a041818108ce8cebbf4957c9b2693e6c69944 ; 9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8.

**Seulement après nouvelle autorisation expresse du fondateur** : 1) revérifier refs, protections et branche officielle toujours au SHA de base, préserver une sauvegarde avant toute intégration; 2) préparer une nouvelle PR officielle distincte du diagnostic depuis le candidat figé, et démontrer identité de l'arbre testé au futur checkout. Si base change ou conflit, pas d'intégration automatique, refaire audit/4 CI sur nouvel arbre; 3) revue et validation des quatre contrôles, puis décision explicite; 4) établissement du protocole de retour arrière, restaurer uniquement une base vierge issue de sauvegarde vérifiée, préserver la source et les données historiques, n'utiliser aucun secret/serveur réel dans ce cycle. Ne jamais fusionner #44 ou #45 dans leur base d'archive/diagnostique. Aucun déploiement ni commercialisation compris dans ce GO technique.

## 6. Coordination et mémoire commune

[Registre unique #46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46), DOT-P2-VALIDATION prise en charge déclarée. COORD-01 Codex a livré [a01932c7](https://github.com/groupealexproservice-crypto/runax-apercu/commit/a01932c7bfb60886621e891c21d8a26470f254b8) sur branche documentaire indépendante `codex/coordination-reference-phase2` : cinq nouveaux index + registre qualité existant, six chemins vérifiés. Aucun fichier de code changé; réception de ChatGPT non présumée. Documentation décisionnelle sur `codex/benex-handover-continuite` seulement.

**Conclusion : candidat 937bbe30 figé, 4/4 CI communes vertes, prêt pour décision d’intégration, sans exécution officielle. Phase III distincte et réservée aux missions indépendantes ; aucune modification du candidat, de main, gh-pages, production, paiements ou automatisations existantes.**
