# OPS-INTEG-2027-PLAN — préparation de raccord, aucune exécution

**Statut : À VÉRIFIER, NO-GO production.** Snapshot du 27 décembre 2026 UTC, registre [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46), attribution [8112448102](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112448102), réservation 8112454039. Matrice actualisée de l'[inventaire](phase3-inventaire-ecosyteme-recette.md) et de l'annexe maturité. Ce document concerne seulement les contributions techniques disponibles ; il ne vaut ni feu vert global, ni intégration, ni annonce commerciale, ni validation scientifique empirique.

## Références immuables et portes CI

Toutes les comparaisons sont faites avec le candidat Phase II figé **937bbe30a32aa706906d29ee9a587b0e81dba5be**, arbre **86457442bdcdbef8af22593f1aa10cd64c1547f0**. Ne pas remplacer ces refs par les têtes mobiles lors d'une future revue. Les 9 PR suivantes constatées ouvertes, DRAFT, merged=false ; #45 cible e2ec3f66, #54 cible 59a6831b, les autres ciblent exactement 937bbe30. Elles sont des diagnostics : ne jamais les fusionner. Les têtes actuelles sont :
- [#45](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45) : `937bbe30a32aa706906d29ee9a587b0e81dba5be` ; base `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.
- [#48](https://github.com/groupealexproservice-crypto/runax-apercu/pull/48) : `ba9e29e42f315543cbc42b8bd5fc578113f63ff1` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#49](https://github.com/groupealexproservice-crypto/runax-apercu/pull/49) : `1c020af754c788c46c46e2c258893829ef4641e9` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#50](https://github.com/groupealexproservice-crypto/runax-apercu/pull/50) : `59a6831b771d38115f7acdb41f919359bfe24f7a` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#51](https://github.com/groupealexproservice-crypto/runax-apercu/pull/51) : `20b21b5df1ed2ffe323b6bebded2f2d5a673591c` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#52](https://github.com/groupealexproservice-crypto/runax-apercu/pull/52) : `45a06a9acd641dc6f1f05e2b404fd5333d87c218` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#53](https://github.com/groupealexproservice-crypto/runax-apercu/pull/53) : `6b649516551f75c1f1be65f8aa455eebb3752d73` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- [#54](https://github.com/groupealexproservice-crypto/runax-apercu/pull/54) : `5da01fea37c4f8b5a71af5bd5b63cbd047cdd99c` ; base `59a6831b771d38115f7acdb41f919359bfe24f7a`.
- [#55](https://github.com/groupealexproservice-crypto/runax-apercu/pull/55) : `72d9a794b4c10e7298069abeb4ead7153ee67948` ; base `937bbe30a32aa706906d29ee9a587b0e81dba5be`.

| Lot | Tête SHA exacte | Parent immédiat | Arbre exact |
| --- | --- | --- | --- |
| Candidat Phase II | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `b47a4f32d97725fa11f816d89e9a7d5e0a60e414` | `86457442bdcdbef8af22593f1aa10cd64c1547f0` |
| ENG-01 | `ba9e29e42f315543cbc42b8bd5fc578113f63ff1` | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `39e8f6f9bcb4b1f380f791983e695b7085b61a20` |
| ENG-01 + SCI-02 | `49ead571d99c082653e99e18893e84e8fd1b7093` | `ba9e29e42f315543cbc42b8bd5fc578113f63ff1` | `e8af40ba4d1c9f0dfaa7b0d10ec1bb9a96fd6f22` |
| SCI-01/B + validation | `1c020af754c788c46c46e2c258893829ef4641e9` | `d6e370876aa0a7f52dabced3a933087ab836491b` | `c366a3c5218ee42f4499eb07381a7b61f9d1c8bc` |
| SCI-03 + PG | `45a06a9acd641dc6f1f05e2b404fd5333d87c218` | `662474bceb20d37242fff4b23e8d0213eb36d100` | `5de4a62815f716a5a2fcc835fe5e263972482e4f` |
| PERF-01 + harnais | `2d808996fe26c0c80a429433c33a067ac462423a` | `0f1b7a67702899e0cb405f76de4759db41f8a984` | `dfbec76d58fc63025bc9abf636369f5019b3f283` |
| UX-E05A | `6b649516551f75c1f1be65f8aa455eebb3752d73` | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `484f267d8fb864918880fb8aca193c7458b00564` |
| INGEST-01 | `72d9a794b4c10e7298069abeb4ead7153ee67948` | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `ed3939b0418370a7a452b34bd2f9ad3ec417ccd1` |
| IP-FONTS-01 | `95b049c9b268eca35609e7a6c4d5ea9fdb544208` | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `69126947914be4d65b5b9644d45541af949f6cc0` |
| SEC-P0-A | `20b21b5df1ed2ffe323b6bebded2f2d5a673591c` | `6aff5e3bb0210048f8a718623ad382b396339c3d` | `1754f483c47ae504289738d5c67bf48b597702ad` |
| SEC-P0-B-FIX complet | `5da01fea37c4f8b5a71af5bd5b63cbd047cdd99c` | `6063f2033b2dbd3f8101066db762c891931bbcf9` | `c175f3ff2d00a771e3fccbfe6749dffbe46498f1` |
| SEC-P0-B diagnostic rouge | `59a6831b771d38115f7acdb41f919359bfe24f7a` | `937bbe30a32aa706906d29ee9a587b0e81dba5be` | `a4e948d825c53e90dcc28731469dec75c6d07dac` |

Chaînes non interchangeables :
- ENG-01 → SCI-02 : 937bbe30 → ba9e29e4 → 49ead571 ; sélectionner le delta cumulé SCI02 (9 chemins), non ENG puis une seconde fois le delta cumulé.
- SCI-01 → SCI-01B → opérationnel : 937bbe30 → 74eca73fc4ee0e391492e434021bc53eca4df17a → d6e370876aa0a7f52dabced3a933087ab836491b → 1c020af754c788c46c46e2c258893829ef4641e9.
- SCI03 : 937bbe30 → 662474bceb20d37242fff4b23e8d0213eb36d100 → 45a06a9acd641dc6f1f05e2b404fd5333d87c218. Les tests seuls n'ajoutent aucun moteur.
- PERF : 937bbe30 → 0f1b7a67702899e0cb405f76de4759db41f8a984 → 2d808996fe26c0c80a429433c33a067ac462423a ; inclure le harnais pour reproduire la comparaison.
- P0A : 937bbe30 → bb05a9fe8a5c91d73bf6da0e6e023ce10e817483 → 6aff5e3bb0210048f8a718623ad382b396339c3d → 20b21b5df1ed2ffe323b6bebded2f2d5a673591c.
- P0B : 937bbe30 → 59a6831b771d38115f7acdb41f919359bfe24f7a → 6063f2033b2dbd3f8101066db762c891931bbcf9 → 5da01fea37c4f8b5a71af5bd5b63cbd047cdd99c. **Ne jamais injecter 59a6831b seul**, ni écarter le test corrigé de la chaîne : PR50 reste la preuve contradictoire historique, PR54 ne montre que le delta à partir du diagnostic.

### Vérifications d'exécution

Lecture des jobs GitHub rattachés aux refs exactes ci-dessus (conclusion observée, non inférée). Un en-cours n'est pas une réussite ni un échec. Vérifier de nouveau ref, checkout effectif et logs avant décision. 
| Lot | Jobs observés |
| --- | --- |
| Candidat Phase II | [parcours success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939350885) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939351177) · [postgres success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250957/job/160939351227) · [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52050250974/job/160939351004) |
| ENG-01 | [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52053619503/job/160950199913) · [parcours success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52053619529/job/160950200026) · [postgres success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52053619529/job/160950200340) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52053619529/job/160950200385) |
| ENG-01 + SCI-02 | aucune nouvelle CI propre |
| SCI-01/B + validation | [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52056221626/job/160958548058) · [parcours success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52056221601/job/160958548184) · [postgres success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52056221601/job/160958548504) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52056221601/job/160958548512) |
| SCI-03 + PG | [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058094603/job/160964505076) · [postgres success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058094559/job/160964504796) · [parcours success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058094559/job/160964505011) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058094559/job/160964505106) |
| PERF-01 + harnais | aucune nouvelle CI propre |
| UX-E05A | [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481016/job/160965752312) · [parcours en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481009/job/160965752268) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481009/job/160965752488) · [postgres en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52058481009/job/160965752528) |
| INGEST-01 | [parcours en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52059967056/job/160970518865) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52059967056/job/160970519052) · [postgres en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52059967056/job/160970519405) · [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52059967007/job/160970518814) |
| IP-FONTS-01 | aucune nouvelle CI propre |
| SEC-P0-A | [parcours en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060155657/job/160971078820) · [postgres en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060155657/job/160971079104) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060155657/job/160971079415) · [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060155738/job/160971079177) |
| SEC-P0-B-FIX complet | [parcours en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060085069/job/160970858426) · [postgres en cours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060085069/job/160970858584) · [qualite success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060085069/job/160970858630) · [docker-preprod success](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52060085091/job/160970858308) |

