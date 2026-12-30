# Ce qu'une personne lit d'une autre (SEC-P0-A)

30 décembre 2026. Comptes et contenus fictifs seulement.

## Verdict

**Fermé, avec preuve, pour ce que le serveur répond**, sur le stockage JSON et sur PostgreSQL :

- chaque fonction de lecture que le site appelle, à la condition écrite ci-dessous ;
- chaque page et chaque route, demandées au serveur construit par treize personnes, en français et en anglais, en page HTML et en données de navigation ;
- les nombres : distances, durées, fréquences, notes de 1 à 10, totaux et alertes ;
- chaque courriel, et chaque image dessinée par le serveur (les images sur JSON seulement) ;
- un accès retiré pendant qu'une autre personne lit.

Aucune donnée n'a été lue sans droit pendant ce travail.

**Ouvert pour ce que ces tests ne jouent pas** : la liste exacte est à la fin de cette page. Avant une mise en ligne, jouer le passage complet : `RUNAX_P0A_COMPLET=1 npx playwright test tests/e2e/sec-p0a-pages.spec.ts`, sur chaque stockage.

## Comment c'est prouvé

| Preuve               | Fichier                                 | Ce qu'elle refuse                                                                                                                                                                                                                                                             |
| -------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carte des lectures   | `tests/securite/carte-lectures.test.ts` | Une fonction de `lib/serveur` appelée par le site et que personne n'a classée ; une identité qui ne vient pas de la session ; un droit d'équipe écrit en dur ; une page de l'équipe qui lit avant de vérifier ce droit ; une réponse gardée pour tous qui connaît la personne |
| Lectures des membres | `tests/partages/sec-p0a-lectures.ts`    | Une donnée lue par une personne qui n'y a pas droit, ou une donnée attendue qui manque                                                                                                                                                                                        |
| Lectures de l'équipe | `tests/partages/sec-p0a-equipe.ts`      | La même chose pour un compte de l'équipe, et chaque lecture réservée ouverte à un membre ou à un visiteur                                                                                                                                                                     |
| Nombres              | `tests/partages/sec-p0a-nombres.ts`     | Une réponse qui bouge quand change un nombre que la personne n'a pas le droit de lire ; un nombre d'autrui montré et pas écrit                                                                                                                                                |
| Courriels            | `tests/partages/sec-p0a-courriels.ts`   | Un modèle qui part à une autre adresse, ou qui contient autre chose du jeu que le pseudo de qui le reçoit                                                                                                                                                                     |
| Images               | `tests/unit/sec-p0a-images.test.ts`     | Une image du serveur qui montre un membre ou un brouillon ; une image dessinée ailleurs                                                                                                                                                                                       |
| Carte des adresses   | `tests/securite/carte-pages.test.ts`    | Une page ou une route que personne n'a classée, ou dont le code lit autre chose que ce que sa fiche dit                                                                                                                                                                       |
| Toutes les adresses  | `tests/e2e/sec-p0a-pages.spec.ts`       | Une donnée sans droit n'importe où dans une réponse ; une donnée due et absente ; une réponse privée qu'un intermédiaire peut garder ; un refus qui se distingue d'un objet inexistant                                                                                        |
| Retraits en cours    | `tests/e2e/sec-p0a-retraits.spec.ts`    | Une réponse HTTP demandée après la confirmation d'un retrait et qui montre encore la donnée                                                                                                                                                                                   |

La carte relit le code à chaque passage : elle n'a pas de copie de la liste des fonctions appelées.

Les autres suites partent d'un même jeu de comptes fictifs (`tests/partages/sec-p0a-jeu.ts`). Chaque texte y est remplacé par une marque unique. Chaque lecture est appelée pour chaque compte et pour un visiteur, sur tous les objets de la base. Une marque retrouvée dit donc à qui est ce qui vient d'être lu. Les conditions sont écrites à partir des lignes gardées, sans appeler les règles du site.

Douze retraits sont ensuite joués l'un après l'autre : blocage, sortie redevenue privée, profil refermé, commentaire supprimé, historique refermé au coach, rapport repris au coach, accord de récupération retiré, suivi terminé, club quitté, organisation quittée, compte supprimé, commentaires suspendus par une reprise. Chaque lecture touchée se ferme tout de suite. Les mêmes retraits sont rejoués pendant que quatre lectures tournent sans arrêt : toute lecture demandée après la confirmation est vide, et une lecture croisée est celle d'avant ou celle d'après, jamais un mélange.

