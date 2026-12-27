# Fraîcheur du bilan pour les conseils quotidiens

## Défaut et correctif

Base : `3178671da061322e36a2ae85884ba49933f0f913`. Avant le correctif, un bilan unique daté du 1er janvier 2026, fatigue 5/5, pouvait encore déclencher le 25 décembre 2026 le signal « fatigue déclarée » et une proposition de récupération. Un bilan ancien n'atteste pas une fatigue actuelle.

Le parcours réellement utilisé par la page Intelligence et le coach déterministe (`lireIntelligenceDe → assemblerIntelligenceEtContrat → assemblerIntelligence` dans `lib/intelligence/moteur.ts`) utilise désormais `fatigueDeclareeDuJour` pour le signal et l'adaptation. Il faut un consentement explicite, une date valide identique au jour de calcul (date civile de Montréal), et un entier de 1 à 5. Si aucune fatigue du jour n'est saisie, la fatigue demeure inconnue, sans repli sur la veille, un bilan ancien, une date future ou une valeur hors échelle. Les autres signaux et priorités d'adaptation restent inchangés.

La restriction au jour civil est une convention prudente de produit pour un conseil quotidien, pas un seuil de validité physiologique scientifiquement démontré. Elle ne modifie pas les alertes longitudinales de `lib/domain/recuperation.ts`, qui exigent notamment deux déclarations fortes sur trois jours ou une moyenne élevée sur au moins quatre bilans en sept jours. Ces alertes et l'indice descriptif de fatigue sur 28 jours répondent à des questions différentes.

La formule du composite reste inchangée : les résultats de référence 45 et 67 correspondent à deux concepts distincts. Le composite fondé sur un bilan ancien peut rester consultable, mais affiche désormais la date du bilan ainsi que la mention qu'il s'agit d'une estimation fondée sur ce bilan et la charge récente si disponible, et non d'une mesure physiologique du jour. Sans accord, ni valeur ni date de bilan ne sont accessibles dans cette lecture. Aucun seuil, coefficient, historique ni modèle de santé n'a été modifié.

## Régression et intégration

Le test `tests/unit/fraicheur-bilan.test.ts` exerce la reproduction du 1er janvier/25 décembre, la fatigue valide du jour, les valeurs absentes, invalides et futures, le retrait de consentement, et le rendu du résultat daté en français et en anglais ainsi que la réponse du coach. Le composite 52 de l'exemple ancien reste 52 ; le test existant des deux indices 45/67 reste inchangé.

Le chemin `lib/intelligence/assemblage.ts` (contrat des huit fiches, utilisé par les tests seulement au moment du contrôle) demeure réservé au chantier consentement/risque. La publication de ce correctif indépendant ne doit pas écraser son travail.

**Patch à appliquer après rapprochement avec `1242ef84d58eecf67a06a8c8946e58a1398fd41b` :** dans ce second assembleur, importer `fatigueDeclareeDuJour` depuis `./recovery-index` et remplacer la lecture non datée :

```ts
const accord = entree.accordRecuperation === true;
const fatigue = entree.fatigueDeclaree;
const fatigueAutorisee =
  accord && fatigue !== null && Number.isInteger(fatigue) && fatigue >= 1 && fatigue <= 5 ? fatigue : null;
```

par :

```ts
const accord = entree.accordRecuperation === true;
const fatigueAutorisee = fatigueDeclareeDuJour(entree.bilans, entree.aujourdhui, accord);
```

Les deux appels existants de ce chemin emploient déjà `fatigueAutorisee`. Ne pas modifier ni fusionner cette branche réservée sans coordination. Le champ scalaire ancien peut rester dans la signature de compatibilité, mais ne doit plus être accepté comme preuve de fatigue actuelle. Renforcer alors le test de consentement : le jeu ancien historique conserve l'indice 67, sans signal ni proposition pour la fatigue ; un jeu avec un bilan du jour, fatigue 4, déclenche les deux avec accord, jamais sans accord. Adapter les cas invalides en plaçant les valeurs invalides dans le bilan du jour (pas uniquement dans le scalaire). Le test direct des valeurs 45/67 et les tests de formule ne changent pas. Le scénario du 1er janvier/25 décembre doit aussi être exécuté pour ce chemin avant de déclarer les deux assembleurs harmonisés.

Aucun développement sur le serveur de journal ni le serveur du Lab n'est nécessaire pour cette tranche. La lecture serveur existante fournit déjà les dates des bilans consentis ; le calcul public reçoit ces dates.
