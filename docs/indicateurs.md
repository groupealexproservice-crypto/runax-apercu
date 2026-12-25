# Indicateurs de l'équipe

Page `/administration/indicateurs`, réservée à l'équipe. Elle répond à trois questions : les nouveaux comptes courent-ils, reviennent-ils, et que donnent les partenaires.

## Ce que chaque nombre compte

| Indicateur                      | Ce qu'il compte                                                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visiteurs qui s'inscrivent      | Non mesuré. Le site n'a aucune mesure d'audience : il ne sait pas combien de personnes le visitent.                                                                                                     |
| Adresses confirmées             | Comptes créés depuis 90 jours dont l'adresse courriel est confirmée. Il en faut une pour rejoindre un challenge ou un club.                                                                             |
| Première course                 | Comptes créés depuis 90 jours qui ont une course d'au moins 1 km, datée des sept premiers jours, celui de l'inscription compris. Un compte y entre une fois ces sept jours passés.                      |
| Retour                          | Comptes inscrits le même mois, qui ont une activité datée du 7e au 13e jour après leur inscription, puis du 28e au 34e. Un compte y entre une fois ces jours passés.                                    |
| Membres actifs                  | Personnes qui ont au moins une activité datée des 28 derniers jours, sur tous les comptes.                                                                                                              |
| Semaines validées               | Dernière semaine close de chaque challenge : les personnes qui l'ont validée, sur celles qui y étaient inscrites. Un challenge de démonstration n'y figure pas.                                         |
| Sorties arrivées deux fois      | Sorties venues de deux sources et comptées une seule fois, dans les challenges collectifs.                                                                                                              |
| Messages des services connectés | Messages appliqués, sur ceux qui devaient l'être, pendant les 30 jours où ils sont gardés. Un fichier choisi par la personne n'y est pas : son navigateur le lit, et le site ne sait pas s'il a échoué. |
| Codes de partenaires            | Codes lus par une personne inscrite. Leur utilisation est celle que la marque déclare : le site ne voit pas ses ventes.                                                                                 |
| Récaps partagés                 | Non mesuré. L'image d'un récap se fait et se partage depuis l'appareil de la personne : le site n'en sait rien.                                                                                         |
| Coût par membre actif           | Non mesuré. Le site ne connaît pas ses factures d'hébergement et de courriel.                                                                                                                           |

## Règles communes

- **Recalculés à chaque ouverture**, à partir des comptes, du journal et des challenges. Rien n'en est gardé : le site ne montre donc pas leur évolution d'un jour à l'autre.
- **Aucune proportion sous cinq comptes.** « 1 sur 1 » dirait à l'équipe ce qu'une personne a fait dans son journal privé.
- **Un pourcentage à partir de vingt.** En dessous, une seule personne le ferait bondir ; la page donne alors les deux nombres.
- **Une personne n'entre dans une part qu'une fois sa période passée.** La compter absente avant la fin serait la juger trop tôt. C'est pourquoi les mois récents écrivent « Pas encore ».
- **Un compte supprimé sort de tous les nombres**, des deux côtés de la part. Les départs font donc monter le retour : le lire avec le nombre de comptes.
- **Les comptes de l'équipe sont dedans.** Ils pèsent au début, puis ne se voient plus.
- **Les exemples n'y sont pas** : ni un challenge de démonstration, ni une marque d'exemple.
- **Aucune activité de Strava** n'y compterait : sa politique interdit toute statistique, même anonyme (`docs/connecteurs.md`).

## Mesurer ce qui ne l'est pas

Rien de ceci n'est commencé. Chaque point demande l'accord d'Alexandre.

- **Visiteurs** : un outil de mesure d'audience, un accord demandé aux visiteurs s'il en faut un, et la politique de confidentialité réécrite : elle dit aujourd'hui qu'il n'y en a aucun.
- **Récaps partagés** : un signal envoyé par l'appareil au moment du partage, avec l'accord de la personne. L'image, elle, resterait chez elle.
- **Coût par membre actif** : écrire chaque mois le total des factures. Le calcul est une division.

## Pour le code

| Fichier                                   | Rôle                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| `lib/domain/indicateurs.ts`               | définitions, parts, retour par mois d'inscription, ce qui s'affiche           |
| `lib/serveur/indicateurs.ts`              | lecture, réservée à l'équipe                                                  |
| `lib/serveur/depots/types.ts`             | `joursActifs` et `inscritsDepuis` : ni titre, ni notes, ni pseudo, ni adresse |
| `app/administration/indicateurs/page.tsx` | la page                                                                       |

Tests : `tests/unit/indicateurs.test.ts`, `tests/unit/pages-indicateurs.test.ts`, `tests/partages/indicateurs-serveur.ts` (deux stockages) et `tests/e2e/indicateurs.spec.ts` (navigateur).
