# Registre des actifs

Date : 26 décembre 2026. Branche : `feature/grok-super-lab-a`. Tête de départ : `bfee2d2`.

Propriétaire juridique de chaque actif : **non établi**. Le dépôt ne contient ni dénomination légale, ni NEQ, ni cession de droits, ni fichier de licence. Le fondateur nommé dans la directive est Alexandre Ben Amor ; cela n’établit pas à lui seul le titulaire des droits.

Validation indépendante de chaque actif : **aucune**.

Les coûts ci-dessous reprennent `replacement-cost.md`. Un actif n’est compté que dans un seau. Les actifs non construits ont un coût de remplacement retenu de 0 $.

Légende de maturité : alignée sur `docs/feature-inventory.md`.

## BA-001 — Comptes et sessions

- Description : inscription, connexion, second facteur facultatif, export, suppression.
- Code : `lib/domain/comptes.ts`, `lib/domain/second-facteur.ts`, `lib/serveur/`.
- Maturité : EXISTING — VALIDATED.
- Fonctionnalités vérifiées : parcours de compte déjà couverts par les tests du dépôt.
- Tests : suites de compte dans `tests/unit` et `tests/postgres`. Ce lot : `npm test`, 1960 tests réussis ; `npm run test:postgres`, 546 tests réussis.
- Coût de remplacement : inclus dans Cybersécurité (10 000 $) et Infrastructure backend (22 000 $), sans second compte.
- Dépendances : Node.js, PostgreSQL facultatif, `pg`.
- Risques : responsable de la protection des renseignements personnels non désigné.
- Potentiel commercial : prérequis d’un abonnement, pas un revenu.
- Preuves : migrations `0002`, `0009` ; export sans secret de session.
- Validation indépendante : aucune.

## BA-002 — Journal et import de fichiers

- Description : séances, dédoublonnage, import GPX, TCX, FIT. Une sortie compte une fois.
- Code : `lib/serveur/journal.ts`, `lib/domain/doublons.ts`, `lib/domain/fit.ts`.
- Maturité : EXISTING — VALIDATED.
- Fonctionnalités vérifiées : dédoublonnage, unités en mètres et secondes.
- Tests : tests de journal et d’import du dépôt.
- Coût : inclus dans Infrastructure backend. L’import fichier est la part utilisable du seau Intégrations (5 000 $).
- Dépendances : lecture locale des fichiers ; aucune montre branchée.
- Risques : un fichier mal formé doit être refusé, pas inventé.
- Potentiel commercial : base du suivi, sans connecteur payant.
- Preuves : `docs/feature-inventory.md` A2.
- Validation indépendante : aucune.

## BA-003 — Performance Lab et méthodes

- Description : charge, monotonie, ACWR, Race Lab, registre des méthodes, lectures `lireLab` et `lireMoteursLab`.
- Code : `lib/performance-lab/`, `lib/domain/charge.ts`, `lib/domain/fenetres.ts`, `lib/domain/riegel.ts`, migration `0026`.
- Maturité : EXISTING — VALIDATED pour les lectures P1 ; les huit moteurs nommés sont distincts (BA-004).
- Fonctionnalités vérifiées : prédiction Riegel avec fourchette, signaux sans diagnostic, athlète statistique, hub.
- Tests : `tests/unit/performance-lab-moteurs.test.ts` et suites Lab.
- Coût : Science sportive, 14 000 $.
- Dépendances : journal existant. Pas de second journal.
- Risques : l’ACWR n’est pas un prédicteur de blessure.
- Potentiel commercial : lecture d’entraînement, pas un dispositif médical.
- Preuves : `lib/performance-lab/methodes.ts`.
- Validation indépendante : aucune.

## BA-004 — Huit moteurs nommés

- Description : interfaces versionnées de la section 10.
- Code : `lib/intelligence/`.
- Maturité : EXISTING — INCOMPLETE. Aucun moteur n’a `termine: true`.
- Fonctionnalités vérifiées : assemblage des huit fiches ; score nul ; plan adaptatif non construit ; indice de récupération seulement avec bilans déclarés ; aucune recommandation.
- Tests : `tests/unit/intelligence-moteurs.test.ts`.
- Coût : déjà inclus dans Science sportive, Récupération et Planification. Pas de coût additionnel, pour éviter le double compte.
- Dépendances : lectures Lab et bilans de récupération.
- Risques : présenter ces interfaces comme des moteurs terminés.
- Potentiel commercial : futur, non réalisé.
- Preuves : `docs/intelligence-moteurs.md`.
- Validation indépendante : aucune.

