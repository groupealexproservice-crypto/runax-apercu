# Coaching humain à 35 CAD : vérification non commerciale

Relevé du 26 décembre 2026, mission 3 (ordres 02 et 04). Base de travail : PR nº 29, tête `ff5cd74ac29575d2e80bdb52e6cc86a448302266`. Complément : PR nº 32, branche `codex/benex-coaching-35`.

## Conditions maintenues

- Tarif mensuel : 35 CAD avant taxes, 40,24 CAD pour le Québec selon le calcul existant.
- `STRIPE_PAYMENTS_ENABLED=false`, `SHOPIFY_CHECKOUT_ENABLED=false`, `SHOPIFY_PRODUIT_PUBLIE=false`, `SHOPIFY_PLAN_MENSUEL_VERIFIE=false`.
- Aucun accès fournisseur, paiement réel, transaction, produit publié ou déploiement. Les clés et identifiants utilisés dans les tests sont fictifs.
- Le checkout Shopify est verrouillé dans le code même si une configuration contradictoire le demande. Les essais de garde-fou sur des drapeaux vrais ne changent aucun environnement connecté.

## Parcours et droits constatés

| Périmètre                   | Preuve automatisée                                                                                                            | Résultat attendu                                                                                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Facturation fermée          | `tests/unit/actions-abonnement-ferme.test.ts`                                                                                 | Les deux actions serveur, démarrage et portail de gestion, refusent avant lecture du compte, recherche d’abonnement, redirection ou appel Stripe. Un avis Stripe synthétique signé reçoit 404 sans traitement ni réseau.                          |
| Checkout Shopify            | `tests/unit/checkout-shopify.test.ts`, `tests/unit/offre-coaching.test.ts`, `tests/unit/route-shopify-coaching-ferme.test.ts` | Pas d’URL, pas d’encaissement depuis le canal fermé, avis signé rejeté même avec des réglages complets.                                                                                                                                           |
| Simulation de facturation   | `tests/unit/coaching-abonnement-simulation.test.ts`, `tests/unit/coeur-v1.test.ts`, `tests/unit/paiement.test.ts`             | Stockage jetable, statut payé puis impayé puis résilié, événement dupliqué sans deuxième effet, compte tiers non modifié. L’état de facturation seul n’accorde ni rôle, ni programme, ni conversation coach.                                      |
| Identité et accord du suivi | `tests/partages/coaching-serveur.ts` (suite JSON et PostgreSQL), `tests/e2e/coaching.spec.ts`                                 | L’équipe accorde le rôle et propose l’affectation. L’athlète décide ; son refus reste effectif. Le coach peut publier pour la relation active, aucun programme n’est visible au tiers ; retirer le rôle ou terminer le suivi ferme les écritures. |
| Suivi administratif         | `tests/unit/coaching-abonnement-simulation.test.ts`, `app/administration/abonnements/page.tsx`, `tests/unit/gardes.test.ts`   | La liste de suivi expose pseudo, statut et présence d’un client de facturation, pas les identifiants du fournisseur. L’administration exige un compte administrateur.                                                                             |
| Interface                   | `tests/e2e/coaching-commercial-ferme.spec.ts`                                                                                 | L’offre publique est informative, le retour de paiement ne prouve aucun débit, le checkout est absent, le webhook fermé et Mon coaching exige une session.                                                                                        |

La simulation de facturation appelle uniquement `appliquerEvenementPaiement` sur un fichier JSON jetable. Elle ne passe pas par un webhook ouvert ni par une session de paiement. Elle ne confère pas de prestation commerciale. Les affectations humaines restent gérées séparément tant que cette offre n’est pas ouverte.

## Validation observée

Le 26 décembre, sur le checkout de la PR nº 32 à `b30adb3d3678cc9e1b299370075c214d9d4133c0` avec les deux nouvelles suites, exécution locale de neuf suites ciblées : **9 fichiers et 52 tests réussis, 0 échec**. La durée rapportée est 2,75 s. Les suites complètes et la CI du nouveau commit doivent être vérifiées avant intégration. Playwright n’avait pas démarré lors de l’essai précédent, faute de binaire Chromium fonctionnel ; cette vérification navigateur reste distincte.

## Limites et activation ultérieure

L’accès à une relation acceptée n’est pas actuellement conditionné par un abonnement commercial. Ce comportement de préproduction ne constitue ni une règle métier validée de facturation ni une promesse d’accès futur. Avant une éventuelle ouverture autorisée, décider explicitement de l’éligibilité, de la période de grâce, de la suspension en cas d’impayé et de la résiliation, ainsi que du maintien des données et messages. Puis relier le compte authentifié à un abonnement récurrent vérifié (plan et prix exacts), sécuriser les avis signés et la gestion idempotente des transitions ; vérifier les tests en environnement de simulation. Ne pas modifier ni ouvrir les drapeaux dans cette mission.

Intégrer la PR nº 32 après la PR nº 29 et sa validation ; réexécuter `qualite`, `postgres` et `parcours` sur le commit réconcilié. Ne jamais fusionner une branche active ni déployer sans autorisation.
