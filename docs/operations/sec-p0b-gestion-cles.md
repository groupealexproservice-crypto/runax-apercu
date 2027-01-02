# SEC-P0-B — Gestion des clés (décision D6)

**Procédure préparée le 2 janvier 2027. Rien n’est activé.** Décision D6 : préparer la génération, le stockage hors dépôt, la
rotation, la révocation et le double contrôle. Les deux responsables humains seront désignés plus tard. Aucun nom n’est inventé ici.

Complète `sec-p0b-gardiens-de-cles.md` et `sec-p0b-journal-revocations.md`.

## Responsables

| Rôle                               | Personne   | Désigné le | Dernier essai réussi |
| ---------------------------------- | ---------- | ---------- | -------------------- |
| Gardien 1                          | à désigner |            |                      |
| Gardien 2                          | à désigner |            |                      |
| Poste de copie, et qui s’en occupe | à désigner |            |                      |

Les noms peuvent rester hors de ce dépôt. Une clé n’y va jamais.

## Génération

1. Sur un poste hors du dépôt, hors de l’hébergeur de la base : `openssl rand -base64 32`, ou `npm run revocations -- generer-cle`.
2. La commande d’essai affiche la clé une fois et ne l’écrit pas. Elle refuse un journal d’accès placé dans le dépôt.
3. La clé du journal (`RUNAX_REVOCATIONS_CLE`) diffère de celle des sauvegardes (`RUNAX_SAUVEGARDE_CLE`).
4. Aucune clé réelle n’est produite dans cette livraison. Les essais n’utilisent que des clés tirées en mémoire.

## Stockage hors dépôt

- Gestionnaire de mots de passe, second facteur. Ni courriel, ni clavardage, ni papier au bureau, ni Git.
- Chaque gardien a la clé entière. Une seule suffit pour reprendre, donc chacune peut aussi tout lire.
- La clé n’est pas rangée sur le poste de copie, ni avec le témoin, ni avec ses copies, ni avec les sauvegardes.
- Chez l’hébergeur : variable d’environnement seulement, jamais dans le dépôt.

## Double contrôle

Tout geste sensible (génération destinée à un essai humain, rotation, révocation, purge d’essai) exige deux gardiens distincts.
Tant qu’ils sont « à désigner », la commande refuse. Les essais automatisés utilisent `gardien-essai-a@example.test` et
`gardien-essai-b@example.test` : ce ne sont pas des personnes.

## Rotation

1. Tirer une nouvelle clé, la remettre aux deux gardiens, hors dépôt.
2. Placer la nouvelle dans `RUNAX_REVOCATIONS_CLE`, l’ancienne en tête de `RUNAX_REVOCATIONS_CLES_PRECEDENTES`.
3. Redémarrer toutes les instances. `npm run revocations -- etat`, puis une copie hors hébergement.
4. L’ancienne clé reste nécessaire pour lire ce qu’elle a chiffré, aussi longtemps que le journal.

Essai automatisé, clés de test : `npm run revocations -- rotation-essai --gardien-a <id> --gardien-b <id>`.
Il vérifie que les anciennes entrées restent lisibles, que les nouvelles sont signées par la nouvelle clé, et que l’ancienne n’écrit plus.

## Révocation d’une clé

- Au départ d’un gardien : le remplacer (toujours « à désigner » tant que la direction n’a pas nommé), puis changer de clé le jour même.
- Une clé révoquée ne signe plus la suite. Elle lit encore ce qu’elle a chiffré : on suppose qu’un ancien gardien peut encore lire les copies d’avant.
- Clé perdue : plus aucune preuve. Clé volée avec un accès en écriture au témoin : seules les ancres déjà parties le montreraient.

## Journal d’accès

Les commandes d’essai peuvent écrire `--journal-acces <fichier hors dépôt>`. Une ligne dit l’instant, l’action, le résultat et les
gardiens d’essai. Elle ne contient jamais la clé.

## Ce qui reste bloqué

- Désignation des deux gardiens et du poste de copie.
- Remise réelle des clés, hors dépôt.
- Essai humain de rotation et de contre-vérification.
- Activation du journal avec des données réelles.
