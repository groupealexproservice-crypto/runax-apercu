# Recherche — moteur d'apprentissage RUNAX

Date de lecture : 12 décembre 2026. Ce document décrit des **structures de produit** publiées par Runna, TrainingPeaks, Strava, COROS et Nike Run Club. Il ne copie aucun plan, aucun texte de séance, aucune allure, et ne présente pas ces descriptions comme des résultats RUNAX.

Le moteur qui suit est un **modèle d'exemple**. Chaque plan généré porte la mention « Exemple — plan à valider par un entraîneur ». Les découpages horaires sont un agenda, pas une consigne physiologique.

## Runna

Sources : [préférences de calendrier](https://support.runna.com/en/articles/18482749-adjusting-your-running-schedule), [construction selon le niveau déclaré](https://support.runna.com/en/articles/15231838-how-does-runna-build-your-training-plan-around-your-current-fitness).

- L'onboarding demande le niveau, les jours disponibles, le nombre de sorties par semaine (minimum 2) et le jour préféré de la sortie longue.
- Les séances sont placées automatiquement. Le jour de sortie longue structure le reste de la semaine.
- Les plafonds publics de sorties dépendent du niveau déclaré : débutant 2 à 4, intermédiaire 2 à 5, avancé 2 à 6. Ce sont des limites du produit Runna, pas une règle médicale reprise par RUNAX.
- Un temps de course récent sert à proposer des allures de départ. Le volume et la sortie longue progressent avec un plafond d'augmentation, et des semaines plus légères (deload, affûtage) peuvent déplacer le calendrier.
- On distingue un changement durable (jours, volume, jour long) d'un déplacement ponctuel. Une séance peut être marquée faite ou passée.

## TrainingPeaks

Sources : [constructeur de séance](https://help.trainingpeaks.com/hc/en-us/articles/235164967-Structured-Workout-Builder), [conformité](https://help.trainingpeaks.com/hc/en-us/articles/204861204-Workout-Card-Overview).

- Une séance structurée est une suite de blocs : échauffement, effort, récupération, retour au calme, avec répétitions. Chaque bloc a une durée ou une distance.
- L'intensité peut viser une allure, une fréquence cardiaque, une puissance ou un effort perçu. RUNAX ne calcule pas ces zones.
- Le calendrier compare prévu et réalisé (durée, distance ou TSS). Le code couleur de conformité (vert à ±20 %, etc.) est celui de TrainingPeaks. RUNAX ne calcule pas de TSS ni d'IF. Le suivi local compare seulement des séances cochées et des minutes prévues du modèle.

## Strava

Sources : [objectifs](https://support.strava.com/en/articles/15401694-goals-on-the-strava-app), [effort relatif](https://support.strava.com/en/articles/15401794-what-is-relative-effort-on-strava), [objectifs et plans](https://support.strava.com/en-us/collections/19668882-goals-and-training-plans).

- Strava est d'abord un journal : objectifs de distance, de temps, de nombre de sorties ou de dénivelé, sur la semaine, le mois ou l'année, et un graphique de charge (Relative Effort) à partir de la fréquence cardiaque ou d'un effort perçu.
- La page d'aide indique que les plans course Strava sont en transfert vers Runna. RUNAX ne branche ni Strava ni Runna.
- Le tableau de bord RUNAX sépare donc le **suivi local du modèle** (séances cochées sur cet appareil) des **chiffres d'exemple** affichés comme tels.

## COROS

Sources : [Training Hub](https://support.coros.com/hc/en-us/articles/4412176269844-COROS-Training-Hub-Manual), [séances structurées](https://coros.com/stories/coros-coaches/structured-workouts-and-effort-accuracy).

- Un plan est une suite de séances posées sur un calendrier. Chaque semaine a une phase parmi : Base, Progress, Peak, Preparation, Race, Transition.
- Une séance a des étapes (échauffement, travail, repos, retour au calme), en durée, distance ou charge, avec une intensité relative ou absolue.
- EvoLab (charge, base fitness, fatigue) n'est pas reproduit. RUNAX ne prédit pas de charge.

## Nike Run Club

Source publique : [plan 5 km](https://www.nike.com/pdf/Nike-Run-Club-5K-Training-Plan-Audio-Guided-Runs.pdf) (document Nike, pas une séance RUNAX).

- Le plan publié combine trois familles : séance de vitesse, sortie longue, footing de récupération, plus des jours de repos.
- Le document demande de ne pas enchaîner deux séances de vitesse. RUNAX reprend **seulement cette règle de placement** dans le modèle d'exemple : la séance clé et la sortie longue ne sont pas collées quand le calendrier le permet. Si les jours choisis l'interdisent, la semaine est marquée comme telle, sans réécrire la séance.
- Les audio-guidages et les noms d'athlètes Nike ne sont pas utilisés.

## Ce que le moteur RUNAX retient

| Pattern observé | Dans RUNAX | Limite |
|---|---|---|
| Questionnaire : discipline, niveau, objectif, jours, jour de la sortie longue | Oui | Modèle d'exemple |
| Plafond de séances selon le niveau (2–4, 2–5, 2–6) | Oui, comme paramètre du modèle | Pas un avis de santé |
| Semaines en phases, une semaine allégée sur quatre | Oui : Reprise, Développement, Charge, Assimilation | Libellés RUNAX, pas ceux de COROS |
| Séance en blocs minutés | Oui, pour lancer le minuteur | Découpage horaire, pas une zone d'effort |
| Temps récent → allure | Oui, via le calculateur déjà testé | Estimation affichée comme telle |
| Séance faite, manquée, report de la séance clé | Oui, sur cet appareil | Pas de recalcul de charge |
| Chrono, allures, intervalles | Oui, calculs testés | Rien n'est envoyé |

## Ce que le moteur ne fait pas

Pas de montre, pas de TSS, pas d'EvoLab, pas d'effort relatif, pas de glisser-déposer, pas de texte de séance présenté comme un entraînement réel, pas de nom d'athlète tiers, pas de publication Shopify.

Le fondateur, s'il est nommé, est **Alexandre Ben Amor**, athlète international. Aucun autre nom.

## Contrat pour l'agent design

Les sections sont autonomes. Elles embarquent `moteur-base.css` (préfixe `moteur-`, fond graphite, accent `#FF6038`). Aucune classe de la maquette n'est requise.

L'identifiant DOM de chaque section est `moteur-` suivi de l'identifiant Shopify de la section. Il ne reprend pas `#chrono`, `#intervalles`, `#allure` ni `#gps` : ces ancres sont posées par la section `ancre` du thème, juste au-dessus, dans `page.outils.json`. Les gabarits de la branche `plateforme-v1-theme` appellent les types `moteur-chrono`, `moteur-intervalles`, `moteur-allure`, `moteur-gps-exemple`, `moteur-plan-questionnaire`, `moteur-plan-calendrier`, `moteur-cours-catalogue`, `moteur-cours-detail`, `moteur-videotheque`, `moteur-video` et `moteur-tableau-de-bord`, avec des réglages vides : les valeurs par défaut du schéma s'appliquent.

| Section | Ancre | Rôle |
|---|---|---|
| `moteur-chrono` | `chrono` | Chronomètre et tours |
| `moteur-intervalles` | `intervalles` | Répétitions, ou séance en blocs venue du plan |
| `moteur-allure` | `allure` | Allure, passages, estimation de Riegel |
| `moteur-gps-exemple` | `gps` | Écran d'exemple et import GPX, TCX, FIT local |
| `moteur-plan-questionnaire` | `questionnaire` | Onboarding et enregistrement du plan |
| `moteur-plan-calendrier` | `calendrier` | Semaines, blocs, fait / manqué / report |
| `moteur-tableau-de-bord` | `espace` | Suivi local et indicateurs d'exemple séparés |
| `moteur-videotheque`, `moteur-video`, `moteur-cours-catalogue`, `moteur-cours-detail` | voir le schéma | Catalogue, inchangé dans son rôle |

Snippets : `moteur-avertissement` (santé), `moteur-consentement` (Loi 25, case non cochée).

Clés `localStorage`, préfixe `runax.moteur.v1`, après consentement seulement :

- `plan` — calendrier d'exemple et cases faites / manquées
- `seanceActive` — blocs à lancer dans le minuteur (durée et libellés, pas de position)
- `gpsResume` — distance, durée, dénivelé, sans coordonnées
- `cours` — leçons ouvertes sur l'appareil

Réglages à relier entre pages : `lien_calendrier`, `lien_questionnaire`, `lien_intervalles`, `lien_allure`, `lien_plan`, `url_sante`. Tant qu'ils sont vides, chaque section fonctionne seule.

Rebuild du contenu : `node scripts/moteur-build.mjs`. Tests : `node --test tests/moteur/*.test.js`.
