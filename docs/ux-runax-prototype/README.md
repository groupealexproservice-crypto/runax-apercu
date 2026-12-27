# RUNAX UX — prototype indépendant 2027
## Directive / mandat Dot
Alexandre a demandé de commencer l’architecture UX pendant la pause de Claude, en reprenant les maquettes issues des douze références concurrentielles. Construire et tester une démonstration interactive de l’interface, sans modifier le candidat, le backend ni les missions déjà réservées par Claude. Base Git : 8d441d0b04936db1c16357e496856423f338c8df. Réservation : registre #46, commentaire 8129336654.
## Utilisation
Ouvrir index.html (serveur statique quelconque). Prototype HTML/CSS/JS sans dépendances externes, sans compte, sans sauvegarde persistante, sans requête API. Aucun traitement de données réelles. Le logo officiel est repris à l'identique depuis docs/archives/runax-logo-officiel.svg (blob 1fab371c8c8092b4cb1863b2c6a520c2023b72cc).
- Cinq vues : Aujourd'hui, Entraînement, Activités, Intelligence, Communauté ; accès profil.
- Saisie d'activité fictive, recalcul des totaux du journal, calcul d’allure, sélection calendrier et période, filtres, détail activité, reset et FR/EN.
- Toutes les sorties de moteur sont abstentions ou états de maquette. Graphiques de tendance fixes, fictifs, non dérivés du journal. Aucun score de santé.
- CSS responsive; navigation mobile basse, desktop latérale. Interface non intégrée au produit réel, ni tests cliniques ni connecteurs.
## Contrôles
- node --check app.js : réussi.
- Navigateur Chromium de prévisualisation : départ 72 km / 6 séances / 6 h 12 ; ajout 5 km / 30 min → 77 km, saisie et détail journal visibles ; calcul 10 km / 35 min = 3:30/km ; navigation Intelligence et absence de score, affichage FR/EN, exemple communauté non opérationnel, réinitialisation 72 km. Correction CSS du contraste carte principale observée après rechargement. Screenshot desktop vérifiée. Aucun test de viewport mobile ou d’accessibilité exhaustif n’a été exécuté.
## Reprise Claude
Ce lot est un contrat visuel/comportemental isolé destiné à inspirer les composants réels. Comparer la maquette aux routes existantes et au travail CLAUDE-UX réservé; réutiliser design tokens, layout, navigation et états pertinents en respectant la marque et les traductions. Brancher uniquement les services existants vérifiés, ne pas réimplémenter une fausse API. Tester les scénarios avec JSON et PostgreSQL, 320/390/768/1280 px, FR/EN, accessibilité, isolation, données insuffisantes et absence d'effacement. Aucune fusion, déploiement officiel, modification DNS ou dépenses. Préserver SHA gelé 937bbe30, PR45, main, gh-pages, workflows et les autres branches. Publication du prototype privé distincte de runax.ca.

