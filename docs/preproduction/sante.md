# Santé de préproduction

La surveillance s’appuie sur `/api/sante` (`lib/serveur/sante.ts`) : 200 `{"etat":"ok"}` si le stockage répond, 503 sinon. Aucune donnée n’est renvoyée. Dès qu’un arrêt ordonné commence (`SIGTERM` ou `SIGINT`), la route répond 503 : la disponibilité est retirée avant la sortie du processus. Les nouvelles requêtes HTTP sont alors refusées, sauf `/api/sante` ; les requêtes déjà commencées peuvent se terminer jusqu’à 3 s. Les tâches planifiées n’ouvrent plus de nouveau tour ; le tour déjà commencé est attendu jusqu’à 10 s, sous le `stop_grace_period` compose de 15 s. Un second démarrage des tâches dans le même processus ne lance pas un autre planificateur.

## Contrôle local

Une fois l’application démarrée hors production :

```bash
npm run preprod:sante -- --url http://localhost:3101
```

La commande refuse `runax.ca`. Elle vérifie :

1. `/api/sante` répond 200 et `ok`
2. l’en-tête `X-Robots-Tag` contient `noindex`
3. `POST /api/shopify/webhook` répond 404
4. `POST /api/stripe/webhook` répond 404

Le compose de préproduction déclare aussi un healthcheck vers `/api/sante`. Docker n’est pas installé sur la machine de ce lot : ce healthcheck n’a pas été exécuté ici. `preprod:sante` a réussi en local contre `http://localhost:3000`. Le job GitHub `docker-preprod` de `f32f00c8` a déjà vérifié `/api/sante` ; l’appel `preprod:sante` dans ce job n’a pas encore tourné.

## Ce qui n’est pas une préproduction

- `https://runax.ca` sert encore la boutique Shopify. Ce n’est pas `/api/sante` de cette plateforme.
- `https://benex-athletic-production.up.railway.app/fr` sert encore l’ancien aperçu du 18 décembre 2026.
