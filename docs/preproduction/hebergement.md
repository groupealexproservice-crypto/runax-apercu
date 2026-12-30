# Hébergement de préproduction

## Ce qui est reproductible dans le dépôt

- Image Node 22 : `infra/preproduction/Dockerfile`, avec `postgresql-client-16` pour `pg_dump` et `pg_restore`
- Compose local : PostgreSQL 16, service `migrate`, puis application ; ports et volumes séparés de la production
- Contrôle GitHub : `.github/workflows/preproduction-compose.yml` construit et démarre `infra/preproduction/compose.yml`. Le succès d’une autre pile ne vaut pas preuve pour celle-ci.
- Variables : `infra/preproduction/env.example` (noms seulement)
- Contrôle : `npm run preprod:verifier`
- Santé : `/api/sante`, plus `npm run preprod:sante -- --url http://localhost:3101` (`docs/preproduction/sante.md`)

La préproduction refuse de démarrer si `RUNAX_ENVIRONNEMENT=essai` ou `RUNAX_PREPRODUCTION=true` et que l’indexation, Stripe, Shopify ou `runax.ca` sont demandés (`lib/domain/preproduction.ts`).

## Sauvegarde

Les outils de `docs/sauvegardes.md` restent la source :

```bash
npm run preprod:sauvegarder
npm run sauvegarde:controler
npm run sauvegarde:lister
```

`preprod:sauvegarder` refuse la production, un paiement ouvert et `runax.ca`, puis appelle `sauvegarde:creer`.

Le job GitHub de la pile compose crée une clé jetable hors dépôt, sauvegarde la base de préproduction, puis restaure vers `runax_preprod_restore`. Cette base n’est pas la base en service.

Aucune tâche n’est planifiée chez un hébergeur : aucun hébergeur de préproduction n’a été ouvert.

## Restauration

```bash
npm run preprod:restaurer -- --fichier <copie.sauvegarde> --base <base_vierge>
```

La restauration vise une base vierge (`RUNAX_RESTAURATION_DATABASE_URL`), jamais la base en service. Voir `docs/sauvegardes.md`.

## Retour arrière

```bash
npm run preprod:retour -- --commit <empreinte>
```

La commande n’exécute aucun déploiement. Elle rappelle l’ordre : comparer les migrations des deux versions, arrêter l’application, redéployer l’ancien commit **sur la préproduction seulement**, vérifier `/api/sante`.

Le job GitHub `docker-preprod` lance ce rappel à blanc, puis relit `/api/sante`. Aucun hébergeur n’est visé.

Si le schéma n’a pas changé, redéployer l’ancien commit suffit. Sinon, il n’y a pas de retour : une migration ne se défait pas, l’ancienne version refuse la base, et une copie restaurée reste fermée tant que SEC-P0-B n’est pas levé. Le défaut se corrige par une nouvelle version (`docs/operations/retour-application.md`).

## Ce qui n’existe pas

- Aucune préproduction en ligne. Un serveur Docker déjà payé existe, pour une autre application (lu le 29 décembre 2026). La pile qui peut s’y ajouter est prête et essayée en local, sans y être installée : [préproduction sur un serveur déjà payé](serveur-existant.md).
- Aucune base hébergée, aucun stockage externe des copies.
- Docker n’est pas installé sur la machine de ce lot : l’image et le healthcheck compose n’ont pas été exécutés ici. Le job GitHub de cette pile est la preuve attendue, une fois terminé.
- Sauvegarde et restauration fichier rejouées le 26 décembre 2026 sur un dossier jetable : copie chiffrée, restauration vérifiée, refus si `RUNAX_ENVIRONNEMENT=production`.
- `https://benex-athletic-production.up.railway.app/fr` répond encore l’ancien aperçu du 18 décembre 2026. Ce n’est pas cette plateforme. Railway n’est pas authentifié dans cet environnement.
