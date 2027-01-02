# Déploiement de recette Railway

Procédure GROK-08. Candidat commun validé 4/4 : `27f6be44ed8fbf6ea0fbe5d5a16c4828af6beb1c` sur `grok/runax-candidat-commun`.  
Rien n’a été déployé par cette fiche. D5 : ne pas déployer de version intermédiaire ; le prochain déploiement de recette vise ce candidat consolidé.

Distinguer toujours : codé, testé localement, validé par la CI GitHub, intégré, déployé en recette, déployé en production.

## 1. État observé de runax.ca (lecture seule, 2 janvier 2027, 04 h 15 UTC)

Contrôle externe depuis ce poste, sans identifiant Railway et sans mot de passe du portail.

| Contrôle                       | Résultat observé                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `https://runax.ca/`            | HTTP/2 200, `server: railway-hikari`, `x-railway-edge: jfk1`                                                                   |
| Certificat apex                | Let’s Encrypt YE2, CN=`runax.ca`, SAN=`runax.ca` seulement, du 31 déc. 2026 03:43:59 GMT au 31 mars 2027 03:43:58 GMT, TLS 1.3 |
| `http://runax.ca/`             | 301 vers `https://runax.ca/`                                                                                                   |
| `https://www.runax.ca/`        | 301 vers `https://runax.ca/`, `powered-by: Shopify`, `server: cloudflare`                                                      |
| Certificat www                 | Let’s Encrypt YE2, CN=`www.runax.ca`, du 26 nov. 2026 23:22:38 GMT au 24 fév. 2027 23:22:37 GMT                                |
| `http://www.runax.ca/`         | 301 vers `https://www.runax.ca/`, puis vers l’apex                                                                             |
| Page servie                    | RUNAX, `lang="fr-CA"`, `noindex, nofollow`, titre « Apprendre à courir… »                                                      |
| SHA exposé                     | `92ecab83ac869c427df27f9683c14cd3c0e6fdb4` dans le flux Next (`"b":"…"`)                                                       |
| `/en` et `/en/espaces`         | 200, mais `lang="fr-CA"` et titres français : défaut de langue de `92ecab83` encore en ligne                                   |
| `/api/sante` sans mot de passe | 401 `WWW-Authenticate: Basic realm="Recette RUNAX"` (constaté avant le changement de cette branche)                            |
| HSTS sur l’apex                | absent. Le portail retire `Strict-Transport-Security` sur l’alias `runax.ca`                                                   |
| Paiements / indexation         | `noindex`, CSP présente, pas d’indice de paiement ouvert                                                                       |

Le propriétaire a confirmé le 1er janvier 2027 : `92ecab83` est déployé, `runax.ca` est raccordé au service de recette, le changement vers `40e88079` était en attente. D4 est recontrôlé ici. D5 interdit de déployer `40e88079` comme version intermédiaire. Le candidat à déployer ensuite est `27f6be44`.

### Sorties brutes

`curl -sSIv https://runax.ca` (extrait certificat et statut) :

```
* Server certificate:
*  subject: CN=runax.ca
*  start date: Dec 31 03:43:59 2026 GMT
*  expire date: Mar 31 03:43:58 2027 GMT
*  subjectAltName: host "runax.ca" matched cert's "runax.ca"
*  issuer: C=US; O=Let's Encrypt; CN=YE2
*  SSL certificate verify ok.
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384
< HTTP/2 200
< server: railway-hikari
< x-robots-tag: noindex, nofollow
< strict-transport-security: absent
```

`openssl s_client` apex :

```
issuer=C = US, O = Let's Encrypt, CN = YE2
subject=CN = runax.ca
notBefore=Dec 31 03:43:59 2026 GMT
notAfter=Mar 31 03:43:58 2027 GMT
X509v3 Subject Alternative Name:
    DNS:runax.ca
```

`curl -sSIv http://runax.ca` :

```
< HTTP/1.1 301 Moved Permanently
< location: https://runax.ca/
```

`curl -sSIv https://www.runax.ca` :

```
*  subject: CN=www.runax.ca
*  expire date: Feb 24 23:22:37 2027 GMT
*  issuer: C=US; O=Let's Encrypt; CN=YE2
< HTTP/2 301
< location: https://runax.ca/
< powered-by: Shopify
< server: cloudflare
```

`curl -sSIv http://www.runax.ca` :

```
< HTTP/1.1 301 Moved Permanently
< Location: https://www.runax.ca/
< Server: cloudflare
```

`GET /api/sante` :

