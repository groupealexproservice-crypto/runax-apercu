# BENEX ATHLETIC · Audit de reprise du 18 décembre 2026

THE COMPLETE RUNNING ECOSYSTEM  
Train smarter. Run stronger. Go further.

## Périmètre et décisions

Le dépôt runax-apercu contenait 12 branches avant reprise. Le tronc 36cf38f intègre la PR 1. La PR 3 de Claude apporte 86 commits supplémentaires, dont des contrôles d’accès, import montre, sauvegarde, consentements et assistance. Le dossier plateforme de la PR 9 apporte les pages Astro, les cours et les outils Preact. Les propositions 2, 5, 6, 7 et 8 concernent notamment la présentation, les contenus, le moteur et le mobile. Elles restent distinctes. Leur contenu complet et les archives de la vitrine n’ont pas fait l’objet d’une revue ligne par ligne. Aucune base client de production n’a été inspectée.

Le commit b84ca08 reprend la PR 3 et l’arbre plateforme de la PR 9 sans remplacer les flux de publication historiques. Le commit e74681c prépare le site public. Les changements suivants passent par une branche de revue. Le thème Shopify est versionné dans Shopify. Aucune migration de clientèle, ouverture de la boutique de vêtements ou modification de contrat existant.

## État avant le prochain lot

✅ exige les six critères de livraison, dont production, tests, sécurité, bilinguisme, documentation et parcours complet. 🟡 signifie développé sans preuve suffisante de test. 🟠 signifie partiel. ⚪ signifie absent du périmètre examiné. 🔴 signifie bloqué par une dépendance externe. Aucun des huit espaces ne remplit encore les six critères.

