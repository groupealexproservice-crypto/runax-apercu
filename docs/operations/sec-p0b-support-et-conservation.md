# SEC-P0-B — Où garder la preuve des retraits, et combien de temps

**Proposition du 28 décembre 2026, à valider. Rien n'est activé, créé, acheté ni effacé.** SEC-P0-B reste ouvert. Le journal est décrit
dans `sec-p0b-journal-revocations.md`.

## 1. Où garder le témoin

Il y a quatre choses à garder. Aucune ne doit pouvoir disparaître avec une autre.

| Pièce                      | À séparer de                   | Pourquoi                                                      |
| -------------------------- | ------------------------------ | ------------------------------------------------------------- |
| Témoin (fichiers chiffrés) | La base et ses sauvegardes     | Il dit ce que la base a oublié                                |
| Copie du témoin            | L'hébergeur                    | Elle survit à la perte de la machine ou du compte             |
| Clés, actuelle et passées  | Le témoin, sa copie et la base | Sans elles, rien ne se lit ; avec elles, tout peut se refaire |
| Ancres (sans donnée)       | Le témoin                      | Elles montrent une fin effacée                                |

### Ce qui existe déjà, sans rien payer

| Support                               | Séparé de la base | Séparé de l'hébergeur | Automatique | Protégé de l'effacement | Avis                                                                                               |
| ------------------------------------- | ----------------- | --------------------- | ----------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| Dossier sur la machine de la base     | Non               | Non                   | Oui         | Non                     | **Insuffisant.** Protège d'une vieille sauvegarde seulement                                        |
| Second disque du même hébergeur       | Oui               | Non                   | Oui         | Non                     | Bon pour le témoin, avec une copie ailleurs. Compris dans l'offre : à vérifier                     |
| Disque chiffré d'un poste de l'équipe | Oui               | Oui                   | Non         | Oui, si débranché       | **Le seul possible à 0 $ pour la copie.** Dépend d'une personne ; ce qui suit la copie est inconnu |
| Google Drive de l'équipe              | Oui               | Oui                   | Non         | Non                     | Déconseillé : lieu de stockage à établir, donc évaluation à faire avant                            |
| Dépôt GitHub                          | Oui               | Oui                   | Possible    | Oui, et c'est le défaut | **Exclu.** Celui-ci est public, et l'historique ne s'efface pas à l'échéance                       |
| Journal du serveur chez l'hébergeur   | Oui               | Non                   | Oui         | À vérifier              | Pour les ancres seulement                                                                          |

### Ce qui n'existe pas à coût nul

Une copie **automatique**, **hors de l'hébergeur**, **au Canada** et **verrouillée contre l'effacement** demande un stockage d'objets avec
un compte et une carte. C'est la même pièce que la copie externe des sauvegardes (`docs/sauvegardes.md`), à choisir une seule fois.
Aucun compte n'est créé.

### Proposition

1. **Témoin** : second disque de l'hébergeur retenu.
2. **Copie** : poste de l'équipe au début, une fois par jour, par `npm run revocations -- copier --vers <dossier>`. Puis stockage
   verrouillé, quand un budget sera accordé.
3. **Clés** : deux gardiens désignés par la direction (`sec-p0b-gardiens-de-cles.md`). Jamais avec les sauvegardes, le témoin ou sa copie.
4. **Ancre** : une fois par jour au moins, sans quoi le serveur ne redémarre plus (limite de 26 heures). Après chaque copie, la dernière
   ligne `runax:revocations-ancre` va dans `RUNAX_REVOCATIONS_ANCRE`, chez l'hébergeur, et
   dans le registre de l'équipe. Une base qui ne la contient pas ne s'ouvre plus.

Avec une copie par jour, jusqu'à 24 heures de retraits peuvent rester inconnus si l'hébergeur perd tout. Dans ce cas, les accès restent
fermés.

**À démontrer sur le support choisi, avant l'activation** : perte du disque du témoin, perte de l'hébergeur, reprise par une autre
personne, clé passée retrouvée, et refus d'accès à qui n'a pas à lire.

## 2. Combien de temps