Le candidat, ENG-01, SCI-01/B et SCI03-PG ont 4/4 chacun, sur arbres séparés. Pour les trois dernières suites, les rapports #46 [8111718131](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111718131), [8112173032](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112173032), [8112441161](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112441161) fixent respectivement checkout virtuel 9c59aa89, d21f5fbf, 13e734d3 (zéro diff par rapport aux têtes). SCI02 16 cas nouveaux, 2207/177 local seulement ; PERF 2193/177 local et gain médian ciblé, aucun gain p95 global démontré ; IP 2197/177 local, HTTP 4/4 et SHA256 des notices, pas de preuve navigateur ni distribution juridique. UX 2196/177 local, INGEST 2206/177 local ; navigateur absent local, contrôles accessibles via PR53 et PR55. Les anciens jobs rouges P0-A (assertion exacte tronquée) et P0-B (seconde ancre de quarantaine non retirée par le harnais) restent historiques ; aucune absence de fuite n'en est déduite. Le dernier P0-A garde le cas positif santé et les refus, P0-B garde le refus après suppression d'une seule ancre. À recontrôler sur la CI exacte.

## Compatibilité de chemins (lecture seule)

Comparaison API GitHub de chacun des 9 deltas cumulés indépendants vs base figée ; tous ahead=1/2/3, behind=0 et merge_base=937bbe30, sans troncature d'arbres. Comparaison supplémentaire des arbres Git récursifs non tronqués, feuilles (chemin, type, mode, SHA) : **74 chemins distincts**, 38 ajouts et 36 modifications, aucune suppression. Vérification des 36 paires : intersection de feuilles = 0, collision fichier/descendant = 0. Donc la préimage de chaque modification reste celle du candidat et les ajouts sont disjoints, ce qui rend les deltas textuellement indépendants au niveau des objets vérifiés. Cette preuve n'exécute pas `git apply --check`, ne fabrique aucun arbre ni patch combiné, ne vérifie pas résolution de contexte ou sémantique TS ; aucune fusion, changement de refs, test de candidat commun ou nouveau runtime. ENG-01 et SCI02 sont volontairement une seule chaîne ; P0B diagnostic et fix également.