Une note de 1 à 10 ne se reconnaît pas dans une page, et un total ne dit pas d'où il vient. La preuve des nombres est donc inverse : pour chaque personne, tous les nombres d'autrui qu'elle n'a pas le droit de lire changent, et ses lectures restent les mêmes, alertes et classements compris.

### Toutes les adresses

Les 137 pages et routes de `app/` ont chacune une fiche (`tests/partages/sec-p0a-pages.ts`) : qui l'ouvre, ce que son code lit, ce qu'elle montre d'autrui, et les vrais identifiants d'objets d'autrui à lui demander. Treize personnes les demandent : visiteur, membre sans lien, administration d'un club, membre du club qui gère une organisation, personne bloquée qui administre une organisation, personne exclue du club, auteur d'un commentaire qui bloque l'autre, coach du suivi actif, ancien coach, athlète suivi, équipe, partenaire, membre d'une autre organisation. Chaque distance, durée, fréquence et sommeil y a une valeur que personne d'autre n'a.

À chaque contribution, un objet compte pour ceux que les mêmes personnes lisent, et chaque adresse est lue sous une forme par langue : environ 2 900 réponses et trente secondes par langue sur JSON. PostgreSQL ne rejoue que les adresses dont le code lit autrui. Le passage complet demande tout, sous les deux formes, dans les deux langues.

### Ces preuves savent échouer

Chaque défaut a été mis exprès dans une copie du produit, puis retiré.

| Défaut introduit                                                                          | Ce qui échoue                                                                 |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| La page d'une sortie garde sa réponse par identifiant, pour tous                          | Toutes les adresses, Retraits en cours ; aucune suite des lectures ne le voit |
| Deux lectures simultanées partagent la même réponse                                       | Seulement les lectures croisées avec un retrait                               |
| Les alertes du coach sont tirées de tout le journal                                       | Nombres                                                                       |
| La fréquence cardiaque de chaque tour passe au coach                                      | Nombres                                                                       |
| Le classement d'un challenge compte les sorties privées, ses deux filtres ouverts         | Nombres ; un seul filtre ouvert ne montre rien, l'autre tient                 |
| Le courriel porte l'adresse du compte ; l'image d'un challenge est lue comme par l'équipe | Courriels, Images                                                             |

## Entre membres

« Sans blocage » veut dire : aucune des deux personnes n'a bloqué l'autre. Une sortie « partagée » est ouverte aux membres, n'est pas masquée par la modération et ne vient pas de Strava.

| Lecture                          | Ce qu'elle montre d'une autre personne                                                                                                                                                                                                                   | À quelle condition                                                                                                                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `communaute.filCommunautaire`    | Pseudo ; titre, distance, durée et allure d'une sortie                                                                                                                                                                                                   | Être connecté ; sortie partagée ; sans blocage                                                                                                                                                            |
| `communaute.sortieCommunautaire` | Titre, notes, distance, durée, allure et dénivelé d'une sortie ; commentaires, pseudos                                                                                                                                                                   | La même ; un commentaire masqué, suspendu par une reprise, ou écrit par une personne en blocage, ne se lit pas                                                                                            |
| `communaute.profilPublic`        | Pseudo, présentation, sorties partagées avec leur distance, leur durée et leur allure                                                                                                                                                                    | Être connecté ; profil public ; sans blocage                                                                                                                                                              |
| `comptes.blocagesDe`             | Pseudo                                                                                                                                                                                                                                                   | Une personne qu'on a soi-même bloquée                                                                                                                                                                     |
| `moderation.decisionsPourAuteur` | Titre de la sortie commentée                                                                                                                                                                                                                             | Sortie encore partagée avec soi                                                                                                                                                                           |
| `comptes.exporterDonnees`        | Pseudo d'une personne bloquée, d'un coach ou d'un athlète de ses suivis, ou qui commente ; commentaires reçus ; nom d'un club, d'une organisation, d'un challenge ou d'une sortie de club ; messages, programmes, avis et raisons d'écart d'allure reçus | Une ligne de la personne en parle, ou lui est adressée. Un commentaire masqué, suspendu par une reprise, ou écrit par une personne en blocage, n'y est pas. Le titre d'une sortie d'autrui n'y est jamais |

