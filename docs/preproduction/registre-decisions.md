# Registre des décisions — pôle C

_26 décembre 2026. Les accès manquants sont notés tels quels. Aucune infrastructure n’est inventée._

## Décisions déjà tenues

| Id   | Décision                              | Preuve                                                          |
| ---- | ------------------------------------- | --------------------------------------------------------------- |
| C-D1 | Pas de mise en production dans ce lot | Consigne du pôle C ; `runax.ca` non modifié                     |
| C-D2 | Coaching à 35 $ CA HT par mois        | `lib/domain/taxes.ts`                                           |
| C-D3 | Stripe reste coupé                    | `STRIPE_PAYMENTS_ENABLED` faux par défaut                       |
| C-D4 | Checkout Shopify reste fermé          | Produit `DRAFT`, pas de plan de vente                           |
| C-D5 | Délai Stripe de 10 s                  | Repris de `feature/challenges-and-recap` (`e40afc76`, PR nº 24) |
| C-D6 | Préproduction distincte de `runax.ca` | `lib/domain/preproduction.ts`                                   |

## Accès et lectures du 26 décembre 2026

| Ressource                                                | Résultat                                                                                                                                                               | Conséquence                                                                    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Shopify Admin, lecture                                   | Relu à 16 h 13 HNE : boutique « Ma boutique », `runax.ca`, CAD. Produit `9845680832601` toujours `DRAFT`, variante `48496758489177` à 35.00, aucun `sellingPlanGroups` | Checkout laissé fermé. Produit non modifié.                                    |
| `https://runax.ca`                                       | HTTP 200, boutique Shopify                                                                                                                                             | DNS et thème non touchés                                                       |
| `https://www.runax.ca`                                   | 301 vers `https://runax.ca/`                                                                                                                                           | Idem                                                                           |
| `https://benex-athletic-production.up.railway.app/fr`    | HTTP 200, `last-modified` 18 décembre 2026                                                                                                                             | Ancien aperçu, pas cette plateforme                                            |
| Hostinger `search`                                       | Répond                                                                                                                                                                 | Catalogue d’opérations lisible                                                 |
| Hostinger `hosting_websites_list`, domaines, facturation | Délai dépassé (`MCP error -32001`)                                                                                                                                     | Impossible d’affirmer qu’un site, un domaine ou un abonnement Hostinger existe |
| Railway MCP                                              | Non authentifié                                                                                                                                                        | Aucune lecture de projet Railway                                               |
| Docker / PostgreSQL sur cette machine                    | Absents                                                                                                                                                                | Image compose non construite ici ; sauvegarde PostgreSQL non rejouée ici       |
| Stripe                                                   | Aucune clé dans l’environnement                                                                                                                                        | Aucun appel Stripe                                                             |

## Décisions encore ouvertes (accord écrit)

1. Hébergeur Node de préproduction, distinct de `runax.ca`
2. Sous-domaine de test
3. Base PostgreSQL à Montréal, après l’EFVP
4. Fournisseur des copies chiffrées
5. Publier ou non le produit Shopify
6. Créer un plan de vente mensuel Shopify
7. Autoriser Stripe en mode test
8. Compte Amazon SES pour les courriels de production

## Blocages

- Sans hébergeur autorisé, la préproduction reste locale et documentée, pas déployée.
- Sans plan mensuel Shopify, le 35 $ ne peut pas être un abonnement Shopify.
- Sans clés Stripe et sans accord, aucun essai de paiement, même en mode test.
