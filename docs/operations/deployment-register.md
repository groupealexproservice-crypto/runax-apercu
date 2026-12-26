# Registre de déploiement

Relevé : 26 décembre 2026, 15 h 42 HNE. Ce registre constate. Il n’autorise aucun déploiement.

## Production visée

| Cible                           | État lu                                                  | Preuve                                                                              |
| ------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `https://runax.ca`              | HTTP 200, boutique Shopify actuelle                      | `curl -sI` : `powered-by: Shopify`, `content-language: fr-CA`, cookies `_shopify_*` |
| Contenu public                  | site BENEX ATHLETIC Shopify : coaching, formations, Club | lecture de `https://runax.ca` le 26 décembre 2026                                   |
| Application Next.js de ce dépôt | non servie par `runax.ca`                                | même lecture                                                                        |
| DNS                             | non modifié par ce lot                                   | aucune opération DNS exécutée                                                       |
| `gh-pages`                      | non modifié                                              | tête distante lue `8b8e227e`                                                        |

## Environnements

| Environnement                     | État                             | Note                                  |
| --------------------------------- | -------------------------------- | ------------------------------------- |
| Production `runax.ca`             | Shopify                          | hors de l’application Next.js         |
| Préproduction de cette plateforme | non établie par ce lot           | le pôle C documente ; le pôle D teste |
| Aperçu `gh-pages`                 | hors plateforme actuelle         | ne pas écraser                        |
| Paiement                          | fermé dans le dépôt de `ded0c00` | aucun encaissement                    |

## Historique de ce registre

| Date                          | Acteur | Action                      | Résultat             |
| ----------------------------- | ------ | --------------------------- | -------------------- |
| 26 décembre 2026, 15 h 42 HNE | pôle E | lecture seule de `runax.ca` | Shopify encore servi |
| 26 décembre 2026              | pôle E | déploiement                 | aucun                |
| 26 décembre 2026              | pôle E | changement DNS              | aucun                |
| 26 décembre 2026              | pôle E | dépense                     | aucune               |

## Conditions avant toute mise en production

1. Décision écrite du fondateur pour l’hébergement, le DNS et toute dépense.
2. Préproduction testée par le pôle D.
3. Aucune anomalie bloquante ouverte dans `quality-register.md`.
4. Contrôles obligatoires réussis sur le commit candidat.
5. Secrets hors dépôt.
6. Paiement réel seulement après décision séparée.

Tant que ces conditions manquent, `runax.ca` reste hors de cette plateforme.