|Périmètre|État|Preuve et écart|
|---|---|---|
|Identité, métadonnées, installation mobile|🟠|Accueil web, logo, signature, manifeste et courriels modifiés. Reste la revue des anciens visuels, pages Shopify, textes légaux et redirections URL par URL. Conserver les identifiants techniques et runax.ca.|
|ATHLETE · inscription, connexion, profil, objectifs|🔴|API Node et SQLite testées localement. Le service public sert les fichiers statiques. Courriels transactionnels et serveur de comptes à activer.|
|ATHLETE · plan, séances, calendrier, progression|🟠|Page du plan ouverte en production. Tests locaux du questionnaire et export. Les données du site restent dans le navigateur. Rapprochement avec les comptes à faire.|
|ATHLETE · messagerie et abonnement|🔴|Fil privé et droits locaux. Aucun encaissement à 35 CAD vérifié.|
|PRO · dossiers, suivi, validation, ajustements et messages|🟠|Tests locaux des droits et validations. Tableau professionnel à vérifier sur comptes confirmés, création autonome de plans à compléter.|
|PRO · revenus et versements|⚪|Aucun registre de versements professionnel identifié.|
|ADMIN · utilisateurs, coachs, dossiers, modération et journal|🟠|Administration d’événements, historique du coaching et signalements. Étendre la piste d’audit et la gestion des rôles.|
|ADMIN · finances, contenus et statistiques|🟠|Données et événements partiels, pas de console de rapprochement complète.|
|AI · analyse, conseils et planification|🟠|Règles et moteur testés, accès au fournisseur simulé. Validation humaine à conserver.|
|AI · service externe|🔴|Clé, limite de dépenses et consentement de production nécessaires.|
|ACADEMY · cours, leçons, vidéos, progression|🟠|Catalogue et reprise locale testés. Médias de démonstration et contenus à remplacer ou faire valider.|
|ACADEMY · droits selon offre|⚪|Droits partagés entre Astro et le serveur non établis.|
|COMMUNITY · profils, fil, défis, classements, modération|🟠|Tests de confidentialité, blocage et visibilité locaux. Parcours réels multicomptes à valider.|
|CAMPS · liste, inscription, capacité, attente|🟠|Type stage relié aux événements et inscription testée. Reste la gestion de séjours, annulations et accès multilingue.|
|CAMPS · paiement|🔴|Prix et lancement non approuvés, aucun débit.|
|PERFORMANCE · indicateurs, charge, progression|🟠|Calculs locaux, import et graphiques. Pas de synchronisation unifiée en production.|
|PERFORMANCE · montres et capteurs|🟡|Passerelles natives présentes, pas de validation matérielle. Les accès OAuth réels sont bloqués par les identifiants des fournisseurs.|
|Paiements récurrents, ponctuels, reçus, remboursements et échecs|🔴|Notifications Shopify signées, rejeu et changement de dossier testés sur commandes fictives. Le prix de 35 CAD/mois concerne le coaching humain. Vérifier le contrat récurrent, montants, devise, reçus, remboursements partiels, échecs et rapprochement avant vente.|
|Taxes et marchés|🟠|Calcul canadien local et formats CAD. Valider TPS, TVQ, devise, lieu et règles des autres marchés avec le prestataire.|
|iOS et Android|🟠|Projets Capacitor générés et synchronisés. Permissions relues par parseurs XML et plist. Restent domaine des comptes, builds signés et essais réels.|
|Achats natifs numériques|⚪|StoreKit et Play Billing non intégrés. Publication soumise à autorisation distincte.|
|Sécurité|🟠|Mots de passe hachés avec scrypt et sel. Cookies sécurisés, rôles, limites, variables externes. Renforcer la validation des comptes privilégiés. Audit initial npm de 0 alerte application, 1 élevée mobile et 8 modérées plateforme.|
|Double authentification|⚪|Aucun second facteur identifié à la reprise.|
|Consentement, export, suppression et politiques|🟠|Tests locaux et pages françaises. Compléter l’analyse des flux, sous-traitants, conservation, transferts, droits et traductions. Aucune certification Loi 25, LPRPDE ou RGPD.|
|Sauvegarde et restauration|🟠|Script et restauration sur données fictives. Planification, copie hors machine et exercice sur préproduction requis.|
|Intégration continue et préproduction|🟠|Tests applicatifs et contrôles de construction. Étendre les contrôles bloquants et isoler les données de recette.|
|Langues, fuseaux, dates, devises|🟠|Français principal. Calculateur anglais vérifié. Traductions complètes, formats et devises manquants.|
|Design, accessibilité et rapidité|🟠|Contrôles axe et largeurs téléphone, ordinateur. Revue clavier, lecteurs d’écran, tablette et mesure terrain requises avant toute affirmation WCAG AA.|
|Exploitation|🟠|Contrôle HTTP et navigateur Railway. Alertes, seuils de latence et procédures d’incident à compléter.|
|Extension vêtements|🟡|Routes séparées et intégration historique conservées sans mise en vente. Ne pas réactiver.|

## Priorités

1. V1. Fermer les écarts de validation des rôles, de dépendances et de double authentification. Séparer la recette. Configurer courriel vérifié, sauvegardes et registre d’incidents avant l’ouverture des comptes.
2. Raccorder les droits d’abonnement à un contrat mensuel vérifié. Tester une transaction autorisée et le remboursement. Ne pas confondre le Club historique et le coaching.
3. Unifier identité, données, consentements et traductions. Valider les textes et les marchés.
4. V2. Relier les cours et les performances, valider les médias et les appareils, intégrer les achats natifs avant soumission.
5. V3. Vérifier les services IA, la modération et les stages sur la même identité.

## Vérifications

117 tests sur main, puis 298 sur l’application intégrée. 133 tests unitaires Astro. 60 pages construites, 56 contrôles SEO, liens internes et contrôle de marque réussis. Première exécution de la suite navigateur du site avec 246 réussites et 58 cas ignorés. Après modification de la page anglaise, 5 contrôles ciblés réussis et un ignoré. Ces exécutions se recoupent. La simulation GPS ne constitue pas un essai terrain.

Railway a validé le déploiement 95c9e59f-541a-418b-b126-4b0fbddfde46. Le contrôle f975ff1c-2e8b-4096-a2b6-bfaaba67c0d8 a ouvert /fr puis /fr/plan et calculé sur /en une allure de 5 min/km, 8 min 03 s/mile et 2 min/400 m.
