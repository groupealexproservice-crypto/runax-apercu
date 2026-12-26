# Commercialisation du coaching humain

## Offre

- Coaching humain : **35 $ CA par mois, avant taxes**
- Québec : TPS 5 % et TVQ 9,975 %, soit 40,24 $ TTC (`lib/domain/taxes.ts`)
- Cycle : mensuel
- Aucune autre offre n’est en vente

## Canaux de paiement

| Canal   | État au 26 décembre 2026                                                                                          | Effet                                                                                   |
| ------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Stripe  | `STRIPE_PAYMENTS_ENABLED` faux ; clés absentes                                                                    | Aucune carte. Délai d’appel 10 s si le paiement ouvrait un jour.                        |
| Shopify | Produit `benex-coaching-humain-personnalise` en `DRAFT`, variante « Mensuelle » à 35.00, `sellingPlanGroups` vide | Checkout fermé. Même publié, sans plan de vente, ce serait un achat, pas un abonnement. |

Le checkout (`lib/domain/checkout-shopify.ts`) reste fermé, même quand tous les réglages préparatoires sont renseignés. Les drapeaux ne démontrent pas l’existence d’un abonnement récurrent : le lien de panier de variante sans plan a été retiré. Aucun plan mensuel n’a été vérifié. Une implémentation séparée et autorisée est nécessaire pour ouvrir le canal.

## Clients et facturation

Le brouillon de facture est décrit dans `docs/preproduction/facturation.md`. Il reste `non-emise`.

- Page d’abonnement : prix affiché, paiement fermé, aucune facture émise
- Administration `/administration/abonnements` : pseudo, statut, offre, canaux fermés ; aucun numéro de carte
- Administration `/administration/clients` : pseudo, cycle, suivi, facture non émise ; aucun courriel, aucun encaissement
- Portail Stripe : branché dans le code, injoignable tant que le paiement est coupé
- Webhook Stripe : 404 tant que le paiement est coupé
- Webhook Shopify : 404 dans cette version, même pour un avis signé ; il n’active pas le coaching

## Ce qui n’est pas fait

- Produit Shopify non publié
- Aucun plan de vente créé
- Aucun paiement réel
- Aucun client réel facturé
- Taxes des autres provinces non décidées
