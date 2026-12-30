# Préproduction et commercialisation

_26 décembre 2026. Pôle C. Aucune mise en production._

Ce dossier prépare une préproduction reproductible et l’infrastructure commerciale du coaching humain à 35 $ CA par mois, avant taxes. Il ne met rien en ligne.

## État

| Élément                                  | Commencé | Construit                                    | Testé                                                                                                                               | Validé                               | Déployé                           |
| ---------------------------------------- | -------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------- |
| Image et compose de préproduction        | oui      | compose avec service `migrate`               | job GitHub `docker-preprod` de la PR sur `6202fad5` : construction, migrations, santé, paiements fermés, parcours navigateur réussi | non                                  | non                               |
| Sauvegarde, restauration, retour arrière | oui      | commandes existantes + enveloppe `preprod:*` | fichier rejoué ici ; compose prévu dans `docker-preprod` ; Docker absent ici                                                        | non sur une plateforme hébergée      | non                               |
| Offre 35 $ CA HT                         | oui      | `lib/domain/offre-coaching.ts`               | tests unitaires                                                                                                                     | prix déjà décidé le 22 décembre 2026 | non                               |
| Checkout Shopify                         | oui      | fermé, plan mensuel exigé                    | tests unitaires ; produit relu en brouillon                                                                                         | non                                  | non                               |
| Stripe                                   | oui      | délai 10 s repris de la PR nº 24             | test du délai                                                                                                                       | paiement toujours coupé              | non                               |
| Webhook Shopify                          | oui      | route fermée, HMAC préparé                   | test HMAC                                                                                                                           | n’ouvre pas le coaching              | non                               |
| Santé de préproduction                   | oui      | `preprod:sante` et healthcheck compose       | `/api/sante` local 200 ; Docker absent                                                                                              | non                                  | non                               |
| Facturation fermée                       | oui      | brouillon non émis, 40,24 $ TTC Québec       | tests unitaires ; brouillon annoncé sur `/abonnement`                                                                               | non                                  | non                               |
| Surveillance                             | oui      | plan `preprod:surveillance`                  | commande locale ; `sauvegarde:controler` prévu dans `docker-preprod`                                                                | non                                  | non                               |
| Droits du coaching                       | oui      | cycle et suivi sans encaissement             | tests unitaires ; cycle affiché sur `/mon-espace/coaching`                                                                          | non                                  | non                               |
| Clients du coaching                      | oui      | `/administration/clients`                    | tests unitaires ; aucun courriel ni encaissement                                                                                    | non                                  | non                               |
| Parcours compose                         | oui      | `tests/e2e/preprod-compose.spec.ts`          | job GitHub `docker-preprod` de la PR sur `6202fad5` : 1 parcours réussi                                                             | non                                  | non                               |
| `runax.ca`                               | —        | inchangé                                     | en-têtes publics : boutique Shopify                                                                                                 | —                                    | la plateforme Next.js n’y est pas |

## Lire ensuite

- [Hébergement, sauvegarde, restauration, retour arrière](hebergement.md)
- [Préproduction privée sur un serveur déjà payé : installer, changer de version, retirer](serveur-existant.md)
- [Santé de préproduction](sante.md)
- [Intégrations externes](integrations.md)
- [Facturation fermée](facturation.md)
- [Surveillance de préproduction](surveillance.md)
- [Cycle d’abonnement et droits du coaching](coaching-droits.md)
- [Abonnements, facturation, clients](commercialisation.md)
- [Registre des décisions et des accès manquants](registre-decisions.md)

## Interdit dans ce lot

Modifier `runax.ca`, publier un thème Shopify, changer le DNS, déployer en production, ouvrir un paiement réel, dépenser, écrire un secret dans le dépôt, supprimer des données.
