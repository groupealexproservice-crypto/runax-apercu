# Préproduction privée sur un serveur déjà payé

**Prête, essayée en local, installée nulle part.** L'installer demande l'accord écrit du fondateur. Elle ne coûte rien de plus : elle
s'ajoute à un serveur Docker où Traefik sert déjà une autre application, sans y toucher.

Elle ne contient que des comptes fictifs. Elle ne sert pas de production : ce serveur est hors du Canada, seul, sans base gérée
(décisions D3 et D4, `docs/operations/infrastructure-runax-ca.md`).

## Ce qu'elle garantit

| Règle                            | Comment                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Rien ne se lit sans mot de passe | Traefik le demande avant toute page, tout fichier, toute API et tout courriel                                     |
| Rien n'est indexé                | `noindex` sur chaque réponse, refus compris, en plus du réglage du site                                           |
| Rien n'est ouvert au dehors      | aucun port ; la base n'est que sur un réseau sans sortie                                                          |
| L'autre application ne bouge pas | projet, réseaux, volumes et noms à part ; mémoire, processeur et processus bornés pour chaque service             |
| Aucun courriel ne part           | tout arrive dans un capteur local, sous `/courriels/` ; seul `example.test` est permis                            |
| Aucun paiement                   | les drapeaux sont fermés ; les garde-fous du site refusent de démarrer s'ils s'ouvrent ou si l'on vise `runax.ca` |

La pile est `infra/preproduction/compose-serveur-existant.yml` : 8 192 caractères au plus, aucune image à construire d'avance.
`npm run preprod:verifier` et `tests/unit/preproduction-serveur.test.ts` relisent ces règles.

## Comment la version arrive sur le serveur

Au premier démarrage, un conteneur de l'image officielle `node:22-bookworm` prend **un commit précis** du dépôt public, installe ses
dépendances, construit le site, puis s'arrête. Git vérifie que la source est bien ce commit. Aucun compte ni registre à ouvrir. Le site
s'ouvre ensuite sur ce dossier, en lecture seule. Chaque page porte l'empreinte du commit servi.

## Installer (après l'accord écrit)

1. **Lire sur le serveur**, sans rien changer : le réseau Docker de Traefik, le nom de son entrée HTTPS (souvent `websecure`) et celui de
   son résolveur de certificats. Les trois sont dans les réglages de l'application déjà servie.
2. **Choisir le nom** de la préproduction : un sous-nom, jamais celui du serveur ni `runax.ca`. Un nom en `runax.ca` demande un
   enregistrement DNS, donc un second accord écrit.
3. **Tirer les réglages**, sur un poste sûr. Les secrets ne s'écrivent nulle part ailleurs :

   ```
   npm run -s preprod:reglages -- --commit <sha complet, publié> --hote <nom> --reseau <réseau> --resolveur <nom>
   ```

   Garder le mot de passe affiché dans un gestionnaire. Il n'est pas dans les réglages : seule son empreinte y est.

4. **Créer le projet `runax-preprod`** dans l'outil Docker du serveur : le contenu de la pile, puis les variables affichées. En ligne de
   commande : `docker compose -p runax-preprod --env-file <réglages> -f compose-serveur-existant.yml up -d`.
5. **Attendre la construction** (journal de `runax-construction`), puis lire le mot de passe commun des comptes fictifs dans le journal de
   `runax-donnees`. Il ne s'y écrit qu'une fois.
6. **Contrôler** : l'adresse demande un mot de passe ; avec lui, le site s'ouvre ; l'autre application répond comme avant.

Deux réglages facultatifs : `RUNAX_PREPROD_ENTREE` si l'entrée HTTPS ne s'appelle pas `websecure` ; `RUNAX_PREPROD_RESEAU_EXISTANT=false` si
Traefik utilise le réseau du serveur (`network_mode: host`) : la pile crée alors elle-même le réseau nommé.

## Changer de version, revenir, retirer

- **Changer** : remplacer `RUNAX_PREPROD_COMMIT`, relancer. Le site est absent pendant la construction ; les comptes fictifs restent.
- **Revenir** : remettre l'ancien commit, si le schéma n'a pas changé. Sinon, retirer et réinstaller : les données sont fictives.
- **Retirer tout**, sans toucher au reste :

  ```
  docker compose -p runax-preprod down --volumes --remove-orphans
  ```

  Restent trois images officielles sans effet. `docker image rm node:22-bookworm postgres:16 axllent/mailpit:v1.35.1` les enlève ; Docker
  refuse si une autre application s'en sert. Ne jamais employer `--rmi all` ni `docker system prune` sur ce serveur.

## Essai du 30 décembre 2026

Joué en local, dans un réseau isolé, à côté d'une fausse « autre application » servie par un vrai Traefik 3.8.3 réglé comme à l'usine. Machine
d'essai : 4 cœurs à 2,30 GHz et 16 Go, partagée. **Ces durées ne disent pas celles du vrai serveur.**

| Mesure                                                | Résultat                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| Trois images officielles                              | 2,3 Go sur le disque                                                  |
| Première installation, images présentes               | 90 s jusqu'au site sain, dont 78 s de construction                    |
| Mémoire au plus fort de la construction               | 1,3 Go pour les programmes, 1,7 Go avec les fichiers en cours d'usage |
| Mémoire en service, après deux parcours de navigateur | 195 Mo : site 134, base 52, courriels 9                               |
| Disque                                                | 0,9 Go pour la version, 0,1 Go pour la base                           |
| Passer de `0baa89d7` à `afcdf3cb`                     | 88 s sans site, une seule version gardée                              |
| Retrait complet                                       | 4 s, aucun conteneur, volume ni réseau restant                        |

Vérifié, sans aucun échec : 17 adresses refusées sans mot de passe, fichiers, API et courriels compris ; 9 ouvertes avec lui ;
connexion, inscription et offre fermée dans un navigateur, sur ordinateur et téléphone ; base injoignable depuis le réseau de Traefik ;
refus de démarrer si l'on vise `runax.ca`, l'indexation, un paiement ou un courriel sans liste permise ; retour seul après un
redémarrage du serveur ; courriels captés ; Traefik sur un réseau Docker ou sur celui du serveur ; autre application identique, mêmes
conteneurs et même heure de démarrage, avant et après l'installation comme le retrait.

## Limites

- **Le réseau de Traefik est partagé.** Une application déjà installée sur ce serveur peut joindre le site sans le mot de passe. C'est une
  des raisons de n'y mettre que des données fictives.
- **Aucune sauvegarde** : données fictives, à recréer. Le journal des révocations n'y est pas activé.
- **La construction prend du processeur** : une fois et demie un cœur au plus, sur les deux du serveur. La faire à une heure calme.
- Les noms du réseau, de l'entrée et du résolveur du vrai serveur, la suppression par le bouton de l'hébergeur et le certificat public
  n'ont pas été essayés.