Les intersections sémantiques importantes (même sans collision de chemins) :
- **Riegel** : ENG borne temps et sortie dans lib/domain/riegel.ts/temps.ts ; PERF change ordre de sélection dans lib/intelligence/prediction-course.ts. Rejouer SCI02 16 références et tests PERF de parité stricte après ENG, plus sélection de source et fenêtres de prédiction. Pas de calibration ni garantie individuelle.
- **Charge / Lab / Intelligence** : SCI01 modifie charge, pilotage, moteur et service Lab, SCI03 ne modifie que tests/docs. Rejouer les 12 fixtures JSON et PG, notamment F06/F07 non persistées et F12 NaN lecture partielle, et les quatre recettes RPE de services stockés. Absence ≠ zéro ; ne pas renormaliser la charge partielle ni produire un score artificiel. Revoir la saisie réelle 8+8, refus 11, correction 7, Lab/Intelligence identiques.
- **Permissions / lecture / stockage** : SEC-P0-A touche comptes, pilotage serveur, récupération et suivi ; SCI01 touche domaine pilotage, moteur et service Lab. Rejouer les cas accès historique propriétaire vs accès actuel coach, consentement périmé/refus/retrait/réaccord, réutilisation du signal, isolation A/B, export ; maintenir les alertes non santé et le cas positif sous accord courant. UX lit les mêmes services tableau/pilotage sans créer de nouvel accès ; vérifier qu'il n'expose pas de donnée santé, ni mutation implicite.
- **Reprise / transaction** : SEC-P0-B change dépôt PostgreSQL, startup, consentements et sauvegarde, alors que SCI03/SCI01/P0A testent via ces couches. Vérifier blocage démarrage/chaque lecture/écriture, advisory lock exclusif de restauration vs partagé des transactions/sauvegardes, transactions de reprise, cible vide, deux ancres, preuve synthétique signée et fenêtre, rejeu idempotent, non-résurrection. Le code ne livre pas de journal durable externe, d'attestation réelle de complétude, d'ouverture production ni de résistance à perte simultanée administrative/PITR des deux ancres. Conserver NO-GO même si quatre jobs deviennent verts.
- **Import et UI** : INGEST renforce intégrité framing FIT/XML ; UX réutilise l'accès import, sans mutation, mais vérifier les imports valides après rejet et présence/absence de résumé ou écriture, GPS privé par choix. Les tests ne certifient ni CRC, ni XSD, ni fournisseurs réels. Vérifier que le tableau n'affiche pas de sortie fictive après refus et que le plan reste facultatif.
- **Distribution** : IP ajoute avis publics exacts, contenu FR/EN, contrôle de marque fermé enrichi de deux chemins seulement. Vérifier build, HTTP text/plain et empreinte, axe navigateur, notices dans les artefacts exacts. Le SBOM observé est distinct de l'artefact final : vérifier Node/OS/packages, provenance et droits avec fondateur ; aucune licence racine déduite.
- **Migrations/CI** : aucun des 74 chemins ne touche db/migrations, package-lock, workflows ni configuration de déploiement. Cela n'établit pas absence de changement opérationnel DB : P0B ajoute un protocole catalogue et verrouillage, à éprouver avec migrations 0001–0028 et restauration. Ne pas modifier les automatisations existantes, ni lancer des jobs hors quota gratuit vérifié.

