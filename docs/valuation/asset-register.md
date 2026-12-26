# Registre des actifs BENEX ATHLETIC

Source unique : `lib/valorisation/registre.ts`. Chaque identifiant n’apparaît qu’une fois.

Méthode d’estimation commune : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.

Propriétaire juridique commun : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.

Validation indépendante commune : aucune, pour tous les actifs de ce registre.

## BX-COMPTES

1. Identifiant unique : `BX-COMPTES`
2. Description : Comptes, sessions, second facteur, export et suppression.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/serveur/comptes.ts, lib/serveur/second-facteur.ts, lib/serveur/chiffrement-secret.ts`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Inscription, connexion, second facteur facultatif, export JSON, suppression.
7. Résultats des tests : tests/unit/second-facteur.test.ts, tests/unit/chiffrement-secret.test.ts, parcours comptes.
8. Coût estimatif de reconstruction : 22500 $ CA (180 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucun fournisseur d’identité externe. Courriels réels non branchés.
11. Risques : Sans RUNAX_CLE_SECOND_FACTEUR en production, le démarrage est refusé.
12. Potentiel commercial : Socle d’un compte unique. Aucun revenu.
13. Preuves techniques : Mots de passe hachés, secret TOTP chiffré dès qu’une clé est réglée.
14. Validation indépendante éventuelle : aucune.

## BX-JOURNAL

1. Identifiant unique : `BX-JOURNAL`
2. Description : Journal de sorties, import GPX/TCX/FIT, confidentialité des positions.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/serveur/journal.ts, lib/domain/traces.ts, app/mon-espace/sorties`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Saisie, modification, suppression, import, partage consenti.
7. Résultats des tests : tests unitaires du journal et parcours journal.
8. Coût estimatif de reconstruction : 20000 $ CA (160 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune montre connectée.
11. Risques : Les zones GPS restent sur l’appareil.
12. Potentiel commercial : Cœur du suivi sportif. Aucun revenu.
13. Preuves techniques : Sortie privée par défaut. Strava jamais partagée.
14. Validation indépendante éventuelle : aucune.

## BX-COMMUNAUTE

1. Identifiant unique : `BX-COMMUNAUTE`
2. Description : Fil, commentaires, signalement, blocage et modération motivée.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/serveur/communaute.ts, lib/serveur/moderation.ts, app/communaute`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Partage, bravos, commentaires, contestation.
7. Résultats des tests : Parcours communauté et modération.
8. Coût estimatif de reconstruction : 17500 $ CA (140 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune.
11. Risques : Aperçu non ouvert au public.
12. Potentiel commercial : Rétention communautaire. Aucun revenu.
13. Preuves techniques : Décision motivée et journal d’équipe.
14. Validation indépendante éventuelle : aucune.

## BX-COACHING

1. Identifiant unique : `BX-COACHING`
2. Description : Suivi athlète-coach, programmes, messages, coaching humain à 35 $ CA.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/serveur/coaching.ts, app/mon-espace/coach, app/abonnement`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Affectation, programme publié, messages, séances Lab partagées.
7. Résultats des tests : Parcours coaching.
8. Coût estimatif de reconstruction : 15000 $ CA (120 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Paiement Stripe coupé.
11. Risques : Offre affichée, aucun encaissement.
12. Potentiel commercial : Offre humaine à 35 $ CA avant taxes, paiement désactivé.
13. Preuves techniques : Prix contrôlé par npm run verif.
14. Validation indépendante éventuelle : aucune.

## BX-PLANS

1. Identifiant unique : `BX-PLANS`
2. Description : Générateur de plans d’exemple et plans enregistrés.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/domain/plan.ts, app/entrainement/plans, app/mon-espace/plans`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Plans de 4 à 24 semaines, calendrier, modification après accord.
7. Résultats des tests : Tests du générateur et parcours des plans.
8. Coût estimatif de reconstruction : 10000 $ CA (80 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune.
11. Risques : Ce sont des exemples, à valider par un entraîneur.
12. Potentiel commercial : Aide à la planification. Aucun revenu.
13. Preuves techniques : Mention Exemple conservée.
14. Validation indépendante éventuelle : aucune.

## BX-PERFORMANCE

1. Identifiant unique : `BX-PERFORMANCE`
2. Description : Charge, monotonie, ACWR, bilans de récupération et alertes prudentes.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/domain/charge.ts, lib/domain/fenetres.ts, app/mon-espace/performance`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Sommes du journal, tendances, bilans avec accord.
7. Résultats des tests : Tests de charge et page Performance.
8. Coût estimatif de reconstruction : 12500 $ CA (100 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune.
11. Risques : L’ACWR n’est pas un prédicteur de blessure.
12. Potentiel commercial : Lecture d’entraînement. Aucun revenu.
13. Preuves techniques : Aucune décision automatique.
14. Validation indépendante éventuelle : aucune.

## BX-LAB

1. Identifiant unique : `BX-LAB`
2. Description : Performance Lab : profil, mesures, prévus, courses, tests, sélection, avis.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/performance-lab, lib/serveur/performance-lab.ts, db/migrations/0026_performance_lab.sql`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Lectures Lab, Race Lab, méthodes documentées.
7. Résultats des tests : tests/unit/performance-lab*.test.ts et suites PostgreSQL.
8. Coût estimatif de reconstruction : 11250 $ CA (90 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune montre.
11. Risques : Estimations, pas des mesures de laboratoire.
12. Potentiel commercial : Différenciation science. Aucun revenu.
13. Preuves techniques : Contrat v1 et migration 0026.
14. Validation indépendante éventuelle : aucune.

## BX-INTELLIGENCE

1. Identifiant unique : `BX-INTELLIGENCE`
2. Description : Moteurs nommés et coach déterministe, mémoire consultable et suppressible.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/intelligence, lib/serveur/intelligence.ts, app/mon-espace/intelligence`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Score, récupération, prédiction, signaux, adaptation, questions, mémoire.
7. Résultats des tests : tests/unit/intelligence.test.ts, tests/unit/intelligence-serveur.test.ts.
8. Coût estimatif de reconstruction : 8750 $ CA (70 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucun modèle externe branché.
11. Risques : Règles internes seulement. Pas un avis médical.
12. Potentiel commercial : Intelligence propriétaire de premier niveau. Aucun revenu.
13. Preuves techniques : Strava exclue. Fournisseur actif : règles.
14. Validation indépendante éventuelle : aucune.

## BX-SOCIAL

1. Identifiant unique : `BX-SOCIAL`
2. Description : Clubs, challenges collectifs, partenaires d’essai et récaps.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/domain/clubs.ts, lib/domain/campagnes.ts, app/clubs, app/challenges`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Clubs, invitations, challenges, récap mensuel ou annuel.
7. Résultats des tests : Parcours clubs, challenges, récap.
8. Coût estimatif de reconstruction : 20000 $ CA (160 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucun partenaire réel.
11. Risques : Tirages d’essai seulement.
12. Potentiel commercial : Animation. Aucun revenu.
13. Preuves techniques : Aucun concours réel présenté comme tel.
14. Validation indépendante éventuelle : aucune.

## BX-ADMIN

1. Identifiant unique : `BX-ADMIN`
2. Description : Administration : signalements, comptes, journal, indicateurs, valorisation.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `app/administration, lib/serveur/equipe.ts`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Pilotage réservé à RUNAX_ADMIN_EMAILS.
7. Résultats des tests : Parcours d’administration.
8. Coût estimatif de reconstruction : 10000 $ CA (80 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune.
11. Risques : Droits liés à l’adresse confirmée.
12. Potentiel commercial : Exploitation. Aucun revenu.
13. Preuves techniques : Pages hors indexation.
14. Validation indépendante éventuelle : aucune.

## BX-CONFORMITE

1. Identifiant unique : `BX-CONFORMITE`
2. Description : Consentements, conservation, brouillons juridiques, procédures d’équipe.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/domain/consentements.ts, docs/juridique, docs/procedures`
5. Niveau de maturité : brouillon
6. Fonctionnalités vérifiées : Accords datés, export, suppression, nouvel accord.
7. Résultats des tests : tests/unit/juridique.test.ts et parcours de conformité.
8. Coût estimatif de reconstruction : 12500 $ CA (100 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Relecture juridique non faite.
11. Risques : Les brouillons ne valent pas avis juridique.
12. Potentiel commercial : Condition d’ouverture. Aucun revenu.
13. Preuves techniques : Textes alignés sur le code par tests.
14. Validation indépendante éventuelle : aucune.

## BX-DONNEES

1. Identifiant unique : `BX-DONNEES`
2. Description : PostgreSQL, migrations, sauvegardes chiffrées, restauration.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `db/migrations, lib/serveur/depots, lib/serveur/sauvegarde`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Deux stockages, migrations versionnées, sauvegarde et restauration.
7. Résultats des tests : npm run test:postgres et tests de sauvegarde.
8. Coût estimatif de reconstruction : 15000 $ CA (120 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune base hébergée de production.
11. Risques : Stockage fichier inadapté à un hébergement sans état.
12. Potentiel commercial : Socle d’exploitation. Aucun revenu.
13. Preuves techniques : Schéma 0027 attendu par le code.
14. Validation indépendante éventuelle : aucune.

## BX-I18N

1. Identifiant unique : `BX-I18N`
2. Description : Interface française et anglaise partielle, éteinte par défaut.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/i18n, messages, proxy.ts`
5. Niveau de maturité : partiel
6. Fonctionnalités vérifiées : Pages traduites sous /en lorsque RUNAX_LANGUES=fr,en.
7. Résultats des tests : tests/unit/langues.test.ts et parcours anglais.
8. Coût estimatif de reconstruction : 10000 $ CA (80 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Relecture des textes anglais non faite.
11. Risques : Publier l’anglais sans relecture.
12. Potentiel commercial : Préparation internationale. Aucun revenu.
13. Preuves techniques : Anglais éteint tant que RUNAX_LANGUES est vide.
14. Validation indépendante éventuelle : aucune.

## BX-CONTENU

1. Identifiant unique : `BX-CONTENU`
2. Description : Académie, santé, outils de calcul, vidéothèque sans vidéo publiée.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/contenu, app/apprendre, app/outils, app/videos`
5. Niveau de maturité : partiel
6. Fonctionnalités vérifiées : Cours, méthodes, chronomètre, allure, import.
7. Résultats des tests : Parcours des pages publiques.
8. Coût estimatif de reconstruction : 7500 $ CA (60 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune vidéo produite.
11. Risques : Contenus de santé à relire.
12. Potentiel commercial : Acquisition. Aucun revenu.
13. Preuves techniques : Aucune fausse vidéo.
14. Validation indépendante éventuelle : aucune.

## BX-PAIEMENT

1. Identifiant unique : `BX-PAIEMENT`
2. Description : Architecture Stripe gardée coupée.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/serveur/abonnement.ts, lib/serveur/stripe-http.ts, app/api/stripe/webhook`
5. Niveau de maturité : bloque-externe
6. Fonctionnalités vérifiées : Checkout, webhook et portail seulement si le drapeau et les clés sont présents.
7. Résultats des tests : tests/unit/paiement.test.ts, tests/unit/stripe-delai.test.ts.
8. Coût estimatif de reconstruction : 5000 $ CA (40 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Compte Stripe et autorisation d’encaisser.
11. Risques : Un paiement de test n’est pas un paiement commercial.
12. Potentiel commercial : 0 $ encaissé.
13. Preuves techniques : STRIPE_PAYMENTS_ENABLED reste faux par défaut.
14. Validation indépendante éventuelle : aucune.

## BX-CONNECTEURS

1. Identifiant unique : `BX-CONNECTEURS`
2. Description : Écran d’état des montres. Aucun connecteur réel.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/connexions, lib/performance-lab/connecteurs-matrice.ts, app/mon-espace/connexions`
5. Niveau de maturité : bloque-externe
6. Fonctionnalités vérifiées : État non connecté. Connecteur d’essai hors production.
7. Résultats des tests : tests/unit/connecteurs.test.ts.
8. Coût estimatif de reconstruction : 2500 $ CA (20 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Accès Garmin, COROS, Polar, Suunto, Strava.
11. Risques : Présenter un connecteur simulé comme réel.
12. Potentiel commercial : Aucun revenu.
13. Preuves techniques : Matrice non_connecte.
14. Validation indépendante éventuelle : aucune.

## BX-PWA

1. Identifiant unique : `BX-PWA`
2. Description : Application installable et page hors ligne, sans cache de pages.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `app/manifest.ts, public/sw.js, docs/application-installable.md`
5. Niveau de maturité : partiel
6. Fonctionnalités vérifiées : Manifeste, icônes, page hors ligne.
7. Résultats des tests : tests/unit/pwa.test.ts et parcours PWA.
8. Coût estimatif de reconstruction : 3750 $ CA (30 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Essais sur téléphone réel non faits.
11. Risques : Installation non vérifiée sur appareil réel.
12. Potentiel commercial : Accès mobile web. Aucun revenu.
13. Preuves techniques : Aucune page gardée sur l’appareil.
14. Validation indépendante éventuelle : aucune.

## BX-ESPACES

1. Identifiant unique : `BX-ESPACES`
2. Description : Huit espaces, marque BENEX ATHLETIC, design et navigation.
3. Propriétaire juridique : BENEX ATHLETIC, titulaire déclaré. Aucun avis juridique indépendant n’a encore certifié cette titularité.
4. Emplacement du code : `lib/ecosysteme, app/espaces, app/styles`
5. Niveau de maturité : apercu-teste
6. Fonctionnalités vérifiées : Carte des huit espaces et identité publique.
7. Résultats des tests : tests/unit/navigation.test.ts, npm run verif.
8. Coût estimatif de reconstruction : 10000 $ CA (80 h × 125 $ CA)
9. Méthode d’estimation : Heures de reconstruction professionnelle × 125 $ CA de l’heure, hors taxes. Estimation interne, pas une évaluation indépendante.
10. Dépendances externes : Aucune.
11. Risques : Ne pas remplacer les huit espaces par une autre carte.
12. Potentiel commercial : Identité produit. Aucun revenu.
13. Preuves techniques : Nom public et prix contrôlés.
14. Validation indépendante éventuelle : aucune.

Total des heures : 1710. Coût de remplacement estimé : 213750 $ CA.

Ce total n’est pas une valeur de marché.
