# Facturation fermée du coaching

Le coaching coûte 35 $ CA par mois avant taxes, soit 40,24 $ TTC au Québec (`lib/domain/taxes.ts`).

`brouillonFactureCoaching` (`lib/domain/facturation-coaching.ts`) prépare un brouillon :

- aucun numéro de facture
- statut `non-emise`
- `encaisse: false`
- taxes du Québec seulement

Aucune facture réelle n’est créée. Stripe et Shopify restent fermés. Les taxes des autres provinces ne sont pas décidées.

L’administration `/administration/abonnements` affiche ce brouillon à l’équipe, sans numéro de carte. `/administration/clients` reprend le même brouillon pour chaque compte, sans courriel. La page `/abonnement` dit qu’aucune facture n’est émise.