```
HTTP/2 401
www-authenticate: Basic realm="Recette RUNAX"
cache-control: private, no-store
x-robots-tag: noindex, nofollow
```

## 2. Écarts de configuration dans le dépôt

Relevé initial sur `40e88079`, puis intégration du candidat commun `27f6be44`. Les écarts de déploiement ci-dessous restent ceux de la recette Railway.

| Élément                                      | Constat                                                                                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Dockerfile` racine                          | absent. Image de recette : `infra/preproduction/railway/Dockerfile`                                                                                                                               |
| Image Compose                                | `infra/preproduction/Dockerfile` (préproduction locale, port 3000)                                                                                                                                |
| `railway.json` / `railway.toml`              | absents. Railway a mis fin au Config as Code le 1er janvier 2027 ; un fichier neuf ne doit pas être ajouté. Réglages dans le tableau de bord, ou IaC `.railway/railway.ts` plus tard, avec jeton. |
| `Procfile`                                   | absent. Démarrage : `node infra/preproduction/railway/recette.mjs`                                                                                                                                |
| Workflow `docker-preprod`                    | `.github/workflows/preproduction-compose.yml` : pile Compose jetable, pas Railway                                                                                                                 |
| Workflow `qualite` / `parcours` / `postgres` | `.github/workflows/plateforme-ci.yml`                                                                                                                                                             |
| Santé                                        | `/api/sante` existait sans SHA. Cette branche ajoute `commit`.                                                                                                                                    |
| Portail                                      | `/api/sante` reste 401 sans mot de passe. Le SHA se lit seulement avec l’accès privé, ou dans le flux des pages publiques déjà autorisées. Une sonde Railway anonyme n’est pas ouverte.           |
| Migrations                                   | 42 fichiers, `0001` à `0042`. Le lanceur exécute `db:migrer --sans-sauvegarde` au démarrage.                                                                                                      |
| Sauvegarde                                   | outils `pg_dump` / `pg_restore` dans le dépôt (`docs/sauvegardes.md`). Aucune preuve externe que les sauvegardes Railway du volume de recette sont activées.                                      |
| HSTS                                         | Next envoie HSTS ; le portail le retire sur l’alias. Écart observé en ligne.                                                                                                                      |

Le lanceur refuse `DATABASE_URL` / `RUNAX_DATABASE_URL` fournis, tout SMTP réel, et tout drapeau de paiement à `true`. PostgreSQL est joint uniquement en `runax-recette-pg.railway.internal`.

## 3. Variables d’environnement requises (noms seulement)

Aucune valeur ici. Les secrets se saisissent dans le tableau de bord Railway, jamais dans Git.

### Service web `runax-recette-app`

Fournies par Railway, à relire, jamais inventées :

- `RAILWAY_PROJECT_NAME`
- `RAILWAY_PROJECT_ID`
- `RAILWAY_ENVIRONMENT_NAME`
- `RAILWAY_ENVIRONMENT_ID`
- `RAILWAY_SERVICE_NAME`
- `RAILWAY_PUBLIC_DOMAIN`
- `RAILWAY_GIT_COMMIT_SHA`
- `PORT`

À saisir pour la recette :

- `RUNAX_RECETTE_PROJET_ID`
- `RUNAX_RECETTE_ENV_ID`
- `RUNAX_RECETTE_SHA_ATTENDU`
- `RUNAX_RECETTE_DB_PASSWORD`
- `RUNAX_RECETTE_ACCES_SHA256`
- `RUNAX_RECETTE_ALIAS_HOTE` (si `runax.ca` est l’alias)
- `RUNAX_RECETTE_DOMAINE_TECHNIQUE` (obligatoire dès qu’un alias est posé)
- `RUNAX_RECETTE_ACCUEIL_PUBLIC` (`true` seulement pour l’aperçu public de `/`, `/en`, `/espaces`)

Le lanceur fixe ensuite, sans les recevoir de l’extérieur : `RUNAX_ENVIRONNEMENT=essai`, `RUNAX_STOCKAGE=postgres`, `RUNAX_COMMIT`, `RUNAX_LANGUES=fr,en`, `RUNAX_COURRIEL_MODE=console`, `NEXT_PUBLIC_INDEXABLE=false`, `STRIPE_PAYMENTS_ENABLED=false`, `SHOPIFY_CHECKOUT_ENABLED=false`, `SHOPIFY_PRODUIT_PUBLIE=false`, `SHOPIFY_PLAN_MENSUEL_VERIFIE=false`.

Interdit sur ce service : `DATABASE_URL`, `RUNAX_DATABASE_URL`, SMTP réel, clés Stripe/Shopify, `RUNAX_ENVIRONNEMENT=production`.

### Service PostgreSQL `runax-recette-pg`

- `POSTGRES_DB`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD` (même secret que `RUNAX_RECETTE_DB_PASSWORD`)

