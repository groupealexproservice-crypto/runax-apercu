# Organisations (Enterprise)

**L'espace n'est pas ouvert.** La page `/organisations` le dit, sans formulaire ni bouton. Aucun écran ne permet de créer ou de gérer une organisation : seuls les règles, les tables et le service existent, avec leurs tests.

Il reste fermé tant que la variable `RUNAX_ORGANISATIONS` n'est pas `true`. L'ouvrir aujourd'hui n'afficherait rien de plus : les écrans manquent.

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

Un rôle de club, de coach ou de marque n'en donne aucun ici, et l'inverse non plus.

## Invitations

- Au nom d'un compte, choisi par son pseudo. Aucun lien ne circule : la transmettre n'ouvre rien.
- Valable 14 jours, une seule fois. Une nouvelle invitation remplace la précédente.
- Un pseudo inconnu et une personne qui a bloqué celle qui invite donnent la même réponse.
- Refuser est toujours possible, et le journal de l'organisation n'en dit rien.

## Équipe

Elle crée une organisation, désigne qui l'administre, la ferme et la rouvre ; chaque geste est inscrit à son journal. Elle n'entre pas dans l'organisation. Si la seule personne qui administre supprime son compte, personne n'est promu : l'équipe désigne quelqu'un, qui accepte.

Fermer une organisation met fin à ses invitations en attente.

## Reprise après une sauvegarde

Une sauvegarde ne dit pas qui est parti depuis. `suspendreOrganisations` ferme donc chaque organisation, suspend chaque appartenance et met fin aux invitations, sans rien effacer. Chacun revient en acceptant une nouvelle invitation.

**À faire** : appeler cette fonction depuis `lib/serveur/sauvegarde/fermeture.ts`. Elle est testée sur les deux stockages, mais la commande de reprise ne l'appelle pas encore.

## Avant d'ouvrir

1. Une décision de RUNAX, avec un premier besoin réel.
2. Un contrat type et une relecture juridique, dont celle du traitement T30 (`docs/juridique/registre-traitements.fr.md`).
3. Les écrans : créer, inviter, accepter, gérer, partir ; en français et en anglais.
4. Une limite d'envois par personne sur chaque action, comme pour les clubs.
5. La reprise branchée, avec son essai.
6. Un point dans la politique de confidentialité, et une nouvelle version de celle-ci.
7. Une revue de sécurité par une personne qui n'a pas écrit ce code.

Références : `lib/domain/organisations.ts`, `lib/serveur/organisations.ts`, `db/migrations/0034_organisations.sql`, `tests/partages/organisations-serveur.ts`. Première étude des rôles : `docs/operations/enterprise-mvp01-roles.md`.
