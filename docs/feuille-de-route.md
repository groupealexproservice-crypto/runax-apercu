# Feuille de route

Cette page distingue ce qui est construit en aperçu, ce qui reste à faire avant l'ouverture au public et ce qui est prévu. Rien n'est accessible au public aujourd'hui.

## Fait en aperçu (non ouvert au public)

- Contenus, vidéothèque (catalogue de 9 fiches, toutes « à produire »), outils, générateur de plan d'exemple, abonnement affiché sans paiement, bandeau de témoins, Alex désactivé par défaut, carte du site, tests automatisés, intégration continue (`.github/workflows/plateforme-ci.yml`).
- Import de fichiers GPX, TCX et FIT, lus dans le navigateur ; enregistrement d'une sortie importée dans le journal.
- Comptes : inscription, connexion, profil, suppression, export JSON.
- Journal de sorties : saisie, modification, suppression, partage consenti.
- Communauté : fil des sorties partagées, bravos, commentaires, signalement, blocage, profils publics choisis.
- Administration des signalements, réservée à l'équipe.
- Écran des connexions aux montres : état de chaque service, aucune connexion active.

## Avant toute ouverture au public

- **Stockage** : PostgreSQL géré, hébergé à Montréal (décision D4 du dossier du lot A). Construit et testé en local et en intégration continue (A2) : adaptateur, schéma et migrations, mêmes tests que sur le fichier, outil de migration des données vérifié par empreintes (`docs/migration-donnees.md`). Restent : le choix du fournisseur après l'EFVP, la base hébergée, les sauvegardes chiffrées et la restauration testée (A3), puis la migration des données réelles (porte G5). Aucune base hébergée n'existe ; Supabase n'est pas utilisé.
- **Courriels** : vérification de l'adresse, réinitialisation du mot de passe, avis de traitement. Aucun envoi n'est configuré.
- **Modération** : processus écrit (délais, décisions motivées, journal) et procédure de traitement des demandes de droits (Loi 25).
- **Juridique** : EFVP, validation de la politique et des conditions, âge minimal et consentement, durées de conservation.
- **Contenus** : validation par le coach du palmarès et des repères, vidéos produites, relecture des contenus de santé par un physiothérapeute.
- **Techniques** : Lighthouse mesuré en local, sur le build de production, quatre pages publiques, bureau et mobile simulé : performance de 94 à 100, accessibilité 100, bonnes pratiques 100. Le SEO reste à 66 ou 69 parce que l'aperçu n'est pas indexable : c'est voulu, et c'est le seul audit en échec. À refaire sur l'hébergement final, avec l'indexation prévue au lancement. Restent à faire : tests sur téléphone réel, limitation des tentatives vérifiée derrière le proxy de production, tests manuels au clavier et au lecteur d'écran.

## Étape suivante : connexions et mobile

- **Connecteurs de montres** (Garmin, COROS, Polar, Suunto) : désactivés tant que chaque fournisseur n'a pas donné son accès à RUNAX. Aucune clé n'est demandée avant cette approbation. Vérifier les conditions de chaque programme développeurs avant toute demande.
- **Strava** : import seul, sans affichage public et sans usage IA (voir `docs/conformite.md`).
- **Application mobile** : aucune enveloppe mobile n'existe dans cette version. Le choix de la technologie et la publication dans un magasin d'applications restent à décider. Tant qu'une application n'est pas publiée, ne pas la présenter comme telle.
- **Paiements** : intégration Stripe en mode test, webhook signé, puis production après validation.

## Étape d'après : espace coach et défis

- Espace coach (groupes, consignes, suivi), défis, fil d'activité enrichi.
- Chaque nouvelle fonction sociale demande une EFVP et des tests de confidentialité avant ouverture.
