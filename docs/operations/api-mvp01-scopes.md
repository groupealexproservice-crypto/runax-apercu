# API-MVP-01-SCOPES — contrat de lecture professionnelle limité

**Statut : modèle test-only non activable, NO-GO exploitation.** Base
[937bbe30a32aa706906d29ee9a587b0e81dba5be](https://github.com/groupealexproservice-crypto/runax-apercu/commit/937bbe30a32aa706906d29ee9a587b0e81dba5be)
(candidat gelé, PR45 jamais fusionner). Réservation registre #46 8113750111. Aucun endpoint, SDK, jeton, secret, autorisation réelle, compte,
réseau, base, déploiement, permission ni code runtime ajouté.

## Inventaire de l'API et des frontières d'identité au SHA de base

Le [registre des gardes](../../tests/unit/gardes.test.ts) énumère
exhaustivement dix routes, classe leur méthode et garde. La
[documentation API](../api.md) décrit six lectures de portail :

| Garde                | Adresses existantes                                                               | Périmètre                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| GET public           | `/api/challenges`, `/api/challenges/[slug]`, `/api/challenges/[slug]/progression` | Vue visiteur uniquement, pas de brouillons, totaux collectifs soumis au seuil public actuel (cinq).                            |
| GET public           | `/api/clubs/[slug]/evenements`                                                    | Club public, événements titre/jour/annulation et ID événement ; aucun lieu/heure, club fermé invisible.                        |
| GET session          | `/api/challenges/[slug]/moi`, `/api/recaps/[periode]`                             | Sujet dérivé exclusivement de la session, 401 si absente/politique ancienne ; données propres à l'auteur, pas de mandat tiers. |
| GET public technique | `/api/sante`                                                                      | Disponibilité du stockage (200/503), aucun bilan individuel. Ce n'est pas une API santé.                                       |
| POST signature       | `/api/integrations/[fournisseur]/webhook`                                         | Connecteur essai uniquement ; pas une API d'accès professionnel.                                                               |
| POST signature       | `/api/shopify/webhook`, `/api/stripe/webhook`                                     | Gardes commerciales et signatures ; fermées sous les quatre flags du projet. Aucun droit commercial conféré.                   |

- [Sessions](../../lib/serveur/sessions.ts) : cookie HttpOnly, valeur aléatoire,
  empreinte SHA-256 stockée, expiration de session (30 jours dans le code).
  [Vue serveur](../../lib/serveur/vue.ts) charge session et usager ; admin
  conditionné à adresse vérifiée et liste de configuration. `usagerCourant`
  exige politique courante. `usagerConnecte` réserve accès sans nouvel accord
  aux droits de l'auteur (acceptation, export, suppression, retrait). Ce n'est
  ni OAuth client tiers ni capacité déléguée. Ne pas réutiliser les cookies
  privés/session d'un athlète.
- [Réponses API](../../lib/serveur/api-challenges.ts) en JSON no-store et
  [configuration](../../next.config.ts) no-store/noindex ; la doc ne prévoit
  pas CORS pour origines externes. Ne pas prendre CORS, noindex, absence
  d'identifiant dans URL ou slug pour un contrôle d'accès.
- [Consentements particuliers](../../lib/serveur/consentements.ts) versionnés,
  horodatés et retirés sous verrou du compte, purge spécifique santé et
  récupération. [Droits coaching](../../lib/domain/droits-coaching.ts) et
  affectations ne sont pas une licence de lecture API externe ni une
  autorisation d'organisation. Les correctifs SEC-P0/P1/P0-B en branches
  séparées ne sont pas présumés présents dans ce SHA.
- Aucun accès professionnel externe ni gestion de clients OAuth, clé API,
  scope, audience, org tenant ou jeton délégué documenté/observé dans cet
  inventaire du SHA. Aucune nouvelle route n'est ajoutée au test d'inventaire.

## Périmètre de la référence

Une organisation et un acteur fictifs disposent d'une capacité hypothétique
strictement bornée par un accord du sujet fictif. Elle donne au plus une
lecture de volume de course en mètres sur une fenêtre UTC fixe de sept jours
révolus. Ce n'est pas un anonymat garanti : un agrégat individuel est
potentiellement une donnée personnelle en contexte réel. Le terme
« non sensible » désigne ici exclusivement une projection de métrique
sportive non médicale sur des fixtures fictives. Aucun usage pro, coaching,
recherche ou commercial réel n'est autorisé par ce dossier.

**Aucun jeton ni génération de secret.** Les références `fixture-cap-*`,
`fixture-req-*`, `fixture-acteur-*`, `fixture-orga-*` et
`fixture-sujet-*` sont des chaînes publiques constantes de harnais, pas
des identifiants réels, ni une preuve de possession ou d'authentification.
La demande est non fiable ; l'autorité (snapshot de lien, accord, capacité,
horloge et reprises) est une entrée distincte supposée fiable pour la
simulation. Aucune autorité opérationnelle n'est créée.

