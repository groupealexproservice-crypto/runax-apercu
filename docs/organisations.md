# Organisations (Enterprise)

**L'espace n'est pas ouvert.** La page `/organisations` le dit, sans formulaire ni bouton. Les écrans pour créer et gérer une organisation existent depuis le 29 décembre 2026. Ils restent fermés tant que la variable `RUNAX_ORGANISATIONS` n'est pas `true`.

Fermé, rien n'y mène : ni menu, ni plan du site, ni notification. La fiche d'une organisation répond 404 à tous. La page de l'équipe répond 404 à une personne connectée, équipe comprise ; un visiteur doit d'abord se connecter, comme sur chaque page de l'équipe (`tests/e2e/organisations.spec.ts`).

## Écrans

| Adresse                         | Pour qui              | Ce qu'on y fait                                                                                                          |
| ------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `/organisations`                | Tout le monde         | Lire ce qu'une organisation voit d'une personne, et les rôles. Connecté : accepter, refuser, ouvrir ou quitter la sienne |
| `/organisations/<identifiant>`  | Ses membres           | Lire qui l'administre et partir. Gestion et administration : les gestes du tableau « Rôles »                             |
| `/administration/organisations` | L'équipe, en français | Créer, désigner qui administre, fermer, rouvrir                                                                          |
| `/mon-espace/notifications`     | Une personne invitée  | Un encadré mène à l'invitation, tant qu'elle est en cours                                                                |

Ce que l'organisation voit est écrit à côté de chaque invitation, avant d'accepter. Une invitation n'envoie aucun courriel et ne laisse aucun avis : la personne la trouve dans ses notifications ou sur `/organisations`.

Limites, par compte et par heure : 60 réponses (accepter, refuser, partir), 60 invitations, 120 autres gestes ; 60 gestes de l'équipe (`lib/actions/aides-organisations.ts`).

## Ce qu'une organisation connaît d'une personne

Son pseudo, son rôle et sa date d'arrivée. Rien d'autre : ni journal, ni santé, ni messages, ni suivi. Aucune autre règle d'accès du site ne lit ces tables (`tests/unit/organisations.test.ts`).

Un simple membre ne voit que le nom de l'organisation et les pseudos de ceux qui l'administrent. L'équipe ne lit que des nombres.

## Rôles

| Geste                                                  | Administration                                                          | Gestion | Membre |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ------- | ------ |
| Lire les membres et les invitations                    | oui                                                                     | oui     | non    |
| Inviter un membre, retirer un membre ou son invitation | oui                                                                     | oui     | non    |
| Agir sur un rôle de gestion ou d'administration        | oui                                                                     | non     | non    |
| Changer un rôle, le nom, lire le journal               | oui                                                                     | non     | non    |
| Partir                                                 | oui, sauf la dernière personne qui administre tant que d'autres restent | oui     | oui    |

Un rôle de club, de coach ou de marque n'en donne aucun ici, et l'inverse non plus. Personne ne change son propre rôle à l'écran : une autre personne qui administre le fait.

## Invitations

- Au nom d'un compte, choisi par son pseudo. Aucun lien ne circule : la transmettre n'ouvre rien.
- Valable 14 jours, une seule fois. Une nouvelle invitation remplace la précédente.
- Un pseudo inconnu et une personne qui a bloqué celle qui invite donnent la même réponse.
- Refuser est toujours possible, et le journal de l'organisation n'en dit rien.

## Équipe

Elle crée une organisation, désigne qui l'administre, la ferme et la rouvre ; chaque geste est inscrit à son journal. Elle n'entre pas dans l'organisation. Si la seule personne qui administre supprime son compte, personne n'est promu : l'équipe désigne quelqu'un, qui accepte.

Fermer une organisation met fin à ses invitations en attente. Ses membres n'en lisent plus que le nom, et peuvent encore la quitter.

Refermer l'espace entier, après l'avoir ouvert : fermer d'abord chaque organisation, laisser à chacun le temps de la quitter, puis remettre la variable à `false`. Ensuite, plus aucun écran ne permet de partir. Les lignes restent, sans que personne ne les lise, et s'effacent avec le compte.

## Reprise après une sauvegarde

Une sauvegarde ne dit pas qui est parti depuis. La commande `fermer-acces` ferme donc chaque organisation, suspend chaque appartenance et met fin aux invitations, sans rien effacer (`suspendreOrganisations`, appelée par `lib/serveur/sauvegarde/fermeture.ts`). Chacun revient en acceptant une nouvelle invitation. Preuves : `tests/partages/sec2-reprise.ts` et `tests/partages/organisations-serveur.ts`, sur les deux stockages.

## Avant d'ouvrir

1. Une décision de RUNAX, avec un premier besoin réel.
2. Un contrat type et une relecture juridique, dont celle du traitement T32 (`docs/juridique/registre-traitements.fr.md`).
3. **Fait.** Les écrans : créer, inviter, accepter, gérer, partir ; en français et en anglais (`tests/e2e/organisations-ouvertes.spec.ts`).
4. **Fait.** Une limite d'envois par personne sur chaque action, comme pour les clubs (`tests/unit/actions-organisations.test.ts`).
5. Un point dans la politique de confidentialité, et une nouvelle version de celle-ci.
6. Une revue de sécurité par une personne qui n'a pas écrit ce code.

Références : `lib/domain/organisations.ts`, `lib/serveur/organisations.ts`, `lib/actions/organisations.ts`, `lib/actions/organisations-equipe.ts`, `components/organisations/`, `db/migrations/0034_organisations.sql`, `tests/partages/organisations-serveur.ts`. Première étude des rôles : `docs/operations/enterprise-mvp01-roles.md`.
