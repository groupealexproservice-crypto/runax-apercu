# Challenges collectifs et récap de course

État des lieux, écarts et décisions du module « Challenges » et « Récap de course » (Run Recap). Le plan de travail, étape par étape, est dans `docs/plans/2026-12-24-challenges-et-bilan.md`. Aucune mise en production, aucun paiement et aucun concours réel ne font partie de ce travail.

## Où en est le module

Les étapes 0 à 6 sont terminées (25 décembre 2026), sur `feature/challenges-and-recap`. Rien n'est en ligne. Ce qui est livré, ce qui reste bloqué et ce qu'il faut pour ouvrir : `docs/livraison-challenges.md`. Chaque critère d'acceptation et l'essai qui le démontre : `docs/challenges-verification.md`. Les clubs (étape 3), les partenaires (étape 4) et le récap (étape 5) ont leur propre page : `docs/clubs.md`, `docs/partenaires.md` et `docs/recap.md`.

| Page                                                 | Pour qui                    | Ce qu'elle fait                                                                                                    |
| ---------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/challenges`                                        | Tout le monde               | Catalogue : en cours, à venir, terminés                                                                            |
| `/challenges/[slug]`                                 | Tout le monde               | Total du groupe, semaines, règles, questions, inscription ; pour une personne inscrite, ses sorties et ses raisons |
| `/challenges/[slug]/reglement`                       | Tout le monde               | Toutes les versions du règlement, avec leur date d'effet                                                           |
| `/administration/challenges`                         | L'équipe                    | Brouillon, règlement, publication, suivi en nombres, clôture, vérification du total, archivage                     |
| `/mon-espace` (carte)                                | La personne inscrite        | Où en est sa semaine ; sinon, le challenge ouvert                                                                  |
| `/mon-espace/connexions`                             | La personne                 | Le connecteur d'essai, là où il est ouvert : relier, suivre ce qui arrive, retirer l'accès                         |
| `/administration/receptions`                         | L'équipe                    | Messages des services connectés, en nombres ; relancer ou abandonner ceux qui ont échoué                           |
| `/partenaires`                                       | Une marque                  | Ce que nous demandons, ce qu'elle reçoit, sa demande                                                               |
| `/mon-espace/partenaire`                             | Une marque à l'accord signé | Totaux de ses challenges, lots et codes à confirmer                                                                |
| `/administration/partenaires`                        | L'équipe                    | Marques, accords, accès, textes, lots et codes ; demandes reçues                                                   |
| `/administration/challenges/[id]/concours`           | L'équipe                    | Règles du tirage, validations, essais, tirages réels s'ils sont permis                                             |
| `/administration/indicateurs`                        | L'équipe                    | Nouveaux comptes, retour, semaines validées, codes : chaque nombre avec ce qu'il compte (`docs/indicateurs.md`)    |
| `/mon-espace/recap` et `/mon-espace/recap/[periode]` | La personne                 | Ses mois et ses années de course, en pages, et l'image à garder ou à partager                                      |

Références : `docs/clubs.md` (clubs et leurs sorties), `docs/connecteurs.md` (messages d'un service, connecteur d'essai) et `docs/api.md` (lecture des challenges et des clubs publics).

### Notifications

| Notification      | Quand                                                                       | Réglage                                    |
| ----------------- | --------------------------------------------------------------------------- | ------------------------------------------ |
| Départ            | Le premier jour, à qui s'est inscrit avant                                  | Coché                                      |
| Semaine validée   | À la clôture de la semaine                                                  | Le même                                    |
| Nouveau règlement | Quand l'équipe l'annonce                                                    | Toujours dite                              |
| Rappel            | Les deux derniers jours d'une semaine pas encore validée, entre 9 h et 21 h | Décoché : la personne le demande elle-même |

Une semaine manquée ne se dit pas. Chaque annonce part une fois ; elle ne garde aucun texte, s'efface après 90 jours et part avec le challenge quitté. Un courriel ne double que le rappel et le règlement, sur demande, sans nommer le challenge. Règles : `lib/domain/avis.ts` ; envoi : `lib/serveur/avis-challenges.ts`, à la tâche planifiée.

### L'essayer

1. `npm run demonstration` remplit un stockage **vide** : quatre challenges étiquetés « Démonstration », dont un brouillon, une marque inventée, deux clubs et dix comptes
   fictifs en `@example.test`. La commande refuse de tourner dès qu'un compte existe, ou sur un site ouvert à
   l'indexation. Elle affiche un mot de passe tiré au hasard, une seule fois.
2. Ajouter `demo-equipe@example.test` à `RUNAX_ADMIN_EMAILS`, puis lancer le site.
3. Se connecter avec `demo-ana@example.test` pour voir une participation, avec `demo-marque@example.test` pour l'espace
   d'une marque, avec `demo-equipe@example.test` pour l'administration.

### Lancer un vrai challenge

1. Dans l'administration, « Préparer le pilote de Montréal » crée un brouillon : quatre semaines, 2 000 km, sans lot.
   Les 2 000 km sont une cible proposée (100 personnes, quatre sorties de 5 km), pas une prévision.
2. Relire les textes dans les deux langues, les dates et le règlement. La fiche dit ce qui manque avant de publier.
3. Une fois publié, l'adresse, les dates et le fuseau ne changent plus ; le règlement change par une nouvelle version, à
   partir du lendemain au plus tôt.

## État des lieux (24 décembre 2026)

- **Dépôt et point de départ** : branche `claude/runax-audit-dev-8k40nr`, commit `e1f8cf9`. Travail isolé sur `feature/challenges-and-recap`. L'instantané d'avant est ce commit ; la sauvegarde et la restauration de la base sont essayées à chaque passage de l'intégration continue (`npm run sauvegarde:exercice`).
- **Technique** : un seul programme Next.js 16 (App Router, React 19, TypeScript strict), PostgreSQL 16 ou fichier JSON au même comportement, migrations SQL 0001 à 0020, une tâche planifiée dans le processus, courriels en file. Pas de service séparé, pas d'application iOS ou Android : une application web installable.
- **Ce qui fonctionne** : comptes et second facteur, journal (saisie, fichiers FIT, GPX et TCX, suivi en direct), partage choisi, communauté et modération motivée, clubs, challenges entre membres et événements, coaching et plans, pilotage, bilans de récupération avec accord, performance, export et suppression du compte, administration et journal des décisions, français et anglais.
- **Ce qui est coupé ou simulé** : paiement, courriels réels, connecteurs de montres (écran d'état, aucune connexion), assistant automatique. Aucun hébergement de démonstration n'est autorisé à ce jour.

## Écarts avec la demande

| Demandé                                                                | Existant                                               | Construit ici                                                                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Catalogue public et page de campagne                                   | Challenges entre membres, réservés aux comptes         | Pages `/challenges` et `/challenges/[slug]`, règlement versionné, administration                                                 |
| Progression réelle                                                     | Classement des sorties partagées, calculé à la lecture | Registre des contributions, compteur recalculé depuis ce registre, semaine admissible ou non et pourquoi                         |
| Activité normalisée (début UTC, fuseau, sport, source, identifiant)    | Date civile, distance, durée, origine                  | Champs ajoutés aux sorties (migration 0021), doublons entre sources avec confirmation                                            |
| Connecteurs et webhooks                                                | Aucun                                                  | Réception signée, file d'échec et reprise ; un seul connecteur, d'essai, éteint par défaut. Aucun fournisseur réel n'est annoncé |
| Crews : accès, rôles, invitations, événements, présence, notifications | Clubs ouverts à tous les membres, événements sans club | Clubs publics ou privés, invitations qui expirent, animateurs, sorties de club, réponses, notifications choisies                 |
| Partenaires, lots, codes, tirage                                       | Aucun                                                  | Marques, offres, lots, tirage **simulé** et rejouable ; un tirage réel est bloqué tant que les validations manquent              |
| Bilan mensuel et annuel partageable                                    | Performance sur 7 et 28 jours                          | Récap en pages, comparaison seulement si elle a un sens, image verticale faite dans le navigateur                                |

## Décisions

1. **Deux objets, deux noms.** Les challenges entre membres restent dans la communauté. Une campagne de l'équipe s'appelle « challenge collectif » et a sa page publique.
2. **Le registre fait foi.** Une ligne par campagne et par sortie : comptée ou exclue, avec la raison, les mètres, la semaine, la version du règlement et un numéro de révision. Elle est recalculée pour la personne dans la même transaction que chaque ajout, correction, suppression, masquage, inscription ou départ. Le compteur public est une somme du registre, jamais une addition au fil de l'eau : rejouer dix fois le même événement donne la même ligne.
3. **Un jour est un jour de la campagne.** Une campagne a un fuseau IANA. Une sortie dont l'heure de départ est connue est rangée au jour de ce fuseau ; sans heure, à la date écrite par la personne. Les bornes gardées en base sont en UTC.
4. **Le règlement est écrit par le code.** Ses phrases viennent des paramètres appliqués (distance minimale, sports, saisie à la main, point de départ, plafond par jour) : il ne peut pas dire autre chose que ce que fait le calcul. Une nouvelle version ne s'applique qu'à partir d'un jour à venir, et les anciennes restent lisibles.
5. **Une semaine close ne bouge plus.** Quelques jours après sa fin, la semaine est close : liste des personnes admissibles et totaux figés. Une correction tardive ne change plus ce résultat ; une suppression efface les données de la personne, pas la somme anonyme.
6. **Participer n'est pas montrer.** Le compteur prend toutes les sorties de la personne, partagées ou non, parce qu'il n'affiche qu'une somme ; c'est dit avant l'inscription. Le total ne s'affiche qu'à partir de cinq participants. Aucun classement à la vitesse ou au kilométrage.
7. **Strava reste dehors.** Une sortie d'origine Strava ne compte dans aucune campagne et n'entre dans aucune image de récap.
8. **Doublons.** Deux sources qui décrivent la même sortie (heures qui se chevauchent, ou même jour avec 50 m et 60 s d'écart au plus) ne comptent qu'une fois. La personne peut dire que ce sont deux sorties différentes.
9. **Tables décrites.** Les nouvelles tables ont une seule description (colonnes, clé, références) d'où viennent les deux adaptateurs, la migration de données, la lecture complète et le contrôle de l'export : une table ne peut plus être oubliée à un endroit. Détail dans `docs/decisions.md`.
10. **Pas de concours réel.** Le tirage est une simulation étiquetée. Le tirage réel, la communication aux gagnants et l'envoi des lots attendent une validation juridique (Québec, Canada, autres territoires) et administrative écrite.

## Risques suivis

- Compteur public et données personnelles : somme seulement, seuil d'affichage, aucune sortie ni position publique.
- Fraude et erreurs : vitesse et distance invraisemblables mises « à vérifier », plafond par jour possible, adresse confirmée pour s'inscrire.
- Santé : aucun point pour les kilomètres extrêmes, une sortie par semaine suffit, aucun plan d'entraînement modifié pour un challenge.
- Migration automatique d'un aperçu hébergé : `npm run build` applique les migrations si l'hébergeur a fourni une base (voir `docs/mise-en-ligne.md`).