## Clubs, challenges et sorties de club

| Lecture                                                       | Ce qu'elle montre d'une autre personne                                     | À quelle condition                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `clubs.catalogueClubs`, `clubs.mesClubs`                      | Nom et présentation d'un club                                              | En être membre, ou club ouvert ; club non masqué ; sans blocage avec la personne qui l'a créé                   |
| `clubs.pageClub`                                              | Membres, publications, challenges et sorties du club                       | Être membre du même club ; sans blocage. Club ouvert à tous : le titre et le jour d'une sortie, jamais son lieu |
| `clubs.gestionClub`                                           | Pseudo de chaque membre et de chaque personne exclue                       | Administrer le club                                                                                             |
| `clubs.lireInvitation`                                        | Nom et présentation du club                                                | Avoir le lien d'invitation ; club non masqué                                                                    |
| `sorties-club.pageSortieClub`                                 | Titre, lieu, description, pseudo des personnes qui ont répondu             | Être membre du club ; sans blocage                                                                              |
| `sorties-club.prochainesSortiesDe`, `calendrier.calendrierDe` | Titre et lieu d'une sortie, nom du club                                    | Être membre du club ; sans blocage, sauf si on a déjà répondu                                                   |
| `social.evenementsVisibles`, `social.pageEvenement`           | Titre, lieu et description d'un événement                                  | Être connecté ; événement ouvert, ou club dont on est membre ; sans blocage, sauf si on a déjà répondu          |
| `social.challengesVisibles`, `social.pageChallenge`           | Titre et description d'un challenge entre membres                          | Challenge ouvert, ou club dont on est membre ; sans blocage, sauf si on y participe déjà                        |
| `social.classementChallenge`                                  | Pseudo des personnes inscrites, total des distances qu'elles ont partagées | Pouvoir lire le challenge ; sans blocage                                                                        |
| `avis.avisDe`                                                 | Nom d'un club, titre d'une sortie                                          | Pouvoir lire le club ou la sortie ; ou venir d'être retiré du club                                              |

## Organisations

L'espace est fermé par défaut (`RUNAX_ORGANISATIONS`) : ces lectures ne rendent alors rien (`tests/partages/organisations-serveur.ts`). Les tests l'ouvrent pour les jouer. Un blocage entre deux membres n'y cache pas leur pseudo.

