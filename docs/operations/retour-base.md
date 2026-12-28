# Retour arrière : la base de données

_Répété en local le 28 décembre 2026, sur des bases jetables et des données fictives. Aucun effacement réel n'est autorisé._

> **Aujourd'hui, aucune copie restaurée ne peut servir.** Elle ferait revenir des accords retirés et des comptes supprimés. Le serveur refuse de démarrer dessus tant que SEC-P0-B n'est pas levé. Ne pas contourner ce refus.

## Que s'est-il passé ?

| Situation                                         | Que faire                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Le code est en cause, le schéma n'a pas changé    | Ne pas toucher à la base : `docs/operations/retour-application.md`                                                |
| Une migration est passée, puis un défaut apparaît | **Garder la base migrée.** Livrer une correction dessus. Il n'y a pas de retour                                   |
| La migration a échoué                             | Ne rien relancer à la main. Garder la base et la copie prise juste avant, lire le journal, appeler le développeur |
| La base est perdue ou abîmée                      | Fermer le site, restaurer dans une base **isolée**, puis attendre la décision du dirigeant                        |

## Gestes si la base est perdue

1. Arrêter l'application. Garder l'ancienne base, même abîmée.
2. Suivre les étapes de restauration de `docs/sauvegardes.md`, sans en sauter.
3. S'arrêter à la quarantaine. Le site reste fermé.
4. Prévenir le dirigeant : la perte peut être un incident de confidentialité au sens de la Loi 25.

**Attention à la restauration du fournisseur** (retour à un instant donné). La base qu'il rend n'est pas passée par nos outils : elle ne porte pas la marque de quarantaine, et le serveur l'accepterait. Ne pas y relier l'application.

## Durées mesurées

| Étape                                                    | 330 à 348 lignes fictives |
| -------------------------------------------------------- | ------------------------- |
| Copie chiffrée, relue                                    | 1,7 à 2,7 s               |
| Restauration dans une base isolée, chaque table comparée | 1,1 à 2,1 s               |
| Refus d'ouvrir la copie restaurée                        | 0,5 à 0,8 s               |

Avec 200 000 lignes fictives, `docs/sauvegardes.md` donne 1,45 s et 1,99 s. Créer la base chez l'hébergeur et rapporter le fichier n'est pas compris.

## Ce qui est perdu

Tout ce qui a été écrit depuis la dernière copie : **au plus 24 heures**, si la copie quotidienne tourne et si une personne lit les alertes. Remise en service : l'objectif de 4 heures **ne peut pas être tenu** tant que SEC-P0-B n'est pas levé.

## Avant l'ouverture

- Une copie quotidienne programmée, rangée hors du serveur, et relue une fois.
- La clé des copies connue de deux personnes. Sans elle, aucune copie ne s'ouvre.
- Une restauration répétée chez l'hébergeur retenu, chronométrée avec le vrai volume.
