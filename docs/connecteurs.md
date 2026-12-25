# Connecteurs : recevoir les sorties d'un service

Un service connecté (montre, application) envoie au serveur des messages signés : une activité créée, corrigée ou supprimée, un accès retiré. Cette page dit comment les écrire, ce que le serveur répond et ce qu'il en fait.

**Un seul connecteur existe : celui d'essai.** Il est éteint par défaut, refusé en production, et ne reçoit que des sorties fictives. Strava, Garmin, COROS, Suunto, Polar, Apple Santé et Health Connect ne sont pas branchés, et le site le dit. En attendant, un fichier FIT, GPX ou TCX exporté d'une montre s'importe depuis les outils.

## Essayer

1. Produire un secret, l'écrire dans `.env.local` (`RUNAX_CONNECTEUR_ESSAI_SECRET=…`), puis relancer le serveur :

   ```bash
   openssl rand -hex 32
   ```

2. Dans Mon espace › Connexions, « Connecter ». La carte affiche un compte d'essai, `essai-` et douze caractères.
3. Envoyer un message, avec ce compte. Le secret est lu dans l'environnement ; il ne s'affiche jamais :

   ```bash
   RUNAX_CONNECTEUR_ESSAI_SECRET=… npm run connecteur:essai -- --compte essai-0a1b2c3d4e5f --km 5,2 --minutes 26
   ```

| Option       | Effet                                                                                   | Par défaut              |
| ------------ | --------------------------------------------------------------------------------------- | ----------------------- |
| `--compte`   | Compte d'essai lu sur la carte                                                          | obligatoire             |
| `--geste`    | `activite` (créée ou corrigée), `suppression`, `retrait` (accès retiré chez le service) | `activite`              |
| `--activite` | Identifiant de l'activité : le même corrige, un autre ajoute                            | `activite-fictive`      |
| `--km`       | Distance                                                                                | 5                       |
| `--minutes`  | Durée                                                                                   | 30                      |
| `--sport`    | Mot du service (`running`, `trail_running`, `walking`…)                                 | `running`               |
| `--nom`      | Titre de la sortie                                                                      | « Sortie fictive »      |
| `--debut`    | Départ, avec son fuseau (`2026-12-24T09:00:00-05:00`)                                   | il y a deux heures      |
| `--repeter`  | Envoie ce même message n fois en même temps (100 au plus)                               | 1                       |
| `--serveur`  | Serveur de cette machine ; un autre est refusé                                          | `http://localhost:3000` |

## Le message

`POST /api/integrations/essai/webhook`, en JSON, 64 Ko au plus :

```json
{
  "id": "evenement-1042",
  "compte": "essai-0a1b2c3d4e5f",
  "type": "activite.enregistree",
  "emisLe": "2026-12-24T14:05:00Z",
  "activite": {
    "id": "a-77",
    "nom": "Sortie du matin",
    "sport": "running",
    "debut": "2026-12-24T12:30:00Z",
    "fuseau": "America/Montreal",
    "dureeS": 1560,
    "distanceM": 5200,
    "deniveleM": 40
  }
}
```

- `type` : `activite.enregistree`, `activite.supprimee` (l'activité n'a que son `id`) ou `acces.retire` (sans activité).
- `id` : identifiant du message, 200 caractères au plus. C'est lui qui fait qu'un message envoyé dix fois ne compte qu'une fois.
- `emisLe` : instant du changement chez le service. Il range les messages, arrivés dans n'importe quel ordre.
- Les heures portent leur fuseau (`Z` ou `-05:00`) ; sinon le message est refusé. Durée en secondes, distance et dénivelé en mètres.
- Ni position, ni fréquence cardiaque : ces champs, s'ils sont envoyés, ne sont pas lus.

**Signature** : en-tête `x-connecteur-signature: t=<secondes>,v1=<empreinte>`. L'empreinte est le HMAC-SHA-256, en hexadécimal, de `<secondes>.<corps exact>`, avec le secret. Un message signé il y a plus de cinq minutes est refusé : une copie interceptée ne sert plus.

| Réponse | Sens                                                                    | Que faire                      |
| ------- | ----------------------------------------------------------------------- | ------------------------------ |
| 200     | Message gardé, ou déjà reçu                                             | Rien                           |
| 400     | Message illisible, ou daté de plus de dix minutes dans le futur         | Corriger le message            |
| 401     | Signature absente, fausse ou trop ancienne                              | Signer de nouveau              |
| 404     | Connecteur inconnu ou fermé                                             | Vérifier l'adresse, le secret  |
| 413     | Plus de 64 Ko                                                           | Réduire le message             |
| 503     | Message non gardé (base indisponible) ; `retry-after` dit quand revenir | L'envoyer de nouveau, tel quel |

La réponse ne dit jamais si un compte existe : un compte inconnu reçoit aussi 200, et rien n'est gardé de l'activité.

## Ce que le serveur en fait

