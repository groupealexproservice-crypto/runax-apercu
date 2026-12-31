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

Le checkout (`lib/domain/checkout-shopify.ts`) reste fermé même si le drapeau, la publication et `SHOPIFY_PLAN_MENSUEL_VERIFIE` sont vrais. Un panier `/cart/<variante>:1` n’attache aucun plan de vente : ce ne serait pas un abonnement. `SHOPIFY_PLAN_MENSUEL_VERIFIE` reste faux : aucun plan mensuel n’a été vérifié.

## Clients et facturation

Le brouillon de facture est décrit dans `docs/preproduction/facturation.md`. Il reste `non-emise`.

- Page d’abonnement : prix affiché, paiement fermé, aucune facture émise
- Administration `/administration/abonnements` : pseudo, statut, offre, canaux fermés ; aucun numéro de carte
- Administration `/administration/clients` : pseudo, cycle, suivi, facture non émise ; aucun courriel, aucun encaissement
- Portail Stripe : branché dans le code, injoignable tant que le paiement est coupé
- Actions `commencerAbonnement` et `ouvrirPortail` : refus tant que `paiementPret` est faux
- Webhook Stripe : 404 tant que le paiement est coupé
- Webhook Shopify : 404, y compris si les drapeaux préparatoires sont vrais ; le checkout ne s’ouvre pas
- Démarrage : `SHOPIFY_CHECKOUT_ENABLED=true` arrête le serveur, même si les autres réglages sont posés

## Ce qui n’est pas fait

- Produit Shopify non publié
- Aucun plan de vente créé
- Aucun paiement réel
- Aucun client réel facturé
- Taxes des autres provinces non décidées
