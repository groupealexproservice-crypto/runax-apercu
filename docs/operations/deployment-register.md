# Registre de déploiement

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 31 décembre 2026, 10 h 07 HNE. Ce registre constate. Il n’autorise aucun déploiement.

## Production visée

| Cible                  | État lu                                                        | Preuve                                                                                         |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `https://runax.ca`     | 31 décembre 2026 : HTTP 200, `railway-hikari`, titre RUNAX     | `curl -sI` et lecture du HTML ; le relevé Shopify du 26 décembre n’est plus celui de l’accueil |
| `/legal/licences`      | HTTP 401, `Basic realm="Recette RUNAX"`                        | `curl -sI` le 31 décembre 2026 ; corps « Espace privé RUNAX »                                  |
| `https://www.runax.ca` | HTTP 301 vers `https://runax.ca/`, en-têtes Shopify encore lus | `curl -sI` le 31 décembre 2026                                                                 |
| Application Next.js    | l’accueil sert une page Next.js ; ce lot ne l’a pas déployée   | préchargement `/_next/static/media/` des polices Barlow et Inter                               |
| DNS                    | non modifié par ce lot                                         | aucune opération DNS exécutée                                                                  |
| `gh-pages`             | non modifié                                                    | tête distante lue `8b8e227e`                                                                   |

## Environnements

| Environnement                     | État                                                               | Note                                            |
| --------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------- |
| Production `runax.ca`             | lecture du 31 décembre : accueil Railway, pages de licences en 401 | pas une mise en production autorisée par ce lot |
| Préproduction de cette plateforme | non établie par ce lot                                             | le pôle C documente ; le pôle D teste           |
| Aperçu `gh-pages`                 | hors plateforme actuelle                                           | ne pas écraser                                  |
| Paiement                          | fermé dans le dépôt de `ded0c00`                                   | aucun encaissement                              |

## Historique de ce registre

| Date                          | Acteur | Action                      | Résultat                                                 |
| ----------------------------- | ------ | --------------------------- | -------------------------------------------------------- |
| 26 décembre 2026, 15 h 42 HNE | pôle E | lecture seule de `runax.ca` | Shopify encore servi à cette heure                       |
| 31 décembre 2026, 10 h 07 HNE | pôle E | lecture seule de `runax.ca` | accueil Railway ; licences en 401 ; `www` encore Shopify |
| 26 décembre 2026              | pôle E | déploiement                 | aucun                                                    |
| 31 décembre 2026              | pôle E | déploiement                 | aucun                                                    |
| 26 décembre 2026              | pôle E | changement DNS              | aucun                                                    |
| 26 décembre 2026              | pôle E | dépense                     | aucune                                                   |

## Conditions avant toute mise en production

1. Décision écrite du fondateur pour l’hébergement, le DNS et toute dépense.
2. Préproduction testée par le pôle D.
3. Aucune anomalie bloquante ouverte dans `quality-register.md`.
4. Contrôles obligatoires réussis sur le commit candidat.
5. Secrets hors dépôt.
6. Paiement réel seulement après décision séparée.

Tant que ces conditions manquent, la lecture du 31 décembre 2026 ne suffit pas à déclarer `runax.ca` en production autorisée.
