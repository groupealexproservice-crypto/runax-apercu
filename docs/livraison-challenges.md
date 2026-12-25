# Livraison : challenges, clubs, partenaires et récap

_25 décembre 2026, branche `feature/challenges-and-recap`. Rien n'est en ligne : aucun hébergement de préproduction n'est autorisé à ce jour, la démonstration se lance sur une machine._

## En bref

- **Le module fonctionne de bout en bout.** Une personne rejoint un challenge, ses sorties comptent une fois, son club s'organise, et son mois se lit en quelques pages. L'équipe publie, clôt, vérifie et mesure.
- **Aucun vrai concours ne peut s'ouvrir.** Les lots, les codes et les tirages d'essai marchent ; un tirage réel attend six validations écrites et un réglage du serveur.
- **Aucune montre n'est branchée.** La réception des activités est prouvée avec un connecteur d'essai. Chaque fournisseur demande un accès développeur, au nom de l'entreprise.
- **Pour ouvrir au public**, il reste la liste ordonnée de `docs/mise-en-ligne.md`.

## Ce qui est livré

| Étape                | Commits                                                          | Ce qui fonctionne                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. État des lieux    | `7382512`, `089bdb4`                                             | Écarts, décisions, plan, intégration continue de la branche                                                                                             |
| 1. Challenges        | `c7a4964`, `d975096`, `5ad8c9a`                                  | Catalogue, page publique, inscription, règlement versionné, progression, administration                                                                 |
| 2. Moteur d'activité | `89d5d67`, `62a02c1`, `0dae8ee`                                  | Heure, fuseau et sport lus dans les fichiers, doublons entre sources, corrections, suppressions, messages signés, reprise des pannes, API de lecture    |
| 3. Clubs             | `b4495b3`                                                        | Clubs publics, réservés ou privés, rôles, invitations qui expirent, sorties à heure dite, réponses, publications, signalements, notifications réglables |
| 4. Partenaires       | `c7bf5d0`                                                        | Marques et accords, lots, codes, tirage d'essai vérifiable, espace d'une marque en sommes, demandes de partenariat                                      |
| 5. Récap             | `3152eeb`                                                        | Mois et année en pages, repères tirés des faits, comparaison quand elle a un sens, image verticale faite sur l'appareil                                 |
| 6. Qualité           | `1bed15a`, `ca3f875`, `4cebc97`, `d5622b8`, `0aa2556`, `4fb2f6f` | Indicateurs de l'équipe, notifications des challenges, gardes et journal vérifiés, clavier et mouvement réduit, retour arrière répété, coût, cette page |

Chaque critère d'acceptation, avec l'essai qui le démontre : `docs/challenges-verification.md`.

## Ce qui est bloqué, et ce qui le débloque

| Bloqué                                                         | Pourquoi                                                                                                                     | Ce qu'il faut                                                                                            |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Garmin, COROS, Polar, Suunto                                   | Leurs données demandent un accès développeur                                                                                 | Une demande par fournisseur, au nom de l'entreprise. Le reste du chemin est prêt (`docs/connecteurs.md`) |
| Strava                                                         | Ses conditions d'API limitent la garde à sept jours, interdisent les statistiques, l'IA et de faire payer ce qu'elle fournit | Un accord écrit, ou s'en passer : l'import de fichiers fonctionne déjà                                   |
| Apple Santé, Health Connect, liens qui ouvrent une application | Ils demandent une application native ; le projet est un site installable                                                     | Décider d'une application iPhone et Android                                                              |
| Concours réels                                                 | Territoires, âge, règlement et conservation des gagnants à valider                                                           | Six validations dans la fiche du concours, puis `RUNAX_CONCOURS_REELS`                                   |
| Lien de préproduction                                          | Un hébergeur demande un compte                                                                                               | Un accord écrit, et un hébergeur                                                                         |
| Courriels réels                                                | Ils demandent un compte d'envoi et une adresse                                                                               | Un accord écrit, un domaine et ses réglages. En attendant, chaque courriel s'écrit dans la console       |
| Taux de conversion des visiteurs, taux de partage              | Aucun suivi d'audience, par choix ; l'image d'un récap ne passe pas par le serveur                                           | Décider d'une mesure avec accord. La page Indicateurs dit « Non mesuré »                                 |

## Migrations

| Migration | Ajoute                                                                        |
| --------- | ----------------------------------------------------------------------------- |
| 0021      | Heure, fuseau, sport et terrain d'une sortie ; challenges, semaines, registre |
| 0022      | Services connectés, messages reçus, activités à ne pas remettre au journal    |
| 0023      | Clubs : adresse, accès, rôles, invitations, sorties, publications, avis       |
| 0024      | Marques, partenariats, lots, codes, demandes, tirages                         |
| 0025      | Notifications d'un challenge et leurs réglages                                |