| Champ / contrôle            | Règle du modèle                                                                                                                                                                                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Version / scope / opération | v1, `volume:read`, uniquement `read`, ressource `volume-7j`, aucun wildcard, aucun scope combiné.                                                                                                                                                                          |
| Finalité                    | `suivi-volume` seulement, non transférable à marketing/IA/santé.                                                                                                                                                                                                           |
| Liaison                     | Acteur et orga liés dans snapshot actif ; concordance acteur/orga/sujet entre demande, accord et capacité, aucune sélection libre ni rôle admin implicite.                                                                                                                 |
| Accord                      | Accepté, actif, version fictive courante 1, non retiré, génération positive sûre. Aucune autorité sur santé/récupération, accord nouveau n'ouvre pas ancienne capacité.                                                                                                    |
| Fenêtre                     | Dates canoniques UTC, intervalle demi-ouvert exact 7 jours terminé, fenêtre fixée dans accord et capacité, pas de requêtes libres.                                                                                                                                         |
| Échéance                    | Horloge de l'autorité, émission ≤ maintenant < échéance, TTL maximum 5 min **dans la fixture**, non proposé comme politique réelle. Horloge invalide/rétrograde refusée.                                                                                                   |
| Rejeu / retrait             | Une capacité et un ID de requête sont considérés consommés dans l'état retourné avant collecte, même si erreur ; pas de nouvelle lecture avec ID changé, ni nouvelle capacité avec requête consommée. Retrait du lien, capacité ou accord et nouvelle génération bloquent. |
| Deuxième contrôle           | Après collecte mais avant DTO, relit un second snapshot supposé fiable, vérifie toutes conditions et génération/émission/expiration inchangées, et l'absence de consommation concurrente simulée. Aucun DTO si retrait/expiration/roll-back.                               |
| Demande                     | Liste blanche exacte, valeurs et syntaxes contrôlées ; toute propriété supplémentaire ou manquante refuse. Erreur unique `lecture-refusee`, aucun motif interne ni identifiant en réponse.                                                                                 |

Le test de deuxième snapshot **n'est pas** la preuve d'une transaction,
d'un verrou ou d'une concurrence réelle. Le réducteur renvoie un état
mémoire pour enchaîner les tests ; cet état **ne doit jamais être
sérialisé comme DTO**, et deux appels avec la même ancienne copie peuvent
encore réussir indépendamment. Une erreur de lecture consomme la capacité
dans le modèle ; si l'autorité est indisponible, aucune lecture n'est
justifiée. Les versions d'accord, TTL, bornes métriques et règles de
conservation de marqueurs sont exclusivement des choix de fixture et
doivent être arrêtés séparément pour toute conception réelle.

## DTO v1 et provenance

