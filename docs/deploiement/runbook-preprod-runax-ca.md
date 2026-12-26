# Runbook : préproduction et préparation de `runax.ca`

Ce document prépare la préproduction et la bascule vers `runax.ca`. **Aucune de ces étapes n'a été exécutée sur le
domaine réel.** Le DNS de `runax.ca`, la boutique Shopify et la branche `main` ne sont pas modifiés depuis ce dépôt.
Toute mise en production, tout achat et tout changement DNS demandent l'accord écrit de BENEX ATHLETIC
(`docs/mise-en-ligne.md`).

## État

- Point de santé : `GET /api/sante` répond 200
  `{"etat":"ok","application":"ok","stockage":"ok"}` quand le processus HTTP et le stockage (fichier JSON ou
  PostgreSQL) répondent. Sinon 503, avec `stockage: "indisponible"` si la base ou le fichier ne répond pas. Aucun
  secret, aucun hôte et aucune chaîne de connexion dans la réponse. Délai 3 s, mémoire 5 s.
- Image Docker multi-étapes : `Dockerfile` (cibles `deps`, `builder`, `outils`, `runner`).
- Pile jetable : `docker-compose.preprod.yml` (PostgreSQL 16, migrations additives, application).
- Contrôle CI non destructif : `.github/workflows/preprod-docker.yml`.
- Aucun déploiement n'est lancé par ces fichiers.

## Variables `RUNAX_*` et associées

Les valeurs se saisissent chez l'hébergeur, jamais dans le dépôt. Liste commentée : `.env.example`.

| Groupe         | Variables                                                                              | Préproduction (`essai`)                                                                                 | Production (`runax.ca`)                                          |
| -------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Environnement  | `RUNAX_ENVIRONNEMENT`                                                                  | `essai`                                                                                                 | `production`                                                     |
| Adresse        | `NEXT_PUBLIC_SITE_URL`                                                                 | URL de préproduction en `https` dès qu'un hôte réel existe ; `http://localhost:3000` seulement en local | `https://www.runax.ca` ou l'hôte retenu, en `https`              |
| Domaine        | `RUNAX_DOMAINE_PRINCIPAL`                                                              | vide si l'hôte est le domaine ou `www`                                                                  | `runax.ca` seulement si le site n'est ni le domaine ni `www`     |
| Indexation     | `NEXT_PUBLIC_INDEXABLE`                                                                | `false`                                                                                                 | `false` jusqu'à l'ouverture validée                              |
| Stockage       | `RUNAX_STOCKAGE`, `RUNAX_DATABASE_URL`                                                 | `postgres` + URL interne, `sslmode=verify-full` hors réseau local                                       | idem, base à Montréal                                            |
| Second facteur | `RUNAX_CLE_SECOND_FACTEUR`                                                             | facultatif hors production                                                                              | obligatoire, 32 octets en base64                                 |
| Courriels      | `RUNAX_COURRIEL_MODE`, `RUNAX_COURRIEL_EXPEDITEUR`, `RUNAX_SMTP_*`                     | `console`                                                                                               | `smtp`, SES `ca-central-1`, expéditeur sur un sous-domaine dédié |
| Sauvegardes    | `RUNAX_SAUVEGARDE_DOSSIER`, `RUNAX_SAUVEGARDE_CLE`, `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` | dossier local de la pile                                                                                | dossier hors application + coffre séparé                         |
| Équipe         | `RUNAX_ADMIN_EMAILS`, `PRIVACY_OFFICER_*`, `CONTACT_EMAIL`                             | comptes de test seulement, avec accord                                                                  | adresses réelles de l'équipe                                     |
| PWA            | `RUNAX_PWA_DESACTIVEE`                                                                 | `false`                                                                                                 | `false`, sauf incident                                           |
| Paiements      | `STRIPE_PAYMENTS_ENABLED`                                                              | `false`                                                                                                 | `false` tant que le paiement n'est pas validé                    |

En production, le serveur refuse de démarrer si l'adresse n'est pas en `https`, si les courriels ne sont pas SES, ou
si `RUNAX_CLE_SECOND_FACTEUR` manque (`lib/serveur/demarrage.ts`).

## Préproduction locale (pile jetable)

```bash
docker compose -f docker-compose.preprod.yml up --build --wait
curl -sS http://127.0.0.1:3000/api/sante
docker compose -f docker-compose.preprod.yml down -v
```

