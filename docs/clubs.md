# Clubs

Un club réunit des membres autour de sorties à heure dite. Il est tenu par ses membres ; l'équipe du site ne fait que le modérer. Cette page dit qui voit quoi, qui peut quoi, et ce que le site garde.

Pages : `/clubs` (liste), `/clubs/<adresse>` (page), `/clubs/<adresse>/gestion`, `/clubs/invitation/<jeton>`, `/communaute/evenements/<id>` (une sortie) et `/mon-espace/notifications`. Les anciennes adresses `/communaute/clubs` y redirigent.

## Qui voit quoi

| Accès du club                  | La page existe pour             | Sans être membre, on lit                                                        |
| ------------------------------ | ------------------------------- | ------------------------------------------------------------------------------- |
| `public`                       | tout le monde, même sans compte | nom, présentation, titre et jour des prochaines sorties, nombre de membres (5+) |
| `membres` (réglage par défaut) | les personnes connectées        | la même chose                                                                   |
| `prive`                        | ses membres, et qui a un lien   | par le lien d'invitation : nom et présentation                                  |

- **Le lieu, l'heure et les noms restent aux membres**, dans tous les cas. Un lieu de rendez-vous avec une heure dit où trouver quelqu'un.
- Un club fermé à une personne répond comme un club qui n'existe pas. Une personne sans compte est invitée à se connecter.
- Un blocage entre deux personnes cache à chacune les publications et le nom de l'autre dans leurs clubs communs.
- La liste des clubs publics est proposée aux moteurs de recherche. La page d'un club, texte de membres, ne l'est pas.

## Rôles

| Rôle (à l'écran)       | Peut                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Responsable (créateur) | tout, et supprimer le club                                                                                      |
| Administration         | régler le club, donner les rôles en dessous du sien, retirer une personne, lever un retrait, gérer toute sortie |
| Animation              | publier, proposer des sorties et gérer les siennes, inviter, retirer une publication d'un simple membre         |
| Membre                 | répondre aux sorties, lire, et publier si le club le permet                                                     |

- **Personne n'agit sur un rôle égal ou supérieur au sien**, ni ne donne un rôle égal au sien.
- Une personne retirée en est prévenue. Elle ne revient pas, même avec un lien, tant que le retrait n'est pas levé.
- Quand la personne responsable part, le club passe au membre du plus haut rôle, puis au plus ancien. Sans autre membre, il est supprimé. La page le dit avant le départ.

## Invitations

Un lien, valable 1, 7 ou 30 jours, pour 1 à 100 personnes, 20 liens en cours au plus. Le lien ne s'affiche qu'une fois : le serveur n'en garde qu'une empreinte. L'ouvrir montre le club et n'inscrit personne ; il faut accepter, avec une adresse confirmée. La demande de connexion ramène à l'invitation. Un lien part avec le rôle ou le départ de la personne qui l'a créé. Sa page n'est ni gardée en cache, ni indexée, et n'envoie son adresse à aucun autre site.

## Sorties

Une sortie de club est un événement réservé à ses membres, avec une heure dans le fuseau du club, dans l'année qui vient. Chacun répond oui, peut-être ou non. **La présence réelle n'est jamais relevée.** Un changement de lieu, de jour ou d'heure prévient les personnes qui ont dit oui ou peut-être ; une sortie attendue s'annule avant de se supprimer. Un rappel part une fois, dans les vingt-quatre heures d'avant.

## Notifications

Elles arrivent dans Mon espace, avec celles des challenges (`docs/challenges.md`). La personne choisit lesquelles (nouvelles sorties, changements, rappels, publications) et peut couper un club ; une sortie où elle a répondu reste suivie. Une notification ne garde aucun texte : la page le compose, et la tait si le club ou la sortie se sont fermés à elle.

Un courriel ne les double que sur demande, pour un changement, une annulation ou un rappel, un par heure au plus, clubs et challenges confondus. Il ne nomme rien. S'il attend encore quand la personne décoche la case, lit la notification ou quitte le club, il ne part pas. Aucune notification sur le téléphone n'existe.

## Régularité, pas de classement

Le club montre combien de semaines, sur les quatre dernières, chaque membre a partagé une course. À égalité, l'ordre est alphabétique. Aucun kilométrage : une course par semaine suffit, et un jour de repos ne coûte rien. Les sorties importées de Strava ne comptent pas.

## Ce qui est gardé

| Donnée                      | Durée                                                      |
| --------------------------- | ---------------------------------------------------------- |
| Notification                | 90 jours                                                   |
| Réponse à une sortie        | 90 jours après la sortie                                   |
| Invitation                  | jusqu'à son échéance, 30 jours au plus                     |
| Publication, rôle, adhésion | jusqu'au départ du club ou à la suppression du compte      |
| Sortie                      | reste au club, sans lien avec la personne qui l'a proposée |

Par personne et par heure : 10 créations (club, challenge, événement ou sortie de club), 60 adhésions ou inscriptions, 10 publications et 120 autres gestes. 500 membres par club.

## Modération

Un club, une sortie et une publication se signalent. L'équipe masque avec une règle et une explication ; l'auteur la lit et la conteste, comme pour une sortie du journal (`lib/serveur/moderation.ts`). Une publication ne se signale que par les membres du club, qui sont seuls à la lire.

## Pour le code

- Règles pures : `lib/domain/clubs.ts`, `lib/domain/avis.ts`. Serveur : `lib/serveur/clubs.ts`, `lib/serveur/sorties-club.ts`, `lib/serveur/avis.ts`. Gestes : `lib/actions/clubs.ts`, `lib/actions/sorties-club.ts`, `lib/actions/avis.ts`. Textes : `lib/i18n/textes/clubs.ts`, `lib/i18n/textes/avis.ts`. À l'écran, un avis s'appelle « Notification » et une publication « Nouvelle ».
- Données : migration `0023` ; un fichier JSON d'avant se complète à la lecture, comme la base.
- Lecture par une API : les sorties à venir d'un club public (`docs/api.md`).
- Tests : `tests/partages/clubs-serveur.ts` sur les deux stockages, `tests/unit/clubs.test.ts`, `tests/unit/pages-clubs.test.ts`, `tests/e2e/clubs.spec.ts`.

## Ce qui n'existe pas

Discussion ou messages entre membres, photos, relevé des présences, fichier de calendrier, notification sur le téléphone, club réservé aux adultes (le site ne garde pas la date de naissance : `docs/a-confirmer.md`).