## Plan futur conditionnel

1. Geler les versions et publier la table exacte ci-dessus dans un dossier de décision. Réactualiser jobs P0 et INGEST/UX ; toute modification de tête invalide la table et impose nouvelles comparaisons. Rester en brouillon.
2. Option **candidat technique/scientifique non déployable** (seulement si autorisé expressément, branches distinctes de toutes les références et PR existantes) : partir de l'arbre 937bbe30, prendre ENG→SCI02 puis SCI01→SCI01B→validation, ensuite SCI03 complet. Contrôler tests unitaires, services JSON/PG, types, contrats, build et les quatre jobs sur le même nouvel arbre. Conserver distinctement ce candidat, démonstration scientifique logicielle seulement ; il ne doit pas recevoir de données réelles, ni servir de candidat de production.
3. Option **candidat global de sécurité d'abord** (seulement lorsque les contrôles P0 et revue de reprise sont résolus, sur nouvelle branche explicitement autorisée) : base figée, chaîne P0B complète et P0A finale (aucun diagnostic rouge seul), régression de dépôt et restauration d'abord. Rejouer ensuite les chaînes du point 2 sur ce socle ; PERF après ENG et SCI01/03 ; UX après P0A et INGEST avant la recette UX/import ; IP indépendant, inclus avant contrôle distribution. La source d'événements durable externe et le contrat de consentement restent à concevoir et démontrer sur un lot distinct ; aucun mécanisme de levée des verrous en exploitation accepté sans preuve et décision.
4. Pour chaque lot futur : demander réserve des chemins, contrôler delta/base, préimages et dépendances, test local avant/pendant/après ; si collision, isoler, reproduire et faire relire, pas d'écrasement. Aucun changement des refs actuelles. Ne pas employer les PR diagnostiques comme intégration officielle, même si vertes. Ne pas modifier main, gh-pages, sauvegardes, ChatGPT ni automatismes.
5. Une seule empreinte de candidat pour la recette finale : fournir exact SHA, arbre, provenance des deltas, base, versions outils et lock, diff complet, checkout des jobs. Les quatre jobs qualité, Playwright JSON, PostgreSQL + Playwright, Docker preprod doivent tous être success sur le même arbre (si checkout PR virtuel, vérifier tree/diff zéro). Les tests SCI/SEC spécifiques doivent effectivement s'exécuter : aucune nouvelle exclusion, aucun skip des gardes, cas positif et négatifs ; compter les skips techniques existants par scénario et projet, pas une somme trompeuse des résultats de branches isolées. Toute correction crée une nouvelle tête et recommence les quatre.
6. Recette stockage : migrations 0001–0028 sans trou/duplicat et seconde exécution identique, inventaire tables/volumes et manifest des sauvegardes synthétiques avant/après, test de restauration fraîche sous quarantaine et refus de démarrage et lectures. Simuler retrait après sauvegarde S, réaccord, ancien compte et B indépendant ; refuser preuve tronquée, signature invalide, trou de séquence, replay incohérent, suppression d'une ancre ; réconciliation fixture démontrée ≠ autorité durable réelle. Documenter RPO/RTO mesurés uniquement sur données fictives, ne promettre aucun RTO production. Rollback à blanc vers artefact précédemment validé, stratégie de récupération DB compatible avec version et retrait (jamais revenir à une base qui ressuscite consentements/accès), vérifier arrêt sécurisé ; aucun rollback réel ou migration réelle autorisé.
7. Recette surface : noindex et robots/header sur pages publiques et privées, cache no-store et révocation immédiate, auth/TOTP/CSRF/roles et séparation comptes, export/effacement, FR/EN, mobile et bureau 320/390/768/1280, clavier/reduced motion, zéro donnée de santé/fichiers GPS/secret dans logs. Vérifier les quatre flags SHOPIFY_CHECKOUT_ENABLED, SHOPIFY_PRODUIT_PUBLIE, SHOPIFY_PLAN_MENSUEL_VERIFIE, STRIPE_PAYMENTS_ENABLED tous false ; webhook 404 et coaching fail-closed, aucun paiement ni réseau fournisseur. Benchmark ciblé PERF avec même protocole puis charge globale/budgets mesurés séparément ; aucun KPI inventé. Notices exactes et inventaire artefact. Les tests ne prouvent ni certification UX/design, ni validation clinique, ni conformité juridique, ni état réel de production.
8. Revue contradictoire ChatGPT science/contrats, Codex code/tests, Dot intégrité technique et restauration, décision du fondateur. Refuser si SHA divergent, CI non conclus, cas requis absents, mécanisme de reprise sans preuve indépendante, permissions douteuses, test affaibli, migration/restauration divergente, noindex ou verrou commercial non prouvé, droit de distribution indéterminé, changement non autorisé ou coût. Tout GO ultérieur exige décision distincte et périmètre précis. **Actuellement NO-GO production ; aucun merge, déploiement, activation, paiement ou dépense.**

