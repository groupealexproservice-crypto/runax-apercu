# Phase III — Architecture opérationnelle et portes de validation (proposition)

**Mission DOT-PH3-ARCHI-OPS — 27 décembre 2026.** Statut : À VÉRIFIER, conception documentaire uniquement. Responsable : Dot (exécution documentaire Codex). Destinataires : ChatGPT (science/LAB), Codex (technique), Dot (intégration). Base figée `937bbe30a32aa706906d29ee9a587b0e81dba5be` (candidat Phase II, PR 45 brouillon). Ce dossier n'accorde aucune autorisation de fusion, de déploiement, de paiement, de dépense ou de modification des automatisations. Aucun lancement Phase III, aucune migration nouvelle et aucun code n'ont été réalisés.

## 1. Point de départ vérifié et limites

Le produit est un **monolithe modulaire** Next.js/React/TypeScript, une base logique et huit espaces : Athlète, Entraîneurs, Pilotage, Aide au plan, Académie, Communauté, Stages, Charge. L'architecture produit existante et l'identité restent la référence ([architecture](../architecture-benex.md), [inventaire](../feature-inventory.md), [README](../../README.md), [package](../../package.json)). Le préfixe technique RUNAX n'est pas une dette bloquante : ne pas renommer des variables pour le seul branding.

| Observé au SHA figé | Conséquence Phase III |
| --- | --- |
| Services Intelligence, Lab et domaine journal encore distincts, adaptateurs scientifiques déjà présents | Ne pas créer une quatrième pile. Signatures et équivalence vérifiées avant convergence progressive. |
| PostgreSQL + stockage JSON de test ; contrat de lecture canonique `LectureScientifique` | Un noyau de données partagé ; JSON sert aux tests/parcours, PostgreSQL doit valider les contraintes et transactions réelles. |
| Migration 0028 nullable de synthèse, sans réécriture historique ; schéma comparé comme ensemble exact | Numéroter et vérifier chaque migration future, conserver les lignes historiques et l'exactitude de NULL/0. |
| Deux consentements sensibles distincts ; projection journal IA, droits/affectations et consentement revérifiés côté serveur | Le moteur reçoit seulement le minimum autorisé ; aucun contournement par API, export, cache ni lecture de coach. |
| Connecteur d'essai seulement, interdit en production ; fichiers FIT/GPX/TCX disponibles ; montres non connectées | Travailler d'abord sur fixtures et tests de contrat. Pas de fake OAuth, de badges trompeurs, ni de flux réels. |
| Route de santé minimale ; CI qualité, PG, Playwright et Docker jetable avec reprise simulée | Réutiliser ces quatre contrôles avant d'ajouter des métriques de charge et des vérifications de contrat. |

Références techniques : [noyau](../science/benex-scientific-core.md), [contrat](../../lib/science/contrat.ts), [adaptateurs](../../lib/science/adaptateurs.ts), [migration](../../db/migrations/0028_synthese_charge_nullable.sql), [préproduction](../../infra/preproduction/compose.yml), [limites](../known-limitations.md).

