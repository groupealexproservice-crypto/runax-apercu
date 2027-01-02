# Repères de nutrition sportive — GROK-31

Calculateur public : `/outils/nutrition-sportive`. Code : `lib/domain/nutrition-sportive.ts`.

## Ce que le calcul fait

Pour un adulte dont la masse, la durée et le délai avant l’effort sont dans le domaine de validité, la page affiche des **fourchettes publiées** :

- glucides avant l’effort : 1–4 g/kg dans les 1–4 h (ACSM 2016, ISSN 2017) ;
- glucides pendant l’effort selon la durée (ACSM 2016) : 0 g/h sous 45 min ; 0–30 g/h de 45 à 75 min ; 30–60 g/h de 75 min à 2,5 h ; 60–90 g/h au-delà ;
- glucides après un effort d’au moins 60 min, si la récupération doit être rapide : 1,0–1,2 g/kg/h (ACSM 2016) ;
- hydratation : individualiser, éviter une perte de plus de 2 % de la masse ; 0,4–0,8 L/h est une fourchette souvent observée, pas une prescription (ACSM 2007).

## Domaine de validité

- masse : 40 à 150 kg ;
- durée : 20 à 360 minutes ;
- délai avant l’effort : 1 à 4 heures ;
- aucune condition médicale déclarée.

Hors domaine, saisie invalide ou condition déclarée : **abstention**, aucun chiffre.

## Avertissements

- Ni avis médical, ni avis diététique.
- Aucune recommandation pour une maladie, un traitement, une grossesse, une allergie ou un trouble alimentaire.
- Validation professionnelle requise avant toute mise en avant commerciale.
- Relecture professionnelle requise.

## Sources

- Thomas, Erdman, Burke. Nutrition and Athletic Performance. 2016. https://pubmed.ncbi.nlm.nih.gov/26891166/ — https://doi.org/10.1249/MSS.0000000000000852
- Kerksick et coll. ISSN position stand: nutrient timing. 2017. https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0189-4
- Sawka et coll. Exercise and Fluid Replacement. 2007. https://pubmed.ncbi.nlm.nih.gov/17277604/
- Maughan et coll. IOC consensus statement: dietary supplements. 2018. https://bjsm.bmj.com/content/52/7/439

Ces tests logiciels vérifient que le code applique les fourchettes écrites. Ils ne valident pas scientifiquement le calculateur.
