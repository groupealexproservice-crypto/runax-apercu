# Registre des traitements de RUNAX — brouillon

> **Brouillon à faire relire par un juriste. Ne pas publier tel quel.**
> Version de travail du 24 décembre 2026, nom mis à jour le 27 décembre 2026, écrite à partir de ce que fait le code. Il suit l'article 30 du RGPD et sert
> aussi d'inventaire pour la Loi 25 (politiques et pratiques, art. 3.2). Les passages `[À COMPLÉTER : …]` sont à
> remplir par RUNAX. Version anglaise : `record-of-processing.en.md`.
>
> **État** : aucun traitement n'est en production. Le registre décrit ce que fera le service à son ouverture ; il est
> mis à jour à chaque nouveau traitement ou changement d'un traitement.

## 1. Identification

| Élément                                                    | Valeur                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Responsable du traitement                                  | `[À COMPLÉTER : dénomination légale, adresse, NEQ]`                  |
| Responsable de la protection des renseignements personnels | `[À COMPLÉTER : nom, fonction, courriel]` (Loi 25, art. 3.1)         |
| Représentant dans l'Union européenne ou au Royaume-Uni     | `[À DÉCIDER : requis si RUNAX vise des personnes de ces pays]`       |
| Délégué à la protection des données                        | `[À DÉCIDER : probablement non requis (RGPD, art. 37), à confirmer]` |
| Date de création du registre                               | 13 décembre 2026                                                     |

## 2. Vue d'ensemble

| N°  | Traitement                                     | Base juridique principale (RGPD)                                                               | Données sensibles           |
| --- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------- |
| T1  | Comptes et connexion                           | Contrat (6.1.b)                                                                                | Non                         |
| T2  | Vérification de l'âge minimal                  | Obligation légale (6.1.c ; art. 8)                                                             | Non (date non gardée)       |
| T3  | Sessions de connexion                          | Contrat                                                                                        | Non                         |
| T4  | Courriels liés au compte                       | Contrat ; obligation légale (avis de modération) ; consentement (avis de club ou de challenge) | Non                         |
| T5  | Journal d'entraînement                         | Contrat                                                                                        | Non                         |
| T6  | Plans enregistrés                              | Contrat                                                                                        | Non                         |
| T7  | Fréquence cardiaque                            | Consentement explicite (9.2.a)                                                                 | **Oui : donnée de santé**   |
| T8  | Registre des accords                           | Obligation légale (7.1)                                                                        | Non                         |
| T9  | Communauté                                     | Contrat                                                                                        | Non                         |
| T10 | Signalements et modération                     | Obligation légale ; intérêt légitime (6.1.f)                                                   | Non                         |
| T11 | Journal de l'équipe et des suppressions        | Obligation légale (5.2 : responsabilité)                                                       | Non                         |
| T12 | Coaching                                       | Contrat                                                                                        | Non                         |
| T13 | Limitation des tentatives                      | Intérêt légitime (sécurité, art. 32)                                                           | Non                         |
| T14 | Sauvegardes et restauration                    | Intérêt légitime ; obligation de sécurité (art. 32)                                            | Selon le contenu de la base |
| T15 | Demandes reçues (contact, exercice des droits) | Intérêt légitime ; obligation légale                                                           | Selon la demande            |
| T16 | Avis d'incident de confidentialité             | Obligation légale (6.1.c ; art. 34)                                                            | Non                         |
| T17 | Messages entre athlète et coach                | Contrat ; intérêt légitime pour le journal (6.1.f)                                             | Non                         |
| T18 | Bilans de récupération et alertes de santé     | Consentement explicite (9.2.a)                                                                 | **Oui : donnée de santé**   |
| T19 | Charge d'entraînement et rappels               | Contrat                                                                                        | Non                         |
| T20 | Clubs, challenges et événements                | Contrat                                                                                        | Non                         |
| T21 | Second facteur                                 | Contrat ; obligation de sécurité (art. 32)                                                     | Non                         |
| T22 | Profil de coureur et Académie                  | Contrat                                                                                        | Non                         |
| T23 | Challenges collectifs                          | Contrat                                                                                        | Non                         |
| T24 | Services connectés (essai seulement)           | Contrat                                                                                        | Non                         |
| T25 | Partenaires d'un challenge et leurs codes      | Contrat ; intérêt légitime pour les totaux                                                     | Non                         |
| T26 | Tirages au sort                                | Intérêt légitime (essais) ; contrat (concours)                                                 | Non                         |
| T27 | Demandes de partenariat                        | Consentement                                                                                   | Non                         |
| T28 | Indicateurs de l'équipe                        | Intérêt légitime (6.1.f)                                                                       | Non                         |
| T29 | Demandes d'intérêt pour un stage               | Consentement                                                                                   | Non                         |
| T30 | Organisations (espace fermé, aucune donnée)    | Consentement                                                                                   | Non                         |
| T30 | Objectifs de course                            | Contrat                                                                                        | Non                         |

## 3. Fiches

### T1 — Comptes et connexion

| Rubrique             | Contenu                                                                                                                                                                                                                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité             | Créer un compte, s'y connecter, le modifier, l'exporter et le supprimer                                                                                                                                                                                                                                                      |
| Personnes concernées | Membres                                                                                                                                                                                                                                                                                                                      |
| Données              | Pseudo, courriel, empreinte du mot de passe (scrypt, sel aléatoire), pays ou région, âge minimal appliqué, langue des courriels, présentation facultative (300 caractères au plus), profil public ou non, dates de création, d'acceptation de la politique et de confirmation de l'adresse, version de la politique acceptée |
| Source               | La personne                                                                                                                                                                                                                                                                                                                  |
| Destinataires        | La personne ; les membres connectés voient le pseudo, et le profil s'il est public ; l'équipe RUNAX pour la modération                                                                                                                                                                                                       |
| Durée                | Tant que le compte existe ; supprimées avec lui                                                                                                                                                                                                                                                                              |
| Sécurité             | Mot de passe de 12 caractères au moins, empreinte seulement ; la réponse ne dit pas si un courriel a un compte ; export sans mot de passe ni empreinte de session                                                                                                                                                            |
| Code                 | `lib/serveur/comptes.ts`, `lib/domain/comptes.ts`                                                                                                                                                                                                                                                                            |

### T2 — Vérification de l'âge minimal

| Rubrique             | Contenu                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Finalité             | Refuser l'inscription d'une personne sous l'âge minimal de son pays (13 à 16 ans ; 14 au Québec)                                 |
| Personnes concernées | Personnes qui s'inscrivent                                                                                                       |
| Données              | Date de naissance (utilisée une fois, jamais gardée), pays ou région ; seuls le pays et l'âge minimal appliqué restent au compte |
| Durée                | Date de naissance : aucune conservation. Pays et âge minimal : comme T1                                                          |
| Code                 | `lib/domain/age.ts`, `lib/domain/comptes.ts` ; règles : `regles-mineurs.fr.md`                                                   |

