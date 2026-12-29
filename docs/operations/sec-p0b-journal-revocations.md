# SEC-P0-B — Journal numéroté des révocations

**État : construit et testé sur des données fictives. Pas activé, pas en service. SEC-P0-B reste ouvert.** Sans ses deux variables,
l'application se comporte comme avant. Options comparées : `sec-p0b-options-reprise.md`.

## Ce qu'il fait

1. **Un numéro par révocation**, dans la transaction même du retrait : accord « santé » ou « récupération », fin de suivi, partage repris
   au coach ou séance décochée au laboratoire, sortie remise en privé ou supprimée alors qu'elle était partagée, compte supprimé.
2. **Une preuve hors de la base avant la réponse.** L'entrée est écrite, chiffrée et forcée sur le disque du témoin, puis la base
   valide, puis la personne lit « c'est retiré ».
3. **Une confirmation après la validation**, dans un second fichier. Une entrée en trop sans confirmation est un retrait interrompu : il est
   repris. Avec confirmation, la base l'a eue et l'a perdue : elle est ancienne, et refusée.
4. **Un seul lot d'avance.** Le témoin n'a jamais plus d'une transaction d'avance sur la base ; ce qui a été interrompu est repris, dans
   une transaction à part, avant toute nouvelle écriture.
5. **Un battement par heure**, numéroté lui aussi. Il date le journal, et une ligne `runax:revocations-ancre` (numéro, empreinte,
   heure) part dans le journal du serveur.
6. **Une base plus ancienne que son témoin ne s'ouvre pas**, même sans marque de quarantaine : clone, restauration par l'hébergeur,
   retour en arrière. Contrôle au démarrage, puis à chaque tour de tâches : ramenée en arrière en marche, elle arrête le serveur.
7. **Une base qui porte un journal ne s'ouvre pas sans ses réglages** : des retraits seraient faits sans preuve, sans que rien le dise.
8. **Une copie hors de l'hébergement** : `npm run revocations -- copier --vers <dossier>`. Les fichiers partent déjà chiffrés ; la clé ne
   les accompagne pas ; rien n'est remplacé. Un fichier illisible ou disparu à la source est signalé.

## Ce qu'une entrée contient

Numéro, type, heure, fin du lot, empreinte de l'entrée précédente, et deux empreintes sous clé pour le compte et l'objet. Ni nom, ni
courriel, ni identifiant, ni mesure, ni texte libre. Les empreintes d'une même personne diffèrent à chaque entrée : la base seule ne
rassemble pas son histoire. Tous les fichiers du témoin ont la même taille.