| Lecture                          | Ce qu'elle montre d'une autre personne                 | À quelle condition                                                                                                                                                                                                               |
| -------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organisations.mesOrganisations` | Nom d'une organisation                                 | En être membre, même suspendu ou après sa fermeture, pour pouvoir la quitter ; ou y être invité, tant que l'invitation est en cours                                                                                              |
| `organisations.pageOrganisation` | Nom de l'organisation ; pseudo, rôle et date d'arrivée | En être membre, organisation ouverte. Un membre lit qui l'administre ; la gestion lit aussi les membres et les personnes invitées ; l'administration lit aussi le journal des gestes. Aucun entraînement, aucune donnée de santé |

## Coaching

« Suivi actif » veut dire : la personne a accepté ce coach, et le suivi n'est pas terminé. « Montré » : l'athlète a ouvert ce type de données d'avant le suivi. Rien de Strava ne passe au coach.

| Lecture                                                             | Ce qu'elle montre d'une autre personne                                                                                         | À quelle condition                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `coaching.athletesDeCoach`, `coaching.coachingDeAthlete`            | Pseudo de l'autre                                                                                                              | Suivi proposé ou actif                                                                    |
| `coaching.espaceCoachPour`                                          | Pseudo de l'athlète                                                                                                            | Suivi actif                                                                               |
| `coaching.programmesPubliesPour`                                    | Programme reçu, pseudo du coach                                                                                                | Suivi actif ; programme publié                                                            |
| `journal.journalPourCoach`, `journal.sortiePourLecteur`             | Titre, distance, durée, allure, effort noté, charge, tours et dessin d'une sortie ; jamais la fréquence cardiaque              | Suivi actif ; sortie de ce suivi, ou montrée                                              |
| `journal.ensemblePourCoach`                                         | Pseudo, totaux sur sept jours, date de la dernière activité, course visée. Jamais un titre, une note ni la fréquence cardiaque | Suivi actif ; sorties et course de ce suivi, ou montrées                                  |
| `journal.periodesPourCoach`                                         | Pseudo, totaux de deux périodes choisies. Jamais une sortie, un titre, une note ni la fréquence cardiaque                      | Suivi actif ; sorties de ce suivi, ou montrées                                            |
| `plans-enregistres.plansPourCoach`                                  | Plans                                                                                                                          | Suivi actif ; plan de ce suivi, ou montré                                                 |
| `performance-lab.testsPourCoach`, `performance-lab.coursePourCoach` | Tests et course visée, avec distance, durée ou objectif                                                                        | Suivi actif ; écrit pendant ce suivi, ou montré                                           |
| `lab-rapports.rapportPourCoach`, `lab-rapports.rapportsPourCoach`   | Rapport figé d'une période : titre, dates et chiffres. Jamais la note, la fréquence cardiaque ni une sortie Strava             | Suivi actif, aucun blocage ; ce rapport montré pendant ce suivi, et pas repris            |
| `performance-lab.selectionPourCoach`                                | Distance et durée d'une sortie choisie                                                                                         | Suivi actif ; sortie choisie par l'athlète                                                |
| `performance-lab.lireLabDe`, `performance-lab.lireVuePerformanceDe` | Avis du coach                                                                                                                  | Avis publié et adressé à soi                                                              |
| `recuperation.bilansPourCoach`                                      | Bilans de récupération                                                                                                         | Suivi actif ; accord de récupération en cours ; écrit pendant ce suivi, ou montré         |
| `pilotage.alertesDesAthletes`, `pilotage.postePourCoach`            | Alertes de suivi                                                                                                               | Suivi actif ; alerte de ce suivi ; alerte de santé : accord en cours                      |
| `suivi.correspondantsDe`, `suivi.filPour`                           | Pseudo, messages                                                                                                               | Suivi accepté, même terminé ; ses propres échanges seulement                              |
| `plans-enregistres.alluresDe`                                       | Écart d'allure reçu : raison écrite par le coach, pseudo                                                                       | Écart proposé sur un plan à soi ; suivi accepté, même terminé                             |
| `references-allure.referencePourCoach`                              | Distance, temps et date de la performance demandée, et de celle en vigueur                                                     | Suivi actif ; demande faite pendant ce suivi et sans réponse. Jamais les versions passées |

## Ce que l'équipe lit des membres

Chaque lecture réservée refuse d'elle-même un membre et un visiteur, sans compter sur sa page. Les lectures des membres qu'un compte de l'équipe ouvre aussi sont jouées avec son droit.

| Lecture                                                                                                                                         | Ce qu'elle montre d'un membre                                                                      | À quelle condition                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `communaute.signalementsPourEquipe`                                                                                                             | Contenu signalé, pseudo de son auteur, précision écrite dans le signalement                        | Un signalement vise ce contenu. Sortie privée, profil privé ou commentaire suspendu : signalement encore ouvert                                                                |
| `communaute.sortieCommunautaire`, `journal.sortiePourLecteur`                                                                                   | Titre, notes, distance, durée, tours sans fréquence cardiaque, dessin et commentaires d'une sortie | Sortie ouverte aux membres, même masquée ; ou privée sous un signalement ouvert. Un commentaire suspendu : si un signalement ouvert le vise. L'effort noté n'est jamais montré |
| `communaute.filCommunautaire`, `communaute.profilPublic`                                                                                        | Comme pour un membre                                                                               | Le droit de l'équipe n'ajoute rien                                                                                                                                             |
| `moderation.contestationsPourEquipe`                                                                                                            | Contestation, contenu contesté, pseudo                                                             | La personne conteste elle-même la décision. Un commentaire suspendu : son texte manque, sauf sous un signalement encore ouvert                                                 |
| `equipe.chercherCompte`                                                                                                                         | Pseudo et âge minimal du pays, un compte à la fois                                                 | Pseudo ou adresse exacts                                                                                                                                                       |
| `clients-coaching.clientsCoachingPourEquipe`, `coaching.affectationsPourEquipe`, `coaching.coachsPourEquipe`, `abonnement.abonnementsPourSuivi` | Pseudo                                                                                             | Suivi du coaching et des abonnements ; jamais l'adresse                                                                                                                        |
| `suivi.filPourEquipe`                                                                                                                           | Messages d'un suivi, pseudos                                                                       | Chaque ouverture est inscrite au journal de l'équipe                                                                                                                           |
| `suivi.filsRecents`                                                                                                                             | Pseudos des deux personnes                                                                         | Liste des échanges, sans les messages                                                                                                                                          |
| `stages.demandesDuStage`                                                                                                                        | Pseudo et adresse                                                                                  | La personne a demandé qu'on lui écrive au sujet de ce stage                                                                                                                    |
| `stages.stagePourEquipe`                                                                                                                        | Pseudo                                                                                             | Le compte de l'équipe qui a relu le stage                                                                                                                                      |
| `organisations.organisationsPourEquipe`                                                                                                         | Nom de l'organisation, nombre de membres par rôle ; aucun pseudo                                   | L'équipe crée chaque organisation                                                                                                                                              |
| `partenaires.marquesPourEquipe`                                                                                                                 | Demande d'une entreprise : nom, adresse, message                                                   | Formulaire envoyé à l'équipe                                                                                                                                                   |
| `partenaires.marquePourEquipe`                                                                                                                  | Pseudo                                                                                             | Compte à qui l'espace de la marque est ouvert                                                                                                                                  |
| `concours.concoursPourEquipe`                                                                                                                   | Pseudo                                                                                             | Personne tirée au sort                                                                                                                                                         |
| `avis-incident.avisPourEquipe`                                                                                                                  | Pseudo                                                                                             | Destinataire d'un avis pas encore envoyé                                                                                                                                       |

## Ce que ces tests ne prouvent pas

1. **Le passage court.** Il ne demande pas tout. Le passage complet a réussi sur chaque stockage, dans les deux langues, le 30 décembre 2026 : à refaire avant une mise en ligne.
2. **Les réponses aux formulaires.** Les adresses sont demandées en lecture. Ce qu'une action du serveur répond à un envoi n'est pas relu ici.
3. **Ce qui est déjà affiché.** Une page reçue avant un retrait reste à l'écran de la personne jusqu'à ce qu'elle la recharge ou change de page.
4. **Un retrait pendant la préparation d'une page.** Les deux pages du coach faites de plusieurs lectures, la liste et un suivi, comparent les autorisations avant la première et après la dernière, et se relisent si elles ont changé (`sec-p1c-coach-revocation`). La liste compare celles de tous ses athlètes. Ailleurs, chaque lecture s'autorise elle-même quand elle se fait : un retrait entre deux lectures d'une même page se voit à la suivante.
5. **Les notes de 1 à 10 dans la page.** Elles sont prouvées dans les fonctions de lecture ; elles ne sont pas cherchées dans le HTML.
6. **Les images reçues.** Leur texte est relevé au moment du dessin, sur JSON ; l'image envoyée n'est pas relue.
7. **Les compteurs.** Un nombre de membres, d'inscrits ou de sorties n'est pas varié.
8. **Le rapport privé de charge et de volume.** `lireRapportChargeVolumePrive` est fermé par défaut et réservé à des comptes d'essai. Il a sa propre suite, `tests/partages/reports-mvp02-prive.ts`.
9. **Un seul jeu et une seule date.** Une combinaison qui n'existe pas chez ces comptes n'est pas jouée.
10. **PostgreSQL.** Après chaque retrait, seules les lectures qu'il touche y sont relues ; la relecture de toutes les autres se fait sur JSON. Les nombres y sont joués pour le coach, une personne du club et l'équipe ; sur JSON, pour tous.
11. **Accès direct à la base ou au serveur.** Hors du sujet de cette page.

## Pour ajouter une lecture

1. La carte échoue et nomme la fonction.
2. La jouer dans `LECTURES`, ou dans `RESERVEES` si elle est à l'équipe.
3. Si elle montre quelque chose d'une autre personne, écrire la règle dans `AUTRUI` ou `EQUIPE`, puis une ligne ici. La carte vérifie que chacune y est.

## Pour ajouter une page ou une route

1. La carte échoue et nomme le fichier.
2. Écrire sa fiche dans `tests/partages/sec-p0a-pages.ts` : `acces`, `lectures` (la carte donne la liste attendue), `montre`, et `objets` si son adresse porte un identifiant.
3. Jouer `tests/e2e/sec-p0a-pages.spec.ts` : il dit ce que la page montre vraiment et à qui.
