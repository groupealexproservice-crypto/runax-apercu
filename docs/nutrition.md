# Nutrition

## Ce qui existe

`/outils/nutrition`, sans compte, en français et en anglais : la personne recopie les valeurs de ses étiquettes, la page les additionne. Ni objectif, ni limite, ni conseil. Une valeur absente reste inconnue, jamais zéro.

Elle peut garder sa liste dans un fichier de son appareil et la reprendre plus tard. Le site ne reçoit pas ce fichier et n'en garde rien : tout se passe dans le navigateur.

- Le fichier s'ouvre dans un tableur. Les valeurs y sont telles que tapées.
- Une liste reprise s'ajoute à la page, vingt aliments au plus.
- Un fichier étranger ou modifié est refusé en entier : une liste reprise à moitié passerait pour complète.
- La première ligne du fichier ne doit pas changer, sinon les listes déjà enregistrées ne s'ouvrent plus.

## Ce que le site ne garde pas, et pourquoi

Un carnet d'essais à l'entraînement (produit, quantité, moment, tolérance) a été demandé. Il n'est pas construit dans le compte :

- **C'est une donnée de santé.** Ce qu'une personne mange et comment elle le supporte peut révéler une allergie, une maladie ou une religion.
- **Aucun accord existant ne le couvre.** L'accord « sante » porte sur la fréquence cardiaque, l'accord « recuperation » sur la fatigue et le sommeil (`lib/domain/consentements.ts`). S'en servir irait plus loin que ce que la personne a accepté.
- **Les mots et l'échelle de tolérance** demandent une ou un nutritionniste. Personne ne les a relus.

## Deux chemins possibles

|                     | Carnet sur l'appareil                                         | Carnet dans le compte                                                                       |
| ------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Où sont les données | Dans un fichier de la personne                                | Dans la base du site                                                                        |
| Accord particulier  | Non, le site ne reçoit rien                                   | Oui, nouveau, avec son retrait                                                              |
| À construire        | La date, le moment et une remarque libre dans le même fichier | Une table, l'export, l'effacement au retrait, la suspension après une reprise de sauvegarde |
| Relecture           | Nutritionniste, pour les mots                                 | Nutritionniste et juriste                                                                   |
| Limite              | Perdu avec l'appareil                                         | Un renseignement sensible de plus à protéger                                                |

**Conseil** : commencer par l'appareil. Passer au compte seulement si des personnes le demandent.

Dans les deux cas, ni le coach, ni un club, ni une organisation n'en verrait rien.

## Conseils personnels

Aucun n'est prévu dans le code. Une dose, un objectif ou un avis sur une allergie revient à une personne qualifiée, qui connaît la personne.

## Repères publiés (calculateur)

`/outils/nutrition-sportive` affiche des fourchettes de glucides avant, pendant et après l’effort, et un rappel d’hydratation,
tirés de guides ACSM, ISSN et IOC. Ce n’est ni un avis médical ni un avis diététique. Une condition déclarée, une saisie hors
domaine ou une valeur manquante entraîne une abstention. Validation professionnelle requise avant toute mise en avant
commerciale. Détail : `docs/science/nutrition-sportive-reperes.md`.

Références : `lib/domain/nutrition-declaree.ts` (addition), `lib/domain/nutrition-fichier.ts` (fichier), `components/outils/EtiquettesNutrition.tsx`, `tests/unit/nutrition-fichier.test.ts`, `tests/e2e/nutrition.spec.ts`. Contrat d'origine : `docs/science/nutrition-mvp01-declaree.md`.
