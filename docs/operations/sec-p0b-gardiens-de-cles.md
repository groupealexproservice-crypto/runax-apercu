# SEC-P0-B — Poste de copie et deux gardiens de clés

**Procédure préparée le 29 décembre 2026. Rien n'est activé.** Alexandre Ben Amor désigne le poste et les gardiens ; personne d'autre ne
le fait à sa place. Tant qu'ils n'ont pas réussi l'essai ci-dessous, le journal reste éteint.

## À remplir par la direction

| Rôle                               | Personne ou machine | Désigné le | Dernier essai réussi |
| ---------------------------------- | ------------------- | ---------- | -------------------- |
| Gardien 1                          | `[À DÉSIGNER]`      |            |                      |
| Gardien 2                          | `[À DÉSIGNER]`      |            |                      |
| Poste de copie, et qui s'en occupe | `[À DÉSIGNER]`      |            |                      |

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

1. Copier : `npm run revocations -- copier --vers <dossier du poste>`.
2. Vérifier : `npm run revocations -- verifier --de <dossier du poste>`. Cette commande n'a pas besoin de la base et n'écrit rien.
3. Reporter la ligne d'ancre affichée dans `RUNAX_REVOCATIONS_ANCRE` et dans le registre de l'équipe.

**Si un jour est sauté**, l'ancre dépasse 26 heures : elle est périmée. Le site en marche continue, mais **il ne redémarrera pas** tant que
l'ancre n'est pas reportée. Ce qu'une ancre prouve :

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
2. Le **gardien 1**, seul, vérifie la copie, puis lance `fermer-acces` sur une sauvegarde restaurée. La preuve doit être complète et la
   copie rester en quarantaine.
3. Le **gardien 2** refait l'étape 2, sans l'aide du premier.
4. On retire un fichier de la copie : `verifier` doit la refuser.
5. On note la durée de chaque reprise. Elle confirme, ou non, la marge de 5 jours.

Les étapes 1, 2 et 4 passent en automatique avec la vraie commande, sur JSON et PostgreSQL (`tests/partages/revocations-reprise.ts`). Cela
ne prouve ni qu'un gardien est disponible, ni que le poste est sûr : seul l'essai par des personnes le fera.
