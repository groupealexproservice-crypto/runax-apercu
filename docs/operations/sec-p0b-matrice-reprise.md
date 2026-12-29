# SEC-P0-B — Ce que la reprise fait de chaque décision prise après la sauvegarde

**NO-GO maintenu.** Cette page décrit une fermeture conservatrice, pas une autorisation d'ouvrir. Aucune commande ne lève la
quarantaine, en PostgreSQL comme en fichier JSON. SEC-P0-B reste ouvert.

Une sauvegarde ignore ce qui a été décidé après elle. Pour chaque décision : **rejouée** depuis une source, **fermée** pour
tout le monde faute de pouvoir la connaître, ou **perdue**.

Ce que quelqu'un a supprimé depuis la sauvegarde revient donc dans la copie. À la réouverture, l'annonce doit le dire, avec la
date de la sauvegarde : chacun vérifie son journal et supprime de nouveau. Aucune commande ne le fait à sa place.

| Décision prise après la sauvegarde                                                         | Dans la copie, après les étapes 6 et 7                                                                                      | Prix ou limite                                                                                                     |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Compte supprimé                                                                            | Rejouée depuis les journaux du serveur ou l'ancienne base                                                                   | **Sans ces sources, le compte et son contenu restent dans la copie.** Aucun accès ne s'y ouvre                     |
| Mot de passe changé                                                                        | Fermée : aucun ancien mot de passe ne marche, chacun en choisit un par le lien envoyé                                       | Le lien part à l'adresse connue de la copie                                                                        |
| Session fermée, lien utilisé ou retiré, courriel en attente                                | Fermée : tout est retiré ou annulé                                                                                          | Chacun se reconnecte                                                                                               |
| Changement d'adresse demandé                                                               | Fermée : la demande est retirée                                                                                             | À refaire                                                                                                          |
| **Adresse changée et confirmée**                                                           | **Perdue** : l'ancienne adresse revient                                                                                     | Qui tient encore l'ancienne boîte peut demander un nouveau mot de passe                                            |
| **Second facteur activé, retiré ou refait**                                                | **Perdue** : l'état de la sauvegarde revient                                                                                | Peut manquer, ou bloquer une personne qui a changé d'appareil                                                      |
| Accord « santé » ou « récupération » retiré                                                | Fermée : tous les accords sont retirés. Les données restent, sans accès, sauf effacement demandé                            | Effacement ciblé si l'ancienne base est lisible (`sec-p0b-options-reprise.md`)                                     |
| Suivi terminé, partage au coach retiré                                                     | Fermée : tous se terminent                                                                                                  | L'équipe propose de nouveau                                                                                        |
| Rôle de coach retiré                                                                       | Fermée : tous les rôles sont retirés                                                                                        | L'équipe les redonne un à un                                                                                       |
| Profil rendu privé, sortie rendue privée                                                   | Fermée : tout redevient privé                                                                                               | Chacun repartage                                                                                                   |
| Service connecté retiré                                                                    | Fermée : toutes les connexions sont retirées                                                                                | Chacun reconnecte. Un message reçu avant et pas encore traité n'entre pas au journal : le service doit le renvoyer |
| **Sorties d'un service supprimées avec sa connexion**                                      | **Perdue** : elles reviennent au journal de la personne                                                                     | Privées. À supprimer de nouveau, d'un coup, sur la page des connexions                                             |
| Avis par courriel coupés                                                                   | Fermée : coupés pour tous                                                                                                   | Chacun les remet                                                                                                   |
| Invitation de club retirée                                                                 | Fermée : toutes sont retirées                                                                                               | À refaire                                                                                                          |
| Accès d'une marque fermé                                                                   | Fermée : tous le sont                                                                                                       | L'équipe les rouvre                                                                                                |
| Partenariat retiré                                                                         | Fermée : tous sortent des pages, avec leurs codes et leurs lots                                                             | L'équipe les approuve de nouveau un à un. Un tirage fait depuis n'est pas dans la copie : à vérifier avant         |
| Stage annulé, fermé ou archivé                                                             | Fermée : plus aucun stage ne prend de demande                                                                               | L'équipe annule ou archive de nouveau, ou rouvre un à un                                                           |
| Demande pour un stage retirée                                                              | Fermée : toutes sont suspendues, aucune n'est effacée ; l'équipe ne lit plus aucune adresse                                 | Chacun confirme la sienne ou la retire                                                                             |
| Avis d'incident en cours d'envoi                                                           | Fermée : ses messages restants sont annulés, l'équipe lit combien                                                           | Comparer avec le service d'envoi, puis préparer un nouvel avis pour les mêmes comptes                              |
| **Avis d'incident préparé ou envoyé depuis**                                               | **Perdue** : l'avis manque, ou redevient « préparé »                                                                        | Le registre des incidents, tenu hors de la plateforme, fait foi avant tout nouvel envoi                            |
| Club quitté, rôle de club retiré, publication supprimée                                    | Cachée : clubs, challenges et événements sont masqués                                                                       | L'adhésion revient dans la copie : à vérifier avant de démasquer un club                                           |
| **Blocage, exclusion d'un club**                                                           | **Perdue**, mais rien n'est visible tant que tout reste privé, masqué ou suspendu                                           | L'effet revient dès que la personne repartage                                                                      |
| Commentaire supprimé                                                                       | Fermée : tous sont suspendus, aucun n'est effacé. Seul son auteur lit le sien ; l'équipe, sous un signalement encore ouvert | Chacun remet tous les siens, ou les efface tous, dans Mon espace › Confidentialité, même si la sortie est privée   |
| **Bravo retiré**                                                                           | **Perdue** : il revient. Les bravos restent comme ils sont : on en lit le nombre, jamais les noms                           | Le retirer de nouveau quand la sortie est repartagée                                                               |
| **Sortie, trace, mesure, test ou course visée supprimés**                                  | **Perdue** : tout revient, à la personne seule                                                                              | Le coach ne les relit pas : tout suivi est terminé. À supprimer de nouveau                                         |
| **Plan, objectif, paire de chaussures, échange avec le coach IA, essai de quiz supprimés** | **Perdue** : tout revient, à la personne seule                                                                              | À supprimer de nouveau                                                                                             |
| **Texte modifié** (présentation, notes d'une sortie)                                       | **Perdue** : l'ancien texte revient                                                                                         | La présentation ne se lit plus : le profil est privé                                                               |
| **Rappels coupés**                                                                         | **Perdue** : ils reviennent                                                                                                 | À l'écran seulement, aucun courriel                                                                                |
| **Décision de modération, signalement**                                                    | **Perdue**                                                                                                                  | Le contenu concerné est privé ou masqué ; à revoir avant de démasquer                                              |
| **Départ d'un challenge collectif**                                                        | **Perdue**                                                                                                                  | La contribution compte de nouveau                                                                                  |
| **Abonnement annulé**                                                                      | **Perdue**                                                                                                                  | À relire chez Stripe ; aucun paiement n'est actif aujourd'hui                                                      |

Le classement de chaque collection est dans `EFFET_REPRISE` (`lib/serveur/sauvegarde/fermeture.ts`) : le code ne compile pas
si une nouvelle collection n'y est pas classée.

## Ce qui empêche de toucher aux données en service

- **Fichier JSON** : la restauration écrit `donnees-en-quarantaine.json`, un nom qu'aucun serveur ne lit, même d'une ancienne
  version, avec une marque liée à l'empreinte de la sauvegarde. Les commandes de reprise n'ouvrent que ce nom **et** cette marque.
  Un dossier en service est refusé, désigné directement, par un chemin équivalent ou par un lien symbolique. Le serveur refuse
  la copie, même renommée. **Limite** : une ancienne version du serveur ne connaît pas la marque ; elle ouvrirait la copie
  renommée à la main.
- **PostgreSQL** : la quarantaine est inscrite dans la base ; les commandes exigent le nom retapé et cette quarantaine.
  Une base rendue par le fournisseur à un instant passé s'y met par `sauvegarde:mettre-en-quarantaine`, avant tout serveur.
  Elle tient si la base est renommée ou recopiée (`CREATE DATABASE … TEMPLATE`, `pg_dump`). La recopie, dont l'intégrité n'est
  pas prouvée, est fermée aussi aux commandes de reprise. **Limites** : une version antérieure au verrou ne le lit pas ; une
  extraction partielle (`pg_dump --table` ou `--no-comments`) ne l'emporte pas et ne doit jamais servir de base.
- **Données fictives seulement** : ces deux commandes refusent d'écrire si la copie contient un seul compte réel.
- **Essai par défaut** : `suppressions` et `fermer-acces` n'écrivent qu'avec `--appliquer`.
- **Interruption** : chaque compte est fermé dans sa propre transaction ; la commande se relance et finit.

## Ce que la copie garde

- **Lire n'écrit rien.** Une copie JSON d'un ancien format est complétée en mémoire. Le complément s'écrit avec la première
  commande `--appliquer` : des champs en plus, aucune ligne en moins, ni donnée de santé ni inscription à un challenge.
- **Fermer ne retire que des accès** : sessions, liens envoyés, rôles de coach, invitations de club et accès de partenaires.
  Toutes les autres lignes restent, en JSON comme en PostgreSQL. Une demande de stage et un commentaire sont gardés, avec la
  date où ils sont suspendus. Une seconde fermeture garde cette date et ne change plus rien.
- **Limite, en PostgreSQL** : mettre à niveau une copie d'avant la migration 0020 applique les retraits qu'elle prévoit (données
  de santé sans accord, inscriptions au challenge d'un club quitté). La sauvegarde les garde.
- Preuves : `tests/partages/sec2-reprise.ts` sur les deux stockages, `tests/unit/sec2-reprise.test.ts` pour l'ancien format.

## Avant et après

| Contrôle                                                        | Avant (`677754d5`)                              | Après                      |
| --------------------------------------------------------------- | ----------------------------------------------- | -------------------------- |
| `fermer-acces --dossier` sur un dossier en service, par un lien | Code 0 : 3 accords, 1 bilan et 2 suivis effacés | Code 1, aucun octet changé |

Preuves : `tests/partages/fermeture-reprise.ts` (deux stockages), `tests/unit/sauvegarde.test.ts`,
`tests/postgres/sauvegarde.test.ts`, `tests/postgres/sec-p0b-reprise-consentement.test.ts`.

Le [test de conservation PostgreSQL](../../tests/postgres/sec2-reprise-cible.test.ts) part d’une sauvegarde chiffrée
d’une base fictive contenant une inscription historique sans adhésion au club. Il vérifie que la fermeture des accès
conserve les inscriptions et les bilans de récupération, ferme les sessions et masque le challenge. L’essai n’écrit rien,
la relance donne le même état et les accès applicatifs restent bloqués sur la copie. L’empreinte de la base source reste
identique.
