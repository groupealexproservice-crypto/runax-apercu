# SEC-P0-B — Poste de copie et deux gardiens de clés

**Procédure préparée le 29 décembre 2026. Rien n'est activé.** Alexandre Ben Amor désigne le poste et les gardiens ; personne d'autre ne
le fait à sa place. Tant qu'ils n'ont pas réussi l'essai ci-dessous, le journal reste éteint.

Décision D6 (2 janvier 2027) : la procédure de gestion des clés est dans `sec-p0b-gestion-cles.md`. Les deux responsables humains
restent **à désigner**. Aucun nom n’est inventé.

## À remplir par la direction

| Rôle                               | Personne ou machine | Désigné le | Dernier essai réussi |
| ---------------------------------- | ------------------- | ---------- | -------------------- |
| Gardien 1                          | à désigner          |            |                      |
| Gardien 2                          | à désigner          |            |                      |
| Poste de copie, et qui s'en occupe | à désigner          |            |                      |

Les noms peuvent rester hors de ce dépôt, qui est public. Une clé, un fichier du témoin ou une ancre de production n'y va jamais.

## Conditions

**Les gardiens**

- Deux personnes, joignables séparément. Chacune a **la clé entière** : une seule suffit pour reprendre, donc chacune peut aussi tout lire.
- La clé est dans un gestionnaire de mots de passe protégé par un second facteur. Ni courriel, ni clavardage, ni papier au bureau.
- Aucun des deux ne garde la clé sur le poste de copie.
- **Au départ d'un gardien** : le remplacer, puis changer de clé le jour même (`sec-p0b-journal-revocations.md`). L'ancienne clé reste
  nécessaire pour lire les anciennes entrées ; il faut donc supposer qu'il peut encore lire les copies faites avant.

**Le poste**

- Disque chiffré, session protégée, mises à jour faites. Il n'héberge ni la base, ni ses sauvegardes, ni les clés.
- Hors de l'hébergeur, y compris de son second disque : un compte fermé ou piraté emporterait les deux.
- La copie est chiffrée, mais le poste doit avoir la clé en mémoire le temps de la copie. Le gardien la saisit et ne l'enregistre pas.
- La copie sort du serveur par un accès réservé à ce geste, à définir avec l'hébergeur. **Ce point n'est pas construit.**

## Chaque jour

**Qui** : la personne qui s'occupe du poste. **Quand** : à heure fixe, car une ancre vaut 26 heures.

1. **Prendre les ancres, avant de copier.** Enregistrer dans `ancres.log` les lignes `runax:revocations-ancre` du journal du serveur
   écrites depuis la dernière fois.
2. **Copier** : `npm run revocations -- copier --vers <dossier du poste>`. Réussi : « 0 en désaccord, 0 illisible(s) à la source, 0
   disparue(s) de la source », code 0.
3. **Vérifier** : `npm run revocations -- verifier --de <dossier du poste> --journal ancres.log`. Réussi : « Copie lisible, suite
   entière. », puis « Retraits prouvés jusqu’à … », il y a moins de deux heures, code 0.
4. **Reporter** la dernière ligne de `ancres.log`, entière, dans `RUNAX_REVOCATIONS_ANCRE` et au registre de l'équipe, avec la date et le
   nom.

Les ancres viennent du journal du serveur, jamais de la copie : une copie qui a perdu sa fin se donnerait raison à elle-même.

