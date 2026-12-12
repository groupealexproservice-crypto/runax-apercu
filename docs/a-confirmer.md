# Points à confirmer avant publication

Chaque point ci-dessous est affiché comme « à confirmer » sur le site tant qu'il n'est pas validé.

## Coach et palmarès

- Palmarès d'Alexandre Ben Amor : 5 titres de champion de France, 12 de champion de Tunisie, 2 participations aux
  championnats du monde (dont une finale), 8:33.23 au 3 000 m steeple (Montbéliard, 1er juin 2016), finaliste aux championnats
  d'Afrique. **À valider par le coach** (page « Athlète et coach »).
- Le document de construction « Prompt final » cite des titres différents (« 20 fois champion de Tunisie »,
  « champion de la Méditerranée », « Malek Ben Amor », « fondateur »). Ils ont été **écartés** : ils ne sont pas vérifiés
  et le brief v1 les interdit. À trancher par le coach.
- Le titre de la personne n'est pas « fondateur » : « athlète et coach » uniquement, tant que le coach ne précise pas autrement.

## Sortie gratuite à Montréal

- Lieu, jour, heure, distances et allures par groupe, nombre de places, conditions d'inscription.

## Légal et conformité

- Politique de confidentialité et conditions : relecture par un juriste.
- Responsable de la protection des renseignements personnels : à désigner, adresse courriel publique.
- Adresse de contact (`CONTACT_EMAIL`).
- Lieu d'hébergement des données.
- Avertissement santé et mentions des contenus de prévention : relecture par un kinésithérapeute.

## Abonnement

- Contenu inclus dans l'abonnement de 35 $ CA HT par mois.
- Conditions de résiliation.
- Taux des autres provinces (seul le Québec est calculé : TPS 5 % et TVQ 9,975 %).
- Activation du paiement (Stripe, mode test d'abord) : non décidée.

## Médias

- Aucune vidéo RUNAX n'est tournée. Les fiches vidéo sont à produire.
- Aucune photo de RUNAX n'est fournie. Les sources d'images externes (Pexels, Mixkit, Unsplash) sont bloquées depuis
  l'environnement de construction ; aucune image n'a été téléchargée.

## Connecteurs de montres

- Garmin : le programme développeurs est orienté entreprises ; une source tierce signale une pause des nouvelles demandes
  (non vérifié). À confirmer avant toute demande.
- COROS, Polar, Suunto : conditions et accès non vérifiés.
- Strava : restrictions d'affichage et d'usage IA (voir `docs/conformite.md`). À respecter strictement.

## Technique

- Lighthouse n'a **pas encore été mesuré** sur cette version. L'objectif de 95 reste à vérifier.
- Les tests sur téléphone réel (GPS, écran, vibrations) n'ont pas été faits. Un GPS simulé ne vaut pas un test terrain.