### T3 — Sessions de connexion

| Rubrique | Contenu                                                                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité | Garder la personne connectée                                                                                                                                                                                 |
| Données  | Côté navigateur : jeton aléatoire dans le témoin `runax-session` (HttpOnly). Côté serveur : empreinte SHA-256 du jeton, identifiant du compte, dates de création et d'expiration. Ni adresse IP, ni appareil |
| Durée    | 30 jours au plus ; purge planifiée                                                                                                                                                                           |
| Code     | `lib/serveur/sessions.ts`, `lib/serveur/cookie-session.ts`                                                                                                                                                   |

### T4 — Courriels liés au compte

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Confirmer l'adresse, permettre de choisir un nouveau mot de passe, avertir d'un changement de mot de passe, confirmer une nouvelle adresse et en avertir l'ancienne, permettre à l'ancienne de se rétablir (« Ce n'était pas moi ») et avertir l'adresse remplacée, avertir d'une décision de modération. Si la personne l'a demandé dans ses réglages, l'avertir aussi d'un changement, d'une annulation ou d'un rappel dans ses clubs et ses challenges, ou d'un nouveau règlement, sans rien nommer : un message par heure au plus, arrêté dès que la case est décochée                                                                                                                                |
| Données       | File d'envoi : modèle, identifiant du compte, dates, statut, nombre d'essais, code d'erreur ; **ni le texte, ni le jeton, ni l'adresse**, sauf pour l'avis envoyé à l'ancienne adresse après un changement et pour celui envoyé à l'adresse remplacée par un rétablissement, qui la gardent jusqu'à leur envoi. Au moment de l'envoi, la tâche relit l'adresse (ou la nouvelle adresse en attente) et la langue du compte. Liens : empreinte du jeton, type, dates d'expiration et d'usage ; le lien de rétablissement garde aussi l'adresse qu'il rétablit, et cette adresse reste réservée au compte tant qu'il vaut. Compte : nouvelle adresse demandée et date de la demande, jusqu'à sa confirmation |
| Sous-traitant | Amazon SES, région Canada (Centre), Montréal — **prévu, non activé** : aucun courriel réel ne part tant que l'envoi n'est pas autorisé                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Durée         | Liens : 60 minutes (mot de passe), 48 heures (adresse), 24 heures (nouvelle adresse) ou 7 jours (rétablir l'ancienne), puis retirés. Nouvelle adresse non confirmée : 2 jours au plus. Adresse quittée : jusqu'à l'envoi de son avis, puis 7 jours après un changement. Trace des courriels traités : 30 jours                                                                                                                                                                                                                                                                                                                                                                                            |
| Code          | `lib/serveur/file-courriels.ts`, `lib/serveur/securite-compte.ts`, `lib/serveur/courriel/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

### T5 — Journal d'entraînement

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité      | Tenir le journal des sorties de la personne et lui en montrer le récap, au mois ou à l'année                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Données       | Date, type, activité, terrain, titre, distance, durée, dénivelé, notes, chaussures (nom, kilomètres, paire portée ; vues de la personne seule), origine (saisie, fichier importé ou suivi en direct), partage (privé par défaut) ; pour une sortie lue dans un fichier ou suivie en direct, heure de départ et fuseau horaire de l'appareil, que seule la personne voit, dessin du tracé sans coordonnées, fait dans le navigateur. Le récap se calcule à chaque ouverture, sans copie ; son image se dessine dans le navigateur. **Aucune position GPS, aucun fichier** |
| Destinataires | La personne ; les membres connectés pour une sortie partagée ; l'équipe pour une sortie partagée, ou privée faisant l'objet d'un signalement ouvert                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Durée         | Tant que le compte existe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Code          | `lib/serveur/journal.ts`, `lib/domain/sorties.ts`, `lib/serveur/recap.ts`, `lib/serveur/equipement.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### T6 — Plans enregistrés

| Rubrique | Contenu                                                                                    |
| -------- | ------------------------------------------------------------------------------------------ |
| Finalité | Garder les plans d'exemple que la personne génère                                          |
| Données  | Paramètres saisis et plan d'exemple, 10 au plus par compte ; mention « exemple à valider » |
| Durée    | Tant que le compte existe                                                                  |
| Code     | `lib/serveur/plans-enregistres.ts`                                                         |

### T7 — Fréquence cardiaque (donnée de santé)

| Rubrique       | Contenu                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Finalité       | Afficher à la personne la fréquence cardiaque de ses sorties importées                                                              |
| Base juridique | Consentement explicite (RGPD, art. 9.2.a) ; consentement exprès pour un renseignement sensible (Loi 25, art. 12). Texte en annexe B |
| Données        | Fréquence moyenne et maximale d'un fichier importé (25 à 250 bpm). Jamais pour une saisie à la main                                 |
| Destinataires  | **La personne seulement** : ni les membres, ni les coachs, ni l'équipe, ni l'assistant                                              |
| Durée          | Tant que l'accord est en cours et que le compte existe ; effacée tout de suite au retrait de l'accord                               |
| Code           | `lib/domain/consentements.ts`, `lib/serveur/journal.ts` ; tests : `tests/partages/conformite.ts`                                    |

### T8 — Registre des accords

| Rubrique | Contenu                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| Finalité | Prouver chaque accord particulier (données de santé, avertissement de responsabilité du coaching)              |
| Données  | Type, version et langue du texte lu, date d'accord, date de retrait (le retrait date la ligne, sans l'effacer) |
| Durée    | Tant que le compte existe                                                                                      |
| Code     | `lib/serveur/consentements.ts`                                                                                 |

### T9 — Communauté

| Rubrique      | Contenu                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| Finalité      | Partager des sorties, réagir, commenter, bloquer                                                               |
| Données       | Sorties partagées, bravos, commentaires (500 caractères au plus), blocages, profil public                      |
| Destinataires | Membres connectés, sauf en cas de blocage dans un sens ou dans l'autre ; rien n'est visible sans être connecté |
| Durée         | Tant que le compte existe ; un commentaire ou un bravo part avec le compte de son auteur                       |
| Code          | `lib/domain/communaute.ts`, `lib/serveur/communaute.ts`                                                        |

### T10 — Signalements et modération

| Rubrique             | Contenu                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité             | Recevoir les signalements, retirer un contenu contraire aux règles ou prendre une mesure sur un profil (pseudo remplacé, présentation retirée) avec une décision motivée, permettre la contestation, informer la personne qui a signalé                                                                                                                                                |
| Base juridique       | Règlement européen sur les services numériques (art. 16, 17, 20) ; intérêt légitime : la sécurité des membres                                                                                                                                                                                                                                                                          |
| Personnes concernées | Auteurs des contenus, membres dont le profil est visé, personnes qui signalent                                                                                                                                                                                                                                                                                                         |
| Données              | Signalement : motif, précision, contenu visé, dates d'ouverture et de fermeture. Décision : contenu visé, règle, explication, date, état ; pour un profil, pseudo retiré et pseudo attribué, présentation retirée. Contestation : texte, réponse, dates. Langue des courriels de la personne visée, montrée à l'équipe pour qu'elle écrive dans une langue que cette personne comprend |
| Destinataires        | L'équipe ; la personne visée lit la décision, jamais le nom de la personne qui a signalé ; la personne qui a signalé voit seulement la suite donnée                                                                                                                                                                                                                                    |
| Durée                | Signalement fermé : 1 an après sa fermeture. Décision en vigueur : tant que le compte de l'auteur existe. Décision levée : 1 an après sa levée, sauf contestation en attente. Pseudo retiré : tant que la décision est en vigueur. Présentation retirée : jusqu'à la réponse à la contestation, ou 6 mois sans contestation. Signalement ouvert : jamais purgé                         |
| Décision automatisée | Aucune : chaque décision est prise par une personne                                                                                                                                                                                                                                                                                                                                    |
| Code                 | `lib/domain/moderation.ts`, `lib/serveur/moderation.ts`                                                                                                                                                                                                                                                                                                                                |

### T11 — Journal de l'équipe et des suppressions

| Rubrique | Contenu                                                                                                                                                                                                                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité | Garder la trace des décisions sensibles (modération, contestations, rôle coach, affectations, suppression de compte, envoi d'un avis d'incident) ; prouver une suppression et la réappliquer après une restauration                                                                                  |
| Données  | Action, date, identifiant de la personne qui agit et son rôle, type et identifiant de l'objet visé, signalement traité. **Aucun texte saisi, ni pseudo, ni courriel**. À chaque suppression de compte, une ligne marquée est aussi écrite dans le journal du serveur (identifiants internes et date) |
| Durée    | Journal de l'équipe : 2 ans. Journal du serveur : selon l'hébergeur, au moins 35 jours `[À RÉGLER chez l'hébergeur]`                                                                                                                                                                                 |
| Code     | `lib/domain/audit.ts`, `lib/serveur/audit.ts`, `lib/serveur/journal-suppressions.ts`                                                                                                                                                                                                                 |

### T12 — Coaching

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Permettre à un coach désigné par l'équipe de rédiger des programmes pour une athlète qui l'a accepté                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Données       | Rôle de coach ; affectation (coach, athlète, état, dates) ; programmes en texte libre (brouillon, publié, archivé) ; acceptation de l'avertissement de responsabilité (au registre T8) ; choix de partage d'un historique (catégorie, dates du choix et du retrait)                                                                                                                                                                                                                                                                                                                                                                                                   |
| Destinataires | Le coach voit le pseudo de l'athlète, ses propres programmes, les séances du journal (titre, date, distance, durée, allure, dénivelé, effort), les plans enregistrés, les alertes d'entraînement (fiche T19) et le dessin du tracé s'il a été gardé ; jamais le courriel, la fréquence cardiaque, les notes, le profil de coureur, les sorties importées de Strava ni une latitude ou une longitude. L'athlète voit les programmes publiés, et ce que le coach verra lui est dit avant d'accepter le suivi. Il ne voit rien d'avant le suivi en cours, sauf les catégories choisies par l'athlète (journal, plans, tests, objectif, sommeil), choix daté et retirable |
| Durée         | Tant que les comptes existent `[À DÉCIDER : durée des affectations terminées et des programmes archivés]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Code          | `lib/domain/coaching.ts`, `lib/serveur/coaching.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### T13 — Limitation des tentatives

| Rubrique | Contenu                                                                                                                                                                                                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité | Empêcher la découverte de mots de passe et l'abus des formulaires                                                                                                                                                                                                                                                           |
| Données  | Empreinte SHA-256 de la clé comptée : adresse IP (transmise par le proxy de l'hébergeur), courriel saisi ou identifiant du compte, selon le formulaire ; heure de chaque tentative acceptée. Une empreinte d'adresse IP se retrouve par essais : la donnée est pseudonymisée, pas anonyme                                   |
| Lieu     | Avec PostgreSQL, table non journalisée `limitation_tentatives`, partagée par les instances. Les copies chiffrées de RUNAX n'en gardent que la structure ; PostgreSQL ne la copie pas vers un serveur de secours et la vide après un arrêt brutal. Avec le fichier JSON, mémoire du processus, jamais écrite dans le fichier |
| Durée    | Une heure au plus : la tâche planifiée efface chaque minute les tentatives plus anciennes                                                                                                                                                                                                                                   |
| Code     | `lib/serveur/limitation.ts`, `lib/serveur/depots/`, `db/migrations/0008_limitation_tentatives.sql`, `lib/actions/`                                                                                                                                                                                                          |

### T14 — Sauvegardes et restauration

| Rubrique      | Contenu                                                                                                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Pouvoir restaurer le service après une panne ou une erreur                                                                                                                                |
| Données       | Copie complète de la base sauf le compte des tentatives (T13), chiffrée (AES-256-GCM) ; le manifeste en clair ne contient que des noms de tables, des nombres de lignes et des empreintes |
| Sous-traitant | `[À COMPLÉTER : stockage des copies]`, prévu à Montréal ; sauvegardes du fournisseur de la base (14 jours prévus)                                                                         |
| Durée         | 30 jours, puis rotation ; les 7 plus récentes toujours gardées. Après une restauration, les suppressions de comptes faites depuis la copie sont réappliquées avant la remise en service   |
| Code          | `scripts/sauvegarde.ts`, `lib/serveur/sauvegarde/`, `docs/sauvegardes.md`                                                                                                                 |

### T15 — Demandes reçues

| Rubrique | Contenu                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité | Répondre aux messages envoyés à l'adresse de contact et aux demandes d'exercice des droits                                                                                                              |
| Données  | Ce que la personne écrit, son adresse courriel                                                                                                                                                          |
| Durée    | `[À DÉCIDER : par exemple, durée de la demande plus 1 an pour en garder la preuve]`                                                                                                                     |
| Note     | Aucun formulaire de contact n'existe : les messages arrivent dans la boîte de l'adresse `CONTACT_EMAIL`, hors de la plateforme. Réception : `docs/procedures/demandes-droits.md`, section 2 (brouillon) |

### T16 — Avis d'incident de confidentialité

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Aviser les personnes touchées par un incident de confidentialité qui présente un risque de préjudice sérieux (Loi 25) ou un risque élevé (RGPD, art. 34)                                                                                                                                                                                                                                                                                        |
| Données       | Texte de l'avis, écrit par l'équipe en français et en anglais, le même pour toutes les personnes avisées, **sans renseignement sur une personne** ; comptes visés : tous, ou une liste d'identifiants de comptes, vidée à l'envoi ; dates et nombre de messages. Un message par compte dans la file d'envoi (T4), qui relit l'adresse et la langue du compte au moment de l'envoi. L'export des données d'un compte avisé reprend le texte reçu |
| Destinataires | L'équipe RUNAX ; chaque personne avisée reçoit le texte dans la langue de ses courriels                                                                                                                                                                                                                                                                                                                                                         |
| Sous-traitant | Celui de T4 (envoi des courriels)                                                                                                                                                                                                                                                                                                                                                                                                               |
| Durée         | Texte : 60 jours après l'envoi ; version préparée mais jamais envoyée : 7 jours. Le registre des incidents, tenu hors de la plateforme, en garde la copie                                                                                                                                                                                                                                                                                       |
| Code          | `lib/domain/avis-incident.ts`, `lib/serveur/avis-incident.ts`, `app/administration/avis/` ; marche à suivre : `docs/procedures/incidents-confidentialite.md`, section 3.4                                                                                                                                                                                                                                                                       |

### T17 — Messages entre athlète et coach

| Rubrique      | Contenu                                                                                                                                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Permettre à l'athlète et à son coach d'échanger dans un fil privé ; laisser l'équipe intervenir en cas de besoin                                                                                                                                                 |
| Données       | Auteur, texte (2 000 caractères au plus), date ; code de l'alerte pour un message automatique envoyé quand le coach confirme une alerte ; au journal T11, chaque lecture ou écriture de l'équipe dans un fil (actions `fil.lire` et `fil.ecrire`), sans le texte |
| Destinataires | L'athlète et son coach ; l'équipe, dont chaque accès est inscrit au journal ; un message de l'équipe s'affiche comme venant de l'équipe                                                                                                                          |
| Limites       | 60 messages par heure et par compte                                                                                                                                                                                                                              |
| Durée         | Tant que les deux comptes existent ; les messages automatiques qui citent une alerte de santé sont effacés au retrait de l'accord « récupération »                                                                                                               |
| Code          | `lib/serveur/suivi.ts`, `lib/actions/messages.ts`                                                                                                                                                                                                                |

### T18 — Bilans de récupération et alertes de santé (donnée de santé)

| Rubrique             | Contenu                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité             | Permettre à la personne de noter sa fatigue et son sommeil, et prévenir son coach d'un signe de surmenage                                                                                                                                                                                                                                                                                                           |
| Base juridique       | Consentement explicite (RGPD, art. 9.2.a) ; consentement exprès pour un renseignement sensible (Loi 25, art. 12). Texte en annexe B                                                                                                                                                                                                                                                                                 |
| Données              | Bilan : fatigue, durée et qualité du sommeil, note. Alertes de santé calculées sur ces bilans et sur la charge des séances, ou sur des mots cherchés, en français seulement, dans le ressenti ou les notes d'une sortie (« douleur », « blessure », « tendinite », « épuisé »). Rien n'est gardé ni calculé sans l'accord ; un nouveau bilan ou une nouvelle alerte demande l'accord à la version actuelle du texte |
| Destinataires        | La personne ; son coach ne voit que la durée moyenne du sommeil et les alertes, jamais le détail des bilans ni les notes ; l'équipe, seulement si elle ouvre le fil où un message automatique cite une alerte (accès inscrit au journal, fiche T17)                                                                                                                                                                 |
| Décision automatisée | Aucune : une alerte n'est qu'un signal ; elle passe au coach, qui décide d'écrire ou non. Rien n'est présenté comme un diagnostic                                                                                                                                                                                                                                                                                   |
| Durée                | Tant que l'accord est en cours ; au retrait, bilans, alertes de santé et messages automatiques qui les citent sont effacés. Alertes : voir l'annexe A                                                                                                                                                                                                                                                               |
| Code                 | `lib/domain/consentements.ts`, `lib/domain/pilotage.ts`, `lib/serveur/pilotage.ts`, `lib/serveur/recuperation.ts` ; tests : `tests/partages/protection-donnees.ts`                                                                                                                                                                                                                                                  |

### T19 — Charge d'entraînement et rappels

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Calculer la charge de la semaine et prévenir d'une hausse trop rapide ; rappeler de saisir ses séances                                                                                                                                                                                                                                                                                              |
| Données       | Synthèses de la semaine, alertes d'entraînement (charge en hausse, effort élevé plusieurs fois, aucune séance en 7 jours alors qu'un programme est publié), rappels, calculés sur les séances notées quand la personne ouvre Mon espace ou que son coach ouvre son suivi. La tâche planifiée ne traite que les comptes suivis par un coach ou qui ont demandé un rappel, au plus une fois par heure |
| Destinataires | La personne et, si elle est suivie, son coach                                                                                                                                                                                                                                                                                                                                                       |
| Durée         | Voir l'annexe A                                                                                                                                                                                                                                                                                                                                                                                     |
| Code          | `lib/domain/charge.ts`, `lib/serveur/pilotage.ts`                                                                                                                                                                                                                                                                                                                                                   |

### T20 — Clubs, challenges et événements

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Permettre aux membres de se regrouper, de se lancer des défis, d'annoncer des sorties et d'être prévenus de ce qui y change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Données       | Nom, description, dates, lieu et heure saisis par le créateur ; adhésions, rôles et inscriptions. Dans un club : nouvelles ; réponses aux sorties (oui, peut-être ou non) ; invitations (empreinte du lien, échéance, nombre de places, auteur) ; retraits du club (personne et date) ; notifications (nature, date, sortie ou club visé, sans texte) et leurs réglages. Classements et régularité calculés sur les sorties partagées, sans les sorties importées de Strava. La présence réelle à une sortie n'est jamais relevée. Adresse confirmée exigée pour créer, et pour entrer dans un club                                                                                                   |
| Destinataires | Club public : toute personne, même sans compte, lit son nom, sa présentation, le titre et le jour de ses prochaines sorties, et le nombre de ses membres à partir de 5. Membres du club : en plus, le lieu et l'heure des sorties, les pseudos, les rôles, les nouvelles, les réponses « oui » et « peut-être », et le nombre de semaines avec une course partagée, sur les quatre dernières. Administration du club : en plus, les retraits et les invitations. Porteur d'un lien d'invitation : le nom et la présentation du club. Challenges et événements ouverts : membres connectés, sauf contenus masqués par la modération et blocages ; un challenge de club est réservé aux membres du club |
| Limites       | Par heure : 10 créations (club, challenge, événement ou sortie de club), 60 adhésions ou inscriptions, 10 nouvelles et 120 autres gestes de club. 500 membres par club et 20 invitations en cours au plus ; noms qui reprennent celui du site refusés                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Durée         | Tant que le créateur garde le contenu. Au départ de la personne responsable, le club passe au membre du plus haut rôle, puis au plus ancien ; sans autre membre, il part avec le compte. Les sorties proposées à un club lui restent, sans lien avec la personne partie ; ses nouvelles, ses invitations et ses réponses partent avec elle. Notifications : 90 jours ; réponses : 90 jours après la sortie ; invitations : jusqu'à leur échéance, 30 jours au plus                                                                                                                                                                                                                                    |
| Code          | `lib/domain/social.ts`, `lib/domain/clubs.ts`, `lib/domain/avis.ts`, `lib/serveur/social.ts`, `lib/serveur/clubs.ts`, `lib/serveur/sorties-club.ts`, `lib/serveur/avis.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### T21 — Second facteur

| Rubrique      | Contenu                                                                                                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Protéger la connexion par un code à usage unique, si la personne l'active                                                                                                                                                        |
| Données       | Secret de l'application d'authentification, gardé tel quel dans la base `[À RÉGLER : le chiffrer avec une clé gardée hors de la base]` ; codes de secours sous forme d'empreinte, chacun ne sert qu'une fois ; date d'activation |
| Destinataires | Personne : ces données ne sont jamais affichées à l'équipe ; l'export dit seulement si le second facteur est actif                                                                                                               |
| Durée         | Jusqu'à la désactivation ou la suppression du compte                                                                                                                                                                             |
| Code          | `lib/serveur/comptes.ts`                                                                                                                                                                                                         |

### T22 — Profil de coureur et Académie

| Rubrique      | Contenu                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité      | Proposer des modules de l'Académie adaptés à la personne, lui dire ce qu'elle a lu et corriger ses quiz                              |
| Données       | Discipline, objectif, niveau, volume, disponibilités, historique ; modules lus ; essais de quiz (réponses choisies, résultat, dates) |
| Destinataires | La personne seulement : ni le coach ni l'équipe n'ont de page qui les montre                                                         |
| Durée         | Tant que le compte existe ; la personne peut effacer ses essais de quiz avant                                                        |
| Code          | `lib/domain/onboarding.ts`, `lib/domain/academie.ts`, `lib/serveur/academie.ts`                                                      |

### T23 — Challenges collectifs

| Rubrique             | Contenu                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité             | Additionner les distances des personnes inscrites pour atteindre un objectif commun, dire à chacune si sa semaine est validée, et la prévenir du départ, d'une semaine validée ou d'un nouveau règlement ; d'une semaine à finir, seulement si elle le demande                                                                                                                |
| Données              | Inscription et départ (dates, version et langue du règlement lu) ; pour chaque sortie de la période : distance comptée ou raison de l'exclusion ; semaines validées, figées à leur clôture ; notifications (nature, date, challenge et semaine visés, sans texte) et leurs réglages. Les sorties privées comptent dans la somme, sans nom ni tracé ; celles de Strava, jamais |
| Destinataires        | La personne, pour ses propres lignes. Public : des sommes seulement, à partir de 5 participants. Équipe : les mêmes sommes sans ce seuil, le nombre de départs et le nombre de sorties écartées par raison, sans aucun nom, sauf le pseudo des personnes sorties à un tirage (T26). Marque qui soutient le challenge : T25                                                    |
| Limites              | Adresse confirmée pour s'inscrire ; 60 gestes par heure ; aucun classement ; lots et tirages : T26                                                                                                                                                                                                                                                                            |
| Décision automatisée | Une sortie est comptée ou écartée par les règles publiées ; la raison est montrée à la personne, qui peut corriger sa sortie. Aucun effet hors du challenge                                                                                                                                                                                                                   |
| Durée                | Tant que le compte existe ; notifications : 90 jours, ou jusqu'au départ du challenge. Au départ ou à la suppression du compte, les kilomètres des semaines ouvertes quittent le total ; ceux des semaines closes restent dans une somme qui ne désigne personne                                                                                                              |
| Code                 | `lib/domain/campagnes.ts`, `lib/domain/contributions.ts`, `lib/serveur/campagnes.ts`, `lib/serveur/contributions.ts`, `lib/serveur/avis-challenges.ts` ; tests : `tests/partages/campagnes-serveur.ts`                                                                                                                                                                        |

### T24 — Services connectés

| Rubrique                      | Contenu                                                                                                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité                      | Recevoir au journal les sorties d'un service que la personne relie à son compte. Aujourd'hui, un seul connecteur existe, celui d'essai : il est fermé en production et ne reçoit que des données fictives                                                                            |
| Données                       | Compte chez le service, dates d'ouverture et de retrait de l'accès ; pour chaque activité : identifiant, titre, sport, heure de départ, fuseau, durée, distance, dénivelé. Ni position, ni fréquence cardiaque                                                                       |
| Destinataires                 | La personne. Équipe : des nombres de messages et, pour ceux en échec, leur nature et leurs dates, sans savoir de qui ils viennent ni ce qu'ils décrivent                                                                                                                             |
| Limites                       | Messages signés, 64 Ko au plus, gardés une seule fois ; 30 changements de connexion par heure ; ce que la personne a corrigé ou supprimé l'emporte                                                                                                                                   |
| Durée                         | La connexion et les sorties reçues : tant que le compte existe, ou jusqu'à ce que la personne les supprime. Le contenu d'un message : jusqu'à son traitement ; sa trace : 30 jours. L'identifiant d'une activité supprimée : tant que le compte existe, pour qu'elle ne revienne pas |
| À faire avant un vrai service | Son approbation et ses conditions, jetons chiffrés, évaluation des facteurs relatifs à la vie privée, information de la personne avant la liaison                                                                                                                                    |
| Code                          | `lib/domain/connecteurs.ts`, `lib/serveur/connexions.ts`, `lib/serveur/receptions.ts` ; tests : `tests/partages/connecteurs-serveur.ts` ; contrat : `docs/connecteurs.md`                                                                                                            |

### T25 — Partenaires d'un challenge et leurs codes

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Nommer la marque qui soutient un challenge, donner ses codes aux personnes inscrites, et lui dire ce que devient son soutien, en totaux seulement                                                                                                                                                                                                                                                                                           |
| Données       | Codes lus : lequel, par quel compte, à quelle date. Accès d'un compte à l'espace d'une marque : date, et personne de l'équipe qui l'a ouvert. De la marque : nom, site, textes, date et référence de l'accord signé, lots, codes, nombre d'utilisations qu'elle déclare                                                                                                                                                                     |
| Destinataires | La personne, pour ses codes. Marque : des totaux, à partir de 5 personnes (inscriptions, personnes actives, sorties, kilomètres, semaines validées, codes lus) ; jamais un nom, un pseudo, une adresse, une sortie ni une donnée de santé. Équipe : le nombre de lectures d'un code, sans savoir de qui, et le pseudo des comptes qui ont accès à une marque. Public : la marque et son texte, une fois l'accord signé et le texte approuvé |
| Limites       | Adresse confirmée pour ouvrir un accès ; accès fermés à la fin de l'accord ; 60 gestes par heure. Les visites de la page et les achats ne sont pas mesurés                                                                                                                                                                                                                                                                                  |
| Durée         | Codes lus : tant que le compte existe. Accès : jusqu'à sa fermeture, la fin de l'accord ou la suppression du compte. Fiche d'une marque : `[À DÉCIDER : durée après la fin de l'accord]`                                                                                                                                                                                                                                                    |
| Code          | `lib/domain/partenaires.ts`, `lib/serveur/partenaires.ts` ; tests : `tests/partages/partenaires-serveur.ts` ; règles : `docs/partenaires.md`                                                                                                                                                                                                                                                                                                |

### T26 — Tirages au sort

| Rubrique             | Contenu                                                                                                                                                                                                                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| État                 | Aucun concours réel ne peut s'ouvrir sans un réglage du serveur et 6 validations écrites : avis juridique, règlement complet, territoires et âge, confirmation des lots, réclamations, renseignements personnels. L'équipe peut faire des essais, qui ne donnent aucun lot          |
| Finalité             | Choisir au hasard qui reçoit un lot, et pouvoir prouver ensuite que le tirage n'a favorisé personne                                                                                                                                                                                 |
| Personnes            | Personnes inscrites qui ont validé la semaine, d'un territoire admis ; ni l'équipe, ni un coach, ni un compte de la marque                                                                                                                                                          |
| Données              | Par tirage : semaine, clé de l'ordre, nombre de personnes et empreinte de leur liste (la liste n'est pas gardée), règles appliquées, date, personne de l'équipe qui l'a fait. Par personne tirée : compte, rang, lot, étape, raison si elle est écartée, dernier jour pour répondre |
| Destinataires        | Équipe : le pseudo des personnes tirées. Marque, membres et public : aucun nom. Le site ne prévient personne ; la personne lit ses tirages dans l'export de ses données                                                                                                             |
| Décision automatisée | L'ordre est calculé au hasard ; une personne de l'équipe vérifie chaque personne tirée avant toute suite. `[À CONFIRMER : information et recours à prévoir (Loi 25, art. 12.1 ; RGPD, art. 22)]`                                                                                    |
| Durée                | Essai : 30 jours. Tirage réel : `[À DÉCIDER avec un juriste avant le premier concours]`. À la suppression du compte, sa place reste, sans lien avec la personne                                                                                                                     |
| Code                 | `lib/domain/concours.ts`, `lib/serveur/concours.ts`, `lib/serveur/tirage.ts` ; tests : `tests/partages/concours-serveur.ts` ; formule : `docs/partenaires.md`                                                                                                                       |

### T27 — Demandes de partenariat

| Rubrique      | Contenu                                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Étudier la demande d'une marque et y répondre                                                                          |
| Personnes     | Personnes qui écrivent pour une entreprise, sans compte                                                                |
| Données       | Entreprise, nom, adresse courriel, message, langue, version de l'accord lu, date, état (nouvelle ou traitée)           |
| Destinataires | L'équipe seulement. Le site n'envoie aucun courriel                                                                    |
| Limites       | Accord exprès, case décochée au départ (annexe B) ; 5 demandes par heure et par adresse IP, 40 par heure en tout (T13) |
| Durée         | 12 mois après la réception, ou moins si la personne demande la suppression                                             |
| Code          | `lib/serveur/partenaires.ts`, `lib/actions/partenaires.ts`, `components/partenaires/FormulaireDemande.tsx`             |

### T28 — Indicateurs de l'équipe

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Savoir si le service est utile : les nouveaux comptes s'en servent-ils, reviennent-ils, les challenges vivent-ils                                                                                                                                                                                                            |
| Personnes     | Toutes les personnes qui ont un compte                                                                                                                                                                                                                                                                                       |
| Données       | Lues, jamais copiées : date de création du compte, adresse confirmée ou non ; jour des activités du journal, même privées, et distance de la plus longue course du jour ; semaines validées ; nombre de codes lus. Ni titre, ni notes, ni pseudo, ni adresse. Les activités importées de Strava sont écartées dès la lecture |
| Destinataires | L'équipe seulement, sous forme de nombres (`/administration/indicateurs`)                                                                                                                                                                                                                                                    |
| Limites       | Une proportion ne s'affiche qu'à partir de cinq comptes ; aucun fichier à télécharger ; définitions dans `docs/indicateurs.md`                                                                                                                                                                                               |
| Durée         | Aucune : le calcul se refait à chaque ouverture                                                                                                                                                                                                                                                                              |
| Code          | `lib/domain/indicateurs.ts`, `lib/serveur/indicateurs.ts`                                                                                                                                                                                                                                                                    |

### T29 — Demandes d'intérêt pour un stage

| Rubrique      | Contenu                                                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité      | Savoir qui un stage intéresse, et pouvoir lui écrire au sujet de ce stage. Ni inscription, ni réservation, ni paiement                                                                                                                                             |
| Personnes     | Personnes majeures qui ont un compte et une adresse confirmée ; une personne mineure ne fait pas de demande ici                                                                                                                                                    |
| Données       | Stage, date de la demande, langue de la page, version de l'accord lu, version du stage lue, date à laquelle l'équipe a noté avoir écrit, date de suspension après la reprise d'une sauvegarde. Aucun texte libre, aucune donnée de santé, aucune date de naissance |
| Destinataires | L'équipe seulement : pseudo, adresse courriel, langue et date. Chaque lecture de la liste est inscrite au journal. Aucun nombre n'est public                                                                                                                       |
| Limites       | Accord exprès et déclaration de majorité, cases décochées au départ (annexe B) ; retrait à tout moment, effacement immédiat                                                                                                                                        |
| Durée         | 90 jours après la fin du stage, son annulation ou son archivage ; tout de suite au retrait ou à la suppression du compte                                                                                                                                           |
| Code          | `lib/domain/stages.ts`, `lib/serveur/stages.ts` ; tests : `tests/partages/stages-serveur.ts` ; règles : `docs/stages.md`                                                                                                                                           |

### T30 — Organisations (espace fermé)

| Rubrique      | Contenu                                                                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| État          | L'espace n'est pas ouvert : aucune organisation, aucun membre, aucun écran de gestion. Ce traitement ne commence qu'à son ouverture, après relecture juridique |
| Finalité      | Réunir les personnes qu'une entreprise, une école ou une fédération a invitées                                                                                 |
| Personnes     | Personnes qui ont un compte, une adresse confirmée, et qui ont accepté une invitation                                                                          |
| Données       | Compte, rôle, date d'arrivée ; invitation et son échéance ; journal des arrivées, des départs, des rôles et des invitations. Aucun texte libre                 |
| Destinataires | Les personnes qui administrent ou gèrent l'organisation : pseudo, rôle et date d'arrivée. L'équipe ne lit que des nombres                                      |
| Limites       | L'organisation ne lit ni le journal, ni la santé, ni les messages, ni le suivi d'une personne. L'invitation vaut pour un seul compte ; chacun peut partir      |
| Durée         | Appartenance : jusqu'au départ ou à la suppression du compte. Invitation : 14 jours au plus. Journal : 12 mois, sans nom après la suppression du compte        |
| Code          | `lib/domain/organisations.ts`, `lib/serveur/organisations.ts` ; tests : `tests/partages/organisations-serveur.ts` ; règles : `docs/organisations.md`           |

### T30 — Objectifs de course

| Rubrique      | Contenu                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Garder les courses et les buts personnels que la personne prépare, compter les jours qui restent et retrouver le résultat                                                                                                                   |
| Données       | Nature (course ou but personnel), nom et note facultatifs, date et fuseau horaire, distance, terrain, priorité, temps visé, état, temps obtenu, sortie du journal reliée ; 200 au plus par compte                                           |
| Destinataires | La personne seulement. Un coach qui suit la personne lit la course visée du laboratoire de performance (date, distance, temps visé et temps saisi) si elle partage la catégorie « objectif » ; jamais le nom, la note, ni un autre objectif |
| Limites       | Aucun objectif n'est public ni classé. Un temps lu sur une sortie reliée reste dans le journal : il n'est pas recopié dans la course visée                                                                                                  |
| Durée         | Tant que le compte existe ; chaque objectif s'efface à tout moment, et une sortie effacée perd son lien                                                                                                                                     |
| Code          | `lib/domain/objectifs.ts`, `lib/serveur/objectifs.ts` ; tests : `tests/partages/objectifs.ts`                                                                                                                                               |

## 4. Traitements faits sur l'appareil, sans donnée reçue par RUNAX

Ces opérations se font dans le navigateur de la personne. RUNAX ne reçoit rien ; elles sont listées pour la
transparence et pour l'analyse des témoins.

| Opération                                                  | Ce qui reste sur l'appareil                                                 | Durée                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Lecture d'un fichier GPX, TCX ou FIT                       | Rien : le fichier est lu en mémoire                                         | Le temps de la page                                                      |
| Choix d'utiliser les positions et zones de confidentialité | Clé `runax-confidentialite-gps` du stockage local                           | Jusqu'à ce que la personne l'efface                                      |
| Choix des témoins                                          | Clé `runax-temoins` du stockage local, avec date et version                 | 6 mois, puis redemandé                                                   |
| Application installable                                    | Cache `runax-statique-v…` : fichiers publics, aucune donnée personnelle     | Jusqu'à la version suivante du site                                      |
| Recherche de l'assistant                                   | Rien : recherche parmi les titres des pages, sans intelligence artificielle | —                                                                        |
| Choix du thème clair ou sombre                             | Clé `runax-theme` du stockage local                                         | Jusqu'à ce que la personne change de thème ou efface les données du site |

## 5. Sous-traitants prévus

Aucun contrat n'est signé et aucun compte n'est créé à ce jour.

| Service                      | Fournisseur prévu                  | Lieu prévu        | Garanties à obtenir                                             |
| ---------------------------- | ---------------------------------- | ----------------- | --------------------------------------------------------------- |
| Hébergement de l'application | `[À COMPLÉTER]`                    | `[À COMPLÉTER]`   | Contrat de sous-traitance (RGPD, art. 28) ; EFVP si hors Québec |
| Base PostgreSQL gérée        | `[À COMPLÉTER]`                    | Montréal (Canada) | Chiffrement, sauvegardes, contrat de sous-traitance             |
| Envoi des courriels          | Amazon SES, région Canada (Centre) | Montréal (Canada) | Contrat de sous-traitance ; sous-domaine d'envoi dédié          |
| Stockage des copies          | `[À COMPLÉTER]`                    | Montréal (Canada) | Copies chiffrées, clé gardée ailleurs                           |

## 6. Points ouverts

- Évaluation des facteurs relatifs à la vie privée (EFVP) avant l'ouverture publique des comptes et de la communauté,
  et avant toute communication hors du Québec (Loi 25, art. 3.3 et 17).
- Procédure de traitement des demandes d'exercice des droits (délais, vérification d'identité, réponse).
- Procédure d'incident de confidentialité et registre des incidents (Loi 25, art. 3.5 à 3.8 ; RGPD, art. 33 et 34).
- Comptes inactifs : aucune purge aujourd'hui ; décider s'il en faut une, avec quel délai et quel préavis.
- Coaching : durée des affectations terminées, des programmes archivés et des messages d'un suivi terminé.
- Second facteur : chiffrer le secret de l'application d'authentification avec une clé gardée hors de la base.
- Partenaires : durée de la fiche d'une marque après la fin de son accord, et clause de confidentialité dans cet accord.
- Tirages réels : durée, information des personnes et recours, à décider avant le premier concours (T26).
- EFVP : un brouillon existe (`efvp.fr.md`, `pia.en.md`) ; à compléter et faire relire avant l'ouverture.
- Textes des accords : à relire ; tout changement crée une nouvelle version et redemande l'accord. Le texte de
  l'avertissement du coaching dit « Je reste seul juge de mon effort » : à rendre épicène (« Je reste juge de mon
  effort ») dans la prochaine version.

