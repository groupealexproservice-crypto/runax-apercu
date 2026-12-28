# Retour arrière : la boutique Shopify

_Jamais essayé : la boutique n'a pas été touchée. Seul le titulaire du compte Shopify fait ces gestes, avec l'accord écrit du dirigeant._

**Aucune commande n'a jamais été passée dans cette boutique.** Il n'existe donc aucun lien de suivi envoyé à un client, et aucun achat à préserver pendant le retour.

## Ce que la bascule y change

Une seule chose : le domaine principal, qui passe de `runax.ca` à l'adresse technique (geste 5 de `docs/operations/bascule-runax-ca.md`). La boutique reste ouverte.

## Gestes, dans cet ordre

1. **Le DNS d'abord** : `docs/operations/retour-dns.md`, jusqu'à ce que deux résolveurs publics donnent les anciennes valeurs.
2. Dans Shopify, « Domaines » : remettre `runax.ca` en domaine principal.
3. Ouvrir `https://runax.ca`, `https://www.runax.ca` et l'adresse technique : accueil, panier, page d'une formation, certificat valide.

Dans l'ordre inverse, l'adresse technique renverrait les visiteurs vers `runax.ca`, donc vers la plateforme : la boutique ne serait plus joignable nulle part.

## Durées

Non mesurées. Le geste 2 est un réglage. Le certificat de Shopify peut devoir être émis de nouveau : tant qu'il manque, les navigateurs qui ont vu la plateforme refusent d'ouvrir la boutique (`docs/operations/retour-dns.md`).

## À ne jamais faire

- Retirer `runax.ca` ou `www` de la liste des domaines de la boutique.
- Fermer la boutique, ou supprimer un produit, une page ou un client.
- Publier le produit de coaching en brouillon, ou ouvrir un paiement.

## Les anciens liens

Tant que la plateforme sert `runax.ca`, 57 adresses de la boutique y sont connues (`lib/domain/adresses-boutique.ts`) : 32 mènent à la page équivalente, 25 répondent « page introuvable ». Après le retour, la boutique les sert de nouveau.

Quatre mènent à la page Contact : **régler `CONTACT_EMAIL` avant l'ouverture**, sinon elle annonce une adresse à venir.
