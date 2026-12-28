# Retour arrière : l'application

_Répété en local le 28 décembre 2026, jamais chez un hébergeur. Rien ici n'est autorisé d'avance : chaque geste sur le site en service demande l'accord du dirigeant._

> **Une migration passée ne se défait pas.** L'ancienne version refuse alors la base. Il n'y a plus de retour de l'application : le défaut se corrige par une **nouvelle version**.

## Quand

Le site ne démarre plus, la connexion échoue, ou une page montre les données d'une autre personne. Dans ce dernier cas, arrêter l'application d'abord, chercher ensuite.

## Peut-on revenir ?

Comparer les deux versions, depuis une copie du dépôt :

```bash
git diff --name-only <ancien> <nouveau> -- db/migrations
```

| Réponse                         | Que faire                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------- |
| Aucun fichier                   | Redéployer l'ancien commit, sur la même base                                  |
| Au moins un fichier             | Garder la base, préparer une correction, la livrer comme une nouvelle version |
| Il n'y a pas d'ancienne version | C'est la première mise en ligne : suivre `docs/operations/retour-dns.md`      |

Ne jamais lancer une ancienne version sur une copie restaurée : `docs/operations/retour-base.md`.

## Gestes

1. Noter l'heure et le commit en service.
2. Redéployer l'autre version chez l'hébergeur, construite avec `RUNAX_COMMIT` : l'empreinte servie devient vérifiable.
3. Vérifier `/api/sante` : 200.
4. Lancer `node scripts/verifier-mise-en-ligne.mjs --commit <empreinte>` depuis ce même commit.
5. Se connecter avec un compte fictif, ouvrir le journal, se déconnecter.

## Durées mesurées

Machine de développement chargée, 330 à 348 lignes fictives.

| Étape                                                         | Même schéma | Schéma changé (6 migrations)     |
| ------------------------------------------------------------- | ----------- | -------------------------------- |
| Service coupé pendant la mise à jour, copie chiffrée comprise | 1,2 s       | 4,0 s                            |
| Retour à l'ancienne version, santé vérifiée                   | **1,0 s**   | **Impossible** : refusé en 0,8 s |
| La nouvelle version reprend sur la même base                  | Sans objet  | 1,2 s, base intacte              |
| Construire une version                                        | 50 à 53 s   | 50 à 53 s                        |

Le délai de l'hébergeur s'ajoute. Il n'est pas mesuré : à relever sur son adresse provisoire, avant l'ouverture.

## Avant l'ouverture

- Régler **`CONTACT_EMAIL`**. Sinon la page Contact annonce une adresse à venir, alors que quatre anciens liens de la boutique y mènent.
- Régler `RUNAX_STOCKAGE=postgres` : oublié, le serveur démarre sur un fichier local.
- Garder l'ancienne version construite, prête à repartir.
- Refaire la répétition sur les deux commits exacts : `node scripts/repeter-mise-en-ligne.mjs --commit <nouveau> --precedent <ancien>`.
