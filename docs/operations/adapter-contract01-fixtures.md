# ADAPTER-CONTRACT-01 — modèle d'adaptateur fictif sans activation

**Statut : prototype test-only. NO-GO fournisseur réel et production.**
Parent [f7b4878400635cb013a5d76d4bad21d17ff5b762](https://github.com/groupealexproservice-crypto/runax-apercu/commit/f7b4878400635cb013a5d76d4bad21d17ff5b762),
[cartographie et dix scénarios](integrations-readiness-2027.md). Le candidat
937bbe30/PR45 demeure gelé. Aucun SDK, réseau, route, clé, compte externe, OAuth,
base, stockage persistant, accès à des données personnelles ou code runtime.
Les seules identités admises sont `fixture-lien-*`, `fixture-evt-*`,
`fixture-act-*` avec suffixes alphanumériques bornés ; aucune valeur réelle.
Le fournisseur unique `fixture-non-activable` n'est pas dans le registre
existant (`essai` seulement). Le modèle se trouve exclusivement sous tests.

## Normalisation et compatibilité

- Enveloppe v1 à liste blanche : fournisseur, liaison opaque, génération
  accord, événement et révision positive sûre (par ressource), instant émis,
  source (catégorie fictive fichier/cloud/native), amont (direct, Strava ou
  inconnu), type upsert/delete/revoke et activité. Toute propriété inconnue
  est refusée y compris champs imbriqués. Pas de titre libre, compte fournisseur,
  trace GPS, FC, sommeil, HRV, secret ou mesure de santé.
- Temps : ISO à millisecondes et offset explicite, calendrier strict,
  offset maximal ±14h, -00:00 inconnu refusé, conversion UTC. Le fuseau IANA
  est nullable, jamais déduit de l'offset ; s'il est fourni, l'offset local
  écrit doit coïncider au départ (cas DST répété testé). Ici l'horodatage fourni
  représente l'heure locale source, pas un UTC arbitraire accompagné d'une
  zone différente ; le futur adaptateur spécifique devra fournir ce couple
  explicitement ou laisser la zone inconnue. Un début absent reste null,
  celui postérieur à l'émission est refusé. L'horloge fournisseur et l'ordre
  de révision sont des hypothèses, pas une vérification de synchronisation
  temporelle avec le serveur.
- Chaque mesure est un triplet valeur numérique, unité, motif null, OU triplet
  null/null/motif explicite (non fourni/non mesuré/non supporté/non autorisé).
  Pas de conversion par falsy, zéro conservé. Distance et dénivelé positif
  m/km → m, durée active et durée écoulée s/min → s, bornes de
  [sorties](../../lib/domain/sorties.ts), finitude, non négativité,
  active ≤ écoulée si les deux connues. Ne pas confondre dénivelé positif
  avec altitude absolue ou différence départ/arrivée. Sport énuméré,
  unknown différent de other. RPE/score jamais synthétisés.
- Le normaliseur ne prétend pas être un mapper neuf fournisseurs. Il sert
  de référence de format canonique, sans retenir unité originale après
  conversion ni méthode de calcul du fournisseur. Une vraie persistance
  devra conserver provenance, version mapping et audit de conversion sans
  copier de données interdites.
- La projection vers le type existant
  [ActiviteRecue](../../lib/domain/connecteurs.ts) appelle son vrai
  validateur `lireActiviteRecue`, puis le test positif appelle
  `sortieDeSource`. **Abstention** si source amont non directe, sport
  indéterminé, date ou fuseau inconnu, distance absente/zéro, durée active ou
  écoulée absente, durées différentes, durée/distance/dénivelé fractional
  risquant un arrondi non conservatif. La durée du journal n'a pas de
  sémantique active/écoulée explicite et le mapper existant choisit Montréal
  si fuseau absent ; ne pas lui transmettre ces cas comme certains. Le
  dénivelé inconnu peut se transmettre en null, mais son motif reste dans
  l'enveloppe de référence. Le nom synthétique fixe est « Activité fictive ».
  Cette projection illustre un raccord compatible ; elle ne construit ni
  EvenementRecu de transport, ni requête, ni écriture.

## Réducteur en mémoire

- Lien explicite + génération monotone + opt-in source et amont direct
  contrôlés **avant** tout upsert et déduplication. Strava et amont inconnu
  n'entrent jamais dans les mesures. La fonction ne connaît aucune identité
  d'usager réelle. État A/B indépendant ; l'entrée incorrectement liée
  retourne refus sans mutation.
- Une enveloppe est supposée authentifiée par le harnais (ce modèle **ne
  vérifie pas** l'identité réseau ni les signatures). Un digest SHA-256
  canonique des données fictives normalisées permet de mémoriser un replay
  sans dupliquer payload ; même ID/contenu ignore, divergence signale conflit.
  En production, le hash d'un événement réel est aussi potentiellement
  sensible et sa conservation doit être approuvée. Les versions et dates
  de la ressource trient corrections ; incohérence temps/révision ou
  version égale divergente = conflit, ancienne version ignorée. Le
  conflit ici n'applique aucune mutation et laisse l'état déjà reçu,
  un service réel devra définir suspension et rapprochement.
- Une suppression conserve une tombstone fictive par liaison/source/activité,
  retire mesures même des traces événement (seuls digests subsistent). Un
  delete antérieur à un upsert laisse la tombstone ; une ancienne version
  delete n'écrase pas une correction plus récente. Contrairement à la
  restauration éventuelle prévue dans le connecteur d'essai actuel,
  **aucun upsert ne ressuscite automatiquement une tombstone** dans ce
  prototype conservateur. Ce choix est distinct de la politique réelle et
  attend décision métier.
- Révocation supposée authentique et liée à la génération courante ferme
  l'ensemble du lien, même si le scope de collecte ou l'amont n'est plus
  éligible, ou s'il existe une collision d'identifiant événement. Efface
  mesures et digests, conserve tombstones étanches. Un nouvel accord
  explicite crée génération supérieure sans résurrection ; aucun ancien
  événement accepté, y compris après réaccord. La perte de l'état mémoire
  perd toutes preuves ; **ne jamais présenter ce réducteur comme journal
  durable, preuve de reprise ou contrôle de concurrence réelle.** Le lot
  SEC-P0-B durable indépendant demeure la dépendance de sécurité.
- Rapprochement sur projections éligibles uniquement, sport séparé avant
  application de [sansDoublons](../../lib/domain/doublons.ts), durée
  et date connues. Cloud/native même séance dédupliqués ; sport différent,
  sorties non chevauchantes, source non opt-in et Strava ne masquent pas
  une activité éligible. Pas de fusion de champs. L'algorithme existant
  de rapprochement reste approximatif (cas multi-activité, horaire source,
  correction volontaire/deux séances proches) : futur choix de séparation
  par l'auteur et preuve sur stockage, pas d'élargissement automatique.

## Preuves et exclusions des dix scénarios du dossier

| Scénario | Ce que ce prototype démontre                                                                       | Reste à réaliser                                                             |
| -------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| INT-01   | Identités et génération synthétiques, opt-in, non-autorisé, A/B                                    | OAuth/state/PKCE, session réelle et clés                                     |
| INT-02   | Normalisation métrique, zéro/null/motif, inconnus, DST, format strict, compatibilité type existant | neuf mappers spécifiques, CRC/XSD et fichiers limites                        |
| INT-03   | Replay 100 fois séquentiel, collision, ordre, corrections et tombstones                            | signature fournisseur, rafales concurrentes réelles, PostgreSQL              |
| INT-04   | Dédup cloud/native, sport/instant distinct, filtre amont préalable                                 | source réelle, rapprochement incertain et choix manuel, FIT/GPX/TCX transits |
| INT-05   | Aucun réseau, aucun mécanisme de retry                                                             | 429/backoff, pagination/curseur, erreurs et queues                           |
| INT-06   | Retrait fictif prioritaire, réaccord et génération, aucune renaissance                             | révocation OAuth/OS réelle, course retrait/collecte, purge durable/DB        |
| INT-07   | Tombstone mémoire uniquement                                                                       | journal indépendant et preuve restauration SEC-P0-B                          |
| INT-08   | Donnée non autorisée/absente explicitement nullable                                                | SDK et vrais appareils, permissions OS et changes token                      |
| INT-09   | Source Strava/amont inconnu exclue avant projection/dédup ; régression existante exécutée          | audit intégral des huit moteurs, cache/exports et provenance indirecte       |
| INT-10   | Aucun fournisseur activable, type absent du registre, aucun secret ni appel                        | application intégrée, gardes session/route/flags et E2E                      |

Les scénarios ci-dessus partiellement prouvés ne sont pas déclarés validés
intégralement. Aucune CI supplémentaire, aucune PR, aucune fusion, dépense,
activation, déploiement ou modification de la branche candidate.

Reproduction : `npx vitest run tests/unit/adapter-contract01.test.ts tests/unit/connecteurs.test.ts tests/unit/non-interference-strava-ia.test.ts`,
`npm test`, `npm run typecheck`.

[Fixture](../../tests/fixtures/adapter-contract01.ts) ·
[Tests](../../tests/unit/adapter-contract01.test.ts).
