# RUNAX — Plan directeur de finalisation

Relevé : 2 janvier 2027. Agent : GROK-00 / GROK-01. Phase en cours : **P0 seulement** (inventaire et consolidation documentaire).

Marque publique actuelle dans le code : RUNAX. L’ancien nom BENEX ATHLETIC reste dans plusieurs documents historiques. Préfixe d’environnement : `RUNAX_`. Domaine officiel visé : `https://runax.ca`.

Ce plan décrit les phases P0 à P10. Il ne fusionne rien, ne déploie rien et n’active aucun paiement.

## Références de départ

| Rôle                                      | Référence                              | SHA                                        | Preuve                                                            |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| Base de travail P0                        | `feature/claude-runax-candidat-2027`   | `40e88079bf2db1178805debbca239fbb92a28c53` | CI 4/4 le 31 décembre 2026                                        |
| Recette hébergée (revendiquée hors dépôt) | `feature/dot-runax-recette-alias-2027` | `92ecab83ac869c427df27f9683c14cd3c0e6fdb4` | CI 4/4 sur le run `52868659015` ; run ultérieur PostgreSQL annulé |
| Candidat d’intégration Grok               | `grok/runax-integration` / PR #79      | `d6f39b32868ada1ff9a0e15f803fd8ca8842568e` | CI 4/4                                                            |
| Tableau de bord ordinateur Codex          | `codex/runax-web-bureau-01`            | `2388b00954d74ee3488f3dae5679488a26c27d66` | CI 4/4                                                            |
| `main` gelé                               | `main`                                 | `f0ab6e4e47bceef0ec535086a06dfbde30572519` | Intact au relevé                                                  |
| `gh-pages` gelé                           | `gh-pages`                             | `8b8e227e7917ba36f2532be692d7c9b796210271` | Intact au relevé                                                  |

Les documents `docs/passation.md` et `docs/operations/bascule-runax-ca.md` du candidat sont datés et ne décrivent plus l’état revendiqué dans le registre [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). L’état live de Railway et du DNS reste **à vérifier** hors dépôt.

## Règles communes

- Aucune fusion sans accord écrit du propriétaire.
- Aucun déploiement de recette ou de production pendant P0.
- Aucune modification de `main`, `gh-pages`, `codex/*`, `backup/*` ni des branches d’autres agents.
- Les quatre drapeaux `SHOPIFY_CHECKOUT_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE` et `STRIPE_PAYMENTS_ENABLED` restent `false`.
- Aucun secret ni donnée personnelle réelle dans le dépôt.
- Un résultat de CI vaut pour un SHA exact et ne s’hérite pas.
- Aucun moteur n’est déclaré scientifiquement validé sur la seule base de tests logiciels.
- Les huit espaces existants et les douze domaines de `docs/feature-inventory.md` restent la carte du produit.

## Phases

### P0 — Inventaire et consolidation documentaire

Objectif : établir un tableau de commande unique, fondé sur des faits vérifiés.

Livrables : les 14 fichiers `docs/operations/RUNAX_*.md` de cette branche.

Critère de sortie : PR brouillon ouverte vers `feature/claude-runax-candidat-2027`, sans fusion.

### P1 — Sécurité SEC-P0-A et SEC-P0-B

Objectif : fermer les deux portes de sécurité avant toute ouverture de comptes réels.

- **SEC-P0-A** : aucune personne ne lit la donnée d’une autre. Preuves existantes dans `docs/securite/acces-autrui.md`. Restent, selon `docs/passation.md` : réponses de formulaires, relecture indépendante, passage complet sur le SHA final.
- **SEC-P0-B** : une copie restaurée reste fermée. Le journal des révocations est construit et testé, **pas activé** (`docs/operations/sec-p0b-journal-revocations.md`). Il manque un support hors hébergeur, deux gardiens de clés et une durée de garde validée.

Critère de sortie : verdict écrit du propriétaire après preuves rejouées sur le SHA exact à servir. Tant que l’une des deux portes est ouverte : NO-GO données réelles.

### P2 — Version web ordinateur