**35 jours est une hypothèse technique, pas une durée validée.** Elle dépend de la plus vieille sauvegarde encore restaurable et de la revue
juridique.

**Décision D7 (2 janvier 2027)** : conserver provisoirement **35 jours au total** (30 jours de copies + 5 de marge).
Ce n’est pas 35 + 5. Aucune durée n’est validée. **Validation professionnelle requise avant activation.**
La purge d’essai (`purger --essai`) n’efface rien en production ni dans le journal de service.

### La règle proposée

> Une entrée sert tant qu'une copie de la base plus ancienne qu'elle peut encore être restaurée. Ensuite, elle ne sert plus à rien.

La durée découle donc des sauvegardes, pas d'un choix :

| Élément                                                | Durée        | Source                                           |
| ------------------------------------------------------ | ------------ | ------------------------------------------------ |
| Copies chiffrées de RUNAX                              | 30 jours     | `RUNAX_SAUVEGARDE_RETENTION_JOURS`               |
| Sauvegardes du fournisseur                             | 14 jours     | Prévu, fournisseur non choisi                    |
| Marge pour finir une reprise commencée le dernier jour | 5 jours      | Déjà retenue pour les journaux du serveur        |
| **Durée ordinaire proposée**                           | **35 jours** | La plus longue des deux premières, plus la marge |

La marge de 5 jours n'est pas mesurée : la confirmer par une reprise complète sur l'hébergement choisi.

### Cas particuliers

| Cas                                                    | Durée                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Sauvegardes arrêtées : les 7 dernières restent gardées | Jusqu'à la disparition de la plus ancienne, plus la marge. **35 jours fixes ne suffiraient pas** |
| Reprise ou enquête en cours                            | Jusqu'à sa fin écrite                                                                            |
| Copie de la base gardée à part, même oubliée           | Aussi longtemps que cette copie. À recenser avant toute échéance                                 |
| Copie du témoin hors de l'hébergeur                    | Comme le témoin. `copier` n'efface jamais rien : son échéance est à organiser                    |
| Clé remplacée                                          | Jusqu'à l'échéance de la dernière entrée qu'elle a signée                                        |
| Ancres et journaux du serveur                          | Comme les entrées, 35 jours au moins                                                             |
| Compte supprimé                                        | L'entrée reste jusqu'à son échéance : c'est elle qui empêche le compte de revenir                |

La preuve qu'une personne a donné puis retiré son accord n'est pas ici : elle est dans la table des accords, avec sa propre durée.

### Ce qui manque

- **Aucune entrée n’expire en service.** La règle (`conservation.ts`) et le calcul (`echeance.ts`) restent prudents. Une purge d’essai
  (`lib/serveur/revocations/purge.ts`) peut retirer des entrées d’un dossier marqué `synthetique`, hors production, après 35 jours au total (30 + 5).
  Elle n’est pas branchée aux tâches du serveur. Les copies hors site ne sont pas effacées par cette commande.
  **Validation professionnelle requise avant activation.**
- **Le journal contient des renseignements personnels**, même sans nom : il dit qu'un compte a retiré un accord de santé. Il faut donc
  l'inscrire au registre des traitements et à la politique de confidentialité.
- **Validation** : responsable de la protection des renseignements personnels, puis revue juridique.

### Ce que disent les autorités (pages lues le 28 décembre 2026)

| Source                                                | Ce qui compte ici                                                                                                                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Commission d'accès à l'information du Québec][cai]   | Détruire « aussitôt » que les objectifs fixés n'en ont plus besoin ; seule restriction citée, un délai prévu par une loi. « Déterminer un calendrier de conservation »        |
| [Commissariat à la protection de la vie privée][cpvp] | Conserver seulement le temps nécessaire aux fins ; fixer des durées minimale et maximale ; garder un temps raisonnable ce qui a servi à prendre une décision sur une personne |

Aucune des deux pages ne donne de durée chiffrée ni ne parle des copies de sauvegarde. La règle ci-dessus suit leur principe : la durée vient
de la finalité. **Questions pour la revue juridique** : une loi impose-t-elle un délai plus long pour ces preuves, et la reprise d'une base
est-elle une « décision » sur la personne ?

