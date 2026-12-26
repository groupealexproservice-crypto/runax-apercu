# Surveillance de préproduction

Rien n’est planifié chez un hébergeur : aucun hébergeur de préproduction n’est ouvert.

## Contrôles prévus, une fois un hôte autorisé

| Contrôle                  | Commande                                                    | Fréquence prévue     |
| ------------------------- | ----------------------------------------------------------- | -------------------- |
| Santé applicative         | `npm run preprod:sante -- --url <origine de préproduction>` | toutes les 5 minutes |
| Fraîcheur des sauvegardes | `npm run sauvegarde:controler -- --alerter`                 | toutes les heures    |
| Sauvegarde chiffrée       | `npm run preprod:sauvegarder`                               | chaque jour          |

`npm run preprod:surveillance` affiche ce plan. Il n’installe aucune tâche cron et ne contacte pas `runax.ca`.

## État

- `/api/sante` existe déjà.
- Le healthcheck compose est écrit, non exécuté ici : Docker absent.
- Le job GitHub `docker-preprod` prévoit `sauvegarde:controler` après la copie. Cette étape n’a pas encore été lue comme terminée.
- Aucune alerte réelle n’est envoyée : les courriels restent en mode console hors production.
