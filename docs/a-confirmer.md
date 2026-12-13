# Points à confirmer avant publication

Chaque point ci-dessous reste « à confirmer » tant qu'il n'est pas validé. Rien n'est publié.

## Décisions à prendre par RUNAX

1. **Palmarès et titres** : voir « Coach et palmarès » ci-dessous.
2. **Prix** : l'abonnement est affiché à 35 $ CA HT par mois, taxes en sus. Les offres de coaching déjà définies (109 $ et 199 $ CAD par mois) et les formations (129 $ CAD au plus) ne sont pas affichées sur le site. À trancher : le forfait de 35 $ remplace-t-il ces offres, ou s'y ajoute-t-il ? Aucun prix n'a été modifié.
3. **Ancienne application** : garder seulement l'archive, ou restaurer certaines fonctions de l'ancienne version (défis, messages privés, connexions) ?
4. **Hébergement d'un aperçu** : quel sous-domaine de test ? Un site Hostinger existant serait écrasé à chaque déploiement.
5. **Contenus** : détails de la sortie gratuite de Montréal, nom et courriel du responsable de la protection des renseignements personnels, relecture juridique, relecture par un physiothérapeute.

## Coach et palmarès

- Le palmarès publié sur le site (`lib/contenu/runax.ts`, page « Athlète et coach ») est : 5 fois champion de France ; 12 fois champion de Tunisie ; deux participations aux championnats du monde, dont une finale ; finaliste aux championnats d'Afrique ; meilleure performance 8:33.23 au 3 000 m steeple (Montbéliard, 1er juin 2016). **À valider par le coach.**
- Deux versions du brief ne donnent pas les mêmes chiffres. La section 2.2 du prompt final donne 12 titres de champion de Tunisie, comme le site. Une autre version du brief donne 20 titres de champion de Tunisie et un titre de champion de la Méditerranée, que le site ne reprend pas. Le coach doit confirmer le nombre de titres et dire si le titre de champion de la Méditerranée est établi.
- Le titre affiché est « athlète et coach ». Le mot « fondateur » ne doit pas apparaître.

## Sortie gratuite à Montréal

- Lieu, jour, heure, distances et allures par groupe, nombre de places, conditions d'inscription.
- Les données structurées d'événement ne doivent être publiées que lorsque la date est confirmée (exigence du brief).

## Comptes et communauté

- **Âge minimal de 14 ans** : la personne le déclare par une case à cocher à l'inscription. Aucun consentement parental n'est demandé. À valider avec un juriste.
- **Réinitialisation du mot de passe et confirmation de l'adresse** : construites (lien par courriel, file d'envoi). Elles ne fonctionneront pour de vrai qu'après l'autorisation écrite de l'envoi réel par Amazon SES (D3-b) et du sous-domaine d'envoi (D16-b).
- **Durées de conservation** : comptes, signalements visant un contenu supprimé. Sauvegardes : 14 jours chez le fournisseur et 30 jours pour la copie chiffrée (politique A3, `docs/sauvegardes.md`), à confirmer avec le juriste.
- **Équipe administratrice** : liste des adresses de `RUNAX_ADMIN_EMAILS` et règles de modération (délais, motifs, décisions). Sans procédure écrite, la modération ne doit pas être ouverte.
- **Version de la politique** (`2026-12-12`, `POLITIQUE_VERSION`) : à confirmer avant ouverture ; une nouvelle version demande un nouvel accord.
- **Profils publics** : privés par défaut. Les moteurs de recherche ne doivent pas indexer les pages de communauté (`/communaute/sorties`, `/communaute/membres`) ; `app/robots.ts` le demande et `app/sitemap.ts` les exclut.

## Légal et conformité

- Politique de confidentialité et conditions : relecture par un juriste.
- Responsable de la protection des renseignements personnels : à désigner, avec une adresse courriel publique (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`).
- Adresse de contact publique (`CONTACT_EMAIL`).
- Lieu d'hébergement des données et transferts hors Québec.
- Mentions santé : relecture par un physiothérapeute.
- Application installable, à faire confirmer par le juriste : le service worker garde des fichiers techniques publics (page hors ligne, scripts, styles), sans donnée personnelle ni identifiant, et sans consentement préalable, comme stockage strictement nécessaire (Loi 25, RGPD, directive ePrivacy). Si un consentement est exigé, il ne sera enregistré qu'après accord ou une fois l'application installée (`docs/application-installable.md`).

## Abonnement

- Contenu inclus dans le forfait de 35 $ CA HT par mois : à définir.
- Conditions de résiliation : à publier avant l'ouverture des paiements (le site l'indique déjà).
- Taxes : le calcul couvre le Québec (TPS 5 %, TVQ 9,975 % sur le prix HT). Les autres provinces ne sont pas calculées.
- Activation du paiement (Stripe, mode test d'abord) : non décidée.

## Médias

- Aucune vidéo RUNAX n'est publiée : les 9 fiches de la vidéothèque sont au statut « vidéo à produire ».
- `public/` ne contient que le logo officiel. Aucune photo de RUNAX, de membre ou de tiers n'est ajoutée.
- Les droits des visuels à venir (auteur, licence, autorisation des personnes) doivent être vérifiés avant publication.

## Connecteurs de montres

- Garmin, COROS, Polar, Suunto : conditions d'accès et programmes développeurs à vérifier. Aucune clé n'a été demandée.
- Strava : les restrictions d'affichage et d'usage IA sont décrites dans `docs/conformite.md`. Les respecter strictement.

## Technique

- Lighthouse n'a pas encore été mesuré sur cette version. Un objectif de score reste à fixer.
- Les tests sur téléphone réel (GPS, écran, vibrations) n'ont pas été faits. Un GPS simulé ne vaut pas un test terrain.
- L'installation de l'application (Android, iPhone), son ouverture depuis l'écran d'accueil et la page hors ligne n'ont été vérifiées que dans un navigateur de test, en mode avion simulé : l'essai sur de vrais téléphones reste à faire (`docs/liste-controle-manuelle.md`, section 5).
- L'accessibilité est mesurée automatiquement seulement. Un test manuel au clavier et au lecteur d'écran reste à faire.
- Les données restent dans un fichier local par défaut. PostgreSQL fonctionne en local et en intégration continue (A2), mais aucune base hébergée n'existe : le fournisseur sera choisi après l'EFVP (D4). Supabase n'est pas utilisé (voir `docs/deploiement.md`).
