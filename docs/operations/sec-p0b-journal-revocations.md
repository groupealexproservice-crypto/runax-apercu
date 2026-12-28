# SEC-P0-B — Journal numéroté des révocations

**État : construit et testé sur des données fictives. Pas activé, pas en service. SEC-P0-B reste ouvert.** Sans ses deux variables,
l'application se comporte comme avant. Options comparées : `sec-p0b-options-reprise.md`.

## Ce qu'il fait

1. **Un numéro par révocation**, dans la transaction même du retrait : accord « santé » ou « récupération », fin de suivi, partage repris
   au coach, sortie remise en privé, compte supprimé.
2. **Une preuve hors de la base avant la réponse.** L'entrée est écrite, chiffrée et forcée sur le disque du témoin, puis la base
   valide, puis la personne lit « c'est retiré ».
3. **Un battement par heure**, numéroté lui aussi. Il date le journal, et une ligne `runax:revocations-ancre` (numéro, empreinte,
   heure) part dans le journal du serveur.
4. **Une base plus ancienne que son témoin ne s'ouvre pas**, même sans marque de quarantaine : clone, restauration par
   l'hébergeur, retour en arrière. Le contrôle est fait au démarrage.
5. **Une copie hors de l'hébergement** : `npm run revocations -- copier --vers <dossier>`. Les fichiers partent déjà chiffrés ; la clé ne
   les accompagne pas ; rien n'est remplacé.

## Ce qu'une entrée contient

Numéro, type, heure, empreinte de l'entrée précédente, et deux empreintes sous clé pour le compte et l'objet. Ni nom, ni courriel,
ni identifiant, ni mesure, ni texte libre. Le type dit toutefois « a retiré son accord de santé » : c'est un renseignement personnel. Il
est chiffré au témoin, et lisible en base sans désigner la personne à qui n'a pas la clé.

## Si quelque chose tombe

| Situation                                            | Résultat                                                                                                                                      | Test |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| Témoin en panne ou muet                              | Le retrait a lieu : on ne refuse jamais un retrait. La preuve attend en base ; aucun battement tant qu'elle attend                            | oui  |
| Coupure entre le témoin et la base                   | La personne a vu une erreur. Le retrait est appliqué à la prochaine révocation, ou par `resoudre`. Au démarrage, la base est refusée d'ici là | oui  |
| Même coupure, suppression de compte                  | Compte fermé, pas supprimé ; la personne refait sa demande                                                                                    | oui  |
| Vingt retraits simultanés                            | Suite continue, sans doublon                                                                                                                  | oui  |
| Fichier disparu, tronqué, altéré, recopié, réordonné | Rien n'est prouvé : tout reste fermé                                                                                                          | oui  |
| Derniers fichiers disparus                           | Vus grâce à l'ancre du journal du serveur                                                                                                     | oui  |
| Base perdue                                          | Prouvé jusqu'à la dernière ancre ; la suite est déclarée inconnue, tout reste fermé                                                           | oui  |
| Base et témoin perdus                                | La copie hors de l'hébergement prouve jusqu'à sa dernière ancre                                                                               | oui  |
| Accord redonné après un retrait                      | L'accord de la copie reste retiré ; les anciennes données ne reviennent pas                                                                   | oui  |

Tous ces cas sont joués sur JSON et sur PostgreSQL (`tests/partages/revocations.ts`).

## Écrire avant de confirmer : la réponse

**Oui, c'est faisable, et c'est fait**, tant que le témoin répond. Exiger le témoin dans tous les cas bloquerait un retrait pendant une
panne : la personne perdrait son droit pour protéger notre preuve. Le retrait passe donc, et la période devient « non prouvée ».
La seule fenêtre restante demande deux pannes : témoin injoignable, puis perte de la base avant son retour.

Le retrait attend l'écriture au témoin, 5 secondes au plus par opération. Les révocations se suivent une à une ; le reste de
l'application n'attend pas.

## Ce qu'il ne garantit pas

1. **L'indépendance dépend du montage.** Un dossier sur la même machine protège d'une ancienne sauvegarde, pas de la perte de la
   machine. Aucun support externe n'est choisi ni branché.
2. **La clé est un point unique.** Perdue, plus aucune preuve. Volée avec un accès en écriture au témoin, elle permet de tout refaire :
   seules les ancres déjà parties le montreraient. Le changement de clé n'est pas construit.
3. **Un serveur compromis peut mentir** : il a la clé.
4. **Une base jumelle est indétectable** entre deux battements si aucune révocation n'a eu lieu : jusqu'à une heure.
5. **Tout n'y est pas** : mots de passe, blocages, rôles, invitations, connexions, profil public, départ d'un club et avertissement du
   coaching n'ont pas d'entrée. À la reprise, `fermer-acces` ferme la plupart pour tout le monde.
6. **Les retraits d'avant l'activation** ne sont pas couverts : une copie antérieure à l'ouverture du journal ne prouve rien.
7. **Une base sans journal et un témoin vide** ne se distinguent pas d'une première activation.
8. **« Complet » n'ouvre rien.** Aucun code ne lève une quarantaine. Cette décision reste à prendre.

## Reste à faire avant toute validation

- Brancher le verdict sur `fermer-acces` (attend les correctifs en cours sur `scripts/sauvegarde.ts`).
- Contre-lecture indépendante et tests adversariaux du module.
- Choisir le support du témoin et celui de la copie hors hébergement ; mesurer la garde réelle des journaux du serveur.
- Fixer la durée de conservation du journal, et l'inscrire au registre des traitements avant l'activation.
- Écrire et répéter le changement de clé.
