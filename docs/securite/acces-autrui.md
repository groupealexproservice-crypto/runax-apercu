# Ce qu'une personne lit d'une autre (SEC-P0-A)

29 décembre 2026. Comptes et contenus fictifs seulement.

## Verdict

**Fermé, avec preuve, pour les fonctions de lecture du serveur** : chacune de celles que le site appelle est classée, et celles qui montrent quelque chose d'une autre personne le font à la condition écrite ci-dessous, sur le stockage JSON et sur PostgreSQL.
**Ouvert pour ce que ces tests ne jouent pas** : la liste exacte est à la fin de cette page.

## Comment c'est prouvé

| Preuve               | Fichier                                 | Ce qu'elle refuse                                                                                                                                                                                                                                                             |
| -------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carte des lectures   | `tests/securite/carte-lectures.test.ts` | Une fonction de `lib/serveur` appelée par le site et que personne n'a classée ; une identité qui ne vient pas de la session ; un droit d'équipe écrit en dur ; une page de l'équipe qui lit avant de vérifier ce droit ; une réponse gardée pour tous qui connaît la personne |
| Lectures des membres | `tests/partages/sec-p0a-lectures.ts`    | Une donnée lue par une personne qui n'y a pas droit, ou une donnée attendue qui manque                                                                                                                                                                                        |
| Lectures de l'équipe | `tests/partages/sec-p0a-equipe.ts`      | La même chose pour un compte de l'équipe, et chaque lecture réservée ouverte à un membre ou à un visiteur                                                                                                                                                                     |

La carte relit le code à chaque passage : elle n'a pas de copie de la liste des fonctions appelées.

Les deux autres suites partent de douze comptes. Chaque texte y est remplacé par une marque unique. Chaque lecture est appelée pour chaque compte et pour un visiteur, sur tous les objets de la base. Une marque retrouvée dit donc à qui est ce qui vient d'être lu. Les conditions sont écrites à partir des lignes gardées, sans appeler les règles du site.

Onze retraits sont ensuite joués l'un après l'autre : blocage, sortie redevenue privée, profil refermé, commentaire supprimé, historique refermé au coach, accord de récupération retiré, suivi terminé, club quitté, organisation quittée, compte supprimé, commentaires suspendus par une reprise. Chaque lecture touchée se ferme tout de suite.

## Entre membres

« Sans blocage » veut dire : aucune des deux personnes n'a bloqué l'autre. Une sortie « partagée » est ouverte aux membres, n'est pas masquée par la modération et ne vient pas de Strava.

| Lecture                          | Ce qu'elle montre d'une autre personne                                                                                                                                                                                         | À quelle condition                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `communaute.filCommunautaire`    | Pseudo, titre d'une sortie                                                                                                                                                                                                     | Être connecté ; sortie partagée ; sans blocage                                                                                                                                                            |
| `communaute.sortieCommunautaire` | Titre et notes d'une sortie, commentaires, pseudos                                                                                                                                                                             | La même ; un commentaire masqué, suspendu par une reprise, ou écrit par une personne en blocage, ne se lit pas                                                                                            |
| `communaute.profilPublic`        | Pseudo, présentation, sorties partagées                                                                                                                                                                                        | Être connecté ; profil public ; sans blocage                                                                                                                                                              |
| `comptes.blocagesDe`             | Pseudo                                                                                                                                                                                                                         | Une personne qu'on a soi-même bloquée                                                                                                                                                                     |
| `moderation.decisionsPourAuteur` | Titre de la sortie commentée                                                                                                                                                                                                   | Sortie encore partagée avec soi                                                                                                                                                                           |
| `comptes.exporterDonnees`        | Pseudo d'une personne bloquée, d'un coach ou d'un athlète de ses suivis, ou qui commente ; commentaires reçus ; nom d'un club, d'une organisation, d'un challenge ou d'une sortie de club ; messages, programmes et avis reçus | Une ligne de la personne en parle, ou lui est adressée. Un commentaire masqué, suspendu par une reprise, ou écrit par une personne en blocage, n'y est pas. Le titre d'une sortie d'autrui n'y est jamais |

## Clubs, challenges et sorties de club