La pile n'utilise aucun mot de passe : PostgreSQL est en `trust` sur le réseau interne Docker, comme la CI. Elle ne
publie pas le port 5432. Les courriels restent en console. `--wait` attend que `/api/sante` réponde.

## Migrations additives

Les fichiers de `db/migrations/` s'appliquent dans l'ordre, une seule fois chacun (`npm run db:migrer`). Une migration
déjà appliquée n'est jamais réécrite : le moteur revérifie son empreinte et s'arrête si le fichier a changé.

1. Sauvegarde chiffrée (`docs/sauvegardes.md`). En production, `npm run db:migrer` refuse de migrer une base déjà
   utilisée si la sauvegarde échoue.
2. `npm run db:migrer`
3. `npm run db:migrer -- --verifier`
4. Démarrer ou redémarrer l'application : elle refuse un schéma trop ancien ou trop récent.

Ne pas modifier une migration déjà livrée. Ajouter un fichier suivant. Les migrations destructrices déjà présentes
dans l'historique (par exemple un effacement lié à un accord retiré) restent exceptionnelles : les lire avant de les
appliquer sur une base déjà utilisée.

## Sauvegarde et restauration PostgreSQL

Politique, clé, rotation et exercice : `docs/sauvegardes.md`.

1. `npm run sauvegarde:creer` produit un fichier chiffré et un manifeste, sans afficher la clé.
2. `npm run sauvegarde:controler -- --alerter` vérifie la fraîcheur.
3. Restaurer **dans une base vierge** (`RUNAX_RESTAURATION_DATABASE_URL`), jamais par-dessus la base en service.
4. Réappliquer les suppressions de comptes (`npm run sauvegarde:suppressions`).
5. Faire pointer l'application vers la base restaurée et vérifier `/api/sante`.

Sans `RUNAX_SAUVEGARDE_CLE`, les copies sont illisibles. La clé vit chez l'hébergeur **et** dans un coffre séparé.

## Retour arrière

- Schéma inchangé : redéployer l'image ou le commit précédent, puis vérifier `/api/sante`.
- Schéma changé : une migration ne se défait pas. Arrêter l'application, restaurer la copie `avant-migration` dans une
  base vierge, réappliquer les suppressions, redéployer l'ancien commit, basculer `RUNAX_DATABASE_URL`. Détail :
  `docs/sauvegardes.md`, « Revenir à la version précédente ».
- Garder l'empreinte du commit et l'étiquette de l'image avant chaque mise en ligne.

## Bascule propre vers `runax.ca` (accord écrit obligatoire)

Rien ci-dessous ne s'exécute sans accord écrit. Ce runbook ne change ni le DNS, ni Shopify, ni `main`.

1. Qualité : `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run verif`, `npm run build`,
   puis `npm run verif:demarrage` et `npm run e2e` sur la version construite. Aucune anomalie bloquante.
2. Préproduction hébergée distincte de la boutique actuelle : même image, variables de production sauf l'hôte,
   `NEXT_PUBLIC_INDEXABLE=false`.
3. Dix contrôles de `docs/mise-en-ligne.md` section 5, dont `/api/sante`, les en-têtes, la restauration chronométrée
   et les essais téléphone (`docs/deploiement/guide-mobile-ios-android.md`).
4. Fusion dans `main` seulement après accord, et seulement si aucun hébergeur ne déploie `main` tout seul.
5. DNS : pointer l'hôte retenu vers l'hébergeur, HTTPS, puis HSTS déjà envoyé par l'application. Ne pas toucher aux
   enregistrements de la boutique Shopify ni au courriel du domaine principal (envoi sur un sous-domaine dédié).
6. Surveillance : interroger `/api/sante` chaque minute ; alerter après deux échecs.
7. Retour : rétablir l'ancien DNS ou l'ancienne image selon le point « Retour arrière ». La boutique actuelle reste
   intacte tant que la bascule n'est pas validée.

## Ce qui reste hors de ce dépôt

- Choix de l'hébergeur, de la base à Montréal et du stockage des copies.
- Comptes Amazon SES, certificats, coffre de clés.
- Essais sur de vrais téléphones et exercice de restauration sur la plateforme hébergée.
- Publication App Store / Google Play.