## Annexe A — Durées de conservation (source unique : `lib/domain/conservation.ts`)

- Compte, profil, sorties, plans, accords et leur historique, décisions de modération qui visent vos contenus ou votre profil : tant que le compte existe ; supprimés avec lui.
- Sessions de connexion (empreinte seulement) : 30 jours au plus.
- Liens envoyés par courriel (empreinte seulement) : 60 minutes pour choisir un mot de passe, 48 heures pour confirmer l’adresse, 24 heures pour confirmer une nouvelle adresse, 7 jours pour rétablir l’ancienne, puis retirés.
- Nouvelle adresse courriel demandée, pas encore confirmée : 2 jours au plus, puis retirée ; l’adresse du compte ne change qu’à la confirmation.
- Adresse courriel que le compte a quittée (changement ou rétablissement) : jusqu’à l’envoi de l’avis qui lui est adressé ; après un changement, 7 jours de plus, le temps que le lien « Ce n’était pas moi » permette de la rétablir, puis retirée.
- Trace des courriels traités, sans adresse ni texte : 30 jours.
- Signalements fermés : 1 an après leur fermeture.
- Décisions de modération levées (contenu rétabli ou mesure sur le profil levée) : 1 an après leur levée.
- Pseudo et présentation retirés d’un profil par une décision de modération : la présentation, le temps de la contestation : 6 mois sans contestation, ou jusqu’à la réponse de l’équipe ; le pseudo, tant que la décision est en vigueur, pour que personne ne le reprenne.
- Journal des décisions de l’équipe et des suppressions de compte, sans texte saisi : 2 ans.
- Texte des avis d’incident de confidentialité, le même pour toutes les personnes avisées : 60 jours après l’envoi ; une version préparée mais jamais envoyée, 7 jours.
- Synthèses hebdomadaires du poste de pilotage (séances notées et charge) : 90 jours après leur calcul.
- Rappels de séance créés à votre demande : 90 jours après leur création.
- Alertes de suivi (charge, récupération) et décision du coach : 1 an après leur détection.
- Événements de paiement reçus de Stripe (type et date, sans montant ni carte) : 90 jours après leur réception.
- Messages reçus d’un service connecté à votre compte (aucun n’est ouvert aujourd’hui) : 30 jours après leur réception ; l’activité décrite s’efface dès que le message est traité.
- Notifications de vos clubs et de vos challenges (nature et date, sans texte) : 90 jours après leur création.
- Réponses aux sorties d’un club (oui, peut-être ou non) : 90 jours après la sortie.
- Invitations à un club (empreinte du lien seulement) : jusqu’à leur échéance, 30 jours au plus.
- Demandes de partenariat reçues par le formulaire (entreprise, nom, adresse courriel et message) : 12 mois après leur réception, ou moins si la personne demande leur suppression.
- Demandes d’intérêt pour un stage : 90 jours après la fin du stage, son annulation ou son archivage, ou tout de suite si la personne retire sa demande.
- Invitations à une organisation (espace pas encore ouvert) : jusqu’à leur échéance, 14 jours au plus.
- Journal d’une organisation, avec les arrivées, les départs, les rôles et les invitations (espace pas encore ouvert) : 12 mois ; votre nom en part avec votre compte.
- Essais de tirage au sort faits par l’équipe, sans aucun lot remis : 30 jours après l’essai.
- Choix des témoins, dans votre navigateur : 6 mois, puis redemandé.
- Copies de sauvegarde chiffrées : 30 jours, puis retirées par rotation ; les 7 plus récentes sont toujours gardées.

