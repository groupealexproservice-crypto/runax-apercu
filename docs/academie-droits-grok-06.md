# Contrat des droits de l’Académie — GROK-06

GROK-31 fournit une fonction de droits simple. GROK-06 branchera le forfait réel du compte.

## Fonctions

| Fonction                                 | Fichier                         | Rôle                                                                               |
| ---------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------- |
| `forfaitAcademieCourant(usagerId, env?)` | `lib/domain/academie-droits.ts` | Lit le forfait. Aujourd’hui : `free`, sauf `RUNAX_ACADEMIE_FORFAIT` pour un essai. |
| `forfaitCouvre(actuel, minimum)`         | même fichier                    | Vrai si le rang du forfait suffit.                                                 |
| `moduleAutorise(module, forfait)`        | `lib/domain/academie.ts`        | Vrai si le module est ouvert.                                                      |

## Forfaits et rangs

| Forfait       | Rang | Contenus ouverts                       |
| ------------- | ---- | -------------------------------------- |
| `free`        | 0    | Modules existants et parcours débutant |
| `plus`        | 1    | Free + parcours intermédiaire          |
| `performance` | 2    | Plus + parcours avancé                 |
| `human-coach` | 3    | Tous les contenus de l’Académie        |

Les identifiants suivent la grille commerciale de la directive 01 : FREE, PLUS, PERFORMANCE, HUMAN COACH.

## Ce que GROK-06 doit faire

1. Remplacer le corps de `forfaitAcademieCourant` par la lecture de l’abonnement réel.
2. Ne pas changer les rangs ni les identifiants sans coordination.
3. Garder `free` comme repli si l’abonnement est absent, expiré ou illisible.
4. Ne pas ouvrir les paiements : `STRIPE_PAYMENTS_ENABLED` reste `false`.

## Ce que GROK-06 ne doit pas faire

- Recalculer les leçons ou les quiz.
- Présenter un forfait comme un certificat ou une formation reconnue.
