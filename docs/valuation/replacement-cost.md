# Coût de remplacement estimé

Date : 26 décembre 2026. Montants en dollars canadiens.

## Ce que ce document n’est pas

L’enveloppe de la section 34 (495 000 $ + 5 000 $ de réserve = 500 000 $) est un référentiel de profondeur et de coût de reconstruction professionnelle. Ce n’est pas une autorisation de dépenser, ni une valeur de marché acquise, ni le coût déjà engagé.

## Méthode

1. Chaque département de la section 34 est un seau unique. Un même module n’est compté que dans un seau.
2. Le facteur de complétude est prudent : 0 si rien d’utilisable n’est construit ; au plus 0,50 même lorsqu’un parcours est testé, parce que le produit n’est pas en production, n’a pas d’audit indépendant et n’a pas de revenu.
3. Coût du département = enveloppe × facteur, arrondi vers le bas au millier de dollars.
4. Le code inutilisable, non construit ou bloqué sans substitut réel vaut 0 dans son seau.
5. Une seconde méthode, par volume de code, sert seulement de plafond de contrôle. Le chiffre retenu est le plus bas des deux lorsqu’ils divergent ; ici la méthode départementale est la plus basse, donc elle est retenue.
6. La réserve de 5 000 $ n’est pas ajoutée au coût des actifs bâtis.

## Répartition

| Département                           | Enveloppe   | Facteur | Coût estimé | Motif du facteur                                                                | Non compté ailleurs                             |
| ------------------------------------- | ----------- | ------- | ----------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| Intelligence artificielle et coaching | 65 000      | 0,12    | 7 000       | Aide au plan d’exemple, messages coach. Pas de coach génératif.                 | Science et planification ont leurs seaux.       |
| Applications mobiles                  | 50 000      | 0,08    | 4 000       | Application web installable seulement. iOS et Android non publiés.              | Le site web n’est pas recompté ici.             |
| Infrastructure backend                | 45 000      | 0,50    | 22 000      | Comptes, journal, PostgreSQL, migrations 0001–0026, double stockage.            | Sécurité et API ont leurs seaux.                |
| Science sportive                      | 35 000      | 0,40    | 14 000      | Riegel, charge, monotonie, ACWR, Lab, méthodes. Huit moteurs encore incomplets. | Les lectures Lab ne sont pas un second actif.   |
| Intégrations sportives                | 30 000      | 0,18    | 5 000       | Import GPX/TCX/FIT. Montres `non_connecte`. Connecteur d’essai éteint.          | Le hub de données est dans la science.          |
| Espace entraîneurs                    | 30 000      | 0,30    | 9 000       | Suivi, programmes, messages, séances partagées. Pas de facturation coach.       |                                                 |
| Planification adaptative              | 25 000      | 0,20    | 5 000       | Plans d’exemple. Moteur adaptatif non construit.                                |                                                 |
| Cybersécurité                         | 25 000      | 0,40    | 10 000      | Sessions, second facteur, limitation des tentatives, export, suppression.       |                                                 |
| Design UX/UI                          | 25 000      | 0,25    | 6 000       | Interface existante. Design cible de l’équipe B non livré.                      |                                                 |
| Réseau social                         | 20 000      | 0,45    | 9 000       | Fil, modération, aperçu non ouvert au public.                                   | Clubs dans leur seau.                           |
| Clubs et équipes                      | 20 000      | 0,40    | 8 000       | Clubs, rôles, invitations.                                                      |                                                 |
| Récupération                          | 20 000      | 0,25    | 5 000       | Bilans déclarés et indice personnel incomplet. Pas de cardio inventé.           |                                                 |
| Nutrition                             | 15 000      | 0,00    | 0           | Aucun module.                                                                   |                                                 |
| GPS et cartographie                   | 15 000      | 0,20    | 3 000       | Confidentialité GPS et suivi en direct. Pas d’intelligence d’itinéraire.        |                                                 |
| Marketplace                           | 15 000      | 0,00    | 0           | Aucun catalogue commercial.                                                     |                                                 |
| Événements                            | 15 000      | 0,20    | 3 000       | Événements de communauté et challenges. Pas d’organisateur commercial.          |                                                 |
| Assurance qualité                     | 15 000      | 0,50    | 7 000       | Suites unitaires, PostgreSQL et parcours. Pas d’audit externe.                  | Les tests ne sont pas ajoutés aux autres seaux. |
| Administration et abonnements         | 10 000      | 0,20    | 2 000       | Pilotage partiel. Paiement fermé.                                               |                                                 |
| Internationalisation                  | 10 000      | 0,30    | 3 000       | Français, anglais conditionnel.                                                 |                                                 |
| API et documentation                  | 10 000      | 0,30    | 3 000       | API de lecture limitée et documentation du dépôt.                               |                                                 |
| **Total des actifs bâtis**            | **495 000** |         | **125 000** | Somme des lignes, sans réserve.                                                 |                                                 |
| Réserve de développement              | 5 000       | —       | 0           | Non dépensée, non comptée comme actif.                                          |                                                 |
| **Enveloppe cible**                   | **500 000** |         |             | Référentiel, pas une valeur acquise.                                            |                                                 |

## Méthode de contrôle par le volume

Lignes relevées le 26 décembre 2026, hors `node_modules` : `lib` 50 108, `db` 1 998, `app` 13 307, `components` 12 968, `tests` 50 528.

Hypothèse prudente, volontairement basse : 50 lignes utiles de `lib`+`db` par heure, 60 lignes d’interface par heure, 90 $ CA de l’heure. Les tests restent dans le seau assurance qualité et ne sont pas rajoutés.

- Cœur : (50 108 + 1 998) / 50 × 90 ≈ 93 800 $
- Interface : (13 307 + 12 968) / 60 × 90 ≈ 39 400 $
- Contrôle : environ 133 000 $

Le chiffre retenu reste **125 000 $**, plus bas que ce contrôle. Ce n’est toujours pas une valeur de marché.

La PR #24, fusionnée ensuite dans `feature/challenges-and-recap`, porte une autre estimation interne : 213 750 $ CA, à 125 $ de l’heure. Elle n’est ni additionnée ni substituée à 125 000 $.

## Écart avec la cible

495 000 − 125 000 = 370 000 $ de profondeur d’enveloppe non construite ou non retenue. La réserve de 5 000 $ reste intacte. La cible de 500 000 $ n’est pas atteinte, et même 125 000 $ n’est pas une valeur acquise.
