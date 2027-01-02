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
   heure) part dans le journal du serveur. L'heure se compte depuis la dernière ancre : des retraits fréquents ne la repoussent pas.
6. **Une base plus ancienne que son témoin ne s'ouvre pas**, même sans marque de quarantaine : clone, restauration par l'hébergeur,
   retour en arrière. Contrôle au démarrage, puis à chaque tour de tâches : ramenée en arrière en marche, elle arrête le serveur.
7. **Une base qui porte un journal ne s'ouvre pas sans ses réglages** : des retraits seraient faits sans preuve, sans que rien le dise.
8. **Une ancre trop vieille ferme aussi.** Au démarrage et dans `etat`, l'entrée signée que l'ancre désigne doit avoir 26 heures au plus.
   Au-delà : « ancre périmée : les retraits faits après … sont inconnus ». Sans ancre, ou avec une horloge reculée : fermé aussi.
9. **Une copie hors de l'hébergement** : `npm run revocations -- copier --vers <dossier>`. Les fichiers partent déjà chiffrés ; la clé ne
   les accompagne pas ; rien n'est remplacé. Un fichier illisible ou disparu à la source est signalé.
10. **Une copie qu'une autre personne vérifie sans la base** : `verifier --de <dossier> --ancre "<ligne>"`, ou `--journal <fichier>`, dit
    jusqu'à quelle heure elle prouve les retraits. Le code de sortie n'est 0 que si une ancre récente s'y retrouve : sans ancre, une copie
    lisible rend 1. Pas à pas : `sec-p0b-gardiens-de-cles.md`.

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
| Base et témoin ramenés ensemble en arrière                     | Refusés si l'ancre des réglages est postérieure, ou si elle a plus de 26 heures. Entre les deux : voir plus bas, n° 7                                                                   |
| Arrêt de plus de 26 heures                                     | Fermé, jusqu'à ce qu'une personne déclare l'heure de l'arrêt (`apres-arret`)                                                                                                            |
| Base perdue                                                    | Prouvé jusqu'à la dernière ancre ; la suite est déclarée inconnue, tout reste fermé                                                                                                     |
| Base et témoin perdus                                          | La copie hors de l'hébergement prouve jusqu'à sa dernière ancre                                                                                                                         |
| Accord redonné après un retrait                                | L'accord de la copie reste retiré ; les anciennes données ne reviennent pas                                                                                                             |
| Horloge en avance, ancre retouchée                             | La preuve est déclarée incomplète                                                                                                                                                       |
| Horloge reculée, ou entrée datée du futur                      | Fermé au démarrage, jusqu'à ce que l'heure soit juste                                                                                                                                   |

Ces cas sont joués sur JSON et sur PostgreSQL : `tests/partages/revocations.ts`, `tests/partages/revocations-fraicheur.ts` et
`tests/partages/revocations-attaque.ts`. Le dernier vient d'une contre-lecture hostile de la première version : 22 de ses 27 tests communs y échouaient. Le protocole a été refait.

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
témoin gardée hors de l'hébergement se lit de la même façon. Essai de bout en bout : `tests/partages/revocations-reprise.ts`. Un rapport du laboratoire montré à un
coach y est aussi rejoué : la copie restaurée l'a déjà fermé avant toute commande, et il le reste que le témoin soit entier, en retard,
d'une autre clé, amputé ou absent. Ses chiffres, eux, restent à la personne.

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
   chiffré. Vérifier une copie demande cette même clé : qui vérifie peut aussi écrire.
3. **Un serveur compromis peut mentir** : il a la clé.
4. **Une base jumelle est indétectable** entre deux battements si aucune révocation n'a eu lieu : jusqu'à une heure.
5. **Tout n'y est pas** : mots de passe, blocages, rôles, invitations, connexions, profil public, départ d'un club et avertissement du
   coaching n'ont pas d'entrée. À la reprise, `fermer-acces` ferme la plupart pour tout le monde.
