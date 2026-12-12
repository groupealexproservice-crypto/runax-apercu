# Déploiement

Rien n'est publié, rien ne bascule en production et aucun DNS n'est touché sans le « oui » écrit du coach. Ce document donne les commandes exactes, dans l'ordre. Il ne s'exécute pas tout seul.

La plateforme est un site statique (Astro) construit dans `plateforme/dist`. Elle fonctionne entièrement sans clé externe. Le thème Shopify de runax.ca n'est jamais modifié par ce déploiement.

## 1. Aperçu (avant toute publication)

### Option conseillée : Cloudflare Pages (forfait gratuit)

Le coach ouvre lui-même le compte Cloudflare. Aucune carte de paiement n'est nécessaire pour Pages. Si Cloudflare demande un forfait payant, on s'arrête et on choisit une autre option.

**Étape 1. Ouvrir le compte.** Sur dash.cloudflare.com, créer un compte gratuit avec l'adresse de RUNAX, puis confirmer le courriel.

**Étape 2. Relier le dépôt.** Dans Cloudflare : _Workers et Pages_, _Créer_, _Pages_, _Se connecter à Git_, puis choisir `groupealexproservice-crypto/runax-apercu`. GitHub demande d'autoriser l'application Cloudflare : l'accepter pour ce seul dépôt.

**Étape 3. Réglages de build.**

