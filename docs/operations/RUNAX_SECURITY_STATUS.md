# RUNAX — État de sécurité

Relevé : 2 janvier 2027. Base : `40e88079bf2db1178805debbca239fbb92a28c53`.

Verdict actuel : **NO-GO données réelles**. SEC-P0-A et SEC-P0-B restent ouverts selon `docs/passation.md`, `docs/securite/acces-autrui.md` et `docs/operations/sec-p0b-journal-revocations.md`.

## SEC-P0-A — Accès d’autrui

| Champ                 | Valeur                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| Identifiant           | P1-SEC-A                                                                                                     |
| Priorité              | P0                                                                                                           |
| Responsable           | Claude SEC2 (réservation #46) ; GROK-02 non lancé                                                            |
| Description           | Prouver qu’aucune personne ne lit la donnée d’une autre, pages, routes, nombres, courriels, images, retraits |
| État                  | Testé                                                                                                        |
| Dépendances           | SHA final de release                                                                                         |
| Branche               | `feature/claude-runax-candidat-2027`                                                                         |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                                                   |
| Résultat des tests    | CI 4/4 du candidat ; passage complet `RUNAX_P0A_COMPLET=1` : **à vérifier** sur ce SHA                       |
| Preuve de livraison   | `docs/securite/acces-autrui.md`, `tests/e2e/sec-p0a-pages.spec.ts`, `tests/securite/carte-lectures.test.ts`  |
| Critère de validation | Passage complet rejoué, réponses de formulaires relues, relecture indépendante                               |
| Prochaine action      | Rejouer le passage complet sur le SHA commun ; ne pas ouvrir les comptes réels                               |

Ce qui est documenté comme fermé : lectures serveur classées, treize personnes fictives, deux stockages. Ce qui reste ouvert : formulaires, relecture par une autre personne, passage complet sur le candidat final.

La PR historique GROK-05 #77 (`99ade545`) ajoute des preuves ; PostgreSQL y est **annulé**. Elle n’est pas fusionnée.

## SEC-P0-B — Reprise après restauration

| Champ                 | Valeur                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Identifiant           | P1-SEC-B                                                                                   |
| Priorité              | P0                                                                                         |
| Responsable           | Propriétaire pour gardiens et support ; GROK-03 non lancé                                  |
| Description           | Empêcher qu’une copie restaurée rouvre un accès retiré                                     |
| État                  | Développé                                                                                  |
| Dépendances           | Support hors hébergeur, deux gardiens de clés, durée de garde                              |
| Branche               | `feature/claude-runax-candidat-2027`                                                       |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                                 |
| Résultat des tests    | Journal testé sur données fictives ; **pas activé**                                        |
| Preuve de livraison   | `docs/operations/sec-p0b-journal-revocations.md`, migration `0036_journal_revocations.sql` |
| Critère de validation | Journal activé, ancre récente, copie hors hébergeur vérifiée, durée de garde validée       |
| Prochaine action      | Décisions propriétaire nº 7, 8 et 9 de `docs/operations/dossier-go-runax-2027.md`          |

## Autres contrôles observés

| Sujet                       | État                 | Preuve                                                                    |
| --------------------------- | -------------------- | ------------------------------------------------------------------------- |
| Paiements fermés            | Validé dans le dépôt | `.env.example`, `compose.yml`, `tests/unit/verrou-shopify.test.ts`        |
| Strava exclu de l’IA        | Testé                | `docs/science/strava-exclusion.md`                                        |
| Second facteur              | Développé            | `RUNAX_CLE_SECOND_FACTEUR` obligatoire en production selon `.env.example` |
| Organisations               | Développé            | `RUNAX_ORGANISATIONS=false` par défaut                                    |
| Indexation                  | Développé            | `NEXT_PUBLIC_INDEXABLE=false`                                             |
| PR #41 parcours et sécurité | Testé                | CI 4/4 sur `c7fc6d7e` ; PR encore ouverte                                 |

## Interdits maintenus

Aucun secret, aucune donnée personnelle réelle, aucune ouverture de paiement, aucune donnée réelle en recette.
