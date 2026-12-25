# Plan : challenges collectifs et bilan de course

**But :** des challenges collectifs réels (règles versionnées, progression en base, semaines, administration), des clubs complets, un espace partenaires sans concours réel et un bilan mensuel ou annuel partageable.

**Architecture :** modules ajoutés au programme existant. Règles pures dans `lib/domain`, transactions dans `lib/serveur`, accès par les dépôts (JSON et PostgreSQL), pages traduites en français et en anglais, administration en français.

**Référence :** `docs/challenges.md` (état des lieux et décisions).

## Contraintes générales

- Branche `feature/challenges-and-recap` ; aucune fusion, aucune mise en production, aucun service payant, aucun envoi réel.
- Données d'essai en `@example.test`, pseudos « test- » ; un challenge de démonstration porte l'étiquette « Démonstration ».
- Chaque règle existe sur les deux stockages, avec la même suite de tests ; chaque table nouvelle est exportée, supprimée avec le compte, sauvegardée et décrite dans les textes juridiques.
- 1 000 m comptent, 999 m non (réglage par défaut). Aucun chiffre public sous cinq participants.
- Français et anglais ; 320 à 1 440 px ; clavier ; mouvement réduit ; thèmes clair et sombre.

## Points à surveiller

1. Une sortie à 23 h 30 le dernier jour, déjà le lendemain en UTC, compte pour ce dernier jour.
2. Deux envois simultanés du même fichier, ou d'un même événement, ne donnent qu'une ligne.
3. Une personne qui part puis revient retrouve ses sorties, sans double inscription.
4. Une sortie supprimée après la clôture d'une semaine efface la donnée sans rendre un compteur négatif.
5. Un challenge publié sans texte anglais, sans date ou sans règle est refusé avec la liste de ce qui manque.

## Étape 1 : socle

- [x] Tables décrites : `lib/serveur/depots/decrites.ts` (registre), `decrites-json.ts`, `decrites-postgres.ts` ; `DepotTable<T>` = `inserer`, `insererSiNouveau`, `enregistrer`, `parCle`, `liste`, `modifier`, `supprimer`, `compter`, `sommer`, `distincts`. Suite commune `tests/partages/tables-decrites.ts`.
- [x] Migration `0021_challenges_collectifs.sql` : champs des sorties (`debut_le`, `fuseau`, `sport`, `terrain`, `source_externe`, `identifiant_externe`, `distincte`) et tables `campagnes`, `campagne_regles`, `campagne_periodes`, `campagne_inscriptions`, `campagne_contributions`, `campagne_compteurs`, `campagne_admissibilites`.
- [x] `lib/domain/fuseaux.ts` (jour d'un instant dans un fuseau, début UTC d'un jour), `lib/domain/campagnes.ts` (statuts, phases, semaines, règles, phrases du règlement, contrôle avant publication).
- [x] `lib/serveur/campagnes.ts` : catalogue, page, inscription, départ, brouillon, publication, nouvelle version du règlement, archivage.
- [x] Pages `/challenges`, `/challenges/[slug]`, `/challenges/[slug]/reglement`, `/administration/challenges` et ses fiches ; carte sur Mon espace ; liens depuis la communauté et le pied de page ; plan du site, langues, référencement, image de partage.

## Étape 2 : moteur d'activité

Le calcul lui-même est venu avec l'étape 1 : sans lui, le total d'une page n'aurait rien affiché de vrai.