**Jalon Phase II indépendant :** [décision finale](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5e215f1a463d09c3c1c2c390c0f140a59731cdad/docs/operations/decision-finale-phase2.md) et PR [45](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45) : quatre contrôles réussis sur le même arbre, 2 188 unitaires, 581 PostgreSQL, 406 parcours JSON + 422 PG, exercice de reprise vérifié. Ce résultat n'est ni un test d'endurance en charge réelle ni une validation clinique. ENG-01 (PR [48](https://github.com/groupealexproservice-crypto/runax-apercu/pull/48)) et SCI-01/SCI-01B restent des branches distinctes en validation ; leurs contributions ne sont pas dans le candidat. Le [registre #46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46) fait foi pour leurs dernières têtes et statuts.

## 2. Architecture cible proposée : frontières, pas de microservices prématurés

Maintenir un seul serveur et un seul stockage logique jusqu'à mesure démontrant un besoin de découplage. Rendre les frontières testables par dépendances et interfaces, et non par déploiements supplémentaires. Les huit espaces sont des vues de produit, pas huit silos de données ni huit moteurs. La couche scientifique de ChatGPT reste responsable des modèles/formules/calibrations ; ce dossier n'en propose aucun.

```text
        8 espaces / UI FR-EN (vues, composants, routes)
                       |
     actions et API (session, entrée bornée, DTO, erreur)
                       |
  Services applicatifs (cas d'usage, affectation, consentement)
           |              |                |
       journal         lectures           coaching / pilotage
           |            canoniques         communauté / catalogue
           |       (science + adaptateurs) |
           +--------------+----------------+
                          |
         dépôts (JSON de test / PostgreSQL transactionnel)
                          |
           migrations, restauration, audit, effacement
```

| Frontière proposée | Responsable fonctionnel | Contrat / interdictions |
| --- | --- | --- |
| Identité, droits, session | Services d'authentification, autorisation et politiques | Authentifie le principal, décide du sujet autorisé ; identifiant demandé n'est jamais preuve suffisante. Pas de droit dérivé d'un bouton masqué. |
| Journal et ingestion | `lib/serveur/journal.ts`, services de réception | Source des séances, identifiants/empreintes et origine, unités SI, frontières d'autorisation. Le journal personnel garde ses règles d'affichage ; IA utilise `versJournalPourIa`, puis filtre autorisé. |
| Contrat de lecture scientifique | `lib/science/*`, moteurs `lib/intelligence/*`, adaptateurs Lab | Entrées pures normalisées, horloge explicite, sorties déterministes, méthodes et données manquantes explicites ; aucun accès base, session, réseau ni journal UI depuis un moteur. |
| Services applicatifs et LAB | `lib/serveur/intelligence.ts`, `lib/serveur/performance-lab.ts`, `lib/serveur/science.ts` | Projections autorisées, exposition de DTO minimaux, composition et validation de parité. La science LAB développe la spécification d'un indicateur, l'opérationnel prépare son raccord et son audit. |
| Coach, plan, pilotage | Vues de suivi et services dédiés | Les conseils automatiques restent des repères ; proposition/validation humaine distinctes, aucune application automatique d'un conseil, visibilité par rôle et affectation. |
| Catalogue, communauté, académie, stages | Modules applicatifs existants | Pas de droit sur le journal sensible via partage, commerce ou affichage ; information vide/non publiée affichée comme telle. |
| Fournisseurs et paiement | Adapters dédiés, frontières externes | Connecteurs fermés sans autorisation spécifique ; essais synthétiques seulement. Les quatre verrous commerciaux demeurent fermés. Aucun abonnement issu d'un webhook non autorisé. |

Références pour le découpage : [journal](../../lib/serveur/journal.ts), [service Intelligence](../../lib/serveur/intelligence.ts), [Lab](../../lib/serveur/performance-lab.ts), [science serveur](../../lib/serveur/science.ts), [architecture produit](../architecture-benex.md). Ne pas retirer un service historique tant que les requêtes réelles, le comportement des vues, et la parité de chaque indicateur n'ont pas été inventoriés sur le même SHA. Les adaptateurs existants restent un chemin de compatibilité, et non une excuse pour renormaliser arbitrairement.

## 3. Contrats internes, API et versionnement

### 3.1 Lecture canonique et contexte de calcul

Réutiliser `LectureScientifique<V>` : `valeur`, `etat`, `unite`, `fenetre`, `sources`, `methode`, `provenance`, `connues`, `inconnues`. États existants : `complete`, `partielle`, `indisponible`, `vide`. Comparer seulement `complete` (`valeurComparable`), aucune imputation silencieuse. Un zéro réellement mesuré doit rester distinct du NULL et de l'absence de journal. Une valeur partielle n'est jamais présentée comme un total exhaustif ; aucun indicateur partiel ne doit débloquer artificiellement un score. Unités `m`, `s`, `s/km`, `points-foster`, ratio/score/nombre et fenêtres civiles `America/Montreal` conservent leur définition existante, indépendamment de la langue d'affichage.

**Proposition d'enveloppe de transport interne v1** autour du contrat, soumise à validation et sans changer aujourd'hui les signatures TS :

| Champ | Sens |
| --- | --- |
| `contractVersion` | Version structurelle du DTO (p. ex. 1) ; nouvelle version si suppression, changement de sens ou d'unité. |
| `methodVersion` | Référence stable d'une méthode et version définie par l'équipe scientifique ; changement de formule/version enregistré, jamais assimilé à une mesure réelle. |
| `asOf` | Date civile de calcul transmise explicitement, pas de lecture implicite d'un fuseau serveur. |
| `reading` | `LectureScientifique`, incluant provenance, couverture et état. |
| `reasonCode` | Motif stable et non sensible, distinct du libellé localisé ; exemples à approuver : données insuffisantes, accès refusé, source exclue, entrée invalide. |

Ces champs sont une proposition, pas une API déjà disponible. Commencer par DTO **internes** dans les services ; aucun endpoint supplémentaire si le consommateur actuel est une page serveur. Si l'application mobile devient un projet approuvé, spécifier endpoints et authentification séparément, avec version majeure explicite, erreurs bornées, pagination et cache par principal. Ne jamais exporter un instantané brut de la base. Tests contractuels FR/EN : même état métier et unité, différence de libellé seulement. Compatibilité additive, consommateurs anciens protégés par adaptateur ; une nouvelle version de méthode ne réinterprète pas silencieusement les résultats historiques.

### 3.2 Ingestion, intégrations et idempotence

Le [webhook existant](../../app/api/integrations/%5Bfournisseur%5D/webhook/route.ts) borne le corps, vérifie la signature, rejette le fournisseur éteint et accepte les répétitions. Le seul connecteur réel dans ce dépôt est celui d'essai ([documentation](../connecteurs.md), [matrice](../../lib/performance-lab/connecteurs-matrice.ts)). Séparer le DTO fournisseur (version, identifiant d'événement et d'activité) du DTO métier. Insérer/corriger/supprimer dans une transaction du journal avec clé d'idempotence scoped fournisseur-compte-événement, ordre/doublon testé, révocation traitée avant nouvelles lectures. Un événement signé n'est pas une permission d'utiliser ses données pour le calcul ou le partage.

Plan de test : signature erronée, corps trop grand, rejeu, événements en désordre, correction, suppression, retrait, fermeture, cross-account, non-fini et valeurs hors domaine. Simuler ces cas sans appel externe. Activation d'un fournisseur réel = lot séparé, autorisation contractuelle/technique écrite et permis de traitement ; Apple Health/Health Connect nécessitent un cadre natif et ne sont pas une capacité web actuelle.

## 4. Provenance, consentements et droits

Séparer les états et objets suivants, sans utiliser le consentement comme raccourci d'autorisation :

- **Journal propriétaire :** source native, sorties importées et saisies manuelles, journaux personnels inchangés. Déduplication destinée à l'IA effectuée après séparation des origines autorisées : une sortie Strava ne masque jamais une sortie autorisée. Strava exclu du calcul IA/partage/classements selon la politique actuelle, sans reconstruction des données manquantes.
- **Consentements :** accord exprès, version et langue du texte, horodatage de début/retrait, toujours vérifiés lors de l'écriture et des lectures sensibles. `sante` = FC dans le journal propriétaire seulement ; `recuperation` = bilans/alertes autorisés, et `avertissement-coaching` distinct. Ne pas extrapoler une permission à une nouvelle finalité. Respecter le contrat actuel pour la visibilité des dérivés ; tout élargissement de traitement ou transfert nécessite revue de confidentialité préalable et décision explicite. Voir [domaine](../../lib/domain/consentements.ts), [service](../../lib/serveur/consentements.ts), [actions](../../lib/actions/consentements.ts).
- **Projections et dérivés :** provenance par source, date et méthode ; lire les bilans uniquement si accord valide pour la finalité et fenêtre temporelle applicables. Sur révocation, invalidation des caches/vues et des calculs dépendants, retrait/effacement selon règle existante ; pas de renaissance de mémoire dérivée après nouvel accord. Réexaminer le cache des indicateurs à la réception d'un retrait et réappliquer les suppressions/retraits à toute restauration avant qu'elle redevienne accessible.
- **Droits :** propriétaire, coach affecté et actif, administration avec rôle et minimum nécessaire ; contrôle réitéré serveur pour consultation, API, mutation, export, URL directe, lien partagé, compte fermé et session révoquée. Pas de FC, GPS brut, notes personnelles, récupération brute ni identifiants d'athlète dans logs/analytics/fixtures. Une vue communautaire ne doit jamais réutiliser la réponse de journal propriétaire.

Les nouveaux traitements ou fournisseurs ne sont pas autorisés dans ce dossier. Toute modification du texte de consentement, base juridique, durée de conservation, transfert, politique de confidentialité ou finalité clinique nécessite expertise juridique/scientifique et décision du fondateur ; aucune assertion de conformité intégrale ici.

**Matrice d'acceptation minimale** sur JSON et PG : absence/refus, accord actuel, version périmée, retrait simultané à mutation/lecture, réaccord, changement de compte, retrait d'affectation coach, URL d'autre compte, rejeu direct serveur, export/suppression, cache et restauration après effacement. Doit comporter cas négatif (refus) et positif (lecture autorisée) à chaque frontière. Zéro fuite dans les assertions ; échec bloquant.

## 5. Données, migrations et retour arrière

Conserver PostgreSQL unique. Les dépôts sont l'interface des cas d'usage ; interdire un SQL direct dans une page, un calcul scientifique ou un adaptateur fournisseur. Pas de stockage de nouvelle mesure ni de duplication de journal avant besoin prouvé en contrat.

Pour toute évolution autorisée, appliquer **expand → migrate → contract** :

1. Inventaire de la table/contrainte, invariants et consommateurs ; migration numérotée nouvelle, additive autant que possible. Ne jamais éditer les migrations déjà publiées (0001–0028 au SHA de référence).
2. Tests sur une base vierge et sur fixture correspondant au schéma précédent ; migration transactionnelle si possible, réexécution idempotente, contraintes/NULL/0 historiques vérifiés, contrôle exact des versions attendues via [verifier-schema-migrations](../../scripts/verifier-schema-migrations.mjs). Vérifier l'absence de perte/doublons et des valeurs non finies.
3. Nouveau lecteur compatible avec ancien modèle ; écritures nouvelles activées seulement après décision et preuve de compatibilité. Si le changement l'exige, backfill autonome, contrôlé en lots/idempotent, dry-run avec compte de lignes et manifestes sans données réelles.
4. Toute suppression/renommage irréversible est reportée à un lot indépendant et autorisé après vérification des consommateurs ; aucune réécriture d'historique pour faire passer les tests.
5. Sauvegarde chiffrée et manifeste (schéma, comptages/empreintes, versions, horodatage), restauration dans une **base vierge**, comparaison d'intégrité et essai d'ancien binaire sur nouveau schéma si on prétend permettre retour arrière de code. En cas d'incompatibilité, stopper les écritures et revenir par restauration d'une sauvegarde vérifiée vers une autre base ; ne jamais restaurer par-dessus la base source.
6. Données effacées/révoquées après la sauvegarde : réappliquer les suppressions autorisées avant toute reprise, sans rétablir un consentement. Reprise réelle = exercice approuvé, pas de test sur base réelle ou secret de production dans cette mission.

Référence actuelle : [0028](../../db/migrations/0028_synthese_charge_nullable.sql) rend charge nullable et préserve les zéros historiques ; [package scripts](../../package.json), [déploiement](../deploiement.md). Les outils `preprod:sauvegarder`, `preprod:restaurer`, `preprod:retour`, `sauvegarde:exercice`, `donnees:repetition` existent ; utiliser seulement sur environnement jetable explicitement isolé.

## 6. Sécurité, observabilité, performances

### Sécurité opérationnelle

- Réutiliser les protections session/second facteur, autorisation serveur, validation des entrées/horloges, limitation existante ; ne pas introduire une seconde identité pour mobile. Revue des entêtes/proxy réels avant lancement, secrets hors dépôt et sorties. Le [contrôle d'adresse](../../lib/serveur/requete.ts) retient le dernier maillon IP valide ; vérifier la topologie du proxy, ne pas présumer que le client peut choisir sa case.
- Contrôler routes directes, session expirée, rejet accès croisé, CSRF/rejeu, payload borné, acteur/tenant correct, journalisation expurgée et dédoublonnage. Pour une permission sensible, validation en transaction et tests de concurrence, non simple check en vue. Aucun usage d'un fournisseur externe.
- Les quatre drapeaux commerciaux `STRIPE_PAYMENTS_ENABLED`, `SHOPIFY_CHECKOUT_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE` restent `false`. `/api/stripe/webhook` et `/api/shopify/webhook` répondent 404 ; vérifier aussi checkout/action serveur, pas seulement bouton. Aucun contournement, activation, transaction, changement de prix ou publication d'un produit. Voir [webhook Stripe](../../app/api/stripe/webhook/route.ts), [Shopify](../../app/api/shopify/webhook/route.ts).

### Mesures proposées (pas encore opérationnelles)

Conserver [`/api/sante`](../../app/api/sante/route.ts) 200/503, `no-store`, résultat sans détail sensible. Étendre uniquement après conception explicite avec logs locaux agrégés, pas d'achat d'outil de télémétrie ni de transmission externe.

| Mesure technique à proposer | Donnée autorisée | Porte de validation proposée |
| --- | --- | --- |
| Taux de succès et durée route/service | route normalisée, état et durée, SHA, catégorie d'erreur bornée | Exercice reproductible documents/fixtures : attribution des échecs à un module, aucun secret/PII dans logs. |
| Coût calcul canonique | nombre agrégé de séances, durée d'assemblage, version de méthode | 100 lectures par profil fictif sur 0/100/1 000/10 000 séances ; médiane/p95, mémoire pic. Comparer deux SHA sur même runner ; cible initiale p95 ≤ 120 % baseline sans régression du résultat. |
| PostgreSQL et intégrité | nombre requêtes/lectures, temps migration, erreurs contraintes agrégées | Comparer baseline ; déceler N+1, réexécuter migration sans effet, 0 trou de schéma. Aucun chiffre absolu présenté avant mesure. |
| Sécurité/consentement | compte agrégé des refus, révocations et invalidations (sans identifiant ni contenu) | Tests d'absence de fuite, rejet et invalidation avant visibilité. Aucun cache partagé d'une lecture privée. |
| Sauvegarde/reprise | manifestes, version, durée, intégrité, origine environnement `essai` | Fixture 50 000 sorties fictives : 0 différence de manifeste/empreintes, restauration vierge. RPO/RTO de production à décider après mesures et besoin métier, non inférés de la CI. |

Cette matrice fixe des critères d'essai, pas des SLO garantis. Les budgets de latence ou disponibilité de lancement ne seront fixés qu'après mesures sur un environnement autorisé. Si le p95 dépasse la cible comparative, vérifier la variabilité runner et profil de données, puis ouvrir une tâche indépendante ; aucun ajout de cache avant preuve de nécessité et stratégie de révocation.

## 7. Séquence Phase III (dépendances et critères mesurables)

Chaque étape est une proposition à réserver dans le registre [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). Les étapes qui peuvent avancer en parallèle n'écrivent pas aux mêmes fichiers ; tous les travaux nouveaux partent de références explicitement vérifiées. La branche documentaire actuelle reste une proposition, pas un environnement d'exploitation.

| ID / responsable proposé | Dépendance | Livrable indépendant | Critère de passage |
| --- | --- | --- | --- |
| OPS-III-00 Dot / Codex | Candidat Phase II figé | Lire les résultats ENG-01 + SCI-01/B sur leurs têtes exactes ; inventaire de diff, tests, anomalies résiduelles, fichiers recoupés | PR 45 et 48 restent brouillons ; pour chaque lot 4/4 CI success ou blocage consigné ; intégrations interdites sans autorisation. |
| OPS-III-01 ChatGPT (science) + Dot (interface) | Contrats actuels, 00 pour intégration | Dictionnaire des lectures/versions/provenance/états ; cas de référence scientifiques séparés ; frontières DTO internes et d'autorisation | Tableau de correspondance des huit moteurs et des 3 piles (même indicateur/même définition, ou écart motivé) ; exemples complets/partiels/vides/indisponibles, seuils non validés identifiés. Pas d'annonce clinique. |
| OPS-III-02 Codex (technique) | 01, attributions non concurrentes | Protocole de tests de contrat/lectures des services, tests d'équivalence réels et suites par couche (réutiliser tests existants) | Cas d'entrée et sortie non-finis, NULL/0, sources/doublons, fenêtre, rôle/consentement, versions ; toute différence reproductible consignée. 0 échec non justifié, aucune assertion affaiblie. |
| OPS-III-03 Dot/Codex (données et sécurité) | 01 ; parallèle à 02 si fichiers séparés | Matrice données/PII, droits et retrait ; plan migration/rollback et jeux synthétiques | 0 lecture croisée et 0 persistance/retour sensible hors accord. Base vierge et précédente + retour à blanc ; manifestes concordants, pas de réécriture d'historique. |
| OPS-III-04 Dot (observabilité) | 02/03 | Benchmark fixtures, expurgation logs, santé, tests de récupération et performance comparative | Référence baseline reproductible ; mesure 100 appels par taille de jeu, médiane/p95 et pic mémoire documentés ; seuils provisoires examinés, 0 secret/PII. |
| OPS-III-05 Codex (préprod) | 00–04 validés ; décision de préparer un candidat distinct | Intégration **isolée** autorisée et quatre CI sur SHA unique ; image/pile jetables, 0001..N sans trou, test 8 espaces, quatre verrous fermés | Qualité, PG, parcours JSON/PG, Docker success : aucun échec ignoré ; tests réels consentement et récupération, sauvegarde/restauration/rollback ; comparer arbre CI vs tête, arrêter en cas de divergence. Aucun déploiement. |
| OPS-III-06 Dot + fondateur / expertises | 05 | Dossier de décision et risques : science, sécurité externe, exploitation, localisation, support et confidentialité | Décision explicite distincte ; aucune publication, migration réelle, activation de paiement, fournisseur ou dépense par défaut. |

**À lancer en parallèle seulement après réservation** : rédaction des contrats scientifiques par ChatGPT, documentation d'autorisation et jeux synthétiques par Dot (sans données réelles), validation existante SCI/ENG par Codex. L'architecture scientifique LAB, ses coefficients et calibrations appartiennent à ChatGPT. Pas de patch simultané sur ses fichiers. Les seules nouvelles branches nécessaires correspondent à un livrable concret explicitement attribué.

## 8. Recette et protocole futur de préproduction

Reprendre les contrôles existants ([scripts package](../../package.json), [workflow de pile jetable](../../.github/workflows/preproduction-compose.yml), [règle d'intégration](integration-rules.md)). Les commandes ci-dessous sont proposées pour clone local/runner public standard isolé, sans URL DB distante ni secrets, sans acte réel. Ne pas les exécuter en production.

- Qualité : `npm ci`, `npm run typecheck`, `npm run format:check`, `npm run lint`, `npm test`, `npm run verif`, `npm run build`. Vérifier que le build ne pointe aucune migration hébergée.
- PostgreSQL réel jetable : `npm run db:migrer`, ensemble exact de versions, réexécution idempotente, `npm run test:postgres`. Tests d'intégrité et restauration `npm run sauvegarde:exercice -- --sorties 50000` et `npm run donnees:repetition`. Ne jamais réutiliser les données d'un utilisateur.
- Parcours : Playwright JSON et PostgreSQL, desktop/mobile FR/EN, huit espaces, TOTP, accès croisé, consentement/retrait/rejeu, coaching fermé. Les exclusions techniques existantes doivent être expliquées ; zéro échec ignoré.
- Préproduction Docker : `infra/preproduction/compose.yml`, test health, 404 paiements, noindex, migration exacte, restauration isolée, simulation retour arrière sans déploiement, destruction de la pile jetable. La configuration compose d'essai est locale et **ne doit pas devenir la configuration production**.

Inventorier avant acte ultérieur : image et version reproductibles, configuration minimale, domaine et proxy, autorisation des services, secrets et rotation, plan de sauvegarde et reprise, journal d'incidents, surveillance et support, avis juriste/experts et décision. On ne déplace jamais une configuration de test (valeurs fictives, `RUNAX_ENVIRONNEMENT=essai`) vers une production. Une PR de diagnostic en brouillon n'est pas une PR d'intégration ni une autorisation. Lire les logs sur l'arbre exact ; aucun résultat antérieur n'est transféré à une nouvelle tête.

## 9. Registre de décisions et limites

- Architecture proposée, non implémentée. Les frontières correspondent aux fichiers vérifiés ; le diagramme est une vue logique d'orientation et non une analyse automatisée de dépendances exhaustive.
- Pas de charge mesurée, pas de benchmark, pas de test de sécurité externe ni de validation scientifique réalisé ici. Les cibles comparatives sont à vérifier, non des gains mesurés.
- Architecture LAB scientifique, choix de fournisseurs, hébergement, création d'APIs natives, SLO production, politique de rétention et activations restent des décisions hors périmètre.
- Les documents d'exploitation antérieurs (architecture produit, backlog, intégration, déploiement, science et qualité) restent inchangés ; ce document apporte seulement la séquence et les portes Phase III. Les six index du registre sont sur [la branche documentaire de coordination](https://github.com/groupealexproservice-crypto/runax-apercu/tree/a01932c7bfb60886621e891c21d8a26470f254b8/docs/operations).
- Compte rendu et affectations : [registre #46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). Aucun accusé de réception de ChatGPT ou compte rendu d'exécution d'une autre mission n'est présumé.

**Conclusion :** autoriser la préparation documentaire et les validations de lots indépendants déjà attribués ; aucune exécution d'intégration ou opération commerciale/déploiement n'est autorisée ici.