| Lecture                                                       | Ce qu'elle montre d'une autre personne                         | À quelle condition                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `clubs.catalogueClubs`, `clubs.mesClubs`                      | Nom et présentation d'un club                                  | En être membre, ou club ouvert ; club non masqué ; sans blocage avec la personne qui l'a créé                   |
| `clubs.pageClub`                                              | Membres, publications, challenges et sorties du club           | Être membre du même club ; sans blocage. Club ouvert à tous : le titre et le jour d'une sortie, jamais son lieu |
| `clubs.gestionClub`                                           | Pseudo de chaque membre et de chaque personne exclue           | Administrer le club                                                                                             |
| `clubs.lireInvitation`                                        | Nom et présentation du club                                    | Avoir le lien d'invitation ; club non masqué                                                                    |
| `sorties-club.pageSortieClub`                                 | Titre, lieu, description, pseudo des personnes qui ont répondu | Être membre du club ; sans blocage                                                                              |
| `sorties-club.prochainesSortiesDe`, `calendrier.calendrierDe` | Titre et lieu d'une sortie, nom du club                        | Être membre du club ; sans blocage, sauf si on a déjà répondu                                                   |
| `social.evenementsVisibles`, `social.pageEvenement`           | Titre, lieu et description d'un événement                      | Être connecté ; événement ouvert, ou club dont on est membre ; sans blocage, sauf si on a déjà répondu          |
| `social.challengesVisibles`, `social.pageChallenge`           | Titre et description d'un challenge entre membres              | Challenge ouvert, ou club dont on est membre ; sans blocage, sauf si on y participe déjà                        |
| `social.classementChallenge`                                  | Pseudo des personnes inscrites                                 | Pouvoir lire le challenge ; sans blocage                                                                        |
| `avis.avisDe`                                                 | Nom d'un club, titre d'une sortie                              | Pouvoir lire le club ou la sortie ; ou venir d'être retiré du club                                              |

## Organisations

L'espace est fermé par défaut (`RUNAX_ORGANISATIONS`) : ces lectures ne rendent alors rien (`tests/partages/organisations-serveur.ts`). Les tests l'ouvrent pour les jouer. Un blocage entre deux membres n'y cache pas leur pseudo.

