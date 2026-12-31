# Recette privée temporaire Railway

**Préparation seulement. Rien n'est installé.** Cette proposition est indépendante du compose déjà essayé dans
[serveur-existant.md](serveur-existant.md). Celui-ci reste préférable si un serveur Docker déjà payé est effectivement disponible.
Le candidat de départ est `d9da8e11c0295ca8ef2155505430f47a6ed6606e`, dont les quatre contrôles CI sont verts
([qualité et parcours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52854739191),
[Compose](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52854739196)).
Les fichiers de cette variante n'altèrent ni le produit ni les workflows ; ils demandent leur propre recette et la CI du SHA final.

## Ce que fait la variante

- Dockerfile Node 22, dépôt à la racine, SHA imposé par l'argument Railway `RAILWAY_GIT_COMMIT_SHA`, puis comparé au
  fichier `.next/BUILD_ID` et au SHA attendu. Ce n'est pas un export statique.
- Le seul point d'entrée réseau du service web est le portail HTTP. Next.js écoute exclusivement sur `127.0.0.1:3000`,
  sous le nom `localhost` (`commandeNext`) : lancé avec `--hostname 127.0.0.1`, il servait tout le site anglais en français.
  Le portail vérifie d'abord le domaine temporaire Railway, HTTPS vu par le répartiteur et une authentification Basic.
  Le mot de passe aléatoire et son empreinte ne vont ni dans Git ni dans une URL. Le portail ne transmet pas
  l'en-tête Authorization à Next ni les en-têtes de relais fournis par le client. La limitation d'IP du produit utilise
  l'adresse du répartiteur (partagée en recette, jamais considérée comme une preuve de production).
- Sans identifiants : 401 (pages, formulaire, RSC, API, ressources et santé compris). Réponses sans données en cas
  d'erreur et `noindex, nofollow`, `private, no-store` pour toutes les réponses traitées par le portail.
  Aucune exception de santé publique, aucun tunnel. Les comptes de l'application conservent ensuite leurs propres contrôles.
- PostgreSQL 16, service séparé et privé nommé `runax-recette-pg` dans le même environnement ; hôte fixe
  `runax-recette-pg.railway.internal`, compte technique propriétaire `runax`, base `runax_preprod`.
  **Aucun URL de base substituable** : mot de passe distinct aléatoire seulement. Avant toute migration, vérifier
  projet, environnement, service, base, utilisateur, version majeure 16. La base doit être neuve ou porter le repère
  de la recette après préparation réussie ; reprise partielle refusée, pas de suppression automatique.
- Migrations officielles, puis démonstration officielle sur la seule base vide. Les comptes de démonstration sont
  en `example.test` ; la préparation refuse une autre adresse existante. La démonstration affiche une fois son mot de
  passe fictif dans le journal de préparation privé, comme le compose. Ne pas le recopier dans le registre public.
- Courriels **interdits réellement** : mode console, destinataires limités à `example.test`, tâches périodiques arrêtées.
  Ce choix exclut le test de livraison SMTP et de certains rappels automatiques ; les véritables essais SMTP captés
  restent ceux de la pile Docker avec Mailpit.
- `RUNAX_ENVIRONNEMENT=essai`, stockage PostgreSQL explicite, FR/EN, PWA désactivée pour éviter de garder une copie
  de cette recette dans le navigateur. Indexation, paiements, concours réels, assistant en ligne et Shopify fermés.
  Seuls les paramètres de recette explicitement nécessaires sont transmis au processus Next : aucun secret des
  intégrations ou de l'ancien site. Pas d'inscription publique puisque même la page d'inscription et son API restent
  derrière le mot de passe du portail.
- La recette est réservée aux données inventées et aux essais du dirigeant. Elle n'est pas un mécanisme capable de
  reconnaître toutes les données personnelles que quelqu'un saisirait dans un formulaire ; **ne saisir aucune donnée
  réelle, identifiant réel ni fichier d'activité réel**, même avec accès. Aucun journal de révocations durable n'est activé.
  SEC-P0-A/B restent ouverts.