Pas de proxy TCP public. Volume persistant obligatoire.

## 4. Procédure pas à pas

Préalable : candidat consolidé GROK-01, SHA exact, CI 4/4 (`qualite`, `parcours`, `postgres`, `docker-preprod`) sur ce SHA. Aucun déploiement tant que ce SHA n’est pas nommé.

Toutes les étapes Railway ci-dessous exigent le tableau de bord du propriétaire, ou un jeton fourni par lui. GROK-08 n’a pas cet accès.

### 4.1 Recontrôle D4 (lecture seule)

```sh
curl -sSIv https://runax.ca
curl -sSIv http://runax.ca
curl -sSIv https://www.runax.ca
curl -sSIv http://www.runax.ca
echo | openssl s_client -connect runax.ca:443 -servername runax.ca
echo | openssl s_client -connect www.runax.ca:443 -servername www.runax.ca
curl -sS -o /dev/null -w "%{http_code}\n" https://runax.ca/api/sante
```

Noter SHA servi (pages publiques), expiration du certificat, redirections, 401 de `/api/sante` et des autres surfaces privées.

### 4.2 Sauvegarde `pg_dump` (avant toute migration)

Depuis un poste autorisé, réseau privé Railway ou session `railway connect` fournie par le propriétaire. Mot de passe hors ligne de commande visible, hors Git.

```sh
umask 077
pg_dump --format=custom --no-owner --no-acl \
  --dbname="$RUNAX_RECETTE_PGURL" \
  --file="runax-preprod-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_restore --list "runax-preprod-"*.dump | head
```

`pg_dump` doit être de version majeure 16. Copier le fichier hors Railway. Déclencher aussi une sauvegarde manuelle du volume dans le tableau de bord (Backups), si le plan le permet.

Sans sauvegarde relue, ne pas continuer.

### 4.3 Migrations

Le lanceur de recette applique `npm run db:migrer -- --sans-sauvegarde` au démarrage, uniquement sur `runax_preprod`.  
Comparer le nombre de fichiers `db/migrations/*.sql` du SHA à déployer avec celui en service (42 sur `92ecab83`, `40e88079` et `27f6be44`).  
Si le candidat consolidé ajoute une migration : sauvegarde 4.2 obligatoire, puis déploiement. Ne pas migrer une autre base.

Contrôle après démarrage, avec le mot de passe du portail transmis hors Git :

```sh
curl -sS -u "runax:$MOT_DE_PASSE_PORTAIL" https://runax.ca/api/sante
```

Attendu après cette branche : `{"etat":"ok","commit":"<SHA déployé>"}`.

### 4.4 Déploiement

Dans le tableau de bord, service `runax-recette-app` seulement :

1. Source : dépôt GitHub, SHA exact du candidat consolidé, pas une branche flottante.
2. Dockerfile : `infra/preproduction/railway/Dockerfile`.
3. Port cible : `8080` (ou `PORT` du portail). Jamais 3000.
4. `RUNAX_RECETTE_SHA_ATTENDU` = SHA exact.
5. Une seule réplique. Pas de déploiement automatique d’une autre branche.
6. Ne pas ouvrir `/api/sante` en anonyme. La sonde Railway HTTP sans mot de passe resterait 401 : garder le contrôle TCP, ou une commande de santé authentifiée hors de cette fiche. Le SHA se vérifie avec le mot de passe du portail.
7. Attendre SUCCESS. Ne pas toucher DNS, Shopify, `www`, ni le service PostgreSQL hors sauvegarde.

D5 : déployer `27f6be44`, pas `40e88079` seul.

### 4.5 Vérification

```sh
curl -sSIv https://runax.ca
curl -sS -o /dev/null -w "%{http_code}\n" https://runax.ca/api/sante
curl -sS -u "runax:$MOT_DE_PASSE_PORTAIL" https://runax.ca/api/sante
curl -sS https://runax.ca/ | grep -o '[0-9a-f]\{40\}' | head
curl -sS -o /dev/null -w "%{http_code}\n" https://runax.ca/en
curl -sS https://runax.ca/en | grep -o 'lang="[^"]*"'
curl -sS -o /dev/null -w "%{http_code}\n" https://runax.ca/mon-espace
curl -sS -o /dev/null -w "%{http_code}\n" https://runax.ca/compte/inscription
```

