# Audit BENEX ATHLETIC — 19 décembre 2026

> État d'un jour, gardé pour l'historique. Depuis la réunion des deux versions (22 décembre 2026), plusieurs points ont
> changé : le dessin d'un tracé est fait dans le navigateur, et aucune position n'est envoyée ; le thème de départ est le
> sombre ; les abonnements entre athlètes, clubs, challenges et événements existent. État à jour :
> [passation](passation.md) ; choix : [décisions](decisions.md), « Réunion des deux versions ».

État lu dans le dépôt `runax-apercu`, branche issue de l’interface claire. L’archive `BENEX-Fusion` a été lue en entier et ses fonctions pures sont portées dans le domaine. Le prototype HTML, le journal local et le serveur SQLite ne sont pas déployés.

## Terminé et opérationnel

- Comptes, second facteur, consentements, export et suppression.
- Coaching humain à 35 $ CA par mois avant taxes. Le paiement reste fermé sur cet aperçu.
- Journal : saisie structurée, import FIT / GPX / TCX, dénivelé et fréquence cardiaque seulement s’ils sont dans le fichier.
- Rognage serveur de 200 m, dessin SVG local, aucune coordonnée brute conservée.
- Bilans de récupération et alertes déterministes. Le coach valide, ajuste ou ignore.
- Plans d’exemple de 4 à 24 semaines, calendrier daté, programmes coach.
- Communauté déjà branchée : profil public, fil des sorties partagées, commentaires, bravos, blocage, signalement, modération.
- Chronomètre, minuteur d’intervalles, calculateur d’allure.
- Thème clair par défaut. Anglais servi lorsque `RUNAX_LANGUES` l’active.
- Contenus d’académie, de prévention et de camps déjà publiés comme contenus, pas comme moteur séparé.

## Ajouté dans cette étape

- Allures déterministes à partir d’une sortie réelle d’au moins 1 km. Sans cette sortie, aucune allure n’est affichée.
- Calendrier : prévu et réalisé, à partir du journal seulement.
- Modification d’un plan : case de validation explicite de l’athlète, contrôlée par le serveur.
- Import : empreinte SHA-256 du fichier, fenêtre jour / distance / durée, tours, cadence si le fichier la donne.
- Records par distance standard, seulement si une sortie atteint la distance sans la dépasser de plus de 2 %.
- Totaux du jour sur la page Performance.
- Connexions Garmin, COROS, Polar, Suunto, Strava, Apple HealthKit, Android Health Connect et Fitbit : « Non connecté — clés partenaire requises ». Aucun bouton de connexion.
- Bascule Clair / Sombre, le clair restant le défaut.
- Fonctions `pace`, `intervals`, `schedule`, `compare` et `decide`, avec les cas de test du prototype.
- Analyse GPX : temps `m:ss` ou `h:mm:ss`, fuseau obligatoire dès qu’une heure est présente, horodatages croissants, saut au-delà de 100 km/h refusé, segments non reliés, passages au kilomètre interpolés.
- Séance à répétitions sur un plan enregistré. Le coach propose un écart. L’athlète accepte ou refuse. Seules les séances prévues après aujourd’hui changent.
- Partage communautaire déjà en place : distance et temps, un bravo par compte, retrait par l’auteur. Les vues partagées ne contiennent ni latitude, ni longitude, ni tracé.

## Encore absent, volontairement non simulé

- Abonnements entre athlètes, clubs, challenges, classements et événements : aucune table, donc aucune page.
- Connexion réelle aux montres et aux services de santé : les clés partenaire ne sont pas en place.
- Nutrition comme outil de calcul : seuls les contenus existants sont publiés.
- Découpage d’une sortie longue pour inventer un temps sur 5 km ou 10 km.

## Sécurité conservée

Loi 25 : le fichier reste sur l’appareil, le serveur rogne 200 m, le tracé stocké est un dessin. La fréquence cardiaque, y compris celle des tours, reste réservée à l’athlète et à l’accord santé.