## BA-005 — Espace coach

- Description : suivi, programmes, messages, séances Lab partagées par l’athlète.
- Code : `lib/domain/coaching.ts`, `app/mon-espace/coach/`.
- Maturité : EXISTING — INCOMPLETE.
- Fonctionnalités vérifiées : le coach ne voit une séance Lab que si l’athlète l’a partagée.
- Tests : tests de coaching du dépôt.
- Coût : Espace entraîneurs, 9 000 $.
- Dépendances : accord de l’athlète.
- Risques : pas de facturation coach.
- Potentiel commercial : offre de coaching humain, paiement fermé.
- Preuves : inventaire, espace Entraîneurs.
- Validation indépendante : aucune.

## BA-006 — Communauté, clubs, challenges

- Description : fil, modération, clubs, challenges, événements de communauté.
- Code : `lib/domain/communaute.ts`, `lib/domain/clubs.ts`, `app/communaute/`, `app/clubs/`.
- Maturité : communauté EXISTING — VALIDATED en aperçu non ouvert.
- Fonctionnalités vérifiées : règles de communauté et seuils publics.
- Tests : tests communauté, clubs, challenges.
- Coût : Réseau social 9 000 $ + Clubs 8 000 $ + Événements 3 000 $.
- Dépendances : comptes.
- Risques : aperçu non publié.
- Potentiel commercial : rétention, pas un revenu constaté.
- Preuves : pages et tests existants.
- Validation indépendante : aucune.

## BA-007 — Académie et stages

- Description : cours et méthodes ; moteur de places de stages, catalogue vide.
- Code : `lib/domain/academie.ts`, `lib/domain/camps.ts`.
- Maturité : EXISTING — INCOMPLETE.
- Fonctionnalités vérifiées : le catalogue de stages vide n’est pas rempli par une simulation.
- Tests : tests académie et camps du dépôt.
- Coût : non isolé dans un seau dédié de la section 34 ; non ajouté au total pour éviter un double compte avec le backend et l’interface.
- Dépendances : aucune vidéo publiée.
- Risques : catalogue vidéo sans vidéo.
- Potentiel commercial : formations non mises en vente.
- Preuves : inventaire.
- Validation indépendante : aucune.

## BA-008 — Tableau de bord athlète et aide au plan

- Description : `/mon-espace` lit journal, profil et Lab. L’aide au plan préremplit un exemple.
- Code : `lib/domain/tableau-athlete.ts`, `lib/domain/aide-plan.ts`.
- Maturité : tableau EXISTING — IMPROVE ; aide EXISTING — INCOMPLETE.
- Fonctionnalités vérifiées : records et volumes lus dans le journal ; le plan reste un exemple.
- Tests : `tests/unit/tableau-athlete.test.ts` et tests d’aide au plan.
- Coût : inclus dans coaching et planification, sans second compte.
- Dépendances : journal.
- Risques : équipements et zones absents du modèle, non inventés.
- Potentiel commercial : usage athlète, pas un revenu.
- Preuves : inventaire A21 et A22.
- Validation indépendante : aucune.

## BA-009 — Paiement et checkout

- Description : Stripe préparé et coupé. Checkout Shopify préparé et fermé.
- Code : `lib/domain/paiement.ts`, `lib/domain/checkout-shopify.ts`, `lib/domain/taxes.ts`.
- Maturité : BLOCKED — EXTERNAL.
- Fonctionnalités vérifiées : aucun lien de paiement tant que le produit est en brouillon ou que le drapeau est faux.
- Tests : tests de paiement et de checkout du dépôt.
- Coût : Administration et abonnements, 2 000 $, pour le code de règles seulement. Le paiement réel n’est pas valorisé.
- Dépendances : Stripe, Shopify. Produit `benex-coaching-humain-personnalise` en brouillon.
- Risques : présenter le checkout comme ouvert.
- Potentiel commercial : prix 35 $ CA HT, taxes Québec dans `taxes.ts`. Revenu vérifié : 0 $.
- Preuves : `docs/architecture-benex.md`.
- Validation indépendante : aucune.

