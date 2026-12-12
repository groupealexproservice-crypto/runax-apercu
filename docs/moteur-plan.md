# Moteur de plan RUNAX

Le moteur est un ensemble de fonctions pures dans `plateforme/src/domain/plan/`. Il ne dépend ni du navigateur ni de l'horloge : la date du jour lui est toujours passée. Il est testé dans `plateforme/tests/unit/plan.test.ts`, dont un test qui parcourt plus de 300 combinaisons d'objectifs, de niveaux, de jours et de nombres de séances.

Tout plan généré est un **exemple à valider par un entraîneur**. Les durées, les répétitions et les seuils ci-dessous sont des choix prudents à relire par l'auteur des plans (voir `a-confirmer.md`, points 5 et 20).

## Entrées (questionnaire)

Discipline (piste, route, trail), objectif, niveau (débuter, progresser, performer), temps récent facultatif, nombre de séances par semaine (2 à 6), jours disponibles, jour de la sortie longue, reprise après une pause, absence de piste, lundi de départ. Aucune donnée de santé n'est demandée.

## Durée et phases

| Objectif | Débuter | Progresser | Performer |
|---|---|---|---|
| 1500 m | 8 sem. | 8 | 10 |
| 3000 m steeple | 10 | 10 | 12 |
| 5000 m | 8 | 10 | 10 |
| 5 km | 8 | 8 | 8 |
| 10 km | 10 | 10 | 10 |
| Semi-marathon | 12 | 12 | 12 |
| Marathon | 16 | 16 | 16 |
| Trail court | 12 | 12 | 12 |
| Trail long | 16 | 16 | 16 |

- Une semaine d'affûtage à la fin (deux à partir de 14 semaines), puis environ 35 % de fondation, 35 % de développement et le reste en travail spécifique.
- **Semaine allégée** toutes les quatre semaines (hors affûtage) : volume facile × 0,7 et moins de répétitions.
- Affûtage : volume facile × 0,6, une seule séance de rythme.

## Séances de la semaine

| Séances | Rôles |
|---|---|
| 2 | sortie longue, séance clé |
| 3 | + footing |
| 4 | + deuxième séance de qualité (performer) ou footing |
| 5 et 6 | + footings ; deuxième séance de qualité aussi pour « progresser » |

« Débuter » n'a jamais plus d'une séance de qualité par semaine. **Reprise** : aucune intensité pendant les deux premières semaines.

## Placement

1. La sortie longue va sur le jour choisi.
2. La séance clé va sur le jour disponible le plus éloigné de la sortie longue, jamais la veille ni le lendemain quand un autre jour le permet. Sinon, elle porte la mention « gardez-la modérée ».
3. La deuxième séance de qualité, puis les footings, vont sur les jours qui maximisent l'écart avec les séances déjà placées.

## Progression

- Footing : +2 min par semaine de progression, avec un plafond par niveau.
- Sortie longue : +8 % par semaine de progression au plus, plafonnée par objectif et par niveau.
- Répétitions : +1 par semaine de progression dans la phase, plafonnées par séance.
- **Garde-fou** : la charge d'une semaine (somme des durées) ne dépasse jamais de plus de 10 % la plus forte semaine précédente. Si c'est le cas, les séances faciles sont raccourcies et la séance l'explique.

## Contenu des séances de qualité

| Phase | Séance clé | Deuxième séance |
|---|---|---|
| Fondation | Fartlek (trail : côtes) | Côtes courtes (trail : fartlek) |
| Développement | Intervalles (trail : côtes longues) | Seuil |
| Spécifique | Allure objectif (trail : côtes longues spécifiques) | Seuil long (piste : vitesse courte) |
| Affûtage | Rappel d'allure | aucune |

Chaque séance de qualité est une définition du minuteur (échauffement, répétitions, effort, récupération, retour au calme) et s'y lance en un geste depuis le calendrier. Si un temps récent est connu, des repères d'allure sont calculés par la formule de Riegel et présentés comme une estimation. Jamais en trail.

## Adaptation

Le recalcul repart toujours de l'historique complet : l'appeler deux fois donne le même plan. Les semaines passées, la semaine en cours et toute semaine déjà entamée ne changent pas.

- **Séance faite** : rien ne change.
- **Séance clé ou sortie longue manquée** : on ne la rattrape pas. La progression des semaines suivantes reprend au même niveau (retard d'une semaine, deux au plus).
- **La moitié des séances de la semaine manquées** : la semaine suivante est allégée.
- **Séance reportée** : seulement sur un jour libre de la même semaine, à partir d'aujourd'hui. Si elle tombe à côté d'une autre séance exigeante, elle porte la mention « gardez-la modérée ».
- **Changement de jours ou de nombre de séances** : les semaines à venir sont recalculées.
- **Changement d'objectif, de discipline ou de niveau** : un nouveau plan commence le lundi suivant ; les séances passées restent dans l'historique.

Chaque séance porte ses raisons (« Pourquoi cette séance ? ») : phase, rôle, placement, semaine allégée, ajustement.

## Export

`planVersIcs` produit un fichier iCalendar (RFC 5545) : un événement « toute la journée » par séance, texte échappé, lignes pliées à 75 octets, fins de ligne CRLF. Aucun connecteur tiers.

## Stockage

Le plan reste sur l'appareil de la personne (`localStorage`, clé `runax.plan`). Rien n'est envoyé. Le bouton « Supprimer mon plan » l'efface. Le stockage côté serveur viendra avec les comptes (lot 5).
