# Stages de course

L'équipe de RUNAX écrit un stage, le relit, le publie, le ferme, puis l'archive. Une personne connectée signale son intérêt.
**Ni prix, ni paiement, ni place réservée.** Le catalogue reste vide tant que l'équipe n'a rien publié.

## Où

| Page                                          | Pour qui                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `/espaces/camps`                              | Tous : stages annoncés, et « Vos demandes » pour une personne connectée                             |
| `/espaces/camps/[slug]`                       | Tous : dates, lieu, niveau, programme par jour, encadrement, conditions, contact, demande d'intérêt |
| `/administration/stages`, `/nouveau`, `/[id]` | L'équipe : écrire, relire, publier, fermer, archiver                                                |
| `/administration/stages/[id]/demandes`        | L'équipe : liste des personnes ; chaque ouverture est inscrite au journal                           |

## Règles

- **Rien ne se publie à moitié** : chaque texte en français et en anglais, les places, l'adresse de contact, le programme de
  chaque jour et un premier jour à venir (`manquesStage`). Une somme d'argent dans un texte est refusée.
- **La relecture porte sur le contenu affiché.** Toute correction la retire. La même personne peut écrire et relire : l'équipe peut
  être seule. La fiche dit qui a relu, et quand.
- **Après la publication**, l'adresse ne change plus. Si les dates, le lieu ou le niveau changent, la version du stage augmente :
  les demandes déjà faites sont marquées « à relire », et chacun confirme ou retire la sienne.
- **Demande** : compte, adresse confirmée, accord et majorité déclarée. Une ligne par personne et par stage. Une limite facultative
  met les demandes en pause ; un retrait en rouvre une.
- **Personne mineure** : la plateforme ne garde aucune date de naissance. Un parent ou un tuteur écrit à l'adresse de contact.
- **Fermeture** : demandes closes, complet ou annulé. Un stage annulé ne rouvre pas. Archivé, il quitte le site ; ses demandes
  restent retirables.
- **Conservation** : 90 jours après la fin, l'annulation ou l'archivage. Durée à faire valider par un juriste.
- **Reprise après une sauvegarde** : la copie ne dit pas qui a retiré sa demande depuis. `fermer-acces` ferme les stages aux
  demandes et suspend toutes les demandes, sans en effacer. L'équipe ne lit ni ne compte une demande suspendue. Elle rouvre les
  stages un à un ; chacun confirme alors la sienne, s'il reste une place dans la limite, ou la retire.

Code : `lib/domain/stages.ts`, `lib/domain/camps-interet.ts` (qui décide seule d'une demande), `lib/serveur/stages.ts`.
Preuves : `tests/unit/stages.test.ts`, `tests/partages/stages-serveur.ts` (JSON et PostgreSQL), `tests/e2e/stages.spec.ts`.