Objectif : livrer l’expérience ordinateur sans casser le web mobile existant. L’application native iOS/Android est différée (directive du 31 décembre 2026, registre #46).

Lots déjà publiés, non fusionnés :

- Codex WEB-BUREAU-01 : `2388b009`, 4 fichiers, CI 4/4.
- GROK-01 historique : PR #75, tête `cd7b186d`, CI incomplète (parcours et PostgreSQL annulés). Chevauchement signalé avec Aujourd’hui.
- Claude : réservations PUBLIC, pages publiques, journal, calendrier, analyse, plans, objectifs encore actives au dernier commentaire lu du 1er janvier 2027.

Critère de sortie : un seul SHA commun, CI 4/4, captures sans donnée privée, compatibilité 320/390 px conservée.

### P3 — Douze départements (domaines)

Les douze domaines de `docs/feature-inventory.md` et `docs/maturite.md` : Athlete, Coach, Performance Lab, Health & Recovery, Nutrition, Academy, Community, Events, Camps, Marketplace, Enterprise, Data Hub.

`docs/maturite.md` indique qu’aucun domaine n’est en service. Les parts de critères sont un décompte documentaire, pas une validation d’usage réel.

Critère de sortie : chaque domaine a un état réel, une preuve fichier/test, et un manque nommé. Aucun domaine n’est marqué « en service » sans feu vert écrit.

### P4 — Huit moteurs

Moteurs : Intelligence, Digital Athlete, Race Predictor, Performance Score, Recovery Index, Risk Monitor, Adaptive Training, Data Hub.

Aucun n’est scientifiquement validé (`docs/science/validation-scientifique-moteurs.md`, `docs/feature-inventory.md`). L’écart 45 vs 67 de la PR #43 reste ouvert (`docs/operations/etat-phase2-audit-8-moteurs.md`).

Critère de sortie : relecture par une personne qualifiée en sciences du sport et, pour la récupération et le risque, en santé. Les tests logiciels restent une preuve d’ingénierie seulement.

### P5 — Intégrations sportives

Import FIT/GPX/TCX et connecteur d’essai existent. Aucune montre réelle n’est reliée (`docs/operations/integrations-readiness-2027.md`). Strava reste exclu de l’IA, des partages et des classements.

Critère de sortie : accord écrit de chaque fabricant, clés hors dépôt, preuves INT-01 à INT-10. Aucun connecteur simulé présenté comme réel.

### P6 — Paiements

Offre réellement codée aujourd’hui : coaching humain 35,00 $ CA/mois avant taxes (`lib/domain/taxes.ts`, `package.json`). Les cibles RUNAX FREE 0 $ CA, RUNAX PLUS 14,99 $ CA/mois et RUNAX PERFORMANCE 29,99 $ CA/mois sont nommées dans `docs/directive-internationale.md` (C10) et **ne sont pas implémentées** comme offres vendables sur le candidat.

Critère de sortie : décision écrite du propriétaire, produit Shopify publié, plan mensuel vérifié, drapeaux encore fermés jusqu’à cet accord. P0 n’active rien.

### P7 — Mobile

Priorité actuelle : web mobile utilisable. Natif différé. `docs/operations/integrations-readiness-2027.md` note l’absence de projet iOS/Android dans l’arbre alors gelé ; la réservation MOBILE-NATIF-01 du 31 décembre 2026 n’a pas de branche distante au relevé du 2 janvier 2027.

Critère de sortie : décision du propriétaire pour rouvrir le natif. D’ici là, non-régression web 320/390 px.

### P8 — Audit indépendant

Gabarit : `docs/operations/RUNAX_FINAL_AUDIT.md`. L’auditeur n’est pas nommé dans le dépôt.

Critère de sortie : rapport signé, SHA exact, écarts listés, aucun chiffre inventé.

### P9 — Déploiement

Production publique : NO-GO tant que P1, hébergement, courriels, identité légale et relectures manquent (`docs/operations/dossier-go-runax-2027.md`). Recette : le dépôt prépare Railway (`docs/preproduction/railway-recette.md`) ; l’état live est **à vérifier**.

Critère de sortie : SHA exact 4/4, accord écrit, sauvegarde relue, retour arrière prêt. Aucune dépense sans accord.

### P10 — Stabilisation

Surveillance, sauvegardes, journal des révocations activé, incidents, gel des migrations déjà appliquées.

Critère de sortie : période d’observation définie par le propriétaire, aucun incident ouvert de confidentialité, paiements toujours selon la décision P6.

## Ordre recommandé après P0

1. Décisions du propriétaire listées dans `RUNAX_DECISIONS_REQUIRED.md`.
2. Vague 1 d’agents, périmètres de fichiers non chevauchants (voir `RUNAX_REMAINING_TASKS.md`).
3. Un seul candidat de release par cycle (consigne Dot du 31 décembre 2026, registre #46).
4. P1 avant toute donnée réelle.
5. P9 seulement après P8 et les feux verts de `RUNAX_RELEASE_CHECKLIST.md`.

## Tâche P0 de cet agent

| Champ                 | Valeur                                                                          |
| --------------------- | ------------------------------------------------------------------------------- |
| Identifiant           | P0-DOC-01                                                                       |
| Priorité              | P0                                                                              |
| Responsable           | GROK-00 / GROK-01                                                               |
| Description           | Inventaire lecture seule, puis rédaction des 14 documents de commande           |
| État                  | En cours                                                                        |
| Dépendances           | Accès lecture au dépôt, aux PR et au registre #46                               |
| Branche               | `grok/runax-master-finalization-production`                                     |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53` ; SHA de livraison après commit |
| Résultat des tests    | Aucun test applicatif : P0 documentaire seulement                               |
| Preuve de livraison   | PR brouillon « P0 — Tableau de commande RUNAX »                                 |
| Critère de validation | 14 fichiers présents, faits sourcés, aucune modification de code applicatif     |
| Prochaine action      | Faire relire le tableau par le propriétaire, puis lancer la vague 1             |