## Annexe : chemins vérifiés (deltas cumulés par lot)
### ENG-01 + SCI-02 (9 chemins : 2 nouveaux, 7 modifiés)

- `components/outils/CalculAllure.tsx`
- `lib/domain/riegel.ts`
- `lib/domain/temps.ts`
- `lib/i18n/textes/outils.ts`
- `tests/e2e/langues.spec.ts`
- `tests/e2e/parcours.spec.ts`
- `tests/unit/temps-allures-riegel.test.ts`
- `docs/operations/eng01-bornes-calculateur.md`
- `tests/unit/sci02-riegel-references.test.ts`

### SCI-01/B + validation (12 chemins : 8 nouveaux, 4 modifiés)

- `lib/domain/charge.ts`
- `lib/domain/pilotage.ts`
- `lib/intelligence/moteur.ts`
- `lib/serveur/performance-lab.ts`
- `docs/operations/sci01-validation-operationnelle.md`
- `docs/science/sci01-rpe.md`
- `tests/e2e/sci01-signaux-rpe.spec.ts`
- `tests/partages/sci01-services-stockes.ts`
- `tests/postgres/sci01-services-stockes.test.ts`
- `tests/unit/sci01-parite-lab.test.ts`
- `tests/unit/sci01-rpe.test.ts`
- `tests/unit/sci01-services-stockes.test.ts`