## Coûts et limites (documentation Railway relue le 30 décembre 2026)

[Free/Trial](https://docs.railway.com/pricing/free-plan), [limites par plan](https://docs.railway.com/pricing/plans),
[réseau privé](https://docs.railway.com/networking/private-networking), [Dockerfile](https://docs.railway.com/builds/dockerfiles).

- Trial : crédit unique de 5 $ US, maximum 30 jours, arrêt sans offre payante en cas d'épuisement ; documentation
  indiquant cinq services par projet, 1 Go RAM et 2 vCPU au plus pour un service, disque éphémère 1 Go, volume 0,5 Go,
  image 4 Go. Les services Trial ne s'endorment pas automatiquement. Le compte existant doit être lu de nouveau
  avant toute action : ce n'est pas une promesse d'absence de consommation.
- Après le Trial, l'offre Free comprend 5 $ de ressources par cycle, 1 projet et 3 services, 0,5 Go/service et un volume
  de 0,5 Go ; services endormis, domaine personnalisé indisponible sur un conteneur (seule l'offre Website a une
  exception différente). On ne compte pas transférer le domaine principal ni l'ancien projet commercial vers ce test.
- Le réseau privé est isolé **par environnement**. Le service PostgreSQL ne doit avoir ni domaine ni proxy TCP public.
  Le code utilise seulement ce réseau ; les restrictions du Trial limité et le port privé doivent être vérifiés pour
  le compte réel. Ne jamais ouvrir un proxy TCP pour contourner un problème réseau.
- Le crédit partagé est consommé par mémoire/CPU/volume/réseau. Le compose installé en laboratoire a mesuré
  environ 134 Mo (web), 52 Mo (base) et 1,3–1,7 Go au pic de construction sur un autre SHA/une autre machine.
  Ces mesures **ne prouvent pas** que cette construction, ses images, sa mémoire sous charge, son volume ni ses
  usages tiennent dans les limites Railway. Vérifier les limites du constructeur, surveiller la consommation et
  arrêter la recette si elle menace le crédit des projets existants. Pas d'upgrade, réabonnement ni ressource payante.
- Un site provisoire de recette n'est pas une solution d'hébergement durable de production. Aucune base gérée
  au Canada, aucune sauvegarde externe, aucune conservation garantie par cette offre. Le volume Trial peut être
  supprimé après expiration. Les seules données permises ici sont recréables.

## Mise en place à blanc : contexte de préproduction uniquement

Cette fiche ne crée ni ne déploie de service. Le contexte strict autorisé est celui de préproduction déjà existant :
`BENEX ATHLETIC - Preproduction`, environnement `staging`. Les deux nouveaux services sont isolés par secrets
distincts et aucun port de base n'est public. Le réseau privé est néanmoins partagé avec l'ancien service de staging :
il pourrait atteindre le port interne de PostgreSQL mais ne doit détenir aucun identifiant de la nouvelle base.
Next écoute exclusivement en boucle locale, derrière son propre portail. Refuser tout partage de variables.
Ne pas supprimer, renommer, arrêter ni modifier l'ancien service, le projet de production, les branches protégées,
workflows, la boutique ou DNS. Si le quota interdit l'ajout des deux nouvelles ressources, **arrêter**.

1. Vérifier le plan, le crédit et le contexte de préproduction `BENEX ATHLETIC - Preproduction`, environnement
   `staging`, en lecture seule. Les deux identifiants de ces ressources, fournis en privé par l'opérateur,
   sont contrôlés par le lanceur. Une seule réplique du nouveau service, aucune livraison automatique,
   aucun dépôt flottant ; arrêter cette nouvelle recette seule avant un éventuel changement de SHA pour
   ne pas servir une version antérieure pendant une migration.
2. Préparer uniquement PostgreSQL 16 officiel, service privé `runax-recette-pg` et son seul nouveau volume
   avec `POSTGRES_DB=runax_preprod`, `POSTGRES_USER=runax` et un mot de passe tiré aléatoirement.
   Pas de port TCP public. Ne pas connecter la base existante, ni une copie de production. La base doit démarrer vierge.
3. Préparer le service web `runax-recette-app` depuis le SHA **exact et vert de cette variante** : racine du dépôt et
   chemin Dockerfile `infra/preproduction/railway/Dockerfile`. L'image ne contient aucun secret ; aucun argument
   de build ne doit être déclaré pour les mots de passe. Ce lanceur est la seule commande de démarrage autorisée.
   Pas de port cible autre que `8080` (ou `PORT` choisi pour le portail). Ne jamais viser le port interne 3000.
   Pas de contrôle de santé HTTP anonyme : le portail n'accorde aucune exception. L'ouverture TLS et le domaine
   temporaire doivent d'abord être préparés en l'absence de site actif (démarrage fermé sans paramètres).
4. Configurer les variables **secrètes** de recette hors du dépôt. Les variables `RAILWAY_*` suivantes sont normalement
   fournies par l'hébergeur : noms et IDs du projet/environnement, nom du service, domaine public Railway,
   SHA Git. Relever les valeurs réellement exposées ; si elles manquent ou diffèrent, ne pas substituer les valeurs
   d'un autre service. Entrer seulement :
   - `RUNAX_RECETTE_PROJET_ID` et `RUNAX_RECETTE_ENV_ID` : identifiants vérifiés de ce contexte de préproduction.
   - `RUNAX_RECETTE_SHA_ATTENDU` : SHA complet vérifié de la branche de recette.
   - `RUNAX_RECETTE_DB_PASSWORD` : même secret que `POSTGRES_PASSWORD` du **nouveau** service PostgreSQL uniquement.
     Générer au minimum 32 caractères alphanumériques ou hexadécimaux aléatoires.
   - `RUNAX_RECETTE_ACCES_SHA256` : SHA-256 en hexadécimal de la chaîne exacte `runax:mot-de-passe-aléatoire`.
     Le mot de passe du portail est distinct du mot de passe PostgreSQL : 32 octets aléatoires (par exemple
     `openssl rand -hex 32`), transmis au dirigeant par un canal privé ou un gestionnaire, jamais en URL.
     Ne pas utiliser ce guide comme générateur de valeurs et ne pas employer un mot de passe choisi à la main.
   - Ne configurer ni `DATABASE_URL` ni `RUNAX_DATABASE_URL` : le lanceur les refuse pour protéger les bases d'autrui.
     Ne pas partager les variables globales du projet ancien, aucun SMTP, Stripe, Shopify ou identifiant d'intégration.
5. Si la construction et la préparation sont terminées, vérifier en HTTPS sur **le domaine temporaire uniquement**,
   depuis un réseau indépendant, sur 320/390/768/1280 px : HTTP redirigé vers HTTPS par Railway avant toute
   authentification, certificat valable ; 401 sur chaque page, image, ressource, RSC, API et formulaire sans mot de
   passe, puis statut 200 avec mot de passe. Contrôler aussi que l'empreinte du build est le SHA attendu, connexion
   fictive `demo-ana@example.test` (mot de passe commun dans les journaux privés), dashboard, plan, journal et export FR/EN,
   offre fermée, `noindex` et non-cache après réponse ; vérifier le redémarrage et la persistance de PostgreSQL dans son
   volume. Vérifier que le service PostgreSQL n'a aucun domaine/TCP public, et que l'accès à Next sur le port 3000 est
   impossible depuis le réseau Railway. Aucune donnée réelle ; si une preuve manque, ne pas partager le lien.
6. En cas de défaut, arrêter **uniquement** le service de recette via l'outil de l'hébergeur et conserver les traces.
   Aucun changement DNS/Shopify. Ne jamais réessayer avec un compte payant ou une base étrangère. Si le quota ne
   suffit pas, reprendre la pile sur le serveur déjà payé, après vérification réelle de son accès et de ses ressources.

Aucun ordre d'ouverture publique sur `runax.ca` dans cette fiche. Même une recette 4/4 et testée n'est ni un GO
production, ni une preuve de protection des données réelles. Les décisions d'hébergement et de reprise restent ouvertes.

## Preuve locale de la protection

Depuis la racine de cette variante :

```sh
node --test infra/preproduction/railway/verifier-recette.mjs
```

Tests Node autonomes (aucune base ni réseau externe) : configuration fermée, identifiants de projet erronés, faux
domaine, SHA différent, absence de secrets, configuration commerciale ou SMTP, et requêtes HTTP réelles en boucle
locale. Les cas couvrent pages, API, RSC et actifs refusés, credentials erronés, transmission avec authentification du
corps/cookies, secret et en-têtes forgés non transmis, erreur amont sans données. Ce test utilise un serveur amont
factice : il ne prouve pas le démarrage de l'application complète, les migrations, la persistance ou Railway.

Le banc qualité Vitest `tests/unit/preproduction-railway.test.ts` appelle ces essais autonomes et vérifie leur nombre. Une deuxième
preuve, manuelle et jetable, utilise un vrai PostgreSQL 16 vierge (sur `127.0.0.1` seulement) et Next déjà construit :

```sh
# Construire avec le SHA exact à servir. Préparer PostgreSQL 16 séparément, sur loopback,
# utilisateur propriétaire runax, base postgres, sans base runax_preprod préexistante.
RUNAX_COMMIT="$SHA" NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_INDEXABLE=false npm run build
# Les deux variables suivantes doivent être définies hors dépôt :
# RUNAX_TEST_SHA=<sha complet>
# RUNAX_TEST_PG_LOCAL_URL : construire localement avec le pilote, l'utilisateur runax, le mot de passe jetable, 127.0.0.1 et le port PostgreSQL de test.
umask 077
node infra/preproduction/railway/verifier-recette-postgres.mjs > preuve-privee.log 2>&1
grep '^PREUVE:' preuve-privee.log
```

Le journal privé contient le mot de passe fictif émis par le script de démonstration : ne publier ni le journal brut ni
les variables. Le banc ne supprime pas de base et refuse une base déjà nommée `runax_preprod`. Le supprimer du serveur
local demande sa propre procédure ; en recette hébergée, aucune suppression automatique.

**Résultats du 30 décembre sur copie propre du SHA de départ**, Node 24 local (Node 22 en CI), dépendances du même lock :
construction Next réussie, Build ID exact, 27 cas HTTP autonomes réussis, 42 migrations sur PostgreSQL 16.16 jetable,
10 comptes inventés, seconde préparation sans doublon ; configuration sans marque et adresse hors `example.test`
refusées, `fsync=on` et `full_page_writes=on`. Rouge d'abord sur la vraie page `/en` lorsqu'un proxy annonçait à Next
un saut HTTPS alors qu'il était HTTP en boucle locale ; après correction du portail, 8 routes sans autorisation
Basic refusées, 5 routes FR/EN/API authentifiées en 200, espace membre toujours soumis à sa connexion applicative.
**31 décembre** : le banc PostgreSQL lit la langue de chaque page servie, et non plus seulement son statut. Rouge d'abord :
`/en` répondait 200 en français, parce que Next ramène `127.0.0.1` à `localhost` dans une réécriture, prenait donc `/en`
pour un autre serveur et se rappelait sans la langue. Vert ensuite, avec et sans l'aperçu public.
Ces preuves ne sont pas des tests du réseau Railway, de sa facturation ni du certificat réel. La CI du SHA final et
la recette réelle privée restent obligatoires.
