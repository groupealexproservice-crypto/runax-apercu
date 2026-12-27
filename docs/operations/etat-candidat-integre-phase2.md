# Phase II — candidat intégré isolé

Autorisation du fondateur le 26 décembre 2026 à 21 h 53 HNE : préparer une version candidate distincte, sans fusion officielle, déploiement ni paiement. Branche réservée `codex/phase2-candidat-integre`. Base exacte `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.

## Intégration traçable

- PR 41 : `c7fc6d7e43c29177fc97d008a0af6bba50957d90`, fusion locale sans conflit.
- PR 39 : `c8cf19c517ae05f21623db3653404b59e2b07fba`, fusion locale, rapprochement automatique du graphique Performance.
- PR 43 : `a2958a1ed686583e6bab317457927dd79974b190`, deux conflits résolus : historique des passations (les deux blocs conservés) et athlète numérique (course, déduplication, distance finie positive ou nulle, Strava exclu).
- Après ces trois fusions, `git diff 9681441 HEAD` contient exactement les 11 fichiers, 625 ajouts et 12 retraits de la PR 41 depuis la base. La science combinée de l'archive `9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8` est intacte. L'archive elle-même n'est pas fusionnée.
- Deltas repris une seule fois : consentement `1242ef84`, non-interférence Strava `68d275d`, parcours E2E `8d75ccd` et typographie `27624a5`, charge/couverture `3178671`, fraîcheur `49c57dc`, parité Riegel `9e9c939`, raccord des services `1e4b8db`. Aucun conflit de cherry-pick.

## Stabilisation

Les deux assembleurs utilisent maintenant le même bilan du jour consenti pour les signaux et le conseil quotidiens, jamais la fatigue historique scalaire seule. Le composite 45 et l'indice de fatigue déclarée 67 demeurent distincts. Le conseil longitudinal et le journal personnel ne changent pas.

Les adaptateurs scientifiques serveur canoniques utilisent la déduplication des origines autorisées pour le calcul IA : une sortie Strava ne masque plus une sortie légitime. La semaine native du domaine continue à utiliser le journal du propriétaire. Les nouvelles assertions partagées s'appliquent également au PostgreSQL.

Avant les corrections, les deux suites ciblées ont effectivement rendu **6 échecs et 11 réussites** : le signal de fatigue historique était accepté, et cinq scénarios de doublons Strava rendaient une charge canonique vide au lieu de 125 points. Après correction, cinq suites ciblées (distinction récupération, non-interférence Strava, science serveur, fraîcheur et parité des services de prédiction) ont donné **31 réussites, aucun échec**. Les tests existants ont été renforcés, aucun test supprimé ou ignoré.

## Validation locale du candidat

| Commande               | Résultat                                           |
| ---------------------- | -------------------------------------------------- |
| `npm run typecheck`    | code 0                                             |
| `npm run format:check` | code 0                                             |
| `npm run lint`         | code 0                                             |
| `npm test`             | 176 fichiers, 2 188 tests réussis, aucun échec     |
| `npm run verif`        | code 0                                             |
| `npm run build`        | code 0, 103 pages ; migration hébergée sans action |

Exécution en environnement local vierge, stockage JSON, sans URL de base distante ni secret et avec les quatre drapeaux commerciaux à false. Les tests PostgreSQL et Playwright sur le candidat lui-même doivent encore être exécutés par la CI : aucun résultat d'une tête précédente ne les remplace. PostgreSQL et Docker ne sont pas installés dans le clone local ; le navigateur Chromium local n'est pas disponible.

**Pas une validation scientifique.** Aucun des huit moteurs n'est déclaré terminé. Pas de fusion officielle, pas d'activation automatique, aucune transaction, aucune dépense, aucune modification de la production. La CI du candidat et la relecture finale précèdent toute décision de fusion officielle du fondateur.

## Réconciliation du parcours de score (PR 45)

Sur la tête `b47a4f32d97725fa11f816d89e9a7d5e0a60e414`, le job JSON `160932378437` a échoué uniquement sur le parcours des espaces, ordinateur et mobile (404 réussites, 18 exclusions techniques, 2 échecs répétés). Le test attendait l'ancien texte « Pas encore assez de séances », alors que le contrat harmonisé de la science affiche explicitement « Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché. » après une seule séance.

Le moteur `scorePerformance` rend `valeur: null`, `etat: indisponible` pour une ou deux séances autorisées et `etat: vide` pour un journal vide. La page Intelligence affiche ces états au moyen de `libelleScoreEtat` et de l'attribut `data-etat`. Le défaut confirmé concerne donc l'assertion obsolète, non le calcul. Le parcours vérifie désormais l'état natif et le texte exact, ainsi que l'absence de score numérique, pour l'athlète et le second compte sans séance. Aucun contrôle de confidentialité, d'accessibilité, de rôle, de paiement ou de données n'est supprimé. Aucun code applicatif ni configuration CI ne change. La nouvelle tête exige les quatre contrôles complets avant décision.

Vérifications locales du correctif de test : formatage Prettier, ESLint, TypeScript et `git diff --check` réussis ; 35 tests unitaires ciblés réussis (`etats-interface`, `intelligence-moteurs`) et quatre cas Playwright découverts. Le lancement local du parcours ciblé a été interrompu avant les assertions : l'environnement local refuse la lecture des interfaces réseau lors du démarrage Next (`uv_interface_addresses`). Aucun résultat navigateur local n'est revendiqué.
