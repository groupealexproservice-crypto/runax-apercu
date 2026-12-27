# SEC-P0-B — référence de contrat durable, strictement synthétique

**Statut : prototype de test, NO-GO exploitation.** Parent exact
[`5da01fea37c4f8b5a71af5bd5b63cbd047cdd99c`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/5da01fea37c4f8b5a71af5bd5b63cbd047cdd99c).
La PR54 en brouillon démontre la quarantaine et le retrait sur PostgreSQL jetable,
mais ne fournit pas d'autorité durable ni de levée opérationnelle. La PR50 rouge
historique et le candidat 937bbe30 restent intacts. Cette branche n'ajoute aucun
code runtime. Voir [P0-B-FIX](sec-p0b-reprise-failclosed.md) et
[P0-B diagnostic](sec-p0b-reprise-consentement.md).

## Contrat modélisé

Deux objets mémoire indépendants, sans I/O ni accès à une base réelle :

- Source : état synthétique A/B, outbox simulée dans la même transaction
  logique que retrait/purge, table des événements déjà traités. La source perdue
  n'est pas consultée pour construire la preuve.
- Autorité : journal ordonné append-only et réservations persistantes **par
  hypothèse**, indépendantes de la source. Réservation distante AVANT mutation
  locale, puis commit local + outbox, puis publication durable ordonnée et ACK.
  Une coupure attestée refuse si une seule réservation reste ouverte. Une
  publication durable suivie d'un crash avant ACK est rejouable par identifiant
  exact; un doublon contradictoire est refusé.
- S : checkpoint signé `usage=sauvegarde` lié à l'empreinte SHA-256 de
  l'artefact (JSON fictif haché ici), à l'instant et au watermark global
  (séquence et tête de chaîne). Sauvegarde source refuse une outbox locale
  non acquittée. Un checkpoint ne représente pas une transaction PG réelle.
- C : checkpoint signé `usage=coupure` sur même S, séquence finale, tête,
  instant strictement postérieur et zéro réservation ouverte. La coupure
  ferme la simulation à toute nouvelle réservation; une vraie barrière
  distribuerait et ferait respecter le fencing jusque dans les écritures,
  moteurs, comptes, accès réseau et bascule.
- Event canonique v1 : identifiant événement opaque fictif, identifiant compte
  opaque fictif, finalité énumérée santé/récupération, type retrait implicite
  par domaine de hachage, instant UTC, séquence globale, hash précédent et hash
  actuel. Aucun nom, texte libre, mesure, donnée de santé, mail ou secret. Les
  clés HMAC de test codées sont publiques et inutilisables en exploitation.
  La chaîne SHA-256 et l'HMAC à encodage de champs ordonnés protègent seulement
  intégrité et authenticité sous la clé de fixture. Aucun algorithme ou format
  n'est promu en politique de sécurité de production.
- Vérification : exige deux ancres attendues par un canal de confiance
  indépendant du flux. L'authenticité seule ne garantit ni la fraîcheur ni
  l'exhaustivité (une ancienne coupure peut être parfaitement signée). Vérifie
  identités S/C, version/clé, temps, faute de marqueur, suite contiguë, fenêtre,
  chaines, nombre, doublons et tête finale. L'ancienne tête valide mais non
  égale au curseur externe attendu échoue. Une fenêtre de zéro retrait est
  recevable uniquement si S/C authentiques démontrent le même curseur et tête.
- Raccord : après vérification globale uniquement, convertit le suffixe en
  `PreuveFixtureReprise` locale à séquence 1…N, HMAC de fixture distinct et
  appelle le vrai `verifierPreuveFixture` existant. Vérification de l'artefact
  fictif, projection sur une copie, erreur sans modification partielle.
  Uniquement des retraits, jamais de réaccord ou restauration de données
  historiques. A perd les anciennes données ciblées, B reste identique,
  répétition de projection idem. Résultat `quarantaine=true` et
  `ouvertureReelle=false` de type littéral; aucun appel à la réconciliation PG,
  à la CLI ou au service de levée.

## États d'incident et invariants

| Cas                                                          | Résultat attendu                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Crash avant réservation distante                             | Aucun retrait ne peut être confirmé ni mutation commencée.                  |
| Réservation durable, crash avant commit local                | C refusée tant que l'intention non résolue.                                 |
| Retrait local + outbox, crash avant publication              | C refusée, source ancienne perdue ne permet pas d'inventer une résolution.  |
| Publication durable, crash avant ACK                         | Rejeu identique, une seule entrée, pas de nouvelle purge locale.            |
| Retrait, réaccord local, ancienne S restaurée                | Ancien retrait rejoué; pas de renaissance; nouveau réaccord non restauré.   |
| Autorité indisponible, clé inconnue, marqueur absent         | Refus; aucune ouverture.                                                    |
| Omission, suffixe perdu, chaîne/ordre altérés, vieux curseur | Refus même si l'ancien marqueur est authentique.                            |
| Compte inconnu dans projection                               | Refus atomique; journal de suppression distinct à raccorder ultérieurement. |

