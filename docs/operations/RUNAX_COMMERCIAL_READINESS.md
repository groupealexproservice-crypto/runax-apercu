# RUNAX — Préparation commerciale

Relevé : 2 janvier 2027. Base : `40e88079bf2db1178805debbca239fbb92a28c53`.

Aucun paiement n’est ouvert. Aucune dépense n’est autorisée par ce document.

## Abonnements cibles (directive propriétaire)

| Offre             | Prix cible                    | État réel dans le code du candidat                                                                |
| ----------------- | ----------------------------- | ------------------------------------------------------------------------------------------------- |
| RUNAX FREE        | 0 $ CA                        | Parcours gratuits existent en aperçu ; aucune grille FREE nommée dans `lib/domain/taxes.ts`       |
| RUNAX PLUS        | 14,99 $ CA / mois             | Non implémenté comme offre vendable. Cité seulement dans `docs/directive-internationale.md` (C10) |
| RUNAX PERFORMANCE | 29,99 $ CA / mois             | Non implémenté comme offre vendable. Même source C10                                              |
| RUNAX HUMAN COACH | 35,00 $ CA / mois avant taxes | Codé : `PRIX_ABONNEMENT_HT_CENTS = 3500` ; Québec 40,24 $ TTC                                     |

`docs/directive-internationale.md` note que la grille 0 / 14,99 / 29,99 diffère du brief à offre unique 35 $ CA. Décision commerciale encore requise.

## Stripe

| Élément                   | État                                        | Preuve                                    |
| ------------------------- | ------------------------------------------- | ----------------------------------------- |
| `STRIPE_PAYMENTS_ENABLED` | `false`                                     | `.env.example`, `compose.yml`             |
| Clés                      | absentes du dépôt                           | `.env.example`                            |
| Portail / webhook         | injoignables tant que le paiement est coupé | `docs/preproduction/commercialisation.md` |
| Paiement réel             | aucun                                       | même fiche                                |

État live du compte Stripe : **à vérifier** hors dépôt.

## Shopify

| Élément                        | État                                                                         | Preuve                                    |
| ------------------------------ | ---------------------------------------------------------------------------- | ----------------------------------------- |
| `SHOPIFY_CHECKOUT_ENABLED`     | `false`                                                                      | `.env.example`                            |
| `SHOPIFY_PRODUIT_PUBLIE`       | `false`                                                                      | `.env.example`                            |
| `SHOPIFY_PLAN_MENSUEL_VERIFIE` | `false`                                                                      | `.env.example`                            |
| Produit                        | `benex-coaching-humain-personnalise` décrit en brouillon au 26 décembre 2026 | `docs/preproduction/commercialisation.md` |
| Checkout                       | fermé, raison `activation-interdite`                                         | `docs/preproduction/commercialisation.md` |
| Plan mensuel                   | aucun plan vérifié                                                           | même fiche                                |

État live de la boutique : **à vérifier** hors dépôt. `AGENTS.md` interdit de modifier la boutique depuis ce dépôt.

## Facturation

Brouillon `non-emise`, `encaisse: false` (`docs/preproduction/facturation.md`). Taxes des autres provinces non décidées (`lib/domain/taxes.ts`).

## Tâche

| Champ                 | Valeur                                                                |
| --------------------- | --------------------------------------------------------------------- |
| Identifiant           | P6-PAY-01                                                             |
| Priorité              | P0                                                                    |
| Responsable           | GROK-00 / GROK-01 pour le constat ; propriétaire pour toute ouverture |
| Description           | Constater l’état commercial sans rien activer                         |
| État                  | Validé                                                                |
| Dépendances           | Décision propriétaire                                                 |
| Branche               | `feature/claude-runax-candidat-2027`                                  |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                            |
| Résultat des tests    | verrous Shopify / Stripe présents dans les tests unitaires            |
| Preuve de livraison   | ce fichier                                                            |
| Critère de validation | Quatre drapeaux `false` après P0                                      |
| Prochaine action      | Laisser les paiements fermés                                          |