Attendu : HTTPS valide, SHA du candidat, `/api/sante` 401 sans mot de passe puis 200 avec ce SHA et les en-têtes `private, no-store` / `noindex`, `/en` en `en-CA` si le candidat contient le correctif de langue, surfaces privées 401 sans mot de passe, `noindex`, paiements fermés.

### 4.6 Retour arrière

1. Dans le tableau de bord, redéployer le déploiement précédent encore retenu (aujourd’hui `92ecab83`), ou reconstruire ce SHA.
2. Si une migration a été appliquée et que le schéma n’est plus compatible : restaurer le `pg_dump` de 4.2 dans une base **vierge**, jamais par-dessus la base en service sans décision écrite. Vérifier `schema_migrations`.
3. Recontrôler HTTPS, SHA, `/api/sante` 401 sans mot de passe, 401 des pages privées.
4. Conserver journaux et fichier de sauvegarde.

Retour actuel documenté par Claude : redéployer `92ecab83`.

## 5. Actions qui exigent le tableau de bord Railway ou un jeton du propriétaire

- Lire le plan, la facture, le crédit, les journaux, l’état SUCCESS / STAGED.
- Confirmer ou annuler le changement en attente, puis viser `27f6be44` plutôt que `40e88079`.
- Changer la source Git, le SHA, `RUNAX_RECETTE_SHA_ATTENDU`, toute variable.
- Déclencher un déploiement ou un retour arrière.
- Créer, lister ou restaurer une sauvegarde de volume.
- Ouvrir `railway connect` / `pg_dump` vers la base privée.
- Lire l’usage CPU/RAM/volume.
- Tout passage Trial → Hobby/Pro, tout volume plus grand, toute sauvegarde facturée.

GROK-08 ne cherche aucun identifiant et ne déploie rien.

## 6. Coûts Railway à faire valider (D13)

Tarifs publics lus le 2 janvier 2027. Aucun engagement, aucune dépense.

Sources :

- https://docs.railway.com/pricing/plans
- https://docs.railway.com/reference/pricing/plans
- https://docs.railway.com/pricing/free-plan
- https://railway.com/pricing
- https://docs.railway.com/volumes/backups
- https://docs.railway.com/volumes/point-in-time-recovery

| Poste                 | Tarif public                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| Free                  | 0 $/mois, 5 $ d’usage, services qui s’endorment, **pas de domaine personnalisé** sur un conteneur |
| Trial                 | 5 $ une fois, 30 jours, domaine personnalisé possible                                             |
| Hobby                 | 5 $/mois, dont 5 $ d’usage                                                                        |
| Pro                   | 20 $/mois, dont 20 $ d’usage                                                                      |
| RAM                   | 10 $ / Go / mois                                                                                  |
| CPU                   | 20 $ / vCPU / mois                                                                                |
| Sortie réseau         | 0,05 $ / Go                                                                                       |
| Volume                | 0,15 $ / Go / mois                                                                                |
| Sauvegardes de volume | facturées comme le volume, à l’usage incrémental                                                  |

Le domaine `runax.ca` est déjà raccordé : l’offre Free seule ne suffit pas, d’après la documentation. Le plan réel, la facture et l’usage ne sont **pas** lisibles sans le tableau de bord. Les relevés antérieurs du registre parlaient d’un Trial à 0 $ facturé ; ce n’est pas re-vérifié ici.

Tout coût supplémentaire (Hobby, Pro, volume > quota, sauvegardes planifiées, PITR, sortie du Trial) doit être présenté au propriétaire **avant** engagement.

Estimation d’ordre de grandeur, **non mesurée** sur le compte : deux services (web + PostgreSQL) allumés en continu peuvent dépasser 5 $ d’usage mensuel dès que la RAM cumulée approche 0,5 Go en continu (10 $/Go/mois). Les mesures Compose citées dans `docs/preproduction/railway-recette.md` (~134 Mo web, ~52 Mo base) ne sont pas une facture Railway.

## 7. Santé et SHA

Après cette branche :

- `GET /api/sante` répond `{ "etat": "ok" \| "indisponible", "commit": "<sha 40>" \| null }`.
- En recette Railway, cette adresse reste 401 sans mot de passe. Le SHA se lit avec l’accès privé.
- Les pages publiques déjà autorisées peuvent encore montrer le SHA dans le flux Next.
