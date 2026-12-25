# Évaluation des facteurs relatifs à la vie privée (EFVP) — BENEX ATHLETIC

**Brouillon à faire relire par un juriste. Ne pas publier tel quel.**

English version: `pia.en.md`. Ce brouillon décrit ce que fait le code au 24 décembre 2026. Il ne remplace pas
l'évaluation que la personne responsable de la protection des renseignements personnels doit signer (Loi 25, art. 3.3).

## 1. Projet évalué

Plateforme d'entraînement BENEX ATHLETIC : comptes, journal de sorties, plans, coaching, messages entre athlète et
coach, bilans de récupération, mesures et rapports du Performance Lab, communauté (fil, clubs, challenges, événements), modération. Hébergement, fournisseur
de base de données et envoi des courriels : pas encore choisis. Aucun paiement actif.

## 2. Renseignements et personnes concernées

Le détail de chaque traitement est dans le registre (`registre-traitements.fr.md`, fiches T1 à T29). Les points qui
demandent le plus d'attention :

| Renseignement                                                  | Pourquoi il est sensible                                                                     | Mesure en place                                                                                                                                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fréquence cardiaque (T7)                                       | Donnée de santé                                                                              | Accord exprès « santé » ; visible par la personne seule ; effacée au retrait                                                                                                                          |
| Bilans de récupération et alertes de santé (T18)               | Donnée de santé (fatigue, sommeil, mots comme « douleur » dans les notes)                    | Accord exprès « récupération » ; le coach ne voit que le sommeil moyen et les alertes ; tout est effacé au retrait                                                                                    |
| Mesures physiologiques du Performance Lab (T29)                | Donnée de santé, parfois issue d'un laboratoire                                              | Accord exprès « Performance Lab » ; visibles par la personne seule ; valeurs, notes et rapports chiffrés avec une clé gardée hors de la base ; tout est effacé au retrait                             |
| Tracés GPS (T5)                                                | Lieu de vie, habitudes                                                                       | Le tracé est dessiné dans le navigateur ; aucune latitude ni longitude ne quitte l'appareil                                                                                                           |
| Messages (T17)                                                 | Échanges privés                                                                              | Fil réservé à l'athlète et au coach ; chaque accès de l'équipe inscrit au journal                                                                                                                     |
| Lieu et heure d'une sortie de club (T20)                       | Des personnes qui ne se connaissent pas s'y retrouvent                                       | Montrés aux seuls membres du club, dont l'adresse est confirmée ; un visiteur ne lit que le titre et le jour ; retrait d'une personne, blocage et signalement ; conseil de prudence sur chaque sortie |
| Participation à un challenge soutenu par une marque (T25, T26) | Une entreprise pourrait vouloir savoir qui court, et une personne se croire écartée d'un lot | Totaux seulement, à partir de 5 personnes ; aucun nom transmis ; ordre du tirage calculé au hasard, que l'équipe peut refaire et comparer ; raison notée pour chaque personne écartée                 |
| Mineurs (T2)                                                   | Personnes vulnérables                                                                        | Âge minimal par pays vérifié à l'inscription ; date de naissance non gardée                                                                                                                           |
| Sorties importées de Strava                                    | Conditions de l'API Strava                                                                   | Jamais partagées avec les membres, écartées des classements, hors de tout usage d'intelligence artificielle                                                                                           |

## 3. Risques et mesures

| Risque                                              | Mesure en place                                                                                                                                                                                             | Reste à faire                                                      |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Un coach voit plus que nécessaire                   | Liste fermée de ce que le coach voit, dite à l'athlète avant d'accepter ; pas de courriel ni de profil                                                                                                      | Faire relire la liste                                              |
| Une alerte de santé est prise pour un avis médical  | L'alerte est un signal pour le coach ; rien n'est présenté comme un diagnostic                                                                                                                              | Relire les textes des alertes                                      |
| Un membre de l'équipe lit des messages sans raison  | Journal des lectures et écritures (`fil.lire`, `fil.ecrire`), conservé 2 ans                                                                                                                                | Écrire la règle d'accès de l'équipe                                |
| Une copie de la base est volée                      | Sauvegardes chiffrées ; mesures, rapports et secret du second facteur chiffrés une fois de plus, avec une autre clé, que ni la base ni ses copies ne contiennent                                            | Désigner les deux personnes qui gardent les clés                   |
| Une estimation est prise pour une certitude         | Chaque nombre dit s'il est mesuré, déclaré ou estimé ; un temps estimé donne sa marge et sa source, et rien n'est estimé au-delà de 4,5 fois la distance courue ; aucun diagnostic                          | Relire les textes du Performance Lab                               |
| Vol d'un compte                                     | Mots de passe en empreinte, second facteur facultatif, dont le secret est chiffré, limitation des tentatives                                                                                                | —                                                                  |
| Abus dans la communauté (harcèlement, faux clubs)   | Signalement unique, décision motivée, contestation ; limites de fréquence ; adresse confirmée pour créer et pour entrer dans un club ; retrait par l'administration du club                                 | —                                                                  |
| Un lien d'invitation circule hors du club           | Durée et nombre de places limités, empreinte seulement, retrait possible ; l'ouvrir n'inscrit personne et ne montre que le nom et la présentation du club ; une personne retirée ne revient pas par un lien | —                                                                  |
| Une somme laisse deviner les sorties d'une personne | Sommes d'un challenge collectif publiées à partir de 5 participants, sans nom ni liste ; sorties écartées comptées par raison                                                                               | Confirmer le seuil de 5                                            |
| Une marque apprend qui participe                    | Aucun nom dans son espace ; nombres masqués sous 5 personnes ; accès ouverts un par un par l'équipe, et fermés à la fin de l'accord                                                                         | Prévoir une clause de confidentialité dans l'accord signé          |
| Un concours s'ouvre sans être prêt                  | Réglage du serveur et 6 validations écrites, vérifiés à l'ouverture et avant chaque tirage réel                                                                                                             | Avis juridique, durée des tirages réels, information des personnes |
| Conservation trop longue                            | Durées de l'annexe A du registre, purge automatique                                                                                                                                                         | Décider les durées du coaching terminé et des comptes inactifs     |
| Communication hors du Québec                        | Aucune aujourd'hui                                                                                                                                                                                          | Évaluer l'hébergeur et le fournisseur de courriels avant le choix  |

## 4. Conclusion provisoire

Les mesures techniques couvrent les principaux risques connus. L'ouverture publique attend : le choix et
l'évaluation des fournisseurs, les durées encore ouvertes, la garde des clés de chiffrement, la relecture
des textes d'accord et de la politique, et la signature de cette évaluation.
