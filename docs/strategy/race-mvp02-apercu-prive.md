# RACE-MVP-02 — aperçu privé, non livrable en production

Prototype raccordé à la page Mes plans, sur le parent exact RACE-MVP-01 (`003af1a80a6857114d09ae40c960683ffede8400`).
L'objectif de durée est déclaré et choisi dans le catalogue de quatre distances. L'aperçu est vide à l'ouverture,
le résultat disparaît à toute modification, et le bouton Effacer remet la saisie à zéro. Pas d'écriture,
de requête API, de création de plan, de recommandation, de Riegel ni d'accès supplémentaire aux données du compte.
Les passages sont des calculs hypothétiques : secondes entières, distances en mètres, fraction finale exacte,
allure en s/km arrondie uniquement à l'affichage. Un objectif n'est ni une estimation ni une garantie.

## Garde fermée par défaut

Le principal **déjà authentifié** doit être confirmé, à jour de la politique, non administrateur et porter
le format fictif strict `test-race-[a-f0-9]{12}@example.test` avec le même pseudo. Rien du principal n'est
transmis au composant. La garde exige en outre l'environnement applicatif explicite essai, le drapeau
`RUNAX_RACE_ESSAI=1`, le harnais de données JSON ou PostgreSQL jetable exact, SMTP local réservé et aucune
configuration de stockage hébergée/indexable. Ce n'est pas un mécanisme d'autorisation des comptes réels.
Le mode Node de compilation production ne suffit pas à activer la fonctionnalité : Next start est aussi utilisé
dans le harnais. Le déploiement ou une intégration ultérieure exigent une décision distincte et une revue de sécurité.

## Contrôles

- Tests unitaires : garde positive et cas négatifs, durée stricte, limites, absence, fraction et cumul exact, profil déclaré.
- Playwright : anonymes, comptes non confirmés, deux comptes confirmés isolés, FR/EN, bureau/mobile,
  activation clavier, invalidation, exactitude du tableau, absence d'appel API/mutation, état effacé au rechargement,
  largeur 320 pixels. La confirmation EN est PostgreSQL uniquement : le second serveur JSON ne traite pas sa propre file SMTP.
- Le drapeau Playwright est limité à ENV_SERVEUR. Chevauchement déclaré dans #46 avec REPORTS-MVP-02 :
  conserver deux drapeaux distincts et dédupliquer l'environnement essai lors d'une éventuelle intégration.
- Aucun workflow modifié. Aucun déploiement ni changement du candidat. PR diagnostique à conserver en brouillon.

La vérification navigateur doit être jugée uniquement à partir des exécutions réelles sur le SHA publié.