**Limites de preuve.** Ces objets en mémoire ne vérifient ni durabilité après
crash machine, ni indépendance physique, ni atomicité multi-systèmes, ni
gestion matérielle des clés. La réservation avant commit réduit la zone où un
retrait peut être perdu, mais une autorité qui ment ou perd aussi son watermark,
ou un appel direct à la DB qui contourne la réservation, sort du modèle. La
source seule ne prouve pas l'exhaustivité. Un véritable checkpoint nécessite
fencing, rapprochement des transactions et preuve d'absence d'écrivains
hors protocole; les réservations orphelines restent un blocage, non une
annulation automatique. L'ordre UTC monotone ici est une hypothèse; ne pas
utiliser une horloge client pour prouver la complétude, ni reclasser
arbitrairement des événements à cheval sur S. Le vérificateur existant utilise
une fenêtre temporelle stricte; tout raccord réel devra prouver la cohérence du
watermark transactionnel et des horodatages. Aucun consentement juridique,
règle de rétention, droit d'accès ou délai métier n'est inventé.

## Deux options futures, non provisionnées

1. **Autorité transactionnelle indépendante.** Journal d'intentions/résolutions
   append-only dans une seconde base avec contrôle d'écriture distinct,
   réplication et sauvegarde indépendantes, couple de watermarks
   signé/stocké hors de la source, ingestion par service unique réservant
   avant toute mutation. Outbox transactionnelle PG et audit des écrivains,
   reprise idempotente; chaque incident non résolu ferme C. Limites :
   disponibilité du second service, latence et coût de réplication,
   responsabilité et gestion de clés. Ne pas choisir/employer de fournisseur
   avant autorisation et décision produit/juridique.
2. **Service événementiel durable + ancrage indépendant.** Journal d'intention
   et de résolution sur flux répliqué, stockage immuable/versionné des
   checkpoints avec politiques d'accès séparées, consommateur outbox
   transactionnel, position globale par autorité ou protocole formel de
   watermark par partition. Ne pas confondre offset consommateur et preuve
   d'exhaustivité; test des partitions, duplications, rétention et
   indisponibilité du témoin externe. Un stockage objet seul ne résout pas
   atomiquement la réservation ni l'ordre global. Compromis :
   complexité d'exploitation, dépendances et coûts éventuels à chiffrer
   **avant** tout engagement.

## Gates avant exploitation réelle

- Politique produit/juridique approuvée séparément : finalités, réaccord,
  suppression de compte, minimisation, accès, conservation et effacement;
  identifiants opaques restent potentiellement réidentifiables en production.
- Architecture et environnement cible autorisés; séparation des domaines de
  panne, credentials/permissions indépendants, gestion de clés/rotation,
  ancrages authentiques avec protection de rollback et contrôle d'accès
  minimal. Ne jamais utiliser les clés publiques de test.
- Toutes écritures de retrait sous protocole (API, jobs, admin), et contrôle
  des écritures interdites avant exposition; panne de chaque service,
  crash avant/après chaque commit/ACK, perte complète source et ancien
  backup, perte d'une réplique, corruption, clé révoquée, ancrage perdu,
  tentative d'ancien curseur, concurrence et restauration en quarantaine.
- Recette PostgreSQL et E2E de l'arbre intégré exact, exercices de restauration
  sur données synthétiques et démonstration de réconciliation purge A / B
  inchangé, audit indépendant de la preuve et non-exposition réseau.
- Décision de reprise/levée documentée séparément, procédure d'arrêt et
  restauration idempotente contrôlée, preuve attestée hors source et
  validation de toutes conditions par les responsables désignés. Aucune
  commande réelle de levée n'est créée ici.

Reproduction locale :

```sh
npx vitest run tests/unit/sec-p0b-durable-proof-reference.test.ts tests/unit/preuve-reprise.test.ts
npm test
npm run typecheck
```

Fichier de modèle : [fixture](../../tests/fixtures/sec-p0b-durable-proof-reference.ts).
Assertions : [tests](../../tests/unit/sec-p0b-durable-proof-reference.test.ts).