1. **Garder, puis appliquer.** Le message est inscrit une seule fois (contrainte d'unicité sur le service et l'identifiant), puis appliqué dans une transaction, sous le verrou du compte.
2. **L'instant du service décide.** Un message plus ancien que le dernier appliqué à la même activité est laissé de côté.
3. **La personne a le dernier mot.** Une sortie supprimée au journal ne revient pas. Une sortie dont elle a corrigé la date, l'activité, le terrain, la distance, la durée ou le dénivelé garde ses chiffres. Le titre, le type de séance, les notes et le ressenti ne sont jamais remplacés.
4. **Une suppression chez le service se suit**, même sur une sortie corrigée. Si le service rétablit l'activité ensuite, elle revient.
5. **Les bornes d'une saisie à la main s'appliquent.** Une activité sans distance ou hors limites n'entre pas ; si elle corrige une sortie existante, cette sortie reste comme elle était.
6. **Une activité que le service ne nomme pas devient « autre »** : elle ne compte pas comme une course tant que la personne ne l'a pas dit.
7. **Tout se recalcule.** Challenges, semaines ouvertes et totaux suivent dans la même transaction. Une semaine close ne bouge plus.

Une même sortie importée d'un fichier et reçue d'un service ne compte qu'une fois : c'est la règle des doublons du journal (`lib/domain/doublons.ts`).

### Quand un message échoue

Un essai a lieu tout de suite, puis après 1, 5, 15 et 60 minutes. Après cinq échecs, le message attend l'équipe dans Administration › Messages des connecteurs : le relancer, ou l'abandonner (son contenu s'efface). Les deux gestes sont inscrits au journal de l'équipe. La page ne montre ni la personne, ni l'activité. La carte de la personne dit, elle, combien de messages attendent ou ont échoué.

Un message traité perd aussitôt son contenu. La trace restante (service, identifiant, instant, résultat) s'efface après 30 jours.

### Quand l'accès est retiré

La personne le retire en deux gestes, avec ou sans les sorties déjà reçues. Le service peut aussi l'annoncer. Dans les deux cas, ce qui attend encore est effacé et rien n'entre plus. Une nouvelle connexion retrouve le même compte d'essai.

## Changer le secret

1. Écrire les deux secrets, séparés par une virgule, le nouveau d'abord, puis relancer le serveur : les deux sont acceptés.
2. Faire signer le service avec le nouveau.
3. Retirer l'ancien, puis relancer.

Vider la variable ferme le connecteur : son adresse répond 404, et la carte reste visible pour qui l'a déjà utilisé, avec le geste pour retirer l'accès.

## Brancher un vrai service : ce qu'il faut

Rien de ce qui suit n'est commencé. Chaque point demande l'accord d'Alexandre et du service.

1. **L'approbation du service** et la lecture de ses conditions : affichage de sa marque, durée de garde, usages interdits, quotas. Pour Strava, voir plus bas.
2. **Une vraie liaison de compte** : page d'autorisation du service au lieu du compte tiré au sort, jetons chiffrés dans la base avec une clé gardée ailleurs, et renouvelés.
3. **Une traduction** de ses messages vers `EvenementRecu` (`lib/domain/connecteurs.ts`) et de sa signature. Le reste (unicité, ordre, reprises, suppressions, compteurs) est déjà commun à tous.
4. **Le retrait dans l'autre sens** : prévenir le service quand la personne retire son accès ici.
5. **Les textes** : politique, registre (T24), évaluation des facteurs relatifs à la vie privée, surtout si les données viennent de l'extérieur du Québec.

### Strava : ce que permet sa politique

[Politique de l'API](https://www.strava.com/legal/api_policy) en vigueur depuis le 1er juin 2026, lue le 25 décembre 2026. Elle peut changer : la relire avant toute décision, avec un conseil.

| Article    | Ce qu'il dit                                                           | Ce que cela change ici                                                              |
| ---------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 6.2 et 6.4 | aucune donnée gardée plus de sept jours                                | un journal, un record ou un récap ne peuvent pas reposer sur elle                   |
| 5.4        | aucune statistique, même anonyme ; aucun mélange avec d'autres données | dehors des challenges, des classements, des indicateurs, de la charge et des bilans |
| 2.3        | chaque donnée visible par la personne seule                            | invisible pour le coach, le club et les membres                                     |
| 5.3        | aucun usage d'intelligence artificielle                                | jamais transmise à l'assistant                                                      |
| 5.8        | aucun frais pour ce que Strava fournit déjà                            | à examiner avec l'abonnement                                                        |
| 5.2        | aucun usage concurrent de Strava                                       | à examiner : le site a une communauté et des challenges                             |
| 6.6        | la personne peut toujours exporter elle-même ses données               | ses fichiers s'importent ici, sans passer par l'API                                 |

Un branchement à Strava apporterait donc peu et engagerait beaucoup. L'import d'un fichier, ou un autre service, sert mieux un journal qui dure.

Apple Santé et Health Connect ne sont pas des services en ligne : leurs données restent dans le téléphone. Seule une application installée depuis la boutique d'Apple ou de Google, avec l'accord donné dans le téléphone, peut les lire. Le site ne le peut pas.