6. **Les retraits d'avant l'activation** ne sont pas couverts : une copie antérieure à l'ouverture du journal ne prouve rien.
7. **Le risque qui reste à l'intérieur de la limite.** Base et témoin ramenés ensemble en arrière, confirmations comprises, à un moment qui
   suit l'ancre des réglages : tout concorde, le serveur démarre, et les retraits faits entre ce moment et le retour en arrière sont
   perdus. Des accès retirés sont de nouveau ouverts. La fenêtre va jusqu'à la limite réglée, 26 heures ; elle tombe à une heure
   environ si la personne règle la **dernière** ligne d'ancre, lue ailleurs que chez l'hébergeur. La vérification du jour le montre après
   coup, si une ancre était partie entre-temps : cette ligne manque à la copie. Un test montre les deux (« LIMITE »). Seul un support
   extérieur, que la même restauration ne ramène pas en arrière, ferme cette fenêtre. Il n'est ni choisi ni branché.
8. **L'âge de l'ancre se lit sur l'horloge de la machine.** Une horloge reculée se voit à la dernière entrée du journal, sauf si la base
   et le témoin ont reculé avec elle. Une horloge en avance date le journal trop loin : fermé jusqu'à ce que l'heure vraie la rattrape.
   **Aucune commande ne raccourcit cette attente** : une avance d'un an fermerait un an. Que faire alors reste à décider.
9. **Une base sans journal et un témoin vide** sont refusés, sauf si `RUNAX_REVOCATIONS_PREMIERE_ACTIVATION` porte la date du
   jour ou de la veille (UTC). Oubliée dans les réglages, elle expire seule. Pendant ces deux jours, ce cas n'est vu
   que si `RUNAX_REVOCATIONS_ANCRE` est réglée : elle interdit d'ouvrir un second journal. Redater l'activation ne remplace jamais une
   ancre : un journal ouvert depuis plus de 26 heures reste fermé sans elle.
10. **« Complet » n'ouvre rien.** Aucun code ne lève une quarantaine. Cette décision reste à prendre.

## La fraîcheur, en détail

- **Limite** : `RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES`, un entier de 2 à 72, 26 par défaut. C'est une hypothèse, à valider. Plus longue,
  elle éteindrait le contrôle sans le dire ; elle est donc bornée.
- **Conséquence** : un redémarrage, voulu ou non, plus de 26 heures après la dernière mise à jour de l'ancre laisse le site fermé jusqu'à
  ce qu'une personne la reporte. Une instance en marche, elle, continue : ses retraits partent toujours au témoin, et la fermer
  priverait les membres du site sans rien prouver de plus.
- **L'échéance se voit avant** : `etat` affiche « Démarrage accepté jusqu’à … ». Avec `--alerter`, à planifier toutes les 15 minutes à côté
  du serveur, un courriel part à `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` dans la dernière heure de l'ancre, si elle manque, et tant que le
  démarrage serait refusé. Code 1 si le démarrage est refusé **ou** si le courriel n'est pas parti. La commande lit les réglages du
  prochain démarrage ; un serveur en marche, lui, garde ceux de son démarrage et ne saurait pas que l'ancre a été reportée. Un préavis
  plus long partirait tous les jours : une ancre reportée à heure fixe a déjà 25 heures au report suivant.
- **Marge de l'avertissement** : voir plus bas. Une fois par heure ne suffit pas.
- **Première activation et reprise sont deux gestes.** Le premier jour, l'ouverture du journal tient lieu d'ancre. Ensuite, il en faut une.
  Une ancre, même fraîche, n'ouvre jamais un journal ; une date d'activation ne remplace jamais une ancre.
- **Après un arrêt long** : `npm run revocations -- apres-arret --depuis <instant>`. Une personne déclare l'heure de l'arrêt, lue chez
  l'hébergeur. La commande juge l'ancre à cette heure-là, exige une entrée dans les deux heures d'avant (un service en marche bat toutes
  les heures) et aucune après, puis date le journal et affiche la nouvelle ancre. Elle refuse tout autre cas ; au plus, elle a terminé un
  retrait interrompu, comme `resoudre`.