[cai]: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/conservation-destruction-renseignements-personnels
[cpvp]: https://www.priv.gc.ca/fr/sujets-lies-a-la-protection-de-la-vie-privee/lois-sur-la-protection-des-renseignements-personnels-au-canada/la-loi-sur-la-protection-des-renseignements-personnels-et-les-documents-electroniques-lprpde/p_principle/principles/p_utilisation/

### Une seule règle, la plus prudente des deux (29 décembre 2026)

Deux fichiers disaient quand une entrée pourrait expirer, et se contredisaient : le calcul sur le journal (`echeance.ts`) et la recette en
jours (`simulation-conservation.ts`). Un même test joue 26 situations dans les deux (`tests/unit/revocations-conservation.test.ts`). Avant la
règle commune, 15 donnaient un verdict différent de celui attendu ici. « Laissait partir » : l'entrée pouvait expirer.

| Situation                                                    | Calcul sur le journal             | Recette en jours | Règle commune                                             |
| ------------------------------------------------------------ | --------------------------------- | ---------------- | --------------------------------------------------------- |
| Ancre de la veille, ou de trente jours                       | Laissait partir                   | Gardait          | Garde : au-delà de 26 h, l'ancre ne prouve plus rien      |
| Ancre dont le texte ne porte pas la date signée              | Laissait partir                   | Gardait          | Garde : seule l'entrée signée donne la date               |
| Sauvegardes arrêtées                                         | Laissait partir                   | Gardait          | Garde                                                     |
| Finalité juridique non levée                                 | Laissait partir                   | Gardait          | Garde, jusqu'à un écrit d'une personne qualifiée          |
| Copie sans date, datée du futur, ou finie avant d'être prise | Laissait partir                   | Gardait          | Garde                                                     |
| Marge illisible                                              | Ne la connaissait pas             | Gardait          | Garde                                                     |
| Copie détruite depuis plus que la marge                      | Gardait tant qu'elle était listée | Laissait partir  | Fin écrite, plus la marge ; sans fin connue, sans limite  |
| Aucune copie connue                                          | Gardait                           | Laissait partir  | Garde : une liste vide ressemble à un oubli               |
| Preuves encore en attente en base                            | Gardait                           | Laissait partir  | Garde                                                     |
| Retrait de dix jours, copie déjà finie                       | Gardait                           | Laissait partir  | Garde : 35 jours au moins, et la marge après chaque copie |
| Marge ramenée à zéro                                         | Gardait (35 jours)                | Laissait partir  | Garde : cinq jours au moins                               |
| Trente-cinquième jour, quelques heures après                 | Laissait partir                   | Laissait partir  | Garde : le dernier jour compte en entier                  |
| Inventaire non attesté, reprise en cours, suite trouée       | Gardait                           | Gardait          | Garde                                                     |

Ce que la règle donne :

- Une entrée n'est candidate que si elle a plus de 35 jours **et** qu'aucune copie plus ancienne qu'elle ne peut encore être restaurée, marge
  comprise. Une copie dont la fin est inconnue retient tout ce qui la suit, sans limite de temps, où qu'elle soit.
- Tout est gardé au moindre doute. Un geste ne se coupe pas en deux, et l'entrée que l'ancre désigne reste.
- Le journal raccourci donne exactement le même verdict pour chaque copie de l'inventaire. Une copie oubliée, plus ancienne que le point
  de départ, est déclarée non prouvée : elle reste fermée.
- « Candidate » veut dire « à réexaminer par une personne », jamais « à effacer ».
- **Limite** : l'inventaire, la fin de chaque copie et la levée juridique sont attestés par une personne. Le calcul ne les vérifie pas. Une
  copie oubliée ne rouvre rien, mais elle ne pourra plus servir.

## 3. Décisions demandées

1. Valider la durée après la revue juridique et une fois les sauvegardes réelles en place.
2. Désigner le poste de copie et les deux gardiens, puis réussir l'essai.
3. Plus tard, le stockage verrouillé, avec celui des sauvegardes. Aucune dépense n'est proposée ici.
