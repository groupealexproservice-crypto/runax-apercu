# Propriété des tâches

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 15 h 44 HNE. Contrôle : 15 h 54 HNE. Relecture de cet agent : 15 h 56 HNE. Un seul pôle écrit une branche donnée. Les autres lisent, commentent dans leur passation, et n’écrasent pas. L’intégration suit `integration-rules.md` et n’est pas exécutée par le pôle E.

## Branches réservées

| Branche                           | Propriétaire            | Droit d’écriture | Interdit                                                          |
| --------------------------------- | ----------------------- | ---------------- | ----------------------------------------------------------------- |
| `feature/grok-super-lab-a`        | Pôle A                  | pôle A seulement | les autres pôles n’y poussent pas                                 |
| `feature/benex-pole-b-produit`    | Pôle B                  | pôle B seulement | ne pas créer cette branche depuis un autre pôle                   |
| `feature/benex-pole-c-infra`      | Pôle C                  | pôle C seulement | ne pas y placer de secret, de paiement réel ni de déploiement     |
| `feature/benex-pole-d-qualite`    | Pôle D                  | pôle D seulement | ne pas déclarer un contrôle réussi sans l’avoir exécuté           |
| `feature/benex-pole-e-operations` | Pôle E                  | pôle E seulement | ne pas fusionner la pull request de ce lot                        |
| `feature/challenges-and-recap`    | hors écriture des pôles | lecture          | tête `e40afc761d842e08488c746cfd5a69bbeefda728` après la PR nº 24 |
| `main`                            | hors écriture des pôles | lecture          | ne pas fusionner                                                  |
| `gh-pages`                        | hors écriture des pôles | lecture          | ne pas écraser                                                    |

## Fichiers

| Zone                                           | Propriétaire d’écriture                                                                                    | Lecteurs                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `docs/operations/*`                            | pôle E pour la création ; ensuite chaque pôle met à jour sa ligne de passation, de backlog et de propriété | tous les agents, y compris Grok, Claude et ChatGPT |
| `docs/valuation/` sur `ded0c00`                | pôle A / patrimoine, sans fusionner avec `e40afc7`                                                         | E, D                                               |
| `docs/valuation/consolidation-sources.md`      | pôle E, sur `feature/benex-pole-e-operations` seulement                                                    | tous                                               |
| `docs/valuation/` sur `e40afc7`                | déjà fusionné dans `feature/challenges-and-recap` par la PR nº 24                                          | E, A                                               |
| `lib/intelligence/`                            | pôle A                                                                                                     | B, D                                               |
| `app/**`, `components/**`                      | pôle B, une fois sa branche créée                                                                          | A, D                                               |
| hébergement, DNS, paiement, secrets hors dépôt | pôle C pour la préparation seulement                                                                       | fondateur pour toute dépense ou tout accès         |
| tests, CI, sécurité                            | pôle D                                                                                                     | tous                                               |

## Pull requests ouvertes à ne pas fusionner depuis ce registre

| PR    | Tête                                           | Base                                       | État lu                                                                                                      | Propriétaire de suivi |
| ----- | ---------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | --------------------- |
| nº 22 | `feature/grok-super-lab-a`                     | `feature/challenges-and-recap`             | ouverte ; 15 h 54 HNE tête encore lue `ded0c00` ; 15 h 56 HNE tête `8dfd4228`, `mergeable: true`, `unstable` | A, E                  |
| nº 25 | `feature/benex-pole-e-operations` (`212404ea`) | `feature/grok-super-lab-a`                 | ouverte, non fusionnée, `mergeable: true`, `unstable` (15 h 54 HNE)                                          | E                     |
| nº 23 | `docs/asset-value-assurance` (`3e142bc`)       | `main`                                     | brouillon, contrôles `qualite`, `postgres` et `parcours` en échec                                            | E, D                  |
| nº 18 | `cursor/benex-interface-claire-3ed8`           | `cursor/benex-architecture-futuriste-3ed8` | ouverte, non fusionnée                                                                                       | B, E                  |
| nº 19 | `cursor/benex-moteur-entrainement-3ed8`        | `cursor/benex-interface-claire-3ed8`       | ouverte, non fusionnée                                                                                       | A, B, E               |

La PR nº 24 est fusionnée. Elle n’est plus une tâche d’écriture. Son contenu se lit sur `e40afc7`.

## Règle de conflit

Si deux pôles doivent toucher le même fichier, le second attend la passation du premier dans `handover-log.md`. En cas de doute, le pôle E tranche l’ordre d’écriture. Il ne fusionne pas à la place du fondateur.
