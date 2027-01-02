# RUNAX — Registre des agents GROK-00 à GROK-30

Relevé : 2 janvier 2027. Consigne : ne marquer **lancé** qu’un agent réellement lancé. À ce stade, seul l’agent GROK-00 / GROK-01 de cette mission P0 l’est.

Les identifiants GROK-01 à GROK-06 de la vague du 31 décembre 2026 (PR #74 à #79) sont des travaux historiques. Ils ne sont pas relancés par ce registre.

## Légende d’état d’agent

| État       | Sens                                           |
| ---------- | ---------------------------------------------- |
| Lancé      | Agent réellement démarré pour cette série      |
| Non lancé  | Rôle défini, aucun agent démarré               |
| Historique | Travail antérieur observé, hors de cette série |

## Registre

| Id      | Rôle                                        | Phase   | État      | Branche / preuve                            | Notes                                                     |
| ------- | ------------------------------------------- | ------- | --------- | ------------------------------------------- | --------------------------------------------------------- |
| GROK-00 | Chef d’orchestre et tableau de commande     | P0      | Lancé     | `grok/runax-master-finalization-production` | Même agent que GROK-01 pour cette mission                 |
| GROK-01 | Inventaire, coordination, registre          | P0      | Lancé     | même branche                                | Seul autre identifiant de cet agent                       |
| GROK-02 | Sécurité SEC-P0-A                           | P1      | Non lancé | —                                           | Ne pas chevaucher la réservation Claude SEC2 sans cession |
| GROK-03 | Sécurité SEC-P0-B                           | P1      | Non lancé | —                                           | Journal construit, non activé                             |
| GROK-04 | Version web ordinateur                      | P2      | Non lancé | —                                           | Codex WEB-BUREAU-01 déjà 4/4, raccord à coordonner        |
| GROK-05 | Compatibilité web mobile                    | P2 / P7 | Non lancé | —                                           | 320/390 px à préserver                                    |
| GROK-06 | Intégration d’un SHA commun                 | P2      | Non lancé | —                                           | `d6f39b32` et `2388b009` non raccordés                    |
| GROK-07 | Domaine Athlete                             | P3      | Non lancé | —                                           |                                                           |
| GROK-08 | Domaine Coach                               | P3      | Non lancé | —                                           | Paiement fermé                                            |
| GROK-09 | Domaine Performance Lab                     | P3      | Non lancé | —                                           | Réservation Claude LAB2 / 0043                            |
| GROK-10 | Domaine Health & Recovery                   | P3      | Non lancé | —                                           | Écart 45 vs 67                                            |
| GROK-11 | Domaine Nutrition                           | P3      | Non lancé | —                                           | Relecture nutritionniste manquante                        |
| GROK-12 | Domaine Academy                             | P3      | Non lancé | —                                           | Vidéos absentes                                           |
| GROK-13 | Domaine Community                           | P3      | Non lancé | —                                           | Modération à nommer                                       |
| GROK-14 | Domaines Events et Camps                    | P3      | Non lancé | —                                           | Aucun calendrier officiel ni stage réel                   |
| GROK-15 | Domaines Marketplace et Enterprise          | P3      | Non lancé | —                                           | Paiement fermé ; organisations fermées par défaut         |
| GROK-16 | Domaine Data Hub                            | P3 / P5 | Non lancé | —                                           | Aucune montre reliée                                      |
| GROK-17 | Moteurs Intelligence et Digital Athlete     | P4      | Non lancé | —                                           | Tests logiciels seulement                                 |
| GROK-18 | Moteurs Race Predictor et Performance Score | P4      | Non lancé | —                                           |                                                           |
| GROK-19 | Moteurs Recovery Index et Risk Monitor      | P4      | Non lancé | —                                           | Relecture santé requise                                   |
| GROK-20 | Moteur Adaptive Training                    | P4      | Non lancé | —                                           | Ne change jamais le plan                                  |
| GROK-21 | Intégrations sportives                      | P5      | Non lancé | —                                           | Aucune activation fournisseur                             |
| GROK-22 | Paiements et abonnements                    | P6      | Non lancé | —                                           | Drapeaux restent `false`                                  |
| GROK-23 | Facturation et taxes                        | P6      | Non lancé | —                                           | Facture `non-emise`                                       |
| GROK-24 | Mobile natif                                | P7      | Non lancé | —                                           | Différé par directive du 31 décembre 2026                 |
| GROK-25 | Accessibilité et langues FR/EN              | P2 / P3 | Non lancé | —                                           | Correctif langue dans `40e88079`                          |
| GROK-26 | Qualité, CI, preuves                        | P0–P10  | Non lancé | —                                           | Un SHA, quatre jobs                                       |
| GROK-27 | Déploiement recette                         | P9      | Non lancé | —                                           | Aucun déploiement en P0                                   |
| GROK-28 | Déploiement production                      | P9      | Non lancé | —                                           | NO-GO actuel                                              |
| GROK-29 | Stabilisation et incidents                  | P10     | Non lancé | —                                           |                                                           |
| GROK-30 | Préparation de l’audit indépendant          | P8      | Non lancé | —                                           | Gabarit `RUNAX_FINAL_AUDIT.md`                            |

## Agents historiques observés (hors série GROK-00–30)

| Famille          | Preuve                                                                    | État                                             |
| ---------------- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| Claude           | `feature/claude-runax-candidat-2027` à `40e88079`                         | Historique / réservations encore citées dans #46 |
| Codex            | `codex/runax-web-bureau-01` à `2388b009` et nombreuses branches `codex/*` | Historique                                       |
| Dot              | commentaires #46 ; `codex/benex-handover-continuite`                      | Historique                                       |
| Grok 31 décembre | PR #74–#79                                                                | Historique                                       |
| ChatGPT          | branches `chatgpt/*`                                                      | Historique                                       |
| Cursor / pôles   | PR #25–#43 notamment                                                      | Historique                                       |

## Tâche de registre

| Champ                 | Valeur                                                            |
| --------------------- | ----------------------------------------------------------------- |
| Identifiant           | P0-REG-01                                                         |
| Priorité              | P0                                                                |
| Responsable           | GROK-00 / GROK-01                                                 |
| Description           | Tenir le registre des 31 rôles sans marquer lancé un agent absent |
| État                  | Développé                                                         |
| Dépendances           | P0-DOC-01                                                         |
| Branche               | `grok/runax-master-finalization-production`                       |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53`                   |
| Résultat des tests    | Sans objet                                                        |
| Preuve de livraison   | ce fichier                                                        |
| Critère de validation | 31 lignes GROK-00 à GROK-30 ; un seul agent lancé                 |
| Prochaine action      | Mettre à jour l’état seulement après lancement réel d’un agent    |
