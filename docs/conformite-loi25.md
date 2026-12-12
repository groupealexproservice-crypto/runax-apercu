# Conformité à la Loi 25 (Québec)

Loi modernisant des dispositions législatives en matière de protection des renseignements personnels (Loi 25), qui modifie la _Loi sur la protection des renseignements personnels dans le secteur privé_. Ce document dit ce que la plateforme fait déjà, ce qui attend une décision et qui doit agir. Il ne constitue pas un avis juridique : à faire valider par un juriste.

## Tableau de conformité

| Obligation                                                                       | Ce que fait la plateforme                                                                                                                         | État                                                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Responsable de la protection des renseignements personnels, coordonnées publiées | Emplacement prévu dans la politique de confidentialité                                                                                            | **À confirmer** : nom, titre et courriel (point 9)                            |
| Politique de confidentialité en termes simples                                   | `/fr/legal/confidentialite` : qui, quoi, pourquoi, combien de temps, fournisseurs, droits                                                         | Fait (modèle à valider par un juriste)                                        |
| Consentement manifeste, libre, éclairé, donné à des fins spécifiques             | Bandeau de témoins : « Refuser » aussi simple que « Accepter », aucune case cochée d'avance, choix par finalité (mesure, préférences)             | Fait                                                                          |
| Aucun témoin non essentiel avant consentement                                    | Aucun outil de mesure d'audience installé ; préférences gardées seulement après acceptation ; test automatisé                                     | Fait                                                                          |
| Retrait du consentement                                                          | Bouton « Gérer les témoins » dans le pied de page ; page Témoins                                                                                  | Fait                                                                          |
| Confidentialité par défaut                                                       | Paramètres les plus protecteurs par défaut : aucune mesure, aucune position GPS conservée, import analysé dans le navigateur                      | Fait                                                                          |
| Renseignements sensibles (santé)                                                 | Les contraintes déclarées au questionnaire restent sur l'appareil ; mention explicite dans la politique                                           | Fait, à valider dans l'EFVP                                                   |
| Accès, rectification, portabilité                                                | Page « Mes données » : inventaire, export JSON structuré                                                                                          | Fait pour les données sur l'appareil ; comptes serveur en attente (point 25)  |
| Suppression                                                                      | « Tout supprimer » avec confirmation sur « Mes données »                                                                                          | Fait pour l'appareil ; comptes serveur en attente                             |
| Désindexation, cessation de diffusion                                            | Procédure décrite dans la politique ; aucune donnée personnelle publiée par la plateforme                                                         | Fait (procédure)                                                              |
| Décision automatisée                                                             | Le moteur de plan explique chaque séance (« Pourquoi cette séance ? ») et n'utilise que les réponses fournies ; aucune décision à effet juridique | Fait                                                                          |
| Profilage, localisation                                                          | Aucune fonction de profilage ni de localisation activée ; Permissions-Policy bloque la géolocalisation                                            | Fait                                                                          |
| Évaluation des facteurs relatifs à la vie privée (EFVP)                          | `docs/efvp.md`, version préliminaire                                                                                                              | À finaliser avant l'ouverture des comptes                                     |
| Communication hors Québec                                                        | Liste des fournisseurs à confirmer ; EFVP requise avant tout transfert                                                                            | **À confirmer** (hébergeur, courriel, paiement)                               |
| Conservation et destruction                                                      | Durées listées dans la politique                                                                                                                  | **À confirmer** : durées après fermeture de compte, journaux, course gratuite |
| Registre des incidents de confidentialité                                        | Modèle ci-dessous                                                                                                                                 | À tenir par le responsable dès l'ouverture                                    |
| Âge minimal (moins de 14 ans : consentement parental)                            | Mention dans la politique                                                                                                                         | **À confirmer**                                                               |

## Ce qui reste à faire avant l'ouverture publique

1. Nommer le responsable de la protection des renseignements personnels et publier ses coordonnées.
2. Choisir les fournisseurs (hébergement, base, courriel, paiement), leur lieu de traitement, et compléter l'EFVP pour chaque communication hors Québec.
3. Fixer les durées de conservation manquantes.
4. Faire relire la politique de confidentialité, les conditions d'utilisation et l'avertissement santé par un juriste.
5. Décider de l'âge minimal.

## Modèle de registre des incidents

| Date de constat | Description | Renseignements touchés | Personnes touchées (nombre) | Risque de préjudice sérieux (oui/non, motif) | Avis à la CAI (date) | Avis aux personnes (date) | Mesures prises |
| --------------- | ----------- | ---------------------- | --------------------------- | -------------------------------------------- | -------------------- | ------------------------- | -------------- |
|                 |             |                        |                             |                                              |                      |                           |                |

Le registre est conservé au moins cinq ans après la date de constat de l'incident.