## BA-010 — Connecteurs

- Description : matrice des montres et services.
- Code : `lib/performance-lab/connecteurs-matrice.ts`, `lib/domain/connecteurs.ts`.
- Maturité : BLOCKED — EXTERNAL. États `non_connecte`.
- Fonctionnalités vérifiées : aucun fournisseur n’est présenté comme connecté. Le connecteur d’essai est éteint par défaut.
- Tests : tests de connecteurs du dépôt.
- Coût : le seau Intégrations ne retient que l’import fichier, déjà compté. La synchronisation montre vaut 0 $.
- Dépendances : approbation écrite de chaque service.
- Risques : un connecteur d’essai n’est pas une intégration.
- Potentiel commercial : bloqué.
- Preuves : `docs/connecteurs.md`.
- Validation indépendante : aucune.

## BA-011 — Applications natives

- Description : iOS et Android.
- Code : aucun projet natif dans ce dépôt.
- Maturité : BLOCKED — EXTERNAL.
- Fonctionnalités vérifiées : aucune. L’application web installable est documentée dans `docs/application-installable.md` et n’est pas une application de boutique.
- Tests : aucun test natif.
- Coût : 0 $ pour le natif. Les 4 000 $ du seau mobile ne couvrent que l’installable web.
- Dépendances : comptes développeur, non ouverts dans ce lot.
- Risques : déclarer une application publiée.
- Potentiel commercial : non réalisé.
- Preuves : absence de sources Swift, Kotlin ou projet mobile.
- Validation indépendante : aucune.

## BA-012 — Nutrition et marketplace

- Description : espaces cibles non construits.
- Code : aucun module.
- Maturité : MISSING — BUILD.
- Fonctionnalités vérifiées : aucune.
- Tests : aucun.
- Coût : 0 $ et 0 $.
- Dépendances : aucune.
- Risques : les compter dans l’enveloppe comme s’ils existaient.
- Potentiel commercial : non réalisé.
- Preuves : inventaire A15 et A16.
- Validation indépendante : aucune.

## BA-013 — Conformité documentaire

- Description : brouillons de politique, conditions, registre, EFVP.
- Code : `docs/juridique/`.
- Maturité : brouillons, non publiés comme versions finales.
- Fonctionnalités vérifiées : `tests/unit/juridique.test.ts` aligne certains textes sur le code.
- Tests : suite juridique du dépôt.
- Coût : non ajouté au total de reconstruction logicielle. Un brouillon non signé n’est pas un actif juridiquement sécurisé.
- Dépendances : relecture par un juriste.
- Risques : dénomination légale encore `[À COMPLÉTER]`.
- Potentiel commercial : condition d’ouverture, pas un revenu.
- Preuves : `docs/juridique/README.md`.
- Validation indépendante : aucune.

## BA-014 — Marque publique

- Description : nom public lu depuis `lib/ecosysteme/marque.ts`.
- Code : `lib/ecosysteme/marque.ts`.
- Maturité : nom décidé pour le produit. Droit de marque : non établi dans le dépôt.
- Fonctionnalités vérifiées : `tests/unit/nom-et-prix.test.ts` refuse un second écrit du nom dans le code du site.
- Tests : suite nom et prix.
- Coût : 0 $ dans le coût de reconstruction logicielle. Une marque non établie n’est pas valorisée.
- Dépendances : aucune preuve de dépôt de marque dans le dépôt.
- Risques : confusion avec l’ancien nom technique.
- Potentiel commercial : identité, non évaluée.
- Preuves : constante unique.
- Validation indépendante : aucune.

## Actifs exclus

- `gh-pages` : aperçu du 12 décembre 2026, hors de cette plateforme, non valorisé ici.
- Branche `archive-avant-refonte-application` : ancien socle, non valorisé.
- Boutique Shopify et domaine `runax.ca` : hors construction de ce lot ; DNS non modifié ; non valorisés comme actifs logiciels de cette branche.
- Données de démonstration : fictives, hors dépôt, valeur 0.