## Annexe B — Textes des accords en vigueur (source : `lib/domain/consentements.ts`)

Le texte français et le texte anglais (annexe B du registre anglais) portent la même version. Le site présente le texte
dans la langue de la page, et chaque accord garde la langue du texte lu avec sa version (traitement T8). Le texte
anglais n'est présenté que si l'anglais est servi ; il reste à relire par le juriste avant de l'être.

**Fréquence cardiaque de mes sorties importées** (type `sante`, version 2026-12-27)

> J’accepte que RUNAX garde la fréquence cardiaque moyenne et maximale des fichiers que j’importe, pour l’afficher dans mon journal. Ce sont des données de santé : elles ne sont visibles que par moi. Ni les autres membres, ni les coachs, ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Je peux retirer cet accord à tout moment : les valeurs déjà gardées sont alors effacées.

**Avertissement de responsabilité du coaching** (type `avertissement-coaching`, version 2026-12-27)

> Le coaching RUNAX est un accompagnement sportif. Il ne remplace ni un avis médical, ni un diagnostic, ni un traitement. Avant de commencer ou d’augmenter l’entraînement, en cas de douleur, de malaise, de maladie, de grossesse ou de blessure, je consulte un professionnel de la santé. Je reste seul juge de mon effort : j’adapte ou j’arrête une séance au moindre doute. Les allures et les plans proposés sont des repères, à valider avec mon coach.

