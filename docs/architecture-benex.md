# Architecture BENEX ATHLETIC

Décision du 18 décembre 2026, confirmée le 22 décembre pour le nom et le prix. Elle remplace, pour le nom public et la carte du produit, la décision du 13 décembre qui gardait le nom RUNAX.

## Produit

BENEX ATHLETIC est un seul produit : un compte, une base, huit espaces.

| Espace       | Page                   | Entrée déjà construite                                 |
| ------------ | ---------------------- | ------------------------------------------------------ |
| Athlète      | `/espaces/athlete`     | `/mon-espace`                                          |
| Entraîneurs  | `/espaces/pro`         | `/mon-espace/coach`                                    |
| Pilotage     | `/espaces/admin`       | `/administration`                                      |
| Aide au plan | `/espaces/ai`          | `/entrainement/plans`                                  |
| Académie     | `/espaces/academy`     | `/apprendre`                                           |
| Communauté   | `/espaces/communaute`  | `/communaute`                                          |
| Stages       | `/espaces/camps`       | moteur de places et de liste d’attente, catalogue vide |
| Charge       | `/espaces/performance` | sommes du journal                                      |

Le nom public est `lib/ecosysteme/marque.ts`. Les variables d’environnement gardent le préfixe `RUNAX_` : ce sont des identifiants techniques, pas le nom affiché.

La cible à dix espaces (Science, Health, Nutrition, Market, Events, Enterprise, autour d’un cœur) ne remplace pas ces huit espaces. L’inventaire et les écarts sont dans `docs/feature-inventory.md`. `/mon-espace/performance` lit `lireLab()` et `lireMoteursLab()`, et permet de saisir le profil du laboratoire, une mesure, une séance prévue, une course visée, un test non validé et le partage des séances avec le coach. Une course visée avec un objectif affiche les passages estimés à allure constante. Le coach d’un suivi actif lit le profil, les mesures, les séances prévues du jour, les courses réalisées du jour et cette course sur la page de suivi. Un autre compte ne lit pas ces données. Une sortie Strava n’est jamais montrée au coach. Une séance prévue pour aujourd’hui apparaît sur `/mon-espace`. Les moteurs nommés et le coach déterministe sont lus par `/mon-espace/intelligence`.

## Offre

Le coaching humain coûte 35 $ CA par mois, avant taxes (TPS et TVQ au Québec, `lib/domain/taxes.ts`). Sans `STRIPE_PAYMENTS_ENABLED=true` et les trois clés `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID_MONTHLY`, aucune carte Stripe n’est demandée et le serveur refuse de démarrer si le drapeau est vrai alors qu’une clé manque. Quand le paiement Stripe est ouvert, Checkout, le webhook idempotent et le portail de facturation sont branchés (`lib/serveur/abonnement.ts`, `app/api/stripe/webhook/route.ts`). Le checkout Shopify du même prix est préparé (`lib/domain/checkout-shopify.ts`) et reste fermé tant que le produit est en brouillon. Aucun webhook Shopify n’ouvre encore l’abonnement. Les autres prix (formations, stages, options) ne sont pas en vente.

## Compte

Le second facteur est facultatif (`lib/domain/second-facteur.ts`). Une application d’authentification (code à 6 chiffres, 30 secondes) et huit codes de secours. Tant qu’il n’est pas confirmé, la connexion reste sur le mot de passe. Une fois actif, le mot de passe juste ouvre un défi de cinq minutes, pas une session. Un code déjà accepté ne sert plus. Dix essais par compte et par quart d’heure, même si l’on ouvre un nouveau défi. L’activation ferme les sessions déjà ouvertes. Un changement de mot de passe retire les défis ouverts, et un défi n’est posé que si le mot de passe n’a pas changé entre-temps. Le secret et les codes ne sortent pas dans l’export du compte. Dès qu’une clé `RUNAX_CLE_SECOND_FACTEUR` est réglée, le secret est chiffré (AES-256-GCM) avant d’être écrit. En production, cette clé est obligatoire.

## Ce qui n’est pas réécrit

Comptes, sessions, journal, communauté, modération, conformité, courriels, PostgreSQL et les tests qui les couvrent restent en place. L’application Node précédente (GPS, carte) est archivée sur `archive-avant-refonte-application`. Elle n’est pas le socle de cette version.

## Langues

Français sans préfixe, anglais sous `/en` lorsque `RUNAX_LANGUES=fr,en`. Le réglage vide laisse le français seul, le temps de la relecture des textes anglais. Le lancement prévu sert les deux.

## Hors de ce dépôt

Paiement réel, envoi de courriels, base hébergée, montres, publication App Store et Google Play : ils attendent un compte, une clé ou une validation. Rien de cela n’est simulé comme s’il fonctionnait.