- [x] `lib/domain/contributions.ts` : évaluation pure de toutes les sorties d'une personne pour une campagne (période, inscription, sport, distance, plafond, vraisemblance, doublon).
- [x] `lib/serveur/contributions.ts` : `recalculerContributions(d, usagerId, options)`, appelée par le journal, la modération, l'inscription, le départ et la suppression ; compteurs ; clôture d'une semaine ; contrôle régulier du compteur.
- [x] `lib/domain/activite-source.ts` : l'activité, le terrain et l'heure de départ d'un fichier (FIT, GPX, TCX) ramenés aux mots du journal ; une source muette ou un mot inconnu donne null, et la personne choisit.
- [x] Import et suivi en direct : heure de départ et fuseau de l'appareil envoyés ; date du jour de cet appareil, non celle de Montréal ; un enregistrement en direct a sa propre origine, vérifiée (heure plausible), sinon il compte comme écrit à la main.
- [x] Journal : une même sortie venue de deux sources est dite, avec un geste pour répondre « ce sont deux sorties différentes ».
- [x] Kilomètres, records, références de plan et classements : la course seulement. La charge et la durée gardent toutes les activités.
- [x] Migration `0022_connecteurs.sql` (tables décrites) : `connexions` (compte, fournisseur, identifiant externe, état) et `receptions` (événement unique, essais, raison, corps effacé une fois traité) ; `sorties.version_source`.
- [x] Réception `POST /api/integrations/[fournisseur]/webhook` : signature horodatée, enveloppe contrôlée, une ligne par événement, traitement dans une transaction, cinq essais espacés, puis file d'échec reprise par l'équipe (`/administration/receptions`). Création, correction, suppression, retrait de l'accès ; un message plus ancien que le dernier appliqué est ignoré ; une sortie supprimée au journal ne revient pas.
- [x] Un seul connecteur, d'essai (`RUNAX_CONNECTEUR_ESSAI_SECRET`), éteint par défaut et refusé sur un site ouvert à l'indexation ; `npm run connecteur:essai` envoie des événements signés à un serveur local.
- [x] Interfaces de lecture `GET /api/challenges`, `/api/challenges/[slug]`, `…/progression`, `…/moi`.

## Étape 3 : clubs et communauté

- [x] Migration `0023` : adresse lisible, accès public ou privé, animateurs, invitations qui expirent, publications, événements de club (heure, fuseau, présence), notifications et leurs réglages.
- [x] Pages `/clubs/[slug]` (présentation publique), invitation reprise après connexion, avis choisis, signalement des publications.

## Étape 4 : partenaires

- [x] Migration `0024` : marques, offres, lots, codes, demandes de partenariat, accès d'un partenaire, tirages et gagnants, validations.
- [x] Page publique `/partenaires` et formulaire avec consentement ; administration ; espace partenaire en chiffres agrégés (petits nombres cachés).
- [x] Tirage simulé rejouable depuis une graine ; de la liste, seule une empreinte est gardée ; exclusions selon les règles ; tirage réel refusé sans validations.

## Étape 5 : récap de course

Nommé « récap » : « bilan » est déjà le bilan de récupération, une donnée de santé.

- [x] `lib/domain/recap.ts` : récap d'un mois ou d'une année depuis les sorties sans doublon ; repères de régularité ; comparaison honnête ; état vide.
- [x] Page `/mon-espace/recap` en pages successives ; image verticale 1080 × 1920 faite dans le navigateur, aperçu, choix de ce qui s'affiche, aucun pseudo ni lieu par défaut.
- [x] Carte sur le tableau de bord, `GET /api/recaps/[periode]`, `docs/recap.md`, politique de confidentialité.

## Étape 6 : qualité et livraison

- [x] Indicateurs avec définitions (`/administration/indicateurs`), « non mesuré » quand rien ne le mesure.
- [x] Textes juridiques, export, conservation, sauvegarde, retour arrière, sécurité, accessibilité, mesures de vitesse, captures.
- [x] Liste de contrôle démontrée : chaque critère d'acceptation avec le test qui le prouve (`docs/challenges-verification.md`), et la page de livraison (`docs/livraison-challenges.md`).

## Ensuite : Performance Lab

Branche `feature/performance-lab`, à partir de celle-ci. Le socle des sorties (heure, fuseau, sport, terrain, source, doublons) et les tables décrites servent aux deux modules. Le plan détaillé est écrit au début de ce travail, après la lecture des références publiques.