**Bilans de récupération et alertes de santé** (type `recuperation`, version 2026-12-27)

> J’accepte que RUNAX garde mes bilans de récupération (fatigue, durée et qualité du sommeil, note) et en tire des alertes de santé, avec mes séances et avec des mots comme « douleur » ou « blessure » dans le ressenti ou les notes de mes sorties. Ce sont des données de santé. Si un coach me suit, il en voit seulement la durée moyenne de mon sommeil et ces alertes, jamais mes réponses ni mes notes. Quand il confirme une alerte, un message automatique la cite dans notre conversation, que l’équipe peut aussi ouvrir. Ni les autres membres ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Ces alertes ne sont pas un diagnostic. Je peux retirer cet accord à tout moment : mes bilans, ces alertes et les messages automatiques qui les citent sont alors effacés.

**Demande de partenariat** (version 2026-12-27)

> J’accepte que RUNAX garde ces informations pour étudier ma demande et y répondre. Seule l’équipe les lit, elles ne servent à aucune publicité, et elles sont effacées au plus tard 12 mois après leur réception. Je peux demander leur suppression à tout moment.

Ce dernier texte vient de `lib/domain/partenaires.ts` : la personne qui écrit pour une marque n'a pas de compte, et la version
qu'elle a lue est gardée avec sa demande (T27).

