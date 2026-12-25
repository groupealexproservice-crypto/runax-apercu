# Récap de course

Un mois ou une année de course, en quelques pages, puis une image verticale à garder ou à partager. Le nom « récap » évite la confusion avec le bilan de récupération, une donnée de santé.

Pages : `/mon-espace/recap` (les mois et les années qui ont une course), `/mon-espace/recap/<période>` (« 2026-12 » ou « 2026 »), et une carte sur le tableau de bord : le mois passé pendant la première semaine d'un mois, l'année passée pendant la première quinzaine de janvier, sinon le mois en cours.

## Ce qu'il montre

| Page                         | Contenu                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| En tout                      | kilomètres, sorties, temps de course, dénivelé des sorties qui l'ont mesuré, plus longue sortie, et à part les autres activités       |
| Vos jours                    | sept couloirs, un par jour de la semaine ; les jours de course en couleur ; les semaines qui ont au moins une course                  |
| Semaine par semaine          | les kilomètres de chaque semaine du mois, coupée à ses bords, ou de chaque mois de l'année                                            |
| Vos repères                  | régularité, jours sans course gardés, premières distances, meilleurs temps, semaines validées dans un challenge ; absente sans repère |
| À côté de la période d'avant | les mêmes jours, côte à côte, sans flèche ni couleur                                                                                  |
| Votre image                  | l'aperçu, ses cases, et les boutons pour la garder ou l'ouvrir dans une application                                                   |

## Règles de calcul

Tout est dans `lib/domain/recap.ts`, à partir du journal, relu à chaque ouverture. Rien n'est gardé : corriger ou supprimer une sortie change le récap aussitôt.

- **Kilomètres** : les courses à pied, chacune une fois, même venue de deux sources (`lib/domain/comptage.ts`). La marche et le vélo sont comptés à part.
- **Allure moyenne** : absente. Elle mélangerait des séances sans rapport.
- **Semaine** : du lundi au dimanche. Elle appartient au mois où tombe son jeudi, comme dans la norme ISO 8601. La semaine en cours, et celle où le journal commence, ne comptent que si une course y est.
- **Avant le journal** : rien n'est mesuré. Une barre finie avant son premier jour écrit « Avant votre journal », jamais « 0 km », et la page comme l'image disent depuis quel jour elles comptent.
- **Première distance** : 5 km, 10 km, semi-marathon ou marathon, atteints pour la première fois au journal, après au moins cinq sorties plus courtes. Avec moins de sorties, rien ne dit que c'est une première.
- **Meilleur temps** : il doit battre un temps d'avant la période, sur une sortie qui ne dépasse pas la distance de plus de 2 % (`lib/domain/records.ts`). Un premier temps n'est pas un record.
- **Jour sans course** : ce repère demande une semaine finie d'au moins quatre jours de course, et aucune semaine de sept.
- **Comparaison** : une période en cours se compare aux mêmes jours de la précédente. Si le journal commence plus de six jours après le début de la période d'avant, la page dit pourquoi elle attend ; de un à six jours après, elle compare et dit d'où elle part.

## L'image

Elle mesure 1080 × 1920 pixels et se dessine dans le navigateur (`components/recap/dessin.ts`). Le serveur ne la reçoit jamais.

- **Au départ**, elle montre la période, les kilomètres, le nombre de sorties et les barres. Le pseudo, le temps et les repères attendent une case cochée. Un lieu n'est jamais proposé.
- **L'aperçu** est l'image elle-même. Son texte de remplacement dit tout ce qu'elle montre, et rien de plus.
- **Strava** : une sortie reçue de Strava reste dans le récap de la personne, jamais sur l'image. La même course, venue d'une montre ou écrite à la main, y compte à sa place.

## Pour le code

| Fichier                             | Rôle                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `lib/domain/recap.ts`               | périodes, totaux, régularité, repères, comparaison                 |
| `lib/serveur/recap.ts`              | lecture du journal et des semaines validées                        |
| `components/recap/PagesDuRecap.tsx` | les pages                                                          |
| `components/recap/contenu-image.ts` | ce que l'image montre, et le texte qui la décrit                   |
| `components/recap/dessin.ts`        | mise en page et dessin                                             |
| `app/api/recaps/[periode]/route.ts` | le même récap, en JSON, pour la personne connectée (`docs/api.md`) |

Tests : `tests/unit/recap.test.ts`, `tests/unit/image-recap.test.ts`, `tests/unit/pages-recap.test.ts`, `tests/unit/api-recaps.test.ts`, `tests/partages/recap-serveur.ts` (deux stockages) et `tests/e2e/recap.spec.ts` (navigateur).

## Ce qui n'existe pas

- Aucun message n'annonce un récap. Le tableau de bord le propose.
- Le nombre d'images gardées ou partagées n'est pas mesuré : le site ne le sait pas.
