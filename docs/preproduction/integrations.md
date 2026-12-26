# Intégrations externes

Aucune intégration de paiement, de courriel réel ou d’hébergement de production n’est ouverte.

| Intégration                                  | État au 26 décembre 2026             | Ce que le dépôt fait                                |
| -------------------------------------------- | ------------------------------------ | --------------------------------------------------- |
| Shopify checkout                             | Produit `DRAFT`, pas de plan mensuel | Checkout fermé (`lib/domain/checkout-shopify.ts`)   |
| Shopify webhook                              | Non branché pour ouvrir le coaching  | 404 tant que le checkout est fermé                  |
| Stripe                                       | Coupé, aucune clé                    | Checkout, portail et webhook préparés, injoignables |
| Amazon SES                                   | Compte non créé                      | Courriels en mode console hors production           |
| Montres Garmin, COROS, Polar, Suunto, Strava | Non connectées                       | Écran d’état seulement                              |
| Hostinger                                    | Lectures expirées                    | Aucun déploiement                                   |
| Railway                                      | MCP non authentifié                  | Ancien aperçu seulement, non modifié                |
| DNS `runax.ca`                               | Non modifié                          | Documenté, pas exécuté                              |

Les secrets restent chez l’hébergeur, jamais dans le dépôt. Voir `.env.example` et `docs/preproduction/registre-decisions.md`.
