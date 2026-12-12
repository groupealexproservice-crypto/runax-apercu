# Conformité

Ce document liste ce qui est en place et ce qui reste à faire. Il ne remplace pas un avis juridique.

## Renseignements personnels (Loi 25, Québec)

| Point                                                      | État                                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| Politique de confidentialité                               | Rédigée, marquée « modèle à faire valider par un juriste »                  |
| Responsable de la protection des renseignements personnels | À désigner (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`)                |
| Collecte                                                   | Aucun compte membre, aucun formulaire actif ; seuls les témoins nécessaires |
| Fichiers GPX, TCX, FIT                                     | Analysés dans le navigateur, non envoyés à RUNAX                            |
| Droits (accès, rectification, retrait, suppression)        | Décrits ; procédure de traitement à écrire avant ouverture des comptes      |
| Évaluation des facteurs relatifs à la vie privée (EFVP)    | **À faire** avant l'ouverture des comptes et des données de santé           |
| Hébergement et transferts hors Québec                      | À préciser au déploiement                                                   |

## Témoins (cookies)

- Seuls les témoins nécessaires sont utilisés. Le choix est mémorisé dans le navigateur (localStorage).
- Refuser est aussi simple qu'accepter.
- Aucun outil de mesure d'audience ni de publicité n'est installé. Tout outil futur ne se chargera qu'après accord.

## Données de santé et de performance

- Les contenus de santé sont présentés comme de l'information générale, jamais comme un diagnostic.
- Chaque page de plan ou de prévention porte une mention et renvoie à un professionnel.
- Les allures cibles ne sont confirmées que si le coach les a validées.
- Les plans générés sont des exemples, sans tenir compte de l'historique médical.

## Partage de sorties (phase 3)

- Partage privé par défaut ; position de départ et d'arrivée masquée ; aucune position en direct sans autorisation explicite.
- Bloquer et signaler doivent exister avant toute ouverture de la communauté.
- **Données Strava** : les conditions d'accès de l'API Strava interdisent de les afficher à d'autres utilisateurs et de les
  utiliser pour l'IA. Ces données restent donc hors de la communauté et hors de tout usage d'IA. À vérifier avant tout connecteur.

## Accessibilité

- Analyse automatique axe (WCAG 2.2 AA) sur les 33 pages publiées, en bureau et en mobile : aucune violation.
- Mesure **automatique seulement** : un test manuel au clavier et avec lecteur d'écran reste à faire.
- Les cibles tactiles restent à vérifier sur appareil réel.

## Marque et contenus

- Le logo officiel est vérifié par empreinte SHA-256 (`npm run verif`).
- Les termes interdits (palmarès non vérifiés, mots réservés) sont bloqués par le même script.
- Aucune photo de tiers n'est utilisée ; les licences des polices sont listées sur la page Licences.