**Demande d'intérêt pour un stage** (version 2026-12-27)

> J’accepte que l’équipe de RUNAX voie mon pseudo, l’adresse courriel de mon compte, la langue de la page et la date de ma demande, et qu’elle m’écrive au sujet de ce stage, sans aucune publicité. Je peux retirer ma demande à tout moment ; elle est effacée au plus tard 90 jours après la fin du stage.

> J’ai atteint l’âge de la majorité là où j’habite.

Ce texte vient de `lib/domain/stages.ts` ; la version lue est gardée avec la demande (T29).

### Versions remplacées le 27 décembre 2026

La plateforme s'appelait BENEX ATHLETIC jusqu'au 27 décembre 2026. La demande d'intérêt pour un stage est un texte
nouveau. Les quatre autres ne diffèrent des précédents que par ce nom : `sante` et `avertissement-coaching`, version
2026-12-22 ; `recuperation` et la demande de partenariat, version 2026-12-24.

- Un accord donné sous l'ancien nom n'est pas présumé donné sous le nouveau : il est redemandé. D'ici là, aucune
  fréquence cardiaque nouvelle n'est gardée, aucun bilan nouveau n'est accepté, et le coach ne lit plus aucune donnée
  de santé. Ce qui était gardé le reste, sous les yeux de la personne seule, jusqu'à son geste : renouveler ou retirer.
- Le texte d'origine de chaque accord de compte est gardé mot pour mot (`lib/domain/consentements-remplaces.ts`), et
  l'export du compte rend à la personne celui qu'elle a lu.