- **Ce que la personne atteste, la commande ne peut pas le vérifier** : une fausse heure d'arrêt, choisie juste après une base ramenée en
  arrière, serait acceptée.
- **Essayé sur le vrai serveur construit**, le 30 décembre 2026, JSON et PostgreSQL, données fictives : sans activation, sans ancre et avec
  une ancre de 30 heures, il s'arrête (code 1) et ne répond pas ; activé, avec une ancre fraîche ou après `apres-arret`, il répond.
- **L'expiration pendant que ce serveur tourne** est jouée à chaque contrôle (`tests/e2e/revocations-serveur.spec.ts`), sur les deux
  stockages : il sert encore, un accord retiré dans la page part au témoin, `etat` refuse, le redémarrage est refusé, puis accepté avec la
  dernière ligne d'ancre écrite. L'horloge des processus d'essai avance ; la limite reste celle qui est livrée.

## Marge de l'avertissement

Le préavis est d'une heure. Le temps qui reste vraiment à l'équipe est plus court :
**60 minutes − cadence × (envois perdus + 1) − retard du planificateur**.

| Cadence    | Retard    | Envois perdus d'affilée | Temps qui reste, au pire |
| ---------- | --------- | ----------------------- | ------------------------ |
| 60 minutes | aucun     | aucun                   | Rien de garanti          |
| 15 minutes | 2 minutes | aucun                   | 43 minutes               |
| 15 minutes | 2 minutes | un                      | 28 minutes               |
| 15 minutes | 2 minutes | deux                    | 13 minutes               |
| 15 minutes | 2 minutes | trois                   | Rien de garanti          |

À planifier chez l'hébergeur :

```cron
*/15 * * * *  cd /chemin/runax && npm run revocations -- etat --alerter --toutes-les 15
```

- **`--toutes-les` dit la cadence à la commande.** Dans la dernière heure, chaque lancement prévient. Un état qui dure, comme un démarrage
  refusé, ne se redit qu'environ une fois par heure : quatre courriels par heure pendant des jours ne se liraient plus.
- **Un envoi perdu** : la commande sort avec le code 1, l'écrit, et essaie de nouveau au lancement suivant. L'hébergeur doit signaler ce code par
  un autre chemin que le même serveur de courriel.
- **Un planificateur arrêté n'envoie rien.** La commande ne peut pas le dire : l'hébergeur doit surveiller qu'elle est lancée.
- **Relais** : une seule adresse, à faire lire par les deux gardiens. Tant que ces deux personnes ne sont pas nommées, personne ne relaie.
- **Accusé de réception** : aucun. L'ancre reportée en tient lieu, et les courriels cessent au lancement suivant.
- **Temps de réaction** : non mesuré. À chronométrer pendant l'exercice, du courriel reçu au démarrage accepté.
- **Personne n'a lu** : le site en marche continue et ses retraits partent au témoin. Arrêté, il ne redémarre qu'une fois l'ancre reportée, ou
  après `apres-arret --depuis`.

Contrôle : `tests/unit/revocations-avertissement.test.ts` joue tous les décalages entre les lancements et l'échéance.

## Reste à faire avant toute validation

- Choisir le support du témoin et celui de la copie hors hébergement (`sec-p0b-support-et-conservation.md`) ; mesurer la garde réelle des journaux du serveur.
- Désigner le poste de copie et les deux gardiens de clés, et réussir leur essai (`sec-p0b-gardiens-de-cles.md`).
- Valider la durée de conservation proposée (D7 : 35 jours au total = 30 + 5, validation professionnelle requise avant activation),
  et l’inscrire au registre des traitements avant l’activation. La purge d’essai existe ; elle n’est pas activée.
- Répéter le changement de clé sur l’hébergement choisi. Procédure D6 : `sec-p0b-gestion-cles.md`.
