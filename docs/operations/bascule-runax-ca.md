# Bascule de runax.ca : plan réversible

**Rien n'est exécuté et rien n'est autorisé par ce document.** Chaque geste marqué « accord » demande l'accord écrit du dirigeant.
Valeurs DNS relevées et inconnues : `docs/mise-en-ligne-runax-ca.md`. Hébergement, prix, courriels et certificat :
`docs/operations/infrastructure-runax-ca.md`.

## Destination

`https://runax.ca` sert la plateforme ; `www.runax.ca` y renvoie. La boutique reste ouverte à son adresse technique
`ukgst1-rr.myshopify.com`. L'ancien aperçu Railway n'est jamais une destination.

## Feux verts, tous exigés

| Condition                                                      | État au 27 décembre 2026 |
| -------------------------------------------------------------- | ------------------------ |
| SEC-P0-B validé par le dirigeant                               | Non                      |
| CI entièrement verte sur le commit exact à servir              | À établir sur ce commit  |
| Fusion dans `main` autorisée                                   | Non                      |
| Hébergeur choisi, coût accepté par écrit                       | Non                      |
| Parcours complet vérifié à l'adresse provisoire de l'hébergeur | Non                      |
| Sauvegarde créée et relue chez cet hébergeur                   | Non                      |
| Export complet de la zone DNS, daté                            | Non                      |
| Copie de la boutique vérifiée                                  | Non                      |
| Personne présente, avec accès à Hostinger et à Shopify         | À nommer                 |

Un seul « Non » : la bascule n'a pas lieu.

## Gestes, dans l'ordre

| Nº  | Geste                                                                                      | Qui                   | Vérifier avant de continuer                                                            | Défaire                                          |
| --- | ------------------------------------------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1   | Exporter la zone DNS et copier la boutique                                                 | Titulaire des comptes | Fichiers ouverts et relus                                                              | Sans objet                                       |
| 2   | Baisser à 300 s le TTL de `runax.ca` (A) et de `www` (CNAME) — **accord**                  | Titulaire             | Le nouveau TTL est visible chez deux résolveurs publics                                | Remettre 14 400 s                                |
| 3   | Attendre 4 heures, l'ancien TTL                                                            | —                     | Plus aucun résolveur testé ne donne l'ancien TTL                                       | Sans objet                                       |
| 4   | Déclarer `runax.ca` et `www` chez l'hébergeur — **accord**                                 | Titulaire             | L'hébergeur donne les valeurs à poser ; certificat obtenu à l'avance si c'est possible | Retirer les domaines                             |
| 5   | Boutique : adresse technique comme domaine principal, sans fermer la boutique — **accord** | Titulaire             | Accueil, panier et page de paiement s'ouvrent à l'adresse technique                    | Remettre `runax.ca` en principal                 |
| 6   | Changer A et `www`, **rien d'autre dans la zone** — **accord**                             | Titulaire             | MX, SPF, DKIM et DMARC identiques à l'export                                           | Remettre `23.227.38.65` et `shops.myshopify.com` |
| 7   | Contrôler le site                                                                          | Équipe                | Liste ci-dessous, entière                                                              | Geste 6 à l'envers                               |
| 8   | Après 48 h sans incident, remonter les TTL                                                 | Titulaire             | Valeurs visibles                                                                       | Rebaisser à 300 s                                |

## Contrôle après la bascule

- `https://runax.ca` et `https://www.runax.ca` : certificat valide, la plateforme répond, `www` renvoie à la racine.
- Connexion, journal, export et suppression, avec un compte fictif.
- Un courriel reçu à une adresse du domaine et un courriel envoyé depuis cette adresse.
- La boutique, son panier et les pages de commandes passées s'ouvrent à l'adresse technique.
- Les anciennes adresses de la boutique mènent à leur page : `node scripts/verifier-mise-en-ligne.mjs` les relit une à une.
- `NEXT_PUBLIC_INDEXABLE=false` tant que l'ouverture au public n'est pas décidée.

## Arrêter et revenir en arrière

Une fiche par élément, à suivre séparément : `retour-application.md`, `retour-dns.md`, `retour-boutique.md`, `retour-base.md`.
**À la première mise en ligne, seul le DNS revient en arrière.** Dès qu'une migration est passée, l'ancienne version de
l'application ne repart plus : un défaut se corrige par une nouvelle version.

Revenir sans attendre si : le certificat n'est pas valide 30 minutes après le geste 6 ; la connexion échoue ; un courriel n'arrive
pas ; une page montre les données d'une autre personne ; la boutique ne peut plus encaisser.

Durée estimée : quelques minutes pour remettre les deux valeurs, puis **au moins 5 minutes** (TTL de 300 s) avant que la
plupart des visiteurs les voient. Certains réseaux gardent une valeur plus longtemps, et Shopify peut devoir émettre à nouveau son
certificat : délai non mesuré. Les navigateurs qui ont vu la plateforme exigent HTTPS pour `runax.ca` et ses sous-domaines pendant deux
ans (`next.config.ts`) : la boutique rétablie doit donc, elle aussi, répondre en HTTPS.

Ce retour ne touche pas à la base. Une copie restaurée reste fermée tant que SEC-P0-B n'est pas validé (`docs/sauvegardes.md`).

## Ce qui n'est jamais supprimé

La boutique, ses produits, ses clients, ses commandes et ses paiements ; les courriels et leurs enregistrements DNS ; la base et
les sauvegardes ; la branche `gh-pages`.
