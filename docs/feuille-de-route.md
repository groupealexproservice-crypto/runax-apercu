# Feuille de route

Cette page décrit ce qui est prévu. Rien ci-dessous n'est construit ni accessible aujourd'hui.

## Phase 1 (en cours, aperçu)

Fait : contenus, outils, vidéothèque (catalogue), générateur de plan d'exemple, abonnement affiché, bandeau de témoins,
Alex désactivé, import GPX, TCX et FIT, carte du site, tests, CI.

Reste avant publication : comptes et base de données, validation juridique, validation du coach, vidéos tournées,
Lighthouse mesuré, tests sur téléphone, EFVP.

## Phase 2 : connexions et mobile

- **Connecteurs de montres** derrière des clés d'environnement, désactivés tant que le fournisseur n'a pas approuvé RUNAX :
  Garmin, COROS, Polar, Suunto. Vérifier chaque programme développeurs avant toute demande.
- **Strava** : import seul, sans affichage public et sans usage IA (voir `docs/conformite.md`).
- **Application mobile** (Expo) : GPS en arrière-plan, mesures sur téléphone réel. Non publiée tant qu'elle n'est pas dans les
  stores ; ne jamais le présenter comme publiée avant.
- **Abonnement** : Stripe en mode test, webhook signé, puis production après validation.

## Phase 3 : communauté et espace coach

- Profils (publics ou privés), partage de sorties privé par défaut, bravos et commentaires, blocage et signalement.
- Défis, fil d'activité, espace coach (groupes, consignes, suivi), administration des signalements.
- Chaque fonction sociale demande une EFVP et des tests de confidentialité avant ouverture.
