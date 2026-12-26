# Décisions qui demandent le fondateur

Registre unique. Une dépense, un accès manquant ou une obligation juridique n’est pas tranché par un agent.

Fondateur nommé dans la directive : Alexandre Ben Amor. Cette mention ne prouve pas à elle seule le titulaire juridique des droits.

Relevé : 26 décembre 2026, 15 h 42 HNE.

## En attente

| Id     | Sujet                                                                         | Pourquoi le fondateur                       | État lu                                                                                                                 | Interdit aux agents                                                 |
| ------ | ----------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| DF-001 | Dépense d’hébergement, de compte cloud ou de nom de domaine                   | toute dépense                               | aucune dépense dans ce lot ; `docs/cout-hebergement.md` est une estimation, pas un devis accepté                        | ouvrir un compte payant, renouveler, acheter                        |
| DF-002 | DNS et service de `runax.ca`                                                  | le domaine sert encore Shopify              | `powered-by: Shopify` le 26 décembre 2026 à 15 h 42 HNE                                                                 | modifier A, AAAA, NS, MX ou le domaine                              |
| DF-003 | Paiement réel Stripe ou Shopify                                               | encaissement                                | paiement fermé ; produit `benex-coaching-humain-personnalise` décrit en brouillon dans `docs/mise-en-ligne-runax-ca.md` | activer un paiement, publier le produit, encaisser                  |
| DF-004 | Secrets et clés (`RUNAX_CLE_SECOND_FACTEUR`, Stripe, base hébergée, courriel) | accès manquants                             | aucune clé dans le dépôt ; production non ouverte                                                                       | coller un secret dans Git, dans une pull request ou dans ce dossier |
| DF-005 | Titulaire juridique du code, de la marque et de la dénomination               | obligation juridique                        | `ded0c00` : titulaire non établi ; `e40afc7` : « titulaire déclaré » sans avis indépendant                              | présenter l’un ou l’autre comme certifié                            |
| DF-006 | Relecture juridique des brouillons `docs/juridique/`                          | obligation juridique                        | brouillons à faire relire ; dénomination encore à compléter                                                             | publier ces textes comme versions finales                           |
| DF-007 | Audit indépendant, validation scientifique externe, évaluation à 500 000 $    | dépense et mandat                           | aucun expert mandaté ; 500 000 $ reste une cible                                                                        | présenter 125 000 $, 213 750 $ ou 500 000 $ comme valeur acquise    |
| DF-008 | Fusion vers `main`                                                            | mise en commun durable                      | `main` = `f0ab6e4e47bceef0ec535086a06dfbde30572519` ; PR nº 23 en échec                                                 | fusionner dans `main`                                               |
| DF-009 | Réconciliation de `ded0c00` et `e40afc7`                                      | deux travaux validés, maintenant divergents | PR nº 22 en conflit à 15 h 44 HNE                                                                                       | écraser l’une des deux branches                                     |
| DF-010 | Comptes Apple, Google Play, montres, envoi réel de courriel                   | accès manquants                             | connecteurs `non_connecte` ; pas d’application native dans le dépôt                                                     | déclarer un connecteur ou une application publiés                   |
| DF-011 | Mise en production                                                            | anomalies bloquantes encore ouvertes        | voir `quality-register.md`                                                                                              | déployer                                                            |
| DF-012 | Autoriser une intégration selon `integration-rules.md`                        | fusion de travaux validés                   | PR nº 22 en conflit à 15 h 44 HNE ; PR nº 25 ouverte, non fusionnée                                                     | fusionner, écraser une branche, intégrer une CI en échec            |

## Déjà tranché pour ce lot, sans nouvelle dépense

- Créer `docs/operations/` : demandé, exécuté sur `feature/benex-pole-e-operations`.
- Ne pas modifier `runax.ca`, ne pas déployer, ne pas payer, ne pas supprimer de données : respecté par le pôle E.

## Comment répondre

Le fondateur répond par écrit, en nommant l’identifiant `DF-…`. Tant que la ligne reste « en attente », les pôles poursuivent les tâches qui n’en dépendent pas.