| Réglage                                                                             | Valeur                                                           |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Nom du projet                                                                       | `runax-apercu` (donne l'adresse `runax-apercu.pages.dev`)        |
| Branche de production                                                               | `plateforme-internationale` (tant que la PR n'est pas fusionnée) |
| Dossier racine                                                                      | `plateforme`                                                     |
| Commande de build                                                                   | `npm ci && npm run build`                                        |
| Dossier de sortie                                                                   | `dist`                                                           |
| Variable `NODE_VERSION`                                                             | `22`                                                             |
| Variable `SITE_URL`                                                                 | `https://runax-apercu.pages.dev`                                 |
| Variables `PUBLIC_INDEXABLE`, `PAYMENTS_ENABLED`, `ALEX_ENABLED`, `COMPTES_ENABLED` | `false`                                                          |

Résultat attendu : un premier build vert en deux à trois minutes, puis l'adresse `https://runax-apercu.pages.dev`.

Erreurs courantes :

- _« npm ci » échoue_ : vérifier que le dossier racine est bien `plateforme` et que `NODE_VERSION` vaut `22`.
- _Page blanche ou 404 sur `/fr/methode`_ : vérifier que le dossier de sortie est `dist`. Cloudflare sert `/fr/methode.html` à l'adresse `/fr/methode` sans réglage.

**Étape 4. Protéger l'aperçu, si c'est gratuit.** Dans les paramètres du projet, activer la politique d'accès (Cloudflare Access) avec une règle « courriel égal à » listant les personnes autorisées. Le forfait gratuit couvre jusqu'à 50 personnes, mais l'inscription à Cloudflare Zero Trust peut demander une carte de paiement même pour le forfait gratuit : dans ce cas, on s'arrête et on laisse l'aperçu sans mot de passe. Il reste de toute façon en `noindex` (balise `robots`, en-tête `X-Robots-Tag` et `robots.txt` fermé). Les noms des menus peuvent varier selon la version de l'interface Cloudflare.

### Option sans nouveau compte : GitHub Pages

Choisie par le coach le 12 décembre 2026. La plateforme est publiée **à côté** de l'ancien aperçu, dans le dossier `plateforme/` de la branche `gh-pages`, sans rien remplacer : <https://groupealexproservice-crypto.github.io/runax-apercu/plateforme/fr>. L'adresse est visible de tous ; chaque page porte `noindex, nofollow` et le paiement reste coupé.

Le code est écrit pour la racine d'un domaine. Pour l'aperçu, `scripts/prefixer-apercu.mjs` ajoute le sous-chemin aux liens du site construit, recalcule les empreintes CSP et duplique les pages qui ont un dossier du même nom :

```bash
cd runax-apercu/plateforme
npm ci
SITE_URL=https://groupealexproservice-crypto.github.io npx astro build --outDir /tmp/apercu
node scripts/prefixer-apercu.mjs /tmp/apercu /runax-apercu/plateforme https://groupealexproservice-crypto.github.io
```

Puis copier `/tmp/apercu` dans `plateforme/` sur `gh-pages` (commit ajouté, jamais de `push -f`). Le workflow `publier-apercu.yml` fait la même chose à chaque push sur `main` ; attention, avant la fusion de cette PR, un push sur `main` réécrit `gh-pages` sans le dossier `plateforme/`. Retour arrière : supprimer le dossier `plateforme/` de `gh-pages` par un nouveau commit.

Limite : GitHub Pages ne lit pas `public/_headers`, donc les en-têtes de sécurité HTTP (HSTS, `X-Robots-Tag`) ne s'appliquent pas ; la CSP et le `noindex` restent posés dans chaque page. GitHub Pages ne permet pas de mot de passe.

### Option locale, sans rien publier

Chaque exécution de la CI verse le site construit en artefact `site` (onglet _Actions_, exécution verte, _Artifacts_). Pour le regarder sur un ordinateur :

```bash
unzip site.zip -d site && npx serve site
```

Résultat attendu : le site s'ouvre sur `http://localhost:3000/fr`.

## 2. Variables d'environnement

Elles se règlent dans l'hébergeur, jamais dans le dépôt (`plateforme/.env.example` ne contient que les noms).

| Nom                | Rôle                                                      | Valeur en aperçu    | Qui la fournit                                                                          |
| ------------------ | --------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------- |
| `SITE_URL`         | Adresse publique : canoniques, sitemap, images de partage | adresse de l'aperçu | Le coach (domaine choisi, point 12)                                                     |
| `PUBLIC_INDEXABLE` | Ouvre l'indexation (robots, sitemap annoncé)              | `false`             | Le coach, par écrit, à la publication                                                   |
| `PAYMENTS_ENABLED` | Affiche le parcours de paiement                           | `false`             | Le coach, par écrit, après ouverture du compte de paiement                              |
| `ALEX_ENABLED`     | Assistant automatique « Alex »                            | `false`             | Le coach                                                                                |
| `COMPTES_ENABLED`  | Comptes membres côté serveur                              | `false`             | Après ouverture de l'hébergeur, de la base et du courriel (point 10, `docs/comptes.md`) |
| `NODE_VERSION`     | Version de Node.js pour le build                          | `22`                | Fixe                                                                                    |

## 3. Bascule vers runax.ca (préparée, jamais exécutée sans « oui » écrit)

### Choix recommandé : sous-domaine `app.runax.ca`

La boutique Shopify garde `runax.ca` et `www.runax.ca`. La plateforme vit sur `app.runax.ca`. C'est l'option la plus sûre : la boutique, ses produits, son thème publié et ses courriels ne changent pas.

1. Le coach confirme par écrit le choix (point 12 de `a-confirmer.md`).
2. Dans Cloudflare Pages : _Domaines personnalisés_, _Configurer un domaine_, saisir `app.runax.ca`. Cloudflare affiche l'enregistrement à créer.
3. Chez le gestionnaire DNS actuel de runax.ca (souvent Shopify, sous _Paramètres > Domaines_, ou le registraire), **le coach** ajoute un seul enregistrement :

   | Type  | Nom   | Valeur                   | TTL  |
   | ----- | ----- | ------------------------ | ---- |
   | CNAME | `app` | `runax-apercu.pages.dev` | Auto |

   Aucun autre enregistrement n'est modifié ; les enregistrements `@`, `www`, MX et TXT de la boutique restent tels quels.

4. Attendre que Cloudflare affiche _Actif_ (certificat HTTPS émis, quelques minutes à quelques heures).
5. Régler `SITE_URL=https://app.runax.ca`, puis, seulement après le « oui » écrit pour l'indexation, `PUBLIC_INDEXABLE=true`, retirer la ligne `X-Robots-Tag: noindex, nofollow` de `plateforme/public/_headers` et relancer un build.
6. Vérifier : `https://app.runax.ca/fr` s'ouvre, `https://app.runax.ca/robots.txt` mentionne le sitemap, la boutique `https://runax.ca` est inchangée.

Effet sur Shopify : aucun. Les liens de la plateforme vers la boutique (s'il y en a) restent des liens sortants.

### Autre choix : domaine principal `runax.ca`

Possible seulement si la boutique Shopify déménage ou ferme : il faudrait repointer l'enregistrement `@` et `www`, ce qui débranche la vitrine Shopify actuelle. Non recommandé ; à décider avec le coach et, le cas échéant, préparer une liste de redirections des anciennes adresses.

## 4. Retour arrière

| Situation                                   | Action                                                                                                                              | Délai                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Un déploiement casse l'aperçu               | Cloudflare Pages, _Déploiements_, choisir le précédent déploiement vert, _Revenir en arrière_                                       | Immédiat                                               |
| Un commit pose problème                     | `git revert <commit>` sur `plateforme-internationale`, puis envoi : Cloudflare reconstruit                                          | Quelques minutes                                       |
| La bascule `app.runax.ca` doit être annulée | Supprimer l'enregistrement CNAME `app` chez le gestionnaire DNS ; retirer le domaine personnalisé dans Cloudflare                   | Selon le TTL, en général moins d'une heure             |
| L'indexation a été ouverte trop tôt         | Remettre `PUBLIC_INDEXABLE=false`, rétablir `X-Robots-Tag`, reconstruire ; demander le retrait dans la Search Console si nécessaire | Immédiat pour le site, quelques jours pour les moteurs |
| Retour à l'ancien état du dépôt             | Le tag `archive-avant-refonte` et la branche `plateforme-v1` sont intacts : `git checkout archive-avant-refonte`                    | Immédiat                                               |

La boutique Shopify n'étant jamais modifiée, aucun retour arrière n'y est nécessaire.

## 5. Ce qui n'est jamais fait sans « oui » écrit

- Publier ou remplacer un aperçu public, fusionner la pull request.
- Modifier un DNS ou un domaine, ouvrir l'indexation.
- Activer le paiement ou les comptes, ouvrir un compte de service au nom de RUNAX ou du coach.
- Toute commande `shopify theme publish`, `shopify theme delete`, `--allow-live`, ou `shopify theme push` sans `--unpublished`. La plateforme n'utilise pas de thème Shopify.
