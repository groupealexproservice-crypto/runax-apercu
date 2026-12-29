# ENTERPRISE-MVP01-ROLES — catalogue d'organisation fictif

**Référence test-only, NO-GO réel.** Parent exact
[937bbe30a32aa706906d29ee9a587b0e81dba5be](https://github.com/groupealexproservice-crypto/runax-apercu/commit/937bbe30a32aa706906d29ee9a587b0e81dba5be).
Réservation #46 8117194192. Aucun compte, organisation réelle, jeton, route,
stockage, réseau ou rôle opérationnel créé.

## Inventaire et frontières

- [Clubs](../clubs.md), [règles domaine](../../lib/domain/clubs.ts),
  [service](../../lib/serveur/clubs.ts) et [migration](../../db/migrations/0023_clubs.sql) :
  accès public/membres/privé, rôles admin/animateur/membre et rang spécial
  créateur, droit de publication ou administration et invitations. Le rang
  est limité au club, pas une qualité juridique d'entreprise.
  [API événements publics](../../app/api/clubs/[slug]/evenements/route.ts)
  sert des éléments publics, pas de mandat professionnel.
- [Coaching](../../lib/domain/coaching.ts), [service](../../lib/serveur/coaching.ts) :
  rôle attribué par équipe, affectation proposée/active/refusée/terminée,
  accord athlète et programme visible sous affectation active. Un coach ou
  admin de club n'obtient aucun droit d'organisation de ce prototype.
- [Session et politique](../../lib/serveur/vue.ts) : identité individuelle,
  politique courante, équipe via privilège distinct. Aucun modèle
  d'autorité d'organisation B2B examiné dans ces frontières au SHA gelé.
  Le lot [API-MVP-01-SCOPES](https://github.com/groupealexproservice-crypto/runax-apercu/blob/4818f978195a505e45e79e20a45b351259a564b1/docs/operations/api-mvp01-scopes.md)
  porte sur lecture fictive d'un agrégat d'un sujet, non sur catalogue
  d'organisation. Aucun profil, agrégat ou donnée individuelle dans ce lot.

## Contrat test-only

Le lecteur ne reçoit qu'une demande exacte v1, opération catalogue:read,
références publiques de fixture acteur/organisation/ressource et génération
positive. Elles ne sont ni jetons, ni preuve de possession. Un snapshot
d'autorité supposée fiable distinct de la demande contient version 1,
appartenance active, rôle explicite lecteur ou gestionnaire, génération,
début, échéance exclusive et retrait nullable. Aucun héritage de droits
club/coach/admin, aucun rôle fourni par le client, aucun wildcard ni mutation.
Lecteur peut lire un élément publié ; gestionnaire peut aussi consulter un
brouillon du catalogue fictif. Ni l'un ni l'autre ne peut publier/écrire.

Avant collecte, autorité concordante avec acteur et organisation ; recherche
bornée au tuple organisation/ressource. La réponse du lecteur est contrôlée
sur ces deux identités, version et liste blanche. Après collecte, relecture
d'un snapshot supposé fiable : retrait, expiration, changement de rôle,
génération ou échéance et horloge rétrograde refusés. Un réaccord doit
changer de génération ; ancienne demande refusée. Une lecture répétée
autorisée avant expiration peut fonctionner, ce modèle ne prétend pas
être un protocole anti-rejeu cryptographique. Toute erreur/absence ou
discordance donne le même refus générique. Une ressource forgée de format
valide peut déclencher recherche bornée, mais jamais retour hors tuple.

Le DTO ne comprend que version, type événement/publication, code énuméré
calendrier-fictif/annonce-fictive, jour civil valide et statut
publié/brouillon. Aucun identifiant interne, titre libre, liste de membres,
profil, mesure, donnée Strava, GPS, santé, participant ou paiement.
Les métadonnées sont fictives ; aucun catalogue existant n'est interrogé.

## Limites et recette future

[Fixture](../../tests/fixtures/enterprise-mvp01-roles.ts) et
[tests](../../tests/unit/enterprise-mvp01-roles.test.ts) : A/B,
id forgé, rôle/portée/version/génération, échéance exacte/retrait avant
et après collecte, cas positifs lecteur/gestionnaire, refus données extra.
Le prototype n'est pas une preuve de sécurité transactionnelle ni
d'authentification ; snapshots en mémoire, pas de verrou ou autorité réelle.
Une réponse déjà remise ne peut être retirée rétroactivement.

Avant toute implémentation : décision produit/juridique sur organisation,
administration et finalités ; IAM vérifiable, tenancy et contraintes DB,
révocation transactionnelle, contrôle final avant émission, tests BOLA
et rôle forgé, restauration post-retrait durable P0-B, logs/cache minimaux,
tests JSON/PG/E2E sur SHA exact et revue sécurité. Aucun élargissement aux
athlètes, santé, Strava ou financement ; aucun GO déduit.

Reproduction : `npx vitest run tests/unit/enterprise-mvp01-roles.test.ts tests/unit/clubs.test.ts tests/unit/coaching.test.ts`,
`npm test`, `npm run typecheck`.

## Suite du 28 décembre 2026

Les règles réelles sont dans [docs/organisations.md](../organisations.md) : trois rôles, une invitation au nom d'un compte,
des tables et un service testés en JSON et en PostgreSQL. L'espace reste fermé ; ses écrans, ajoutés le 29 décembre 2026, aussi. Ce prototype
et ses fixtures ne changent pas ; ils ne servent à aucun code de l'application.
