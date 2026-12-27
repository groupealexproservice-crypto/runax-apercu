# NUTRITION-MVP01-DECLARED — synthèse déclarative fictive

Branche `codex/nutrition-mvp01-declared`, parent exact `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Responsable Dot/Codex ; destinataires ChatGPT scientifique, Dot, fondateur. [Attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8118332595), [réserve](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8118348686).

## Inventaire

Le dépôt propose une fiche éditoriale `/sante/nutrition` en français et anglais dans `lib/contenu/sante.ts` et `sante-en.ts`, ainsi que du contenu éducatif et une catégorie de vidéothèque. Recherche dans les domaines et services : aucun contrat de calcul de synthèse alimentaire par valeurs d'étiquette. Le module indépendant ne modifie ni ne reproduit les conseils éditoriaux et ne se raccorde à aucun journal, moteur, interface ou route.

## Contrat arithmétique v1

Chaque ligne fictive porte un identifiant local de déclaration, une quantité explicitement fournie en g ou mL (ou null si inconnue), une étiquette déclarée ou null. Une étiquette indique sa source catégorielle `etiquette-declaree`, la base par 100 g/mL ou une portion de taille positive et connue dans la **même unité** que la quantité. Les nutriments strictement distincts sont glucides, sucres, protéines, lipides, fibres en g, sodium en mg. Le contrat n'accepte pas de conversion masse/volume, densité supposée, mesure, catalogue externe, calories, objectifs, conseil ou recommandation.

Pour chaque nutriment connu, contribution arithmétique = quantité / taille de base × valeur d'étiquette. Aucune conversion d'unité implicite, aucun nutriment déduit d'un autre (sucres non ajoutés en plus aux glucides, sodium non assimilé au sel). Seules les lignes fournies par l'appelant sont considérées ; la synthèse n'est pas le bilan nutritionnel réel d'une personne. Les sommes de quantités g et mL restent séparées.

| État         | Valeur projetée          | Interprétation                                            |
| ------------ | ------------------------ | --------------------------------------------------------- |
| complete     | somme des lignes connues | toutes les lignes du périmètre déclaré ont une valeur     |
| partielle    | sous-total connu         | au moins une valeur manque ; ne pas présenter comme total |
| indisponible | null                     | lignes présentes, aucune valeur calculable                |
| vide         | null                     | aucune ligne dans ce périmètre ; ne prouve pas zéro       |

Zéro est permis uniquement pour une donnée effectivement déclarée et une contribution calculable. Quantité nulle avec étiquette absente reste indéterminée pour le nutriment (abstention conservatrice) ; une étiquette indiquant 0 avec quantité inconnue reste indéterminée aussi. Valeurs absentes d'étiquette, unités incompatibles, inconnues ou partiellement renseignées ne sont jamais imputées par des valeurs nutritionnelles standard. Couverture connues/inconnues accompagne chaque mesure ; pas de score ou de pourcentage de besoin.

Valeurs non finies, négatives, base de portion nulle/invalide, source non reconnue, nutriment étranger : refus de synthèse, sans valeurs partielles trompeuses. Débordement non fini ou résultat zéro par sous-flux de deux nombres strictement positifs : refus arithmétique. Nombres IEEE-754 : calcul reproductible sur données déclarées, pas précision métrologique ni décimale garantie. Tri déterministe des IDs avant sommation ; même ID et déclarations normalisées identiques = une ligne, même ID divergent = refus de toute synthèse, deux IDs distincts ne sont pas supposés être le même aliment ou la même consommation. Aucun identifiant, texte libre ou propriété hors contrat dans la sortie ; seules provenance/méthode catégorielles fixes, sommes et couverture. États, limite et noms de nutriments FR/EN.

## Exemples fictifs et preuve

- Ligne A : 150 g, étiquette glucides 20 g et sodium 40 mg pour 100 g. Contribution 30 g et 60 mg.
- Ligne B : 500 mL, portion 250 mL, étiquette glucides 5 g et sodium 10 mg par portion. Contribution 10 g et 20 mg.
- Ensemble : 150 g séparés de 500 mL ; 40 g glucides, 80 mg sodium, tous deux complets dans ces deux lignes. Protéines absentes sur les deux : null/indisponible. Si étiquette B manque : glucides 30 g partiels, pas 30 g complets. Aucun nombre réel d'aliment ni objectif individuel.

Les 22 tests synthétiques couvrent les deux bases dans chaque unité, zéro réel/partiel/vide et absence, valeurs et portions invalides, refus g/mL incompatibles, rejeu et conflit, permutation, très grands/petits nombres, projection sans identifiants ni texte libre, FR/EN. Résultat : 22/22 nouveaux tests et 2210/2210 régression (177 suites), TypeScript, lint, format, marque et diff conformes. Validation arithmétique exclusivement ; entrées TypeScript conçues pour fixtures ordinaires, non une frontière de désérialisation hostile. Une future intégration exige décision produit/juridique, vérification scientifique du contrat et contenu, consentement/finalité, sécurité et droits séparés. Aucun stockage, mesure réelle, données personnelles, API, paiement, activation commerciale, dépense, fusion, production ou automation. Aucun CI supplémentaire nécessaire pour module non raccordé.