Aucune ne retire une ligne ou une colonne. Une base plus récente que le code, ou plus ancienne, empêche le démarrage : l'application ne tourne jamais sur un schéma qu'elle ne connaît pas.

## Essais et résultats

Dernière série complète, jouée par l'intégration continue de GitHub le 25 décembre 2026 sur le commit `4fb2f6f` :

| Contrôle                                           | Résultat                   |
| -------------------------------------------------- | -------------------------- |
| Essais unitaires                                   | 1 898 réussis, aucun échec |
| Essais sur PostgreSQL 16                           | 517 réussis, aucun échec   |
| Parcours dans un navigateur, stockage en fichier   | 390 réussis, aucun échec   |
| Parcours dans un navigateur, PostgreSQL            | 406 réussis, aucun échec   |
| Types, règles de code, mise en forme, construction | Sans erreur                |

Les 408 parcours, chaque écran compté, sont tous joués : 388 sur les deux stockages, 18 sur PostgreSQL seulement et 2 sur les fichiers seulement, quand l'essai dépend de l'un des deux.

Chaque parcours se joue sur un écran d'ordinateur et un écran de téléphone, dans les deux thèmes. Il contrôle à chaque page l'accessibilité automatique (WCAG 2.2 AA), les textes coupés ou superposés à 320 px, et l'absence de mouvement quand l'appareil le demande.

Des essais verts ne prouvent rien s'ils ne savent pas échouer. 246 erreurs ont donc été introduites exprès dans les règles du module, une par une : chacune fait échouer au moins un essai. Quand l'une passait inaperçue, l'essai manquant a été ajouté.

Vitesse des cinq nouvelles pages publiques, mesurée avec Lighthouse 13.8 : 100 sur ordinateur, de 98 à 100 sur téléphone. L'élément principal s'affiche en 0,2 s sur ordinateur et en 0,6 à 0,8 s sur téléphone, et rien ne bouge pendant le chargement. Accessibilité et bonnes pratiques : 100. La note de référencement (66, et 63 pour la page d'un club) ne baisse que pour une raison voulue : le site demande encore aux moteurs de recherche de ne pas l'indexer.

Ce que ces essais ne prouvent pas est dit à la fin de `docs/challenges-verification.md` : appareils réels, lecteur d'écran, fournisseurs réels, hébergement, droit.

## Sécurité et vie privée

- Chaque geste, chaque page et chaque adresse d'API a sa garde : compte, équipe, message signé, ou lecture publique. Un essai relit le code et refuse un ajout sans garde.
- Le journal du serveur ne reçoit ni nom, ni adresse, ni texte d'une personne ; le même essai tient la liste de ce qui peut s'y écrire.
- Une marque et un visiteur ne lisent que des sommes, à partir de cinq personnes.
- Une sortie arrivée d'un service entre au journal privée, sans tracé GPS.

## Sauvegarde et retour arrière

Répété le 25 décembre 2026 sur des données fictives : 20 219 lignes sauvegardées, migrées puis ramenées à l'identique, chaque sens en moins d'une seconde. Étapes, limites et tableau : `docs/sauvegardes.md`, « Revenir à la version précédente ».

## Coût d'hébergement

Estimation avec les tarifs publics du 25 décembre 2026, avant taxes : environ 41 $ CA par mois pour ouvrir chez Amazon Web Services à Montréal, 186 $ CA avec secours, 242 $ CA chez OVHcloud à Beauharnois. Calcul et sources : `docs/cout-hebergement.md`. Rien n'a été acheté.

## Accès nécessaires

Aucun n'a été demandé ni créé. Dans l'ordre où ils servent :

1. Un hébergeur au Québec, son nom de domaine et une adresse d'envoi de courriels.
2. Un compte développeur chez le premier fournisseur de montres choisi.
3. Un compte Stripe, seulement si l'abonnement ouvre.

## Voir la démonstration

Sur une machine où le dépôt est installé (`README.md`) :

1. `npm run demonstration` remplit un stockage vide de comptes et de challenges étiquetés « Démonstration ». Elle affiche un mot de passe tiré au hasard, une seule fois.
2. Ajouter `demo-equipe@example.test` à `RUNAX_ADMIN_EMAILS`, puis lancer le site.
3. Se connecter avec `demo-ana@example.test` (une participante), `demo-marque@example.test` (une marque) ou `demo-equipe@example.test` (l'équipe).

## Suite

1. **Performance Lab** : profil, mesures, tests, comparaisons, courses et revue du coach (`docs/feuille-de-route.md`).
2. **Pilote de Montréal** : le brouillon est prêt dans l'administration ; il attend la mise en ligne et la relecture des textes.
3. **Premier fournisseur de montres**, dès que l'accès est accordé.
