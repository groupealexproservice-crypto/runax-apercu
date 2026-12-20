# Feuille de route

Cette page distingue ce qui est construit en aperçu, ce qui reste à faire avant l'ouverture au public et ce qui est prévu. Rien n'est accessible au public aujourd'hui. La liste ordonnée de ce qu'il faut décider, acheter, configurer et vérifier pour ouvrir est dans `docs/mise-en-ligne.md`.

## Fait en aperçu (non ouvert au public)

- Contenus, vidéothèque (catalogue de 9 fiches, toutes « à produire »), outils, générateur de plan d'exemple, abonnement affiché sans paiement, bandeau de témoins, Alex désactivé par défaut, carte du site, tests automatisés, intégration continue (`.github/workflows/plateforme-ci.yml`).
- Import de fichiers GPX, TCX et FIT, lus dans le navigateur ; enregistrement d'une sortie importée dans le journal.
- Comptes : inscription (âge minimal par pays), connexion, mot de passe oublié, confirmation et changement de l'adresse (lien « Ce n'était pas moi » envoyé à l'ancienne), profil, suppression, export JSON, nouvel accord demandé quand la politique de confidentialité change.
- Journal de sorties : saisie, modification, suppression, partage consenti.
- Communauté : fil des sorties partagées, bravos, commentaires, signalement, blocage, profils publics choisis.
- Administration réservée à l'équipe : signalements, contestations, coachs, comptes (suppression à la place de la personne), avis aux personnes touchées par un incident de confidentialité et journal des décisions.
- Écran des connexions aux montres : état de chaque service, aucune connexion active.
- Route de santé `/api/sante` pour la surveillance de l'hébergeur (« ok » ou « indisponible », sans donnée).
- Interface en anglais, première partie, éteinte par défaut (`RUNAX_LANGUES`) : adresses `/en/…`, mise en page commune (en-tête, pied de page, bandeau de témoins, Alex, avis de politique, page introuvable) et accueil traduits, sans relecture ; liens `hreflang` et plan du site dans les deux langues quand l'anglais est servi.
- Interface en anglais, deuxième partie : les huit pages des comptes (connexion, inscription, mot de passe oublié, pages ouvertes par un lien reçu par courriel, nouvel accord à la politique), les messages de leurs formulaires et des actions, les noms des pays ; liens des courriels dans la langue du compte quand elle est servie. Sans relecture.
- Interface en anglais, troisième partie : les quatre pages légales (politique de confidentialité, conditions d'utilisation, avertissement santé, licences et crédits), traduction de leur version courte publiée, signalée comme telle et liée à la version française ; durées de conservation, règles de la communauté et prix tirés du code ; mention santé dans la langue de la page. Sans relecture.
- Interface en anglais, quatrième partie : le plan du site, les questions fréquentes, le contact et l'abonnement ; un titre anglais pour chaque page de la carte du site, affiché par le plan du site et la recherche d'Alex, la page non traduite signalée « FR » ; montants et taux écrits à la manière de chaque langue (« CA$40.24 », « 9.975% »), calculés par le code. La page Athlète et coach reste en français (palmarès à valider). Sans relecture.
- Interface en anglais, cinquième partie : la rubrique S'entraîner, la page des outils et trois outils (chronomètre, minuteur d'intervalles, calculateur d'allure) ; centièmes, vitesses et distances écrits à la manière de chaque langue (« 1:01.23 », « 12.0 km/h », « 1,500 m »), messages du minuteur tirés des bornes du code. Le générateur de plan et l'import d'une sortie restent en français : ils mènent à Mon espace. Deux textes français de la rubrique corrigés : la carte du générateur (trois étapes, plans de 4 à 24 semaines) et le paragraphe sur le suivi personnel. Sans relecture.
- Interface en anglais, sixième partie : la rubrique Apprendre, ses six cours, la page Méthodes du monde et la vidéothèque ; thèmes, recherche et tri de la vidéothèque dans la langue de la page, données structurées des cours en anglais. Chaque carte de la vidéothèque renvoie maintenant à sa fiche écrite, comme la page l'annonçait (correction valable aussi en français). La rubrique Santé reste en français ; deux de ses fiches attendent la relecture d'un kinésithérapeute. Sans relecture.
- Interface en anglais, septième partie : la rubrique Santé du coureur et ses quatre fiches, en information générale, jamais un diagnostic ; les deux fiches à valider par un kinésithérapeute gardent cette marque en anglais. Le lien Santé de l'en-tête, l'accueil, Alex et la vidéothèque mènent maintenant aux pages anglaises. Sans relecture.

## Avant toute ouverture au public

- **Stockage** : PostgreSQL géré, hébergé à Montréal (décision D4 du dossier du lot A). Construit et testé en local et en intégration continue (A2) : adaptateur, schéma et migrations, mêmes tests que sur le fichier, outil de migration des données vérifié par empreintes (`docs/migration-donnees.md`). Les sauvegardes chiffrées et la restauration vérifiée sont construites (A3). Avec PostgreSQL, plusieurs instances peuvent tourner ensemble : données, sessions, file des courriels et compte des tentatives sont dans la base (14 décembre 2026). Restent : le choix du fournisseur après l'EFVP, la base hébergée, la planification des sauvegardes et un exercice de restauration sur l'hébergement, puis la migration des données réelles, s'il y en a (porte G5). Aucune base hébergée n'existe ; Supabase n'est pas utilisé.
- **Courriels** : construits (confirmation de l'adresse, mot de passe oublié, avis de changement du mot de passe, changement de l'adresse et ses avis, file d'envoi, gabarits en français et en anglais). Aucun envoi réel tant qu'Amazon SES et le sous-domaine d'envoi ne sont pas autorisés par écrit (D3-b, D16-b).
- **Modération et demandes de droits** : décisions motivées, contestation et journal construits (C2), mesures sur un profil signalé comprises (pseudo neutre, présentation retirée) ; procédures de modération, de demandes de droits et d'incidents rédigées en brouillon (`docs/procedures/`), à valider et à compléter avec les noms de l'équipe.
- **Juridique** : EFVP, validation de la politique et des conditions, âge minimal et consentement, durées de conservation.
- **Anglais** : décision de RUNAX (D7). Si l'anglais est servi à l'ouverture : relecture des textes anglais, relecture des pages légales anglaises par le juriste avant l'inscription en anglais, puis traduction des autres pages (générateur de plan, import d'une sortie, Mon espace et communauté). Tant que `RUNAX_LANGUES` reste vide, rien n'est servi en anglais.
- **Contenus** : validation par le coach du palmarès et des repères, vidéos produites, relecture des contenus de santé par un physiothérapeute.
- **Design et marque** : la partie déjà tranchée par la maquette est alignée (13 décembre 2026, `docs/decisions.md`). Restent, après les réponses de RUNAX aux points ouverts (`docs/directive-internationale.md`, section 9 bis) : l'animation, le titre de l'accueil, la composition de l'accueil et de l'abonnement, le bandeau de navigation mobile et les filtres de l'académie.
- **Techniques** : Lighthouse mesuré en local, sur le build de production, quatre pages publiques, bureau et mobile simulé : performance de 94 à 100, accessibilité 100, bonnes pratiques 100. Le SEO reste à 66 ou 69 parce que l'aperçu n'est pas indexable : c'est voulu, et c'est le seul audit en échec. À refaire sur l'hébergement final, avec l'indexation prévue au lancement. Restent à faire : tests sur téléphone réel, limitation des tentatives vérifiée derrière le proxy de production, tests manuels au clavier et au lecteur d'écran.

## Étape suivante : connexions et mobile

- **Connecteurs de montres** (Garmin, COROS, Polar, Suunto) : désactivés tant que chaque fournisseur n'a pas donné son accès à RUNAX. Aucune clé n'est demandée avant cette approbation. Vérifier les conditions de chaque programme développeurs avant toute demande.
- **Strava** : import seul, sans affichage public et sans usage IA (voir `docs/conformite.md`).
- **Application mobile** : aucune enveloppe mobile n'existe dans cette version. Le choix de la technologie et la publication dans un magasin d'applications restent à décider. Tant qu'une application n'est pas publiée, ne pas la présenter comme telle.
- **Paiements** : intégration Stripe en mode test, webhook signé, puis production après validation.

## Étape d'après : espace coach et défis

- Espace coach (groupes, consignes, suivi), défis, fil d'activité enrichi.
- Chaque nouvelle fonction sociale demande une EFVP et des tests de confidentialité avant ouverture.
