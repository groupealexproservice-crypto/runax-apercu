# Déploiement

## État

**Aucun déploiement n'a été fait.** Le domaine `runax.ca`, le DNS et la boutique Shopify actuelle n'ont pas été modifiés.
Aucun forfait payant n'a été souscrit et aucun service n'a été activé.

## Prérequis avant une mise en ligne

1. Renseigner les variables de `.env.example` côté hébergeur (noms seulement dans le dépôt ; les valeurs vont dans le tableau
   de bord de l'hébergeur).
2. `NEXT_PUBLIC_SITE_URL` doit pointer vers l'adresse réelle, en `https`.
3. `NEXT_PUBLIC_INDEXABLE` reste à `false` jusqu'à validation des points de `docs/a-confirmer.md`.
4. Faire valider par un juriste la politique de confidentialité et les conditions (mention « modèle » à retirer).
5. Faire valider les contenus de santé par un kinésithérapeute (mentions sur les pages concernées).
6. Relancer `npm run qualite` puis `npm run e2e` sur la version construite.

## Options d'hébergement

- **Aperçu (recommandé pour commencer)** : une plateforme de prévisualisation Next.js (niveau gratuit) qui
  n'écrase aucun site existant. Une URL de test permet de valider sans toucher au domaine.
- **Hostinger (Node.js)** : possible, mais chaque déploiement **écrase le contenu du site ciblé**. Ne déployer qu'après
  confirmation explicite du domaine et sur un site dédié, jamais sur `runax.ca` sans validation.

## Ne jamais faire sans validation

- Pointer le DNS de `runax.ca` vers le nouveau site.
- Remplacer la boutique Shopify ou modifier ses prix ou paiements.
- Activer Stripe (`STRIPE_PAYMENTS_ENABLED=true`) : le paiement reste désactivé tant que l'intégration n'est pas faite et testée.

## Archive

La version précédente est sur la branche `archive-avant-refonte-application` (commit `36ebab7`). Une étiquette locale
du même nom existe ; son envoi vers le dépôt distant a échoué et doit être refait si besoin.
