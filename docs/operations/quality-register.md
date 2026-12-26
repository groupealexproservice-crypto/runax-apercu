# Registre qualité

Relevé : 26 décembre 2026, 15 h 42 HNE. Un contrôle n’est réussi que s’il a été exécuté et lu. Les chiffres d’un commit antérieur ne sont pas repris comme s’ils avaient été relancés par le pôle E.

## Contrôles lus sur GitHub

| Cible                    | Contrôle                                     | Résultat lu                                  | Heure                               |
| ------------------------ | -------------------------------------------- | -------------------------------------------- | ----------------------------------- |
| PR nº 22, tête `ded0c00` | `qualite`, `postgres`, `parcours`            | succès                                       | 26 décembre 2026, après 15 h 13 HNE |
| PR nº 22                 | Cursor Security Agent, Cursor Approval Agent | succès                                       | même fenêtre                        |
| PR nº 23, tête `3e142bc` | `qualite`                                    | échec                                        | 26 décembre 2026, 15 h 04 HNE       |
| PR nº 23                 | `postgres`                                   | échec                                        | 26 décembre 2026, 15 h 05 HNE       |
| PR nº 23                 | `parcours`                                   | échec                                        | 26 décembre 2026, 15 h 04 HNE       |
| PR nº 22                 | fusionnabilité                               | conflit (`dirty`) après l’avancée de la base | lu après 15 h 39 HNE                |

Les succès de CI de la PR nº 22 portent sur `ded0c00` contre l’ancienne base. Ils ne prouvent pas que la PR nº 22 fusionne encore proprement dans `e40afc7`.

## Contrôles de ce lot pôle E

Ce lot ajoute seulement de la documentation. Il ne relance pas `npm test`, `npm run test:postgres`, `npm run e2e` ni `npm run build`. `node_modules` était absent de l’environnement au début du lot.

| Contrôle                                        | État                                                        |
| ----------------------------------------------- | ----------------------------------------------------------- |
| Présence des dix fichiers `docs/operations/`    | à confirmer après écriture, dans la pull request            |
| `docs/valuation/` non modifié sur cette branche | exigé                                                       |
| Aucun secret ajouté                             | exigé                                                       |
| CI de la pull request du pôle E                 | à lire après l’ouverture ; ne pas la déclarer réussie avant |

## Produit — anomalies bloquantes déjà connues

| Id   | Anomalie                                                 | Bloque la production                                     | Source                                                                                   |
| ---- | -------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Q-01 | `runax.ca` sert Shopify, pas l’application Next.js       | oui                                                      | `curl -sI https://runax.ca`, en-tête `powered-by: Shopify`, 26 décembre 2026 15 h 42 HNE |
| Q-02 | Huit moteurs `termine: false`                            | oui pour l’objectif « moteurs fonctionnels »             | `docs/intelligence-moteurs.md` sur `ded0c00`                                             |
| Q-03 | PR nº 22 en conflit avec `feature/challenges-and-recap`  | oui pour une intégration unique                          | API GitHub, PR nº 22                                                                     |
| Q-04 | PR nº 23, trois contrôles en échec                       | oui pour toute fusion vers `main`                        | check-runs GitHub                                                                        |
| Q-05 | Paiement réel fermé                                      | oui pour l’infrastructure commerciale exploitable        | `docs/valuation/commercial-assets.md` sur `ded0c00`                                      |
| Q-06 | Applications natives absentes                            | oui pour « applications web et mobiles opérationnelles » | `docs/valuation/asset-register.md` BA-011                                                |
| Q-07 | Titulaire juridique non établi sur `ded0c00`             | oui pour une valorisation opposable                      | `docs/valuation/intellectual-property.md`                                                |
| Q-08 | Contrôle cinq minutes sans preuve de passage dans ce lot | oui pour « surveillance automatisée » déclarée active    | `incident-register.md`                                                                   |

## Règle

Aucune mise en production avec une ligne bloquante encore ouverte.
