# SEC-P0-B — Preuve durable des retraits : options, pertes, garanties

**NO-GO maintenu.** Étude du 27 décembre 2026. Rien ici n'autorise à effacer une donnée réelle, à ouvrir une copie restaurée ou
à engager une dépense. Directive du dirigeant : la quarantaine reste tant que les retraits ne sont pas réconciliés de façon
vérifiable.

## Conclusion

1. **Aujourd'hui, aucune preuve durable et indépendante n'est démontrable.** Si la base est perdue, la copie reste fermée.
2. **Si l'ancienne base est encore lisible** (retour arrière, migration ratée), elle est la meilleure preuve : aucune donnée
   n'est à effacer au hasard. C'est construit et testé, sur des données fictives.
3. **Si elle est perdue**, l'option la moins chère est le journal numéroté avec battement (option C). Il est construit et testé depuis
   le 28 décembre 2026, avec un témoin chiffré hors de la base, et pas activé (`sec-p0b-journal-revocations.md`). Il reste à
   choisir où garder ce témoin, hors de l'hébergeur.

## Ce qui est construit

| Commande, sur une copie en quarantaine     | Accès       | Données de santé                                                 |
| ------------------------------------------ | ----------- | ---------------------------------------------------------------- |
| `fermer-acces --appliquer`                 | Tous fermés | **Toutes gardées**, sans accès                                   |
| `fermer-acces --ancienne-base --appliquer` | Tous fermés | Effacées seulement pour les retraits prouvés par l'ancienne base |
| `fermer-acces --effacer-sante --appliquer` | Tous fermés | Effacées pour tout le monde                                      |

- Sans `--appliquer`, rien n'est écrit.
- **Un seul compte non fictif dans la copie, et tout est refusé** (`suppressions` compris). Le code ne permet donc aucun
  effacement réel. Lever ce refus demandera une décision écrite et un changement relu.
- La source et la sauvegarde chiffrée ne changent pas : leurs empreintes sont comparées avant et après par les tests.

## Comparatif

« Fenêtre » : retraits qui peuvent échapper à la preuve.

| Option                                                                      | Coût                                        | Fenêtre                                                               | Données perdues sans raison                          | Garantie                                                                                   | État                                    |
| --------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------- |
| **A. Tout fermer, tout garder**                                             | 0 $                                         | Sans objet : rien ne s'ouvre                                          | Aucune                                               | Rien n'est exposé, mais la copie ne peut pas servir                                        | Construit, réglage par défaut           |
| **B. Ancienne base lisible**                                                | 0 $                                         | Aucune jusqu'à son arrêt, si elle est entière et qu'elle n'écrit plus | Aucune                                               | La plus forte. Inutile si la base est perdue                                               | Construit                               |
| **C. Journal du serveur numéroté, avec battement**                          | 0 $ si l'hébergeur garde assez les journaux | Du dernier battement reçu à la panne                                  | Aucune hors de la fenêtre                            | Trou détecté, fin de fenêtre connue. Journal non signé, chez le même hébergeur que la base | À construire                            |
| **D. Liste chiffrée copiée hors de l'hébergeur** (poste de l'équipe)        | 0 $, plus un geste ou une tâche             | Depuis la dernière copie : jusqu'à 24 h par jour de copie             | Aucune hors de la fenêtre                            | Vraie séparation des pannes, mais dépend d'une personne et d'un poste                      | À construire                            |
| **E. Sauvegardes plus fréquentes**                                          | 0 $ de licence ; stockage à chiffrer        | Depuis la dernière sauvegarde                                         | Aucune                                               | Réduit la fenêtre, ne prouve rien                                                          | Réglage                                 |
| **F. Seconde autorité indépendante** (`sec-p0b-durable-proof-reference.md`) | Service à payer, montant non chiffré        | Aucune, si la réservation précède l'écriture                          | Aucune                                               | La seule qui couvre la perte de la base                                                    | Modèle de test seulement                |
| **G. Tout effacer**                                                         | 0 $                                         | Sans objet                                                            | Fréquences cardiaques, bilans et alertes de **tous** | Aucun retrait de santé ne revient. Ne règle ni blocages ni adresses changées               | Construit, réservé aux données fictives |

## Option C, en détail

- Chaque retrait (accord, suivi, partage) reçoit un numéro qui se suit, donné par la base dans la même transaction. Après la
  validation, le serveur écrit une ligne : numéro, type, identifiants opaques, instant. Aucune donnée de santé.
- Une tâche écrit chaque minute un battement : « dernier numéro validé : N ».
- La sauvegarde contient son propre numéro S. À la reprise, il faut toutes les lignes de S+1 à N, sans trou.
- Si la suite est complète, tout ce qui précède le dernier battement est prouvé. **Les retraits faits entre ce battement et la
  panne restent inconnus** : la copie ne peut s'ouvrir que si l'on ferme encore, par prudence, ce que cette fenêtre a pu changer.

### Ses limites

1. **Indépendance non démontrée.** Les journaux sont chez le même hébergeur que la base : un compte fermé ou piraté emporte
   les deux.
2. **Authenticité non démontrée.** Une personne qui peut écrire dans la sortie du serveur peut ajouter une ligne. Une signature
   par une clé du serveur protège d'un tiers, pas du serveur lui-même.
3. **Livraison non garantie.** Un arrêt brutal peut perdre les dernières lignes ; le battement borne la perte, il ne l'annule pas.
4. **Garde à vérifier.** Il faut au moins 35 jours, ou l'âge de la plus vieille sauvegarde. Aucun hébergeur n'est choisi : non vérifié.
5. **Vie privée.** « Telle personne a retiré son accord » est un renseignement personnel, même avec un identifiant opaque. À
   inscrire au registre des traitements avant de l'écrire dans un journal.

## Vérification demandée : rien ne se réactive

| Ce qui a pu être retiré              | Preuve sur la copie                                                                       | Test                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Accord « santé » ou « récupération » | Aucun accord ouvert, avec ou sans effacement ; le coach ne lit rien                       | `tests/partages/fermeture-reprise.ts`, JSON et PostgreSQL            |
| Accord retiré puis redonné           | L'accord de la copie est reconnu comme retiré ; ses données sont effacées avec l'option B | idem                                                                 |
| Suivi terminé                        | Tous les suivis et propositions sont terminés                                             | idem                                                                 |
| Partage révoqué                      | Tous les partages et sorties sont fermés                                                  | idem                                                                 |
| Aucune preuve                        | Le serveur refuse d'ouvrir la copie, même après toutes les commandes                      | `tests/unit/sauvegarde.test.ts`, `tests/postgres/sauvegarde.test.ts` |

Défaut trouvé par ces tests : en JSON, lire une copie dont les accords venaient d'être fermés effaçait les bilans de
récupération, sans qu'on l'ait demandé. Une copie en quarantaine garde maintenant tout.

**Limite de l'option A** : si l'accord « santé » est redonné, les anciennes fréquences cardiaques sont encore là. La copie ne doit
donc pas être ouverte dans cet état, même après la fermeture.

## Décisions à prendre, sans urgence

1. Choisir l'hébergeur en exigeant la garde des journaux (35 jours ou plus) et leur export : l'option C en dépend.
2. Choisir où garder le témoin de C et sa copie hors de l'hébergeur. Sans ce lieu, C reste éteinte.
3. Dire si une fenêtre résiduelle connue est acceptable. Sinon, il faut F, donc un budget.