Le type dit toutefois « a retiré son accord de santé » : c'est un renseignement personnel. L'heure, en base, permet de rapprocher une
entrée du geste que la base raconte déjà (accord retiré, suppression inscrite à l'audit).

## Si quelque chose tombe

| Situation                                                      | Résultat                                                                                                                                                                                |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Témoin en panne, lent ou muet                                  | Le retrait a lieu : on ne refuse jamais un retrait. La preuve attend en base ; aucun battement tant qu'elle attend. Attente : 2 secondes au plus, puis le témoin est laissé 30 secondes |
| Coupure entre le témoin et la base                             | La personne a vu une erreur. Le retrait est appliqué au tour suivant, au démarrage, ou par `resoudre`                                                                                   |
| Coupure pendant un geste qui révoque plusieurs choses          | Tout le lot est repris s'il est parti. Coupé entre deux écritures : le début est repris, la suite n'est connue de personne ; la personne a vu une erreur et redemande                   |
| Disque du témoin démonté, puis revenu                          | Un dossier vide n'est pas pris pour le témoin : les preuves attendent, puis partent au retour du disque                                                                                 |
| Seconde instance qui démarre pendant des retraits              | Un retrait en cours chez l'autre n'est pas pris pour un retard                                                                                                                          |
| Témoin lent, retraits simultanés                               | Un seul retrait à la fois garde une connexion à la base : les pages répondent. Au-delà de 10 secondes de file, le retrait a lieu et sa preuve attend                                    |
| Deux coupures de suite, ou coupure puis panne du témoin        | Les deux retraits tiennent ; ce qui attendait prend les numéros suivants                                                                                                                |
| Coupure pendant une suppression de compte                      | Compte fermé, accords retirés, rien effacé ; la personne refait sa demande                                                                                                              |
| Processus tué (SIGKILL), 12 fois, et trois processus à la fois | Aucun retrait confirmé perdu                                                                                                                                                            |
| 300 retraits simultanés                                        | Suite continue, aucun refus                                                                                                                                                             |
| Fichier disparu, tronqué, altéré, recopié, réordonné           | Rien n'est prouvé : tout reste fermé                                                                                                                                                    |
| Derniers fichiers disparus                                     | Vus par leur confirmation, ou par l'ancre du journal du serveur                                                                                                                         |
| Base perdue                                                    | Prouvé jusqu'à la dernière ancre ; la suite est déclarée inconnue, tout reste fermé                                                                                                     |
| Base et témoin perdus                                          | La copie hors de l'hébergement prouve jusqu'à sa dernière ancre                                                                                                                         |
| Accord redonné après un retrait                                | L'accord de la copie reste retiré ; les anciennes données ne reviennent pas                                                                                                             |
| Horloge en avance, ancre retouchée                             | La preuve est déclarée incomplète                                                                                                                                                       |

Ces cas sont joués sur JSON et sur PostgreSQL : `tests/partages/revocations.ts` et `tests/partages/revocations-attaque.ts`. Le second
vient d'une contre-lecture hostile de la première version : 22 de ses 27 tests communs y échouaient. Le protocole a été refait.

Une seconde contre-lecture, sur le protocole refait, a trouvé 12 défauts de plus (`tests/partages/revocations-relecture.ts`) : 11 sont
corrigés, le douzième est la coupure entre deux écritures décrite plus haut. Un explorateur coupe après chaque appel au témoin et à la
base, une fois puis deux, et fait agir une seconde instance à chaque point : aucun retrait perdu, aucune base saine refusée. La suite en
joue un échantillon ; tous les couples de pannes ont été joués une fois sur JSON (`REL_PART=i/12`), sans puis avec un changement de clé
entre les deux. Le second passage a trouvé un défaut, corrigé : une écriture lente faite avec l'ancienne clé, arrivée après la nouvelle
signature de la même entrée, bloquait la reprise.

## Écrire avant de confirmer : la réponse

**Oui, c'est faisable, et c'est fait**, tant que le témoin répond. Exiger le témoin dans tous les cas bloquerait un retrait pendant une
panne : la personne perdrait son droit pour protéger notre preuve. Le retrait passe donc, et la période devient « non prouvée ».
La seule fenêtre restante demande deux pannes : témoin injoignable, puis perte de la base avant son retour.

Le retrait attend le témoin 2 secondes au plus en tout, reprise d'un autre retrait comprise. Les révocations se suivent une à une. Sur PostgreSQL, le reste de
l'application n'attend pas ; sur le fichier JSON, qui n'a qu'une file d'écriture, il peut attendre ce même délai.

## À la reprise

`fermer-acces --temoin <dossier> --journal <fichier> --coupure <instant>` compare la copie, le témoin et les ancres du journal du serveur.
Elle dit si la preuve est complète, jusqu'à quand, et combien de retraits ont suivi la sauvegarde. Un motif suffit à la rendre
incomplète, avec un code 1. Le résultat n'ouvre rien et n'efface rien : tous les accès sont fermés dans les deux cas. La copie du
témoin gardée hors de l'hébergement se lit de la même façon. Essai de bout en bout : `tests/partages/revocations-reprise.ts`.

## Changer de clé

1. Tirer une nouvelle clé (`openssl rand -base64 32`) et la garder à part des sauvegardes.
2. La mettre dans `RUNAX_REVOCATIONS_CLE`, et l'ancienne en tête de `RUNAX_REVOCATIONS_CLES_PRECEDENTES`.
3. Redémarrer toutes les instances. Une instance restée sur l'ancienne clé accepte les retraits, mais sa preuve attend en base ; la
   première instance à jour la remet.
4. Lancer `npm run revocations -- etat`, puis une copie hors de l'hébergement.

Rien n'est réécrit : les anciennes entrées gardent leur signature. L'ancienne clé doit donc être gardée aussi longtemps que le
journal. Retirée ou fausse, le serveur refuse de démarrer et rien n'est prouvé.

## Ce qu'il ne garantit pas

1. **L'indépendance dépend du montage.** Un dossier sur la même machine protège d'une ancienne sauvegarde, pas de la perte de la
   machine. Aucun support externe n'est choisi ni branché.
2. **La clé est un point unique.** Perdue, plus aucune preuve. Volée avec un accès en écriture au témoin, elle permet de tout refaire :
   seules les ancres déjà parties le montreraient. Une clé remplacée ne signe plus rien à la suite, mais elle lit toujours ce qu'elle a
   chiffré.
3. **Un serveur compromis peut mentir** : il a la clé.
4. **Une base jumelle est indétectable** entre deux battements si aucune révocation n'a eu lieu : jusqu'à une heure.
5. **Tout n'y est pas** : mots de passe, blocages, rôles, invitations, connexions, profil public, départ d'un club et avertissement du
   coaching n'ont pas d'entrée. À la reprise, `fermer-acces` ferme la plupart pour tout le monde.
6. **Les retraits d'avant l'activation** ne sont pas couverts : une copie antérieure à l'ouverture du journal ne prouve rien.
7. **La fin du témoin effacée avec sa confirmation** ne se voit que par une ancre. Le démarrage compare celle de
   `RUNAX_REVOCATIONS_ANCRE`, si elle est réglée : ce qui a suivi cette ancre n'est pas vu. La reprise compare toutes celles du journal
   du serveur.
8. **Une horloge en avance** retarde le battement suivant d'autant, et rend la preuve incomplète pour cette période.
9. **Une base sans journal et un témoin vide** sont refusés, sauf si `RUNAX_REVOCATIONS_PREMIERE_ACTIVATION` porte la date du
   jour ou de la veille (UTC). Oubliée dans les réglages, elle expire seule. Pendant ces deux jours, ce cas n'est vu
   que si `RUNAX_REVOCATIONS_ANCRE` est réglée : elle interdit d'ouvrir un second journal.
10. **« Complet » n'ouvre rien.** Aucun code ne lève une quarantaine. Cette décision reste à prendre.

## Reste à faire avant toute validation

- Choisir le support du témoin et celui de la copie hors hébergement (`sec-p0b-support-et-conservation.md`) ; mesurer la garde réelle des journaux du serveur.
- Désigner le poste de copie et les deux gardiens de clés, et réussir leur essai (`sec-p0b-gardiens-de-cles.md`).
- Valider la durée de conservation proposée, construire l'effacement à l'échéance (simulé seulement), et l'inscrire au registre des traitements avant l'activation.
- Répéter le changement de clé sur l'hébergement choisi.