| Lecture                          | Ce qu'elle montre d'une autre personne                 | À quelle condition                                                                                                                                                                                                               |
| -------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organisations.mesOrganisations` | Nom d'une organisation                                 | En être membre, même suspendu ou après sa fermeture, pour pouvoir la quitter ; ou y être invité, tant que l'invitation est en cours                                                                                              |
| `organisations.pageOrganisation` | Nom de l'organisation ; pseudo, rôle et date d'arrivée | En être membre, organisation ouverte. Un membre lit qui l'administre ; la gestion lit aussi les membres et les personnes invitées ; l'administration lit aussi le journal des gestes. Aucun entraînement, aucune donnée de santé |

## Coaching

« Suivi actif » veut dire : la personne a accepté ce coach, et le suivi n'est pas terminé. « Montré » : l'athlète a ouvert ce type de données d'avant le suivi. Rien de Strava ne passe au coach.

| Lecture                                                             | Ce qu'elle montre d'une autre personne    | À quelle condition                                                                |
| ------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------- |
| `coaching.athletesDeCoach`, `coaching.coachingDeAthlete`            | Pseudo de l'autre                         | Suivi proposé ou actif                                                            |
| `coaching.espaceCoachPour`                                          | Pseudo de l'athlète                       | Suivi actif                                                                       |
| `coaching.programmesPubliesPour`                                    | Programme reçu, pseudo du coach           | Suivi actif ; programme publié                                                    |
| `journal.journalPourCoach`, `journal.sortiePourLecteur`             | Titre, effort noté et dessin d'une sortie | Suivi actif ; sortie de ce suivi, ou montrée                                      |
| `plans-enregistres.plansPourCoach`                                  | Plans                                     | Suivi actif ; plan de ce suivi, ou montré                                         |
| `performance-lab.testsPourCoach`, `performance-lab.coursePourCoach` | Tests, course visée                       | Suivi actif ; écrit pendant ce suivi, ou montré                                   |
| `performance-lab.selectionPourCoach`                                | Distance d'une sortie choisie             | Suivi actif ; sortie choisie par l'athlète                                        |
| `performance-lab.lireLabDe`, `performance-lab.lireVuePerformanceDe` | Avis du coach                             | Avis publié et adressé à soi                                                      |
| `recuperation.bilansPourCoach`                                      | Bilans de récupération                    | Suivi actif ; accord de récupération en cours ; écrit pendant ce suivi, ou montré |
| `pilotage.alertesDesAthletes`, `pilotage.postePourCoach`            | Alertes de suivi                          | Suivi actif ; alerte de ce suivi ; alerte de santé : accord en cours              |
| `suivi.correspondantsDe`, `suivi.filPour`                           | Pseudo, messages                          | Suivi accepté, même terminé ; ses propres échanges seulement                      |

## Ce que l'équipe lit des membres

Chaque lecture réservée refuse d'elle-même un membre et un visiteur, sans compter sur sa page. Les lectures des membres qu'un compte de l'équipe ouvre aussi sont jouées avec son droit.

| Lecture                                                                                                                                         | Ce qu'elle montre d'un membre                                               | À quelle condition                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `communaute.signalementsPourEquipe`                                                                                                             | Contenu signalé, pseudo de son auteur, précision écrite dans le signalement | Un signalement vise ce contenu. Sortie privée, profil privé ou commentaire suspendu : signalement encore ouvert                                                                |
| `communaute.sortieCommunautaire`, `journal.sortiePourLecteur`                                                                                   | Titre, notes, dessin et commentaires d'une sortie                           | Sortie ouverte aux membres, même masquée ; ou privée sous un signalement ouvert. Un commentaire suspendu : si un signalement ouvert le vise. L'effort noté n'est jamais montré |
| `communaute.filCommunautaire`, `communaute.profilPublic`                                                                                        | Comme pour un membre                                                        | Le droit de l'équipe n'ajoute rien                                                                                                                                             |
| `moderation.contestationsPourEquipe`                                                                                                            | Contestation, contenu contesté, pseudo                                      | La personne conteste elle-même la décision. Un commentaire suspendu : son texte manque, sauf sous un signalement encore ouvert                                                 |
| `equipe.chercherCompte`                                                                                                                         | Pseudo, un compte à la fois                                                 | Pseudo ou adresse exacts                                                                                                                                                       |
| `clients-coaching.clientsCoachingPourEquipe`, `coaching.affectationsPourEquipe`, `coaching.coachsPourEquipe`, `abonnement.abonnementsPourSuivi` | Pseudo                                                                      | Suivi du coaching et des abonnements ; jamais l'adresse                                                                                                                        |
| `suivi.filPourEquipe`                                                                                                                           | Messages d'un suivi, pseudos                                                | Chaque ouverture est inscrite au journal de l'équipe                                                                                                                           |
| `suivi.filsRecents`                                                                                                                             | Pseudos des deux personnes                                                  | Liste des échanges, sans les messages                                                                                                                                          |
| `stages.demandesDuStage`                                                                                                                        | Pseudo et adresse                                                           | La personne a demandé qu'on lui écrive au sujet de ce stage                                                                                                                    |
| `stages.stagePourEquipe`                                                                                                                        | Pseudo                                                                      | Le compte de l'équipe qui a relu le stage                                                                                                                                      |
| `organisations.organisationsPourEquipe`                                                                                                         | Nom de l'organisation, nombre de membres par rôle ; aucun pseudo            | L'équipe crée chaque organisation                                                                                                                                              |
| `partenaires.marquesPourEquipe`                                                                                                                 | Demande d'une entreprise : nom, adresse, message                            | Formulaire envoyé à l'équipe                                                                                                                                                   |
| `partenaires.marquePourEquipe`                                                                                                                  | Pseudo                                                                      | Compte à qui l'espace de la marque est ouvert                                                                                                                                  |
| `concours.concoursPourEquipe`                                                                                                                   | Pseudo                                                                      | Personne tirée au sort                                                                                                                                                         |
| `avis-incident.avisPourEquipe`                                                                                                                  | Pseudo                                                                      | Destinataire d'un avis pas encore envoyé                                                                                                                                       |

## Ce que ces tests ne prouvent pas

1. **Pages et routes entières.** Les fonctions sont jouées, pas les pages affichées ni les réponses HTTP. La carte vérifie que chaque page leur donne l'identité de la session ; elle ne vérifie pas ce qu'une page affiche ensuite. Les parcours du navigateur (`tests/e2e`) en couvrent une partie.
2. **Courriels et images à partager.** Leur contenu n'est pas marqué. L'image d'un challenge se lit comme par un visiteur.
3. **Nombres courants.** Une distance, une durée, une date ou un compteur ne porte pas de marque. Ces valeurs seulement sont suivies : fréquence cardiaque, effort noté, dessin et heure de départ d'une sortie, distance d'une sortie choisie, fatigue et sommeil, objectif de course.
4. **Le rapport privé de charge et de volume.** `lireRapportChargeVolumePrive` est fermé par défaut et réservé à des comptes d'essai. Il a sa propre suite, `tests/partages/reports-mvp02-prive.ts`.
5. **Un seul jeu et une seule date.** Une combinaison qui n'existe pas chez ces douze comptes n'est pas jouée.
6. **PostgreSQL.** Tout y est lu au départ, puis relu après le premier retrait (blocage) et après le dernier (commentaires suspendus). Les relectures après chacun des neuf autres se font sur JSON.
7. **Gestes simultanés.** Une lecture faite pendant qu'une autre personne retire un accès n'est pas jouée ici.
8. **Accès direct à la base ou au serveur.** Hors du sujet de cette page.

## Pour ajouter une lecture

1. La carte échoue et nomme la fonction.
2. La jouer dans `LECTURES`, ou dans `RESERVEES` si elle est à l'équipe.
3. Si elle montre quelque chose d'une autre personne, écrire la règle dans `AUTRUI` ou `EQUIPE`, puis une ligne ici. La carte vérifie que chacune y est.
