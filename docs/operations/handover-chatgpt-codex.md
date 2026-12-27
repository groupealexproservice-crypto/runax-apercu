# BENEX ATHLETIC — Passation de continuité opérationnelle Dot / Codex

**Responsable de la continuité : Dot, en collaboration avec Codex.**  
Direction générale : Alexandre Ben Amor, Founder & CEO.  
Point d'arrêt vérifié : 26 décembre 2026, 20 h 09 HNE (27 décembre, 01 h 09 UTC).  
Dépôt : [groupealexproservice-crypto/runax-apercu](https://github.com/groupealexproservice-crypto/runax-apercu).

**Objet de ce document : reprendre le travail sans dépendre d'une conversation ou d'une machine temporaire.** Il s'agit d'une passation, pas d'une fusion, d'une mise en production ni d'une autorisation commerciale. Les états ci-dessous sont des observations datées, pas des garanties sur des têtes qui auraient bougé depuis. GitHub est la source de vérité technique ; relire les SHA et les jobs avant chaque intervention.

## 1. Référence opérationnelle et règles de reprise

- Branche d'intégration : `feature/challenges-and-recap`, tête réellement lue [e2ec3f66f3c160fb2e5510035e4be5a8608ff7af](https://github.com/groupealexproservice-crypto/runax-apercu/commit/e2ec3f66f3c160fb2e5510035e4be5a8608ff7af).
- La PR 40 a déjà été fusionnée dans cette branche ; la PR 22 a aussi été intégrée. **Ne pas les rejouer.** Ces intégrations antérieures sont des faits historiques, pas de nouvelles permissions.
- Lire `README.md`, `AGENTS.md`, `docs/architecture-benex.md`, `docs/feature-inventory.md`, `docs/passation.md`, `docs/operations/integration-rules.md`, `task-ownership.md`, `tableau-pilotage.md`, `handover-log.md`, `quality-register.md`, `docs/science/` et `docs/preproduction/`. Les documents historiques peuvent contenir un ancien SHA : les références vivantes ci-dessous priment.
- Conserver l'architecture existante : un produit, un compte, huit espaces (Athlète, Entraîneurs, Pilotage, Aide au plan, Académie, Communauté, Stages, Charge) ; huit moteurs (Intelligence, Score, Récupération, Adaptation, Athlète numérique, Prédicteur de course, Moniteur de risque, Hub). Ne pas reconstruire.
- Site public actuel `https://runax.ca` : hors périmètre de la version candidate, ne jamais modifier. L'état de la plateforme en développement ne prouve pas l'état de production.
- Ce fichier était absent au moment de la lecture sur la branche d'intégration, PR 39, PR 41, PR 43, branche du pôle E et branche de réconciliation v2. Créé sur branche documentaire dédiée, sans réécriture d'un travail existant.

## 2. Références des trois missions et preuves

| PR | Branche | Tête exacte lue | Base exacte lue | État |
|---|---|---|---|---|
| [41 — Parcours et sécurité](https://github.com/groupealexproservice-crypto/runax-apercu/pull/41) | `cursor/phase2-parcours-securite` | `c7fc6d7e43c29177fc97d008a0af6bba50957d90` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | ouverte, fusionnable individuellement, 11 fichiers |
| [39 — Scientific Core et 0028](https://github.com/groupealexproservice-crypto/runax-apercu/pull/39) | `cursor/phase2-scientific-core-moteurs` | `c8cf19c517ae05f21623db3653404b59e2b07fba` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | ouverte, fusionnable individuellement, 82 fichiers |
| [43 — audit des huit moteurs](https://github.com/groupealexproservice-crypto/runax-apercu/pull/43) | `cursor/phase2-audit-8-moteurs-841a` | `8890ddc38ab69e14247bb7d35455a861d313a189` | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` | ouverte, fusionnable individuellement, 13 fichiers |

Les indications de fusionnabilité sont un instantané **individuel** contre la même base ; elles ne prouvent ni l'absence de conflits entre les trois PR ni la réussite de la candidate combinée.

### A — PR 41, parcours/sécurité

Dernière tête identique à la référence du fondateur, `c7fc6d7`. La réconciliation avec `e2ec3f66` est déjà faite sur sa branche : le conflit `playwright.config.ts` conserve **admin-espaces et admin-refus** ; le graphique Performance rend les libellés moins denses dès sept dates pour éviter le chevauchement mobile. Ne pas réécrire ces résolutions. Les correctifs #27 et #31 sont repris ; #33 consultée en lecture seule.

Sources : [dossier de preuve PR41 au SHA exact](https://github.com/groupealexproservice-crypto/runax-apercu/blob/c7fc6d7e43c29177fc97d008a0af6bba50957d90/docs/operations/etat-phase2-parcours-securite.md), `tests/e2e/parcours-espaces.spec.ts`, `tests/e2e/administration-refus.spec.ts`, `tests/partages/isolation-rbac.ts`, `tests/securite/strava.test.ts`, `tests/e2e/coaching-commercial-ferme.spec.ts`.

- [CI 52035142176](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176) : **qualite success** (logs job 160890663079, 158 fichiers / 2050 tests, lint, types, formatage, build). `parcours` et `postgres` encore en cours au relevé ; démarrage et étapes précédentes lus réussis.
- [Docker 52035142268](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142268) : **success**, log job 160890663362. Smoke navigateur 1/1 ; santé, migration 0027, restauration, retour arrière simulé ; quatre drapeaux commerciaux faux dans le conteneur. Le merge-ref virtuel du CI porte `4c6767832b1b68a2b1bddeea74aa32ddca99a9a9` ; ce n'est pas une fusion réelle. Ne pas transférer cette preuve Docker à 0028.
- Rapport local de l'agent dans la PR : 2050 unitaires / 38 sécurité, 556 PostgreSQL, 103 pages, parcours JSON 404 réussis/18 ignorés et PostgreSQL 420 réussis/2 ignorés. Ce sont des preuves rapportées, pas un nouveau passage de Dot sur sa machine.
- **20 exécutions ignorées** = 9 scénarios * 2 projets (desktop/mobile) exécutés exclusivement sur PostgreSQL, et 1 scénario * 2 projets exécuté exclusivement sur JSON. Conditions vérifiées dans `langues.spec.ts`, `politique.spec.ts`, `recap.spec.ts` ; la raison est la file de courriel partagée / SQL direct ou l'état fil vide. Aucun scénario critique d'isolation, RBAC, TOTP, Strava, verrou commercial ou parcours inter-espaces n'est dispensé. Garder les exclusions documentées, pas de skip d'échec.
- Vérification source : refus administratifs 404 avec page utile sur localhost et 127.0.0.1 ; administrateur confirmé 200 ; absence de fuite entre comptes ; coaching 35 CAD HT et verrou côté serveur. L'audit n'a nécessité aucune modification indépendante.
- **À faire :** lire les conclusions browser de cette tête exacte ; rejouer les mêmes parcours sur la candidate avec 0028 et les moteurs de #39/#43.

### B — PR 39, Scientific Core / migration

Référence demandée `7a3d4272` devenue `c8cf19c` (+2 commits et cinq fichiers touchés depuis la référence, 82 fichiers dans la PR contre 81). Le registre **[reconciliation-pr39.md au SHA exact](https://github.com/groupealexproservice-crypto/runax-apercu/blob/c8cf19c517ae05f21623db3653404b59e2b07fba/docs/operations/reconciliation-pr39.md)** inventorie fichiers, écrivains, cas d'acceptation et ambiguïtés historiques.

- `db/migrations/0028_synthese_charge_nullable.sql` : colonne `syntheses_hebdo.charge` nullable, contrainte NULL ou charge >= 0. Aucun UPDATE historique. Vrai zéro avec preuve (`suffisant:true`) conservé ; ancien zéro associé à `suffisant:false` est masqué, jamais converti automatiquement.
- `lib/domain/pilotage.ts:syntheseHebdo` exige charge complète et deux séances RPE, sinon charge NULL même si sous-total connu ; `lib/serveur/pilotage.ts:actualiserCompte` transmet charge/suffisant sans imputation. `actualiserPilotage`, `posteDe`, tâches suivent ce chemin ; dépôts JSON/PostgreSQL, transfert et fixtures vérifiés par source/test. Export de compte masque insuffisance ; pas de migration de données historiques implicite.
- `lib/science` et adaptateurs : 4 états (`vide`, `indisponible`, `partielle`, `complete`), Foster RPE × minutes, pas de somme de RPE en remplacement d'une durée, score non renormalisé (NULL/insuffisant si composante absente), aucune valeur partielle utilisée comme complète. Complet 72 ; retirer RPE/durée ne produit plus un score artificiellement supérieur. Jeux convergence complet, durée/RPE absents, mixte, vide, Strava. Préserver les entrées `compterSeancesManquees`, `distanceCibleM:null`, `bilan-sans-mesure`, `allureRalentie` et refus administration de PR22.
- `scripts/verifier-schema-migrations.mjs` compare **l'ensemble exact** des versions de fichier et de la table, pas seulement MAX(version). Test trou 0027 malgré MAX=0028. `tests/postgres/migration-0028.test.ts` couvre installation vierge, incrément 0027→0028, anciens 0/300 intacts, 0 vs NULL, trou et restauration 0/NULL/300. `tests/partages/journal-serveur.ts`, tests de compatibilité PR36 et convergence complètent.
- [CI 52035702978](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978) : étapes npm ci/lint/types/format, build parcours/démarrage et migrations vierge/idempotente lues réussies ; job qualité **success**, PostgreSQL et parcours encore en cours. [Docker 52035702917](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702917) : **success** à la seconde lecture.
- Rapport local de la PR : 165 fichiers/2117 tests, PostgreSQL 33/556, lint/types/format/verif/build 103 pages. Non réexécuté par Dot.
- **Réserve scientifique :** `lib/science/charge.ts:lireChargeQuotidienne` assimile un jour civil sans saisie à repos 0. Absence d'enregistrement n'est pas une mesure prouvée de repos ; convention à expliciter et valider avant interprétation. Ne pas lancer une nouvelle correction indépendante pendant cette passation.
- **À faire :** attendre la CI entière, vérifier passage historique 0027→0028 et restauration sur candidate ; contrôler que les consommateurs continuent de masquer les anciennes semaines insuffisantes et que la migration ne convertit aucun vrai zéro.

### C — PR 43, harmonisation des huit moteurs

Référence `6d3967f3` devenue `8890ddc` (+1 commit, sept fichiers modifiés depuis la référence, dont `recuperation.ts`, `assemblage.ts`, `tests/unit/audit-8-moteurs-recuperation-distinction.test.ts` et documentation). La différence 45/67 **n'est pas un bug numérique unique à égaliser** : la dernière PR distingue deux concepts.

- Composite dernier bilan : `lib/intelligence/recovery-index.ts`, fatigue/sommeil/qualité/historique/charge, base 50 et ajustements documentés. Sur fixture fatigue 2/2/3, sommeil 450/440/420 min, qualité 4/4/3 et charge 525/700, résultat 50−15+10=45.
- Fatigue déclarée : `lib/intelligence/recuperation.ts`, au moins trois fatigues 1–5 dans 28 jours ; formule `100 − ((fatigueRecente − 1) / 4) × 100 + (moyenne − fatigueRecente) × 10` ; sur la fixture les moyennes valent 7/3, donc 66,667 → 67. Le contrat expose `appellation: 'Indice de fatigue déclarée'`. La page garde le composite. Sans consentement, les deux sont NULL, l'assemblage impose `fatigueDeclaree:null` ; adaptation n'utilise aucun des deux indices comme score, seulement règles/fatigue brute autorisée.
- Ne pas choisir 67 car favorable, ne pas renormaliser ni faire croire que les formules sont scientifiquement calibrées. Afficher origine, définition, date/couverture; distinguer les deux appellations. Les textes/page restent réservés à #39. Ne pas les écraser.
- Sources : [audit au SHA 8890ddc](https://github.com/groupealexproservice-crypto/runax-apercu/blob/8890ddc38ab69e14247bb7d35455a861d313a189/docs/operations/etat-phase2-audit-8-moteurs.md), `docs/science/matrice-validation-8-moteurs.md`, [spécifications Codex PR35](https://github.com/groupealexproservice-crypto/runax-apercu/pull/35), [commit de distinction et historique des conflits](https://github.com/groupealexproservice-crypto/runax-apercu/commit/8890ddc38ab69e14247bb7d35455a861d313a189).
- [CI 52035826750](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035826750), qualité/postgres/parcours en cours à la seconde lecture ; [Docker 52035826798](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035826798) en cours.
- Contrôles locaux rapportés après distinction : 159 fichiers/2063 tests, PostgreSQL 32/549, lint/types/format/verif/build 103 pages. Pas de validation combinée récente attestée.
- **À faire :** vérifier CI de la nouvelle tête, maintenir le correctif sans consentement et les deux concepts, comparer à la #39 v5 sur fixture identique après intégration autorisée. Tester données absentes/futures, source Strava, mode langue, jour sans saisie, estimations non diagnostiques. Aucune prétention de validation scientifique fondée uniquement sur tests informatiques.

## 3. Travail local et sauvegarde : état exact, pas d'extrapolation

La PR43 documente une ancienne combinaison locale `cursor/validation-combinee-pr39-pr43` à `0a2a041818108ce8cebbf4957c9b2693e6c69944`, réunissant base `e2ec3f66`, #39 `78b9c605ad5209fd55d7043effd7a22beb786c26` et #43 `95bd51dde20f022791ca46d07471b9de44178ad1`. Les deux SHA sources existent sur GitHub. **La branche temporaire et le SHA complet 0a2a0418 ne sont pas accessibles via GitHub** (422, aucun commit trouvé ; aucune PR). Les fichiers de résolution ne sont donc pas récupérables bit à bit par Dot via GitHub. Le relevé ultérieur cite #39 `7a3d4272`, #43 `6d3967f3`, #41 `e39ad929` sans preuve de combinaison finale de ces têtes et sans SHA distant du résultat.

**Preuve historique** (diff du commit `8890ddc` ci-dessus) : conflits rencontrés `lib/performance-lab/athlete-numerique.ts`, `docs/operations/handover-log.md` ; résolution conservant exclusion Strava #39 et refus des distances non finies/négatives #43, les deux blocs de passation. Deux tests initialement rouges faute de durée dans les fixtures de score #43 : durée ajoutée pour la formule Foster, pas d'imputation. Résultat annoncé après résolution : 165 fichiers/2122 tests, PostgreSQL 32/551, build 103 pages, migration 0028 et charge nullable. Ces preuves ne valent que pour cette ancienne combinaison locale, **pas pour la candidate actuelle**.

**Action de sauvegarde avant toute réconciliation :** demander au propriétaire de cette session Grok/Cursor de relever `git status --short`, `git log -1 --format=%H`, `git branch --show-current`, commits/diff non poussés ; vérifier absence de secret/donnée réelle puis, s'il a toujours l'objet, pousser le commit/branche de reprise dédiée autorisée sans force push, sans merger. Vérifier ensuite sur GitHub SHA/tree et fichiers réels ; si la copie est perdue, le déclarer et reconstruire uniquement après autorisation depuis les SHA sources et les résolutions documentées, jamais prétendre avoir récupéré le tree d'origine. Ne pas publier de patch contenant secréts, données personnelles ou données réelles. Aucun autre travail local non poussé n'a été démontré dans les PR auditées ; les sessions Grok hors dépôt et leurs fichiers non committés ne sont pas directement inspectables par Dot. Inventaire des environnements connecté : seul l'ordinateur cloud de Dot apparaissait, hors ligne au contrôle ; aucun poste ou workspace Grok connecté. Aucun nouvel écrit code dans les audits A/B/C/D. Les quatre contributions Codex précédentes sont bien poussées (section 4). Ce document **ne prétend pas** sauvegarder un objet Git inaccessible.

## 4. Contributions déjà disponibles et dépendances

Les quatre PR Codex ont déjà passé tous les jobs qualité/PostgreSQL/parcours à leurs têtes exactes, vérifiées le 26 décembre 18 h 51 HNE. Elles restent ouvertes ou en attente de réconciliation ; aucune preuve n'est transférée à une autre tête.

| Contribution | Tête et CI | Action |
|---|---|---|
| [#36 charge](https://github.com/groupealexproservice-crypto/runax-apercu/pull/36) | f7bc620ce21948d14d62bc2283c4eabba22a1d95 ; [52010457117](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52010457117) | #39 reprend le contrat et l'audite ; ne pas dupliquer, comparer les écarts. |
| [#33 E2E](https://github.com/groupealexproservice-crypto/runax-apercu/pull/33) | 653e2378b1c2f00455feb7d58d83ac404067be3a ; [52020995887](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52020995887) | 400 JSON/416 PostgreSQL réussis, zéro échec ; préserver preuves et assertions lors de réconciliation. #41 a ses propres parcours, éviter double écriture. |
| [#32 coaching](https://github.com/groupealexproservice-crypto/runax-apercu/pull/32) | 9b26b75ecc21f7c2949057bc747fa9b6a0968ba0 ; [52009925279](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52009925279) | #40 a repris le verrou Codex ; garder la fermeture absolue même avec variables complètes. Base de #32 a avancé. |
| [#35 spécifications](https://github.com/groupealexproservice-crypto/runax-apercu/pull/35) | 3bed0316f1984110a9a79f63bace2e43420dd735 ; [52009773607](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52009773607) | technique verte ; conserver 8 fiches et 11 références, pas un certificat scientifique. |

[PR42 lot 3](https://github.com/groupealexproservice-crypto/runax-apercu/pull/42) est parallèle, tête `f56bd90a83d5d9ffb5d05ba8c675244ab28e6fe7`, base e2ec3f66. Elle combine #34, #37 et #31 à des têtes antérieures, #33 hors lot, #26/#28 en conflit à l'époque. Ne pas supposer intégrés les travaux de cette PR non fusionnée : Docker 52034798878 vert, qualité 52034798950 verte, postgres/parcours en cours au relevé. Elle pourrait apporter des recouvrements de produit/moteurs/sécurité ; inventorier la différence par rapport aux trois têtes prioritaires avant toute décision. Ne pas créer une seconde pile d'infrastructure.

## 5. Séquence candidate et critères d'acceptation (après autorisation explicite)

1. Dot relève sur GitHub base et têtes des PR, CI qualité/PostgreSQL/parcours/Docker et mergeabilité individuelle. Si un SHA bouge, annuler le visa précédent et relire contrôles. Conserver preuves des tests au SHA exact/merge-ref virtuel exact et indiquer tests non joués.
2. **Attendre autorisation explicite d'Alexandre pour toute fusion/intégration.** Aucune commande de fusion, même locale de cette passation, n'a été exécutée. Si autorisée ensuite, préparer une branche candidate jetable avec les SHA figés à partir de la base d'intégration, sans pousser sur main, gh-pages, les branches Grok ou Codex existantes, ni modifier le site. Ne pas activer auto-merge.
3. Ordre recommandé par les dépendances : #41 (parcours/sécurité), #39 (contrat scientifique et 0028), #43 (audit et distinction de récupération). Aucun numéro de PR ne constitue à lui seul une autorisation.
4. Examiner les recouvrements lus sur les listes de fichiers exactes : #41/#39 = `app/mon-espace/performance/page.tsx` (graphique mobile vs statuts charge/source : conserver les deux) ; #41/#43 = aucun fichier commun au relevé ; #39/#43 = `lib/performance-lab/athlete-numerique.ts` (Strava et distance valide), `docs/operations/handover-log.md`, `docs/operations/master-backlog.md` (conserver les deux historiques). Les hunks base de Performance ne se chevauchent pas : #41 modifie les lignes 466–477 (libellés du graphe), #39 modifie notamment 1–8, 62–, 91–, 119–, 308– et 523–. #39/#43 touchent effectivement le même hunk des lignes 17–26 de l'athlète numérique : garder le prédicat plus strict de #43 (distance finie et >= 0) avec le contrat charge/source de #39. Les deux passations insèrent au voisinage de la ligne 13 ; dans master-backlog conserver A-05 de #39 et A-01 mis à jour par #43. Les recouvrements ne prouvent pas un conflit Git effectif. Sur un conflit réel, l'agent propriétaire résout et documente, sans force push ni écrasement ; ne pas forcer une PR marquée dirty.
5. Version candidate : `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run verif`, `npm run build`, `npm run test:postgres`, `npm run e2e` selon la configuration Playwright existante, sur JSON et PostgreSQL, desktop/mobile, FR/EN. Exécuter le contrôle `npm run verif:demarrage` et la CI standard. Les workflows utilisent Chromium installé via Playwright (`npx playwright install --with-deps chromium`) et PostgreSQL 16 fictif ; `npm run db:migrer` deux fois, puis `npm run db:migrer -- --verifier` et `npm run test:postgres`. Rejouer `npm run sauvegarde:exercice -- --sorties 50000` et `npm run donnees:repetition` sur bases fictives uniquement. Ne pas substituer `--list` à une exécution. Garder les résultats, y compris échecs et ignorés justifiés.
6. Préproduction **isolée, sans données réelles**, suivant `infra/preproduction/compose.yml`, `docs/preproduction/` et workflow `.github/workflows/preproduction-compose.yml` : déploiement local/CI uniquement, vérifier la santé, migration vierge 0001→0028 et incrément 0027→0028, réexécution sans changement et absence de trou, 0/NULL et historiques, sauvegarde/restauration comparée au manifeste, retour à blanc/dry-run ; tester l'accès mobile, isolation, RBAC, TOTP, faux IPv6, 404 admin avec page utile, Strava hors calcul/IA/partage/classement et consentements. Aucune connexion à une base réelle ni création d'infrastructure payante. Si Docker/Postgres/navigateur manquant, documenter blocage et utiliser CI autorisée standard, pas de faux succès.
7. Vérifier sur la candidate les quatre drapeaux commerciaux `SHOPIFY_CHECKOUT_ENABLED=false`, `SHOPIFY_PRODUIT_PUBLIE=false`, `SHOPIFY_PLAN_MENSUEL_VERIFIE=false`, `STRIPE_PAYMENTS_ENABLED=false`. Même variables complètes, checkout `{ouvert:false,url:null,raison:'activation-interdite'}`, pas de lien panier, webhooks 404, prix 3500 cents HT, facture non émise/non encaissée, aucun numéro, aucune transaction. Le suivi d'aperçu humain n'est pas un abonnement payé.
8. Rapporter le SHA **combiné**, liste des fichiers/conflicts/résolutions, résultats exacts et incidents, contrôles obligatoires verts ou blocages. La candidate n'est pas la production, et les huit moteurs ne sont pas scientifiquement validés par les tests logiciels.

## 6. Restrictions permanentes et responsabilités

Dot coordonne, lit l'état réel et tient cette mémoire ; Codex intervient uniquement sur les développements autorisés avec preuve d'exécution ; Grok et les pôles gardent leurs branches respectives. Une action locale non publiée n'est pas une livraison. Aucun nouveau développement indépendant au titre de cette passation. Respecter une demande ultérieure qui limite encore le périmètre.

- **Aucune fusion sans autorisation explicite du fondateur**, aucun force push, aucune suppression de contribution.
- Aucun push direct main/gh-pages, aucun déploiement de `runax.ca`, aucun DNS, aucun changement de boutique ou de paiement.
- Aucune activation Shopify/Stripe, paiement, encaissement, dépense ou réactivation de la fusion automatique.
- Aucun secret ou donnée personnelle réelle dans le dépôt public. Aucune donnée inventée, renormalisation artificielle, prétention de validité clinique ou scientifique à partir des tests logiciels uniquement.
- Ne pas faire passer une CI en cours, une sortie déclarée, une autre tête ou une seule liste de tests pour une preuve de succès.
- Lorsqu'un résidu véritable bloque, décrire la cause et les dépendances ; avancer sur les vérifications autorisées, ne jamais écraser un autre pôle.

**Décision suivante :** récupérer la branche locale non poussée auprès de son propriétaire si elle existe ; obtenir résultats CI des trois têtes exactes ; demander l'autorisation explicite d'intégration de la séquence #41 → #39 → #43 sur candidate dédiée. Aucun développement supplémentaire n'est engagé dans cette passation.


## 7. Addendum de reprise — 26 décembre 2026, 20 h 16 HNE

### Passation de Grok désormais publiée

[Document original de Grok, commit 8f4b2c7803f9c87b7120322ee89653300905f003](https://github.com/groupealexproservice-crypto/runax-apercu/blob/8f4b2c7803f9c87b7120322ee89653300905f003/docs/operations/handover-chatgpt-codex.md), branche `cursor/handover-chatgpt-codex-630c`. Vérifié par lecture GitHub au commit complet et à la tête de branche. Ne pas écraser cette publication : le présent document Dot/Codex sert de complément d'audit et relevé actualisé. Le document de Grok consigne un instantané à 6d3967f3 pour #43, qui est maintenant dépassé.

### Trois autres commits locaux signalés par Grok

Selon la section 4 du document de Grok (inventaire de sa machine, pas un accès direct de Dot), working trees propres et aucun stash. Trois références hors Phase II, non poussées ; interrogations GitHub de chaque branche et de chaque SHA complet renvoyant 422 « No commit found » au 20 h 16 :

| Branche locale | SHA exact | Contenu rapporté |
|---|---|---|
| `feat/ia-fondations` | `91f475431ce5948b2d565be5aaf2fabce2e85442` | F1/F2 déterministes et garde-fous santé, fournisseur désactivé ; 6 fichiers, +833 lignes. |
| `veille/benex-nocturne-20261224` | `8f4da43be9ef78786a0412f672342a8ab7fdde0a` | Titre onglet /contact FR/EN ; 3 fichiers, +47/-1 ; ahead 1 sur claude/runax-audit-dev-8k40nr. |
| `veille/benex-nocturne-20261223` | `3714da7598ed3b5fccb89996da52d7b936e18792` | Version FR antérieure du correctif contact ; 2 fichiers, +26/-1. |

Ces trois objets ne sont pas sauvegardés à distance : leur inventaire est sauvegardé, pas leur contenu. Le propriétaire Grok doit les pousser sur leurs branches dédiées ou transmettre un bundle Git après vérification des secrets et données sensibles ; aucune fusion. Le 24 décembre est une évolution du correctif du 23 : ne pas les empiler automatiquement. Les conserver hors périmètre Phase II jusqu'à décision du fondateur. La branche locale combinée `cursor/validation-combinee-pr39-pr43` et ancien SHA 0a2a041818108ce8cebbf4957c9b2693e6c69944 restent eux aussi non accessibles. Le document original indique que le propriétaire a reçu instruction de pousser sa combinaison sans PR ; attendre preuve GitHub, ne pas recréer ou écraser cette branche.

### Têtes et nouvelles preuves de tests

- #41 : c7fc6d7e, base e2ec3f66, qualité et Docker verts, parcours/PostgreSQL en cours ([plateforme](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176), [compose](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142268)).
- #39 : c8cf19c5, base e2ec3f66, qualité et Docker verts, parcours/PostgreSQL en cours ([plateforme](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978), [compose](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702917)). Confirmation du rapport local 2 117/556 reçue du fondateur ; pas de réexécution par Dot.
- #43 : **nouvelle tête a2958a1ed686583e6bab317457927dd79974b190**, base e2ec3f66, fusionnable individuellement. Le [diff du commit](https://github.com/groupealexproservice-crypto/runax-apercu/commit/a2958a1ed686583e6bab317457927dd79974b190) consigne une combinaison **locale rapportée** de e2ec3f66 + PR39 c8cf19c5 + PR43 8890ddc3 (pas PR41 c7fc6d7e) : 168 fichiers/2 138 tests, 33/556 PostgreSQL, build 103 pages, lint/types/format/verif, migration 0028, deux conflits déjà résolus et 45/67 distincts, adaptation aucune. Ce n'est pas une preuve d'exécution des trois dernières têtes réunies. Nouvelle CI de a2958a1 : [52036767306](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767306) en cours ; [Docker 52036767345](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767345) en file. Ne pas transférer les verts antérieurs. Le diff modifie l'assertion des données absentes du test adaptation, de `aucune` à `aucune | indisponible` avec `appliquee:false`. Ne pas prétendre que les deux états sont identiques : lors de validation combinée, vérifier l'état exact imposé par le contrat retenu, sans affaiblir les assertions.

**Priorité inchangée :** obtenir une sauvegarde vérifiable des quatre références locales et les conclusions CI des têtes exactes ; dossier d'intégration soumis à autorisation explicite. Aucun nouveau développement, fusion, déploiement, paiement ou dépense.


## 8. Reprise de direction Dot — 26 décembre 2026, 20 h 20 HNE

Mandat actualisé par Alexandre : continuer la validation technique, scientifique et sécuritaire de la Phase II, reprendre les chantiers inachevés après la passation, sans duplication ni conflit. Maintenir le gel de toute fusion (y compris intégration locale), production, activation commerciale ou dépense sans approbation explicite. Les rapports ci-dessous distinguent preuves GitHub, résultats déclarés par Grok et validations restant à exécuter.

### Sauvegarde effective

La branche [cursor/validation-combinee-pr39-pr43](https://github.com/groupealexproservice-crypto/runax-apercu/tree/cursor/validation-combinee-pr39-pr43) est désormais publiée à [9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8](https://github.com/groupealexproservice-crypto/runax-apercu/commit/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8). Comparaisons GitHub : #39 c8cf19c5 ancêtre (7 commits en avance, 0 en retard), #43 a2958a1 ancêtre (18 en avance, 0 en retard), #41 c7fc6d7e divergente (23 en avance, 6 en retard, base commune e2ec3f66). La combinaison contient donc les dernières têtes 39/43, mais pas 41. Sur la base e2ec3f66 : 23 commits, 92 fichiers. Les deux résolutions constatées préservent exclusion Strava et distance finie/non négative, les deux journaux de passation et leur historique. L'objet historique 0a2a041 reste introuvable, **remplacé opérationnellement** par la nouvelle branche publiée ; ne pas confondre sauvegarde exacte de l'ancien SHA et sauvegarde de la combinaison actualisée.

Les trois autres branches et SHA historiques demeurent inaccessibles (API 422 à ce relevé) : feat/ia-fondations 91f475431ce5948b2d565be5aaf2fabce2e85442 ; veille/benex-nocturne-20261224 8f4da43be9ef78786a0412f672342a8ab7fdde0a ; veille/benex-nocturne-20261223 3714da7598ed3b5fccb89996da52d7b936e18792. Ne pas les reconstituer artificiellement. Conserver les références originales sur l'environnement source, puis vérifier leur publication.

CI de la combinaison publiée : [Docker préproduction 52037202646](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52037202646) en cours. Aucun run qualité déclenché par PR sur 9681441. Le document de Grok rapporte 168 fichiers/2 138 tests unitaires, 33 fichiers/556 tests PostgreSQL, 103 pages, lint/typecheck/format/verif et migration 0028 nullable pour la combinaison antérieure c8cf19c5+8890ddc3 ; ce ne sont pas des tests indépendamment réexécutés sur 9681441.

### Tableau décisionnel Phase II — preuves CI lues dans les journaux GitHub

| PR / SHA | Qualité | Parcours JSON | PostgreSQL | Docker préprod |
| --- | --- | --- | --- | --- |
| #41 / c7fc6d7e | 158 fichiers, 2 050 tests, succès | 404 réussis / 18 ignorés, succès | En cours | Succès, 0027 |
| #39 / c8cf19c5 | 165 fichiers, 2 117 tests, succès | 400 réussis / 18 ignorés, succès | En cours | Succès |
| #43 / a2958a1 | 159 fichiers, 2 063 tests, succès | En cours | En cours | Succès, 0027 |
| Combinaison 9681441 | Pas de CI qualité attestée | Non attesté | Non attesté | En cours |

Sources : [#41](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035142176), [#39](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702978), [#43](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52036767306). Journaux de jobs exacts #41 parcours 160890663501, #39 qualité 160892488175/parcours 160892488450, #43 qualité 160895933965/Docker 160895934851. Le Docker #43 seul confirme les quatre drapeaux false et un smoke navigateur réussi ; il restaure 0027, **pas 0028**, qui appartient à #39.

### Décision scientifique : récupération 45 versus 67

Le changement moteur appartient à 8890ddc3 ; a2958a1 ajoute quatre fichiers documentaires et un test ajusté (aucun code de moteur). 45 = indice composite du dernier bilan, départ 50, ajustements sommeil/fatigue/qualité, dans le jeu documenté 50 - 15 + 10 ; 67 = score inversé de fatigue déclarée, 100 - ((7/3 - 1)/4) × 100 arrondi. Ce sont des barèmes heuristiques sans calibration physiologique démontrée. Les deux scores sont sans unité et ne doivent pas être comparés, moyennés, substitués ou présentés comme mesures réelles. Score de fatigue élevé = fatigue déclarée plus faible ; l'appellation du contrat doit être accompagnée de cette orientation. Le titre de page du composite demeure à clarifier dans le candidat. Sans consentement, les deux résultats sont null ; l'adaptation ne lit aucun des deux indices, mais la fatigue brute autorisée.

Réserve de validation : a2958a1 accepte `aucune | indisponible` pour entrées manquantes et `appliquee:false`. Ce test de compatibilité n'est pas suffisant pour le candidat final. Retenir le contrat v4 de la combinaison : données toutes absentes (charge récente/précédente, jours, fatigue) => `indisponible`, `appliquee:false`, `diagnostic:false` ; données connues (525/700, fatigue 3, jours 1, séances manquées 0) => `aucune`. Le test final doit distinguer ces états strictement, et confirmer le null sans consentement. Aucun moteur déclaré scientifiquement validé sur la base du code ou des suites de tests.

### Portes de clôture du dossier Phase II

1. Vérifier les CI des trois SHA exacts, y compris les parcours PostgreSQL et la partition légitime des 20 exclusions #41. En cas d'échec, diagnostiquer sans affaiblir les assertions, et réserver une branche indépendante si un correctif non concurrent est requis.
2. Vérifier le Docker de 9681441 et les résultats 0028 exact set, restaurations, verrou commercial et smoke. Vérifier les trois autres sauvegardes historiques dès disponibilité ; documenter explicitement le blocage si l'environnement source reste inaccessible.
3. Soumettre au fondateur le dossier avec liens de preuve, risque scientifique résiduel, base et têtes gelées, conflits à préserver et ordre #41 → #39 → #43. **Ne pas fusionner sans autorisation.** La préproduction intégrée des trois têtes reste à faire après cette autorisation, y compris matrices de tests d'acceptation strictes.
4. Après autorisation seulement, validation intégrée sur branche candidate séparée : commandes et critères section précédente, sans toucher main/gh-pages/runax.ca, sans checkout réel, sans dépense. Les validations terrain, calibration scientifique et consentement restent des conditions distinctes de l'intégration informatique.



### Revue croisée indépendante — réserve de confidentialité

Relecture directe de [assemblage.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8/lib/intelligence/assemblage.ts#L98-L118) et [signaux.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8/lib/performance-lab/signaux.ts#L57-L60) : l'adaptation filtre `fatigueDeclaree` lorsque `accordRecuperation === false`, mais le moniteur de risque reçoit encore la valeur brute. Si la valeur vaut 4 ou 5, le signal `fatigue-declaree` peut rester dans `riskMonitor.signaux` et le compteur central. Défaut défensif démontré statiquement ; **pas une preuve de divulgation en production**, car le service serveur peut déjà filtrer la donnée. Priorité haute : vérifier les réservations de Grok et la passation, puis préparer sur branche Codex isolée un correctif minimal partageant la même garde et un test strict du signal et de l'adaptation. Aucun test fictif ni correction sur branches Grok. Si réservation active ou environnement indisponible, conserver diagnostic et patch non exécuté séparément. Contrôler consentement true/false/undefined conformément au contrat, non élargir les permissions.

Revue migration #39 : dix fichiers critiques ont les mêmes SHA blob sur c8cf19c5 et 9681441 (migration/script exact-set/tests PG/pilotage/modèle/pages/science). Le [journal Docker #39](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52035702917/job/160892487748) confirme les versions 0001–0028 exactement présentes avant et après restauration, santé, verrou quatre drapeaux, 404 des paiements, smoke navigateur 1 réussi et rollback à blanc. Cette preuve n'est pas transposable sans contrôle à la combinaison. Le job PostgreSQL #39 a franchi migrations idempotentes, suite PG, restauration, build et démarrage ; seul le parcours navigateur reste en cours. Les résultats locaux 556 demeurent déclarés tant que le journal final CI n'est pas accessible.

## 9. Sauvegarde complète vérifiée — 26 décembre 2026, 20 h 22 HNE

Le fondateur confirme la fin de la passation Grok et confie la direction opérationnelle complète à Dot/Codex. Contrôle indépendant via l'API GitHub : chaque branche backup résout exactement le SHA annoncé, et chaque SHA est également accessible directement. Cette section remplace les constats antérieurs 422.

| Branche de sauvegarde | SHA intégral confirmé | Résultat |
| --- | --- | --- |
| [backup/feat-ia-fondations-91f4754](https://github.com/groupealexproservice-crypto/runax-apercu/tree/backup/feat-ia-fondations-91f4754) | `91f475431ce5948b2d565be5aaf2fabce2e85442` | Concordance exacte, 6 fichiers dans réponse commit |
| [backup/veille-benex-nocturne-20261224-8f4da43](https://github.com/groupealexproservice-crypto/runax-apercu/tree/backup/veille-benex-nocturne-20261224-8f4da43) | `8f4da43be9ef78786a0412f672342a8ab7fdde0a` | Concordance exacte, 3 fichiers dans réponse commit |
| [backup/veille-benex-nocturne-20261223-3714da7](https://github.com/groupealexproservice-crypto/runax-apercu/tree/backup/veille-benex-nocturne-20261223-3714da7) | `3714da7598ed3b5fccb89996da52d7b936e18792` | Concordance exacte, 2 fichiers dans réponse commit |
| [backup/validation-combinee-pr39-pr43-0a2a0418](https://github.com/groupealexproservice-crypto/runax-apercu/tree/backup/validation-combinee-pr39-pr43-0a2a0418) | `0a2a041818108ce8cebbf4957c9b2693e6c69944` | Concordance exacte, 2 fichiers dans réponse commit |
| [backup/validation-combinee-pr39-pr43-9681441](https://github.com/groupealexproservice-crypto/runax-apercu/tree/backup/validation-combinee-pr39-pr43-9681441) | `9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8` | Concordance exacte, 82 fichiers dans réponse commit |

**5 sur 5 vérifiées, dont les quatre objets précédemment manquants.** Aucun besoin de reconstituer les commits, aucun écrasement ni suppression. Le correctif Contact du 24 décembre reprend celui du 23 en ajoutant le cas EN : ne pas empiler aveuglément les deux. Les fondations IA restent un chantier distinct de Phase II. La combinaison 9681441 demeure la référence sauvegardée pour #39/#43 ; #41 reste absente de son ancestry.

Mandat actualisé : développer et valider les corrections résiduelles dans des branches Codex isolées après vérification de non-duplication. La réserve historique pôle A est levée pour le seul correctif défensif de consentement attribué à Codex par la direction Dot (nouvelle branche dédiée), sans toucher aux branches réservées existantes. Le test strict de l'état indisponible appartient à ce même chantier. Aucune fusion, aucune suppression de branche, production, activation commerciale ni dépense sans autorisation explicite ; aucun besoin de solliciter Grok à ce stade.
