# Référencement

Le référencement est posé dans le code et vérifié à chaque intégration continue. Rien n'est indexé tant que `PUBLIC_INDEXABLE` n'est pas à `true` : l'aperçu reste en `noindex` avec un `robots.txt` fermé.

## Ce que chaque page porte

- `lang` sur `<html>` (`fr-CA`), un titre et une description uniques.
- Une adresse canonique absolue, construite depuis `SITE_URL`.
- `hreflang` et `x-default` seulement pour les pages réellement traduites (table `traduites` de `src/i18n/routes.ts`). L'anglais n'existe qu'en structure : aucune page anglaise n'est annoncée.
- Images de partage Open Graph et Twitter (1200 × 630) : une par page et une par cours, dans `public/og/`. Les leçons reprennent l'image de leur cours.

## Données structurées (JSON-LD)

Construites par les fonctions de `src/lib/seo.ts`, testées dans `tests/unit/seo.test.ts`.

| Type                      | Où                                        | Remarque                                                                                                                                    |
| ------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `Organization`, `WebSite` | Accueil                                   | Nom, signature, logo, Montréal. Aucun rôle de direction, aucun réseau social non fourni (point 29).                                         |
| `Person`                  | Athlète et coach                          | Faits confirmés de `src/contenu/athlete.ts` seulement.                                                                                      |
| `Course`                  | Chaque cours                              | Niveau, discipline, thème, durée totale, fournisseur RUNAX.                                                                                 |
| `ItemList`                | Vidéothèque                               | Liste ordonnée des cours.                                                                                                                   |
| `VideoObject`             | Leçon                                     | Seulement quand la vidéo est une vraie leçon RUNAX (`statut: disponible`). Jamais pour une vidéo à produire ou la démonstration du lecteur. |
| `FAQPage`                 | FAQ                                       | Questions et réponses de la page.                                                                                                           |
| `Offer`                   | Abonnement                                | 35 $ CA hors taxes par mois ; disponibilité en précommande tant que le paiement est désactivé.                                              |
| `BreadcrumbList`          | Pages de deuxième niveau, cours et leçons | Déduit de la table des routes, ou fourni par la page.                                                                                       |
| `Event`                   | Course gratuite                           | Pas encore : attend une date confirmée (point 30).                                                                                          |

## Sitemap et robots

- `@astrojs/sitemap` produit `sitemap-index.xml`. Seules les pages françaises y figurent ; chaque page traduite y recevra ses équivalents de langue grâce à `equivalentsSitemap`.
- `robots.txt` est généré par `src/pages/robots.txt.ts` : tout fermé en aperçu ; ouvert (sauf `/design`) et pointant vers le sitemap en production.

## Vérifications

- `npm run verif:seo` (après le build) : langue, titres et descriptions uniques, canoniques, images de partage présentes, JSON-LD lisible et de type prévu, fil d'Ariane vers des pages existantes, `hreflang` réciproque, sitemap limité aux canoniques.
- Lighthouse CI mesure treize pages, dont les sept pages clés du brief (accueil, méthode, programmes, outils, vidéothèque, abonnement, athlète et coach), sur un build de production indexable. Les quatre axes sont bloquants à 95.
- Images de partage : `npm run images:og` les régénère (ffmpeg avec librsvg et ImageMagick). À relancer après un changement de titre de page ou de cours.