**Si un jour est sauté**, l'ancre dépasse 26 heures : elle est périmée. Le site en marche continue, mais **il ne redémarrera pas** tant que
l'ancre n'est pas reportée. **Un courriel le rappelle** : toutes les 15 minutes, l'hébergeur lance
`npm run revocations -- etat --alerter --toutes-les 15`, avec les réglages du prochain démarrage. L'équipe est prévenue dans la dernière heure,
à chaque lancement, puis environ une fois par heure tant que le démarrage serait refusé. Il reste au moins 43 minutes au premier courriel, 13 si deux
envois se perdent (« Marge de l'avertissement », `sec-p0b-journal-revocations.md`).
Reportée tous les jours à la même heure, l'ancre ne déclenche rien. Le serveur en marche, lui, ne peut pas prévenir : il ne lit ses
réglages qu'en démarrant et ignore si l'ancre a été reportée.

Ce qu'une ancre prouve :

| Situation                                | Prouvé jusqu'à        | Ce qui reste inconnu                                         |
| ---------------------------------------- | --------------------- | ------------------------------------------------------------ |
| Témoin entier, ancre à jour              | La dernière ancre     | Rien jusqu'à elle                                            |
| Témoin entier, ancre périmée             | L'ancre périmée       | On voit les retraits suivants, sans savoir s'ils y sont tous |
| Fin du témoin effacée, ancre à jour      | Rien : perte détectée | Tout est tenu pour inconnu                                   |
| **Fin du témoin effacée, ancre périmée** | L'ancre périmée       | **Le retrait effacé n'apparaît nulle part**                  |

Dans les quatre cas, une copie restaurée par la commande prévue reste en quarantaine. Une base ramenée en arrière **sans** cette
commande, par un outil de l'hébergeur par exemple, est refusée au démarrage dans ces quatre cas aussi. **Il reste un trou** : si la base
et le témoin reviennent ensemble à un moment qui suit l'ancre des réglages, et que cette ancre a moins de 26 heures, le serveur démarre et
les retraits de l'intervalle sont perdus. Plus l'ancre est récente, plus le trou est petit. Après toute intervention de l'hébergeur sur la
base ou le disque, reporter d'abord la dernière ligne d'ancre gardée **ailleurs que chez lui**, puis redémarrer.

## Contre-vérifier la copie, sans la base

| Question | Réponse                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| Qui      | Un gardien de clé qui n'a pas fait la copie                                                                        |
| Quand    | Avant l'activation, puis chaque semaine et après toute alerte (proposition, à valider)                             |
| Où       | Un ordinateur qui n'est ni le poste, ni le serveur, avec le code à la version en service (`npm ci`)                |
| Avec     | Un double de la copie, la clé, et la dernière ligne d'ancre du registre. Ni la base, ni le serveur ne sont ouverts |

1. Copier sur cet ordinateur un double du dossier du poste.
2. Lire la dernière ligne d'ancre au registre, sans la demander à la personne qui a fait la copie.
3. Saisir la clé sans qu'elle reste dans l'historique, vérifier, puis l'oublier :

   ```bash
   read -rs RUNAX_REVOCATIONS_CLE && export RUNAX_REVOCATIONS_CLE
   npm run revocations -- verifier --de <dossier> --ancre "<ligne du registre>"; echo "code $?"
   unset RUNAX_REVOCATIONS_CLE
   ```

4. Noter au registre la date, le nom, l'heure affichée et le code. Effacer le double.

**C'est réussi si les trois sont vrais** : « Copie lisible, suite entière. » ; « Retraits prouvés jusqu’à … » donne l'heure de la ligne du
registre ; code 0. Sinon :

| Réponse                     | Ce que c'est                                                               | Quoi faire                                                                                |
| --------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| « ancre … : non retrouvée » | La copie est plus vieille que la ligne, ou sa fin a disparu                | Refaire la routine du jour. Même réponse : prévenir RUNAX et ne pas redémarrer le serveur |
| « ancre … : date changée »  | La ligne du registre a été retouchée                                       | La reprendre dans le journal du serveur et prévenir RUNAX                                 |
| « Ancre périmée »           | Plus de 26 heures : routine non faite, ou serveur qui n'écrit plus d'ancre | Faire la routine ; vérifier que le serveur et son témoin répondent                        |
| « Heure douteuse »          | L'horloge de cet ordinateur retarde, ou celle du serveur a avancé          | Régler l'heure et recommencer                                                             |
| « entrée … : illisible »    | Fichier abîmé, ou mauvaise clé                                             | Vérifier la clé, puis refaire le double                                                   |
| « Cette clé n’ouvre pas … » | La clé d'un autre journal, ou une confirmation abîmée                      | Même geste                                                                                |
| « Refus : … »               | Un chemin, une option ou la clé manque                                     | Corriger et relancer                                                                      |

**Cela prouve** que tous les retraits faits jusqu'à l'heure affichée sont dans la copie, et que personne sans la clé ne les a changés.
**Cela ne prouve pas** ce qui a suivi cette heure, ni l'honnêteté d'une personne qui a la clé : la même clé sert à vérifier et à écrire.

## Après un arrêt long

Quand le site est resté arrêté plus de 26 heures, il refuse de démarrer (« ancre périmée »). **Jamais pour une base restaurée** : elle suit
`docs/sauvegardes.md` et reste en quarantaine.

1. **La personne qui déploie** lit l'heure de l'arrêt chez l'hébergeur ou dans le journal du serveur, jamais dans la base.
2. Elle cherche dans le journal du serveur la dernière ligne `runax:revocations-ancre`, et la met dans `RUNAX_REVOCATIONS_ANCRE`.
3. **RUNAX** confirme par écrit que la base et le témoin n'ont été ni restaurés, ni ramenés en arrière, ni remplacés.
4. La personne qui déploie lance `npm run revocations -- apres-arret --depuis <heure de l'arrêt>`, en UTC, comme `2026-12-28T10:00:00Z`.
5. Réponse « Journal daté. » : mettre la ligne affichée dans `RUNAX_REVOCATIONS_ANCRE` et dans le registre, puis lancer `etat`.
6. `etat` répond « La base et son témoin concordent. » : redémarrer.

Toute autre réponse : ne rien relancer, le site reste fermé et RUNAX décide. « Plus de deux heures avant l’arrêt déclaré » veut dire que
la base est plus ancienne que l'arrêt, ou que le témoin était déjà en panne : dans les deux cas, des retraits peuvent manquer.

## Essai avant activation, puis tous les trois mois

Sur des données fictives, avec une clé d'essai :

1. Le poste reçoit une copie. L'hébergement d'essai est ensuite détruit en entier.
2. Le **gardien 1**, seul, contre-vérifie la copie comme ci-dessus, puis lance `fermer-acces` sur une sauvegarde restaurée. La preuve doit être complète et la
   copie rester en quarantaine.
3. Le **gardien 2** refait l'étape 2, sans l'aide du premier.
4. On retire un fichier de la copie : `verifier` doit la refuser.
5. On redémarre avec une ancre de plus de 26 heures : le serveur doit refuser, puis démarrer une fois la procédure suivie.
6. On note la durée de chaque reprise. Elle confirme, ou non, la marge de 5 jours.

Les étapes 1, 2, 4 et 5 passent en automatique avec la vraie commande (`tests/partages/revocations-reprise.ts` et
`revocations-fraicheur.ts`, sur JSON et PostgreSQL ; `tests/unit/revocations-copie-verifiee.test.ts`, sans base). Cela ne prouve ni qu'un gardien est disponible, ni que le poste est sûr : seul l'essai par des personnes le fera.
