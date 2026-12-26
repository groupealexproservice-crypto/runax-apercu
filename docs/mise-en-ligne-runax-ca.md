# Mise en ligne de BENEX ATHLETIC sur runax.ca

Date du relevé : 26 décembre 2026, vers 14 h 43 HNE.  
Ce document prépare le service de la plateforme. Il n’exécute aucun changement de DNS, de boutique, de thème ou d’hébergement.

## Décision

Le fondateur veut que `runax.ca` serve l’écosystème et la plateforme, pas la boutique actuelle. Il veut aussi garder Shopify pour les paiements, y compris le plan à 35 $ CA. La boutique, ses produits, ses clients et ses paiements ne sont pas supprimés. Le thème Shopify « RUNAX Plateforme v1 » du 12 décembre n’est pas publié : il contient des bandeaux « à confirmer » et des données d’exemple.

Cette décision n’est pas encore appliquée. Le DNS n’a pas été modifié. Aucune dépense n’a été faite.

## Ce que `runax.ca` sert aujourd’hui

| Nom            | Réponse observée                         | Ce que cela sert                               |
| -------------- | ---------------------------------------- | ---------------------------------------------- |
| `runax.ca`     | A `198.18.128.13`, HTTP 200              | Boutique Shopify (`powered-by: Shopify`)       |
| `www.runax.ca` | A `198.18.128.14`, redirection vers `/`  | Même boutique Shopify                          |
| Titre          | `BENEX ATHLETIC · Coaching, formations…` | Site Shopify actuel, pas l’application Next.js |

Shopify Admin, lecture seule : boutique « Ma boutique », domaine principal `runax.ca`, domaine technique `ukgst1-rr.myshopify.com`, devise CAD.  
Produit [BENEX ATHLETIC — Coaching humain personnalisé](https://admin.shopify.com/store/ukgst1-rr/products/9845680832601) : statut `DRAFT`, handle `benex-coaching-humain-personnalise`, variante « Mensuelle » à `35.00`, `onlineStoreUrl` vide, aucun plan de vente (`sellingPlanGroups` vide). Le produit n’a pas été activé.

L’adresse `https://benex-athletic-production.up.railway.app/fr` répond encore l’ancien aperçu Astro du 18 décembre 2026. `gh-pages` (`8b8e227`) n’a pas été écrasé.

## Shopify et cette plateforme

Shopify peut encaisser un paiement. Shopify ne peut pas exécuter ce serveur Next.js (`npm start`, sessions, journal, PostgreSQL). Tant que le DNS de `runax.ca` pointe vers Shopify, le visiteur voit la boutique actuelle.

Le montage possible, une fois autorisé :

1. Héberger la plateforme Next.js sur un processus Node.
2. Faire servir `runax.ca` par cet hébergeur, sans supprimer la boutique.
3. Garder Shopify pour le checkout du coaching, sur le domaine technique de la boutique.
4. Ne pas publier l’ancien thème du 12 décembre.

Le code prépare ce checkout dans `lib/domain/checkout-shopify.ts`. Il reste fermé tant que `SHOPIFY_CHECKOUT_ENABLED` et `SHOPIFY_PRODUIT_PUBLIE` ne sont pas vrais. Le produit étant en brouillon, le checkout n’est pas ouvert. Aucun webhook Shopify n’est branché : un paiement réussi dans Shopify ne mettrait pas encore à jour l’abonnement dans la plateforme. Ce n’est pas une intégration terminée.

Le produit n’a pas de plan de vente. Même publié, un panier à 35 $ serait un achat, pas un abonnement mensuel récurrent, tant qu’un plan de vente n’est pas créé dans Shopify.

## Ce qui manque encore

1. Un hébergeur Node pour cette application.
2. La conservation des comptes et du journal (`RUNAX_DATA_DIR` ou PostgreSQL).
3. Le retrait du domaine `runax.ca` hors de la vitrine Shopify, puis le DNS vers l’hébergeur Node — geste réservé à la personne autorisée.
4. La publication du produit, seulement après décision. Ce dépôt ne l’active pas.
5. Un plan de vente Shopify si le 35 $ doit être mensuel.
6. Un webhook Shopify vérifié avant d’ouvrir le coaching après paiement.
7. `NEXT_PUBLIC_INDEXABLE=false` tant que l’ouverture n’est pas validée.

## Migration progressive, non exécutée

1. Sauvegarde vérifiée de la base et des fichiers, selon `docs/sauvegardes.md`, avant tout changement.
2. Héberger la plateforme Node sans toucher au DNS.
3. Vérifier connexion, journal, export et suppression sur l’adresse d’hébergement.
4. Seulement après décision écrite : faire pointer `runax.ca` vers l’hébergeur, en gardant Shopify pour le paiement.
5. Retour arrière : rétablir les enregistrements DNS précédents et la sauvegarde. La boutique n’est pas supprimée.

Rien de cette liste n’a été exécuté.

## Blocage actuel

Ouvrir `https://runax.ca` montre encore la boutique Shopify. La plateforme Next.js n’y est pas servie. Le checkout du plan à 35 $ n’est pas ouvert. Le DNS n’a pas été changé.