L'entrée est seulement un agrégat fictif déjà calculé, lié au sujet, orga et
fenêtre. Aucun tableau de séances, mesure brute ou identifiant n'est lu
dans la projection. Liste de catégories amont autorisées
`fixture-direct` / `fixture-fichier`, uniques. Strava, santé, origine
inconnue ou combinaison avec une source interdite : **refus de tout
l'agrégat**, même si une autre source est permise. Le modèle ne peut
détecter un amont faussement étiqueté direct ; il exige une provenance
démontrable avant toute collecte future, et ne prétend pas prouver la
déduplication ni la complétude des mesures. Pas de mélange de données
restreintes, même agrégées ou rendues anonymes.

Exemple complet fictif (le vrai zéro n'est pas remplacé par null) :

```json
{
  "ok": true,
  "donnees": {
    "version": 1,
    "ressource": "volume-7j",
    "fenetreJours": 7,
    "unite": "m",
    "etat": "complet",
    "valeur": 0,
    "motif": null
  }
}
```

Ce zéro exige preuve de couverture complète en amont ; l'absence de séance
saisie ne vaut pas repos attesté. Couverture partielle et absence renvoient
`etat=abstention`, `valeur=null`, motif énuméré
`couverture-partielle` ou `donnees-absentes`. Pas de sous-total partiel
ni estimation. Valeur complète entière, finie, non négative, bornée à
2 100 000 m (7 × 300 km, borne technique synthétique, pas un objectif
sportif). État incohérent, nombre non fini, matière interdite ou agrégat
d'une autre organisation/sujet/fenêtre refuse, sans fuite de motif.

Sortie liste blanche : version, ressource, longueur fenêtre, unité,
état, valeur nullable, motif enum ; pas de timestamp détaillé/identité,
scope, origine, ID de compte, titre, club, GPS, FC, sommeil, santé, score,
pseudonyme, mail, raw ou Strava. Cette forme minimise mais n'anonymise
pas mécaniquement. Une organisation ne reçoit aucun agrégat de cohorte
et aucune comparaison entre personnes.

## Tests effectués et étapes réelles restant à autoriser

Le [module test-only](../../tests/fixtures/api-mvp01-scopes.ts) et les
[tests](../../tests/unit/api-mvp01-scopes.test.ts) vérifient :
lecture autorisée minimale, zéro/absent/partiel sans substitution,
refus de PII/champs bruts et sources interdites, demande hors scope/
finalité/ressource/version/acteur/orga/sujet, accord refusé/expiré/retiré,
référence consommée, génération, fenêtre, terminaison de lecture et
refus après collecte si retrait/échéance, A/B et erreurs expurgées. Les
espions vérifient zéro appel au lecteur en cas de refus initial.

Avant tout développement d'un endpoint pro : décision produit/juridique
et évaluations confidentialité/cession/partage selon destinataire, source
et politique applicable ; IAM/identité authentifiée de l'acteur et
organisation vérifiée, consentement explicite par sujet/finalité/version
et changement de lien, émission/révocation de capacités par autorité
réelle, modèle de menace BOLA/BFLA, authentification/mécanisme anti-rejeu
et clés séparées ; tests de révocation et consommation atomique
transactionnelle (incluant maintien de l'invariant jusqu'à la réponse,
arrêt des files, cache, liens, restauration P0-B), limites de fréquence
et anti-différenciation sur fenêtres répétées/rapports, audit minimal sans
PII, preuve de provenance et exclusion Strava/santé en amont, politique
de rétention approuvée, tests JSON/PG/E2E du SHA intégré sur données
synthétiques, revue de sécurité indépendante. Une annulation ne retire
pas une réponse déjà reçue ; tester le contrôle juste avant émission.

Aucun token, endpoint, réseau, cookies, CORS, rôle, politique existante,
droits, moteur, PR ou CI supplémentaire ajouté. Pas d'ouverture partenaire,
fusion, paiement, activation ou dépense.

Reproduction locale : `npx vitest run tests/unit/api-mvp01-scopes.test.ts tests/unit/gardes.test.ts`,
`npm test`, `npm run typecheck`.
