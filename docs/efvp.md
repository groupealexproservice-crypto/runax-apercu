# Évaluation des facteurs relatifs à la vie privée (EFVP), version préliminaire

Préparée pour la plateforme RUNAX au stade de l'aperçu. Elle décrit les traitements tels qu'ils sont construits aujourd'hui et ceux qui sont prévus (comptes serveur, paiement). À compléter et à signer par le responsable de la protection des renseignements personnels avant l'ouverture des comptes et avant toute communication de renseignements hors Québec. Ce document ne constitue pas un avis juridique.

## 1. Description du projet

Plateforme web d'apprentissage et d'entraînement à la course à pied : vitrine, outils (minuteur, chronomètre, calculateur d'allures, import de traces), plan d'entraînement généré à partir d'un questionnaire, suivi de progression, vidéothèque de cours. Offre unique par abonnement (paiement désactivé).

## 2. Traitements et données

| Traitement                               | Données                                                                                                    | Où elles sont                                                   | Base                           | État                                    |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------ | --------------------------------------- |
| Choix de témoins                         | Choix (mesure, préférences), date                                                                          | Appareil (stockage local)                                       | Nécessaire au respect du choix | Actif                                   |
| Plan d'entraînement                      | Réponses au questionnaire, dont contraintes pouvant toucher la santé ; séances faites, manquées, reportées | Appareil                                                        | Demande de la personne         | Actif                                   |
| Import de traces                         | Fichier GPX, TCX ou FIT                                                                                    | Analysé dans le navigateur, jamais envoyé                       | Demande de la personne         | Actif                                   |
| Progression                              | Résumés de sorties (date, distance, durée, dénivelé), records                                              | Appareil, seulement après un geste explicite                    | Demande de la personne         | Actif                                   |
| Progression dans les cours               | Position dans chaque leçon, leçons terminées                                                               | Appareil                                                        | Demande de la personne         | Actif                                   |
| Préférences (son, vibration du minuteur) | Réglages                                                                                                   | Appareil, seulement si les témoins de préférences sont acceptés | Consentement                   | Actif                                   |
| Comptes membres                          | Courriel, mot de passe haché, profil, plan, progression                                                    | Serveur (à choisir)                                             | Contrat                        | **Prévu** (point 25, `docs/comptes.md`) |
| Paiement                                 | Données de paiement traitées par le prestataire, jamais par RUNAX                                          | Prestataire (à choisir)                                         | Contrat                        | **Désactivé**                           |
| Course gratuite, infolettre              | Nom, courriel                                                                                              | Serveur ou outil d'envoi (à choisir)                            | Consentement séparé            | **Prévu**                               |
| Journaux techniques                      | Adresse IP, navigateur, erreurs                                                                            | Hébergeur                                                       | Intérêt légitime (sécurité)    | À l'ouverture                           |

## 3. Évaluation des risques

| Risque                                                | Gravité | Probabilité aujourd'hui            | Mesures                                                                                                                                  |
| ----------------------------------------------------- | ------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Divulgation de données de santé déclarées             | Élevée  | Faible : rien ne quitte l'appareil | Stockage local seulement ; « Mes données » pour tout voir et tout effacer ; aucune transmission tant que les comptes ne sont pas ouverts |
| Révélation de lieux de vie par les traces GPS         | Élevée  | Très faible                        | Analyse locale ; aucune coordonnée conservée ; seul un résumé sans coordonnées peut être gardé                                           |
| Accès par un tiers à l'appareil                       | Moyenne | Selon l'appareil                   | Export et suppression en un geste ; aucune donnée d'identification stockée                                                               |
| Suivi publicitaire ou mesure sans consentement        | Moyenne | Nulle aujourd'hui                  | Aucun outil de mesure installé ; CSP stricte (`connect-src 'self'`) qui bloque les envois vers des tiers                                 |
| Fuite de mots de passe (comptes prévus)               | Élevée  | Sans objet aujourd'hui             | Hachage robuste, vérification du courriel, limitation des tentatives (`docs/comptes.md`)                                                 |
| Transfert hors Québec (hébergeur, courriel, paiement) | Moyenne | À évaluer                          | Choisir des fournisseurs avec protection adéquate ; contrat ; mise à jour de cette EFVP avant le transfert                               |
| Décision automatisée mal comprise (plan)              | Faible  | Faible                             | Explication de chaque séance ; mention « Plan à valider par un entraîneur » ; la personne peut modifier ou supprimer le plan             |

## 4. Points à valider

- Le plan gardé sur l'appareil n'est pas rangé parmi les témoins soumis à consentement, parce qu'il est créé à la demande de la personne (point 24 de `a-confirmer.md`). À confirmer avec un juriste.
- Les résumés de sorties et records sont gardés seulement après « Ajouter à ma progression » ou la saisie d'un record (point 26).
- Le choix des fournisseurs et de leur lieu de traitement (point 10) déclenche la section 5.

## 5. Communication hors Québec (à remplir par fournisseur)

| Fournisseur        | Données communiquées | Pays | Sensibilité | Protection (contrat, chiffrement, régime juridique) | Conclusion |
| ------------------ | -------------------- | ---- | ----------- | --------------------------------------------------- | ---------- |
| Hébergement        |                      |      |             |                                                     |            |
| Base de données    |                      |      |             |                                                     |            |
| Envoi de courriels |                      |      |             |                                                     |            |
| Paiement           |                      |      |             |                                                     |            |

## 6. Conclusion provisoire

Au stade de l'aperçu, aucun renseignement personnel n'est transmis à RUNAX ni à un tiers : les risques sont faibles. L'ouverture des comptes, du paiement ou des inscriptions changera ce constat et demande de compléter les sections 2, 3 et 5, puis de faire signer cette évaluation par le responsable.

| Rôle                                                       | Nom         | Date | Signature |
| ---------------------------------------------------------- | ----------- | ---- | --------- |
| Responsable de la protection des renseignements personnels | À confirmer |      |           |