### SCI-03 + PG (5 chemins : 5 nouveaux, 0 modifiés)

- `docs/science/sci03-charge-fixtures-validation.md`
- `docs/science/sci03-pg-validation.md`
- `tests/partages/sci03-charge-fixtures.ts`
- `tests/postgres/sci03-charge-references.test.ts`
- `tests/unit/sci03-charge-references.test.ts`

### PERF-01 + harnais (5 chemins : 4 nouveaux, 1 modifiés)

- `lib/intelligence/prediction-course.ts`
- `docs/operations/perf01-selection-riegel.md`
- `docs/operations/phase3-performance-fixtures.md`
- `scripts/bench-phase3-fixtures.ts`
- `tests/unit/perf01-selection-riegel.test.ts`

### UX-E05A (6 chemins : 4 nouveaux, 2 modifiés)

- `app/mon-espace/page.tsx`
- `lib/i18n/textes/espace.ts`
- `docs/operations/ux-e05a-premier-parcours.md`
- `lib/domain/premier-parcours.ts`
- `tests/e2e/premier-parcours.spec.ts`
- `tests/unit/premier-parcours.test.ts`

### INGEST-01 (6 chemins : 4 nouveaux, 2 modifiés)

- `lib/domain/fit.ts`
- `lib/domain/xml.ts`
- `docs/operations/ingest01-fixtures-imports.md`
- `tests/e2e/ingest01-fichiers-tronques.spec.ts`
- `tests/partages/ingest01-fixtures-imports.ts`
- `tests/unit/ingest01-fichiers-tronques.test.ts`

### IP-FONTS-01 (10 chemins : 5 nouveaux, 5 modifiés)

- `components/contenu/ContenuPage.tsx`
- `lib/contenu/legal-en.ts`
- `lib/contenu/runax.ts`
- `lib/contenu/types.ts`
- `scripts/marque.mjs`
- `docs/strategy/avis-polices-2027.md`
- `public/licences/barlow-condensed-OFL-1.1.txt`
- `public/licences/inter-OFL-1.1.txt`
- `tests/e2e/licences-polices.spec.ts`
- `tests/unit/licences-polices.test.ts`

### SEC-P0-A (9 chemins : 4 nouveaux, 5 modifiés)

- `lib/serveur/comptes.ts`
- `lib/serveur/pilotage.ts`
- `lib/serveur/recuperation.ts`
- `lib/serveur/suivi.ts`
- `tests/e2e/coaching.spec.ts`
- `docs/operations/sec-p0a-consentement-alertes.md`
- `tests/partages/sec-p0a-consentement-alertes.ts`
- `tests/postgres/sec-p0a-consentement-alertes.test.ts`
- `tests/unit/sec-p0a-consentement-alertes.test.ts`

### SEC-P0-B-FIX complet (12 chemins : 6 nouveaux, 6 modifiés)

- `lib/serveur/consentements.ts`
- `lib/serveur/demarrage.ts`
- `lib/serveur/depots/postgres.ts`
- `lib/serveur/sauvegarde/postgres.ts`
- `scripts/sauvegarde.ts`
- `tests/postgres/sauvegarde.test.ts`
- `docs/operations/sec-p0b-reprise-consentement.md`
- `docs/operations/sec-p0b-reprise-failclosed.md`
- `lib/serveur/sauvegarde/preuve-reprise.ts`
- `lib/serveur/sauvegarde/quarantaine-postgres.ts`
- `tests/postgres/sec-p0b-reprise-consentement.test.ts`
- `tests/unit/preuve-reprise.test.ts`
