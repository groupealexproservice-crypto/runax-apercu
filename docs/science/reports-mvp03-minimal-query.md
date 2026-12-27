# REPORTS-MVP-03 — Projection de dépôt charge/volume

Responsable Dot/Codex. Branche indépendante `codex/reports-mvp03-minimal-query`, parent exact REPORTS-MVP-02 `3740a6531a03407569d23c80fbd03f62103ca305`. [Attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113164202), [réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113176222), [preuve et coordination](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113237286). Destinataires Dot, ChatGPT SCI-05, Codex et fondateur.

## Limite de départ et correction

REPORTS-MVP-02 utilisait `deAuteur` : lignes complètes, avec bravos/commentaires et potentiels champs privés, puis projection dans le service. On substitue **uniquement** l'appel à la nouvelle méthode `DepotSorties.pourRapportChargeVolumeDe` derrière la même garde propriétaire. Aucun changement des droits, route/CSRF/headers, fenêtre, formule, déduplication, version du rapport, modèle, migration, consentement ou politique. Aucune lecture d'un autre compte, ni accès coach ou réel. Le prototype reste fermé en dehors du double verrou essai explicite/flag et du compte fictif example.test. Les entrées SQL sont paramétrées, jamais interpolées dans le texte.

PostgreSQL : requête de projection à **onze colonnes nommées**, pas `SELECT *` ni appel `sortiesOu` ou `completerSorties` :

```sql
SELECT id, date_sortie::text AS date, debut_le AS "debutLe", distance_m AS "distanceM",
       duree_s AS "dureeS", rpe, sport, origine, distincte,
       empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe"
FROM sorties WHERE auteur_id = $1 AND origine <> 'strava' ORDER BY ordre
```

| Champs                              | Nécessité                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| date, distanceM, dureeS, rpe, sport | Fenêtre civile, volume, charge dérivée et périmètre sportif                                       |
| origine                             | Règle d'admissibilité, préférence de source et provenance catégorielle                            |
| id, creeLe, distincte               | Identité technique de doublon, ordre de préférence déterministe, déclaration d'activité distincte |
| debutLe, empreinteFichier           | Déduplication canonique par chevauchement temporel ou fichier                                     |

`auteur_id` borne le propriétaire via la session (pas retourné), `ordre` conserve l'ordre historique du dépôt (pas retourné). Les onze champs ne sont pas tous exportés : les identifiants et métadonnées techniques de déduplication restent internes. Aucun titre, note, ressenti libre, FC, GPS, trace, terrain, cadence, tour, partage, dénivelé, bravos, commentaires ni identité externe sélectionné par cette requête. La date et l'heure technique de départ servent à la déduplication, mais seul le début/fin de la fenêtre globale est sérialisé.

Le filtre d'origine Strava s'applique dans les deux dépôts avant la déduplication ; le service conserve aussi `usageIaAutorise` par défense supplémentaire. La méthode lit l'historique autorisé du compte sur ces colonnes, avant découpage de la fenêtre : ne pas filtrer seulement les sept jours ou le sport dans la requête, sous peine de modifier une décision de doublon entre enregistrements chevauchants aux limites de la fenêtre ou de sports différents. Le même `doublonsParmi` et le même `adapterDepuisDomaine` préservent les valeurs canoniques ; aucun zéro inventé. Une grandeur non finie reste inconnue ou refusée selon le contrat existant ; ne jamais réparer une valeur historique à l'écriture.

## Limites exactes par stockage

- **PostgreSQL** : la requête de sortie dédiée limite les colonnes retournées par SQL, propriétaire et source. Le snapshot transactionnel du service est toujours la même lecture REPEATABLE READ READ ONLY (session, compte, projections des sorties). La garde existante lit les métadonnées du compte nécessaires à l'authentification ; nous ne prétendons pas que tous les dépôts du système sont réduits à un agrégat ou que PostgreSQL ne lit aucune page physique portant d'autres colonnes. La preuve porte sur la requête SQL et ses résultats applicatifs.
- **JSON** : la nouvelle méthode construit un objet à onze champs sans cloner une sortie complète ni parcourir bravos/commentaires lors de la projection. Le magasin JSON lit et parse néanmoins le fichier complet. De plus, `depotsSurDonnees` appelle `completerDonnees`, qui inspecte historiquement des champs comme `fcMoyenne` avant l'appel au dépôt. Cela a été effectivement observé dans la première passe de test. Le nouvel oracle à getters interdit les accès aux champs supplémentaires **après l'initialisation du snapshot**, et non lors de la désérialisation ou de la complétion. La projection JSON est minimale en sortie ; aucune minimisation physique ou d'initialisation du stockage JSON n'est démontrée. Une architecture de stockage séparée/minimale ou une stratégie de lecture JSON distincte serait nécessaire pour une garantie plus forte ; aucun changement concurrent de stockage ou données ici.
- On ne modifie pas les autres lecteurs historiques `deAuteur`, les moteurs, ni l'export des données personnelles. La preuve de non-interférence concerne ce seul rapport et les fixtures. Les règles d'accès et la minimisation de tous les autres usages restent d'autres missions.

## Vérifications

`tests/partages/reports-mvp03-minimal-query.ts` est exécuté avec le dépôt réel JSON et enveloppé pour PostgreSQL de test. La vraie route appelle le vrai garde et service ; seules les frontières Next cookies et choix de l'instance sont substituées. Le dépôt instrumenté dans ces tests rejette toute lecture autre que session/compte et projection dédiée, y compris `deAuteur`, tables santé et transactions. Fiabilité additive :

- Clés exactes et lecture propriétaire A/B, Strava bien présente au dépôt mais exclue, FC/notes/titre synthétiques effectivement stockés et absents de la projection. Une valeur d'identifiant injectée de type SQL ne choisit aucun autre compte.
- Vraie route, réponses privées no-store/attachment, accès A/B respectif, parité avec le contrat canonique réel, préférence de source / doublon, Strava non interférente, absence de réécriture de journal. Fenêtre limite : sortie chevauchante hors fenêtre prioritaire, sortie à l'intérieur doublon et rapport vide, conforme à l'ancienne règle.
- Cas frontière non fini injecté à la sortie du dépôt (NaN RPE/distance et RPE 11 : abstention prévisible), cas réellement persisté NaN (PG double précision ; JSON persiste null) et RPE absent : rapport véritablement indisponible, pas zéro. PostgreSQL contrôle séparément rejet RPE 11 par contrainte SQL, sans nouvelle règle.
- Test limite JSON : getter/Proxy sur les objets préinitialisés ne permet que les onze champs + propriétaire pour filtrage ; lignes de B et Strava ne lisent pas de grandeur. Test PG sans socket capture sur le vrai adaptateur le texte SQL et paramètre exacts, aucune requête auxiliaire ; test PG distinct capture la même requête réellement exécutée dans un schéma jetable, attend les onze clés, NaN préservé, compte B distinct et contrainte RPE. **Seule l'exécution CI PG peut confirmer le test SQL réel.**
- Les 19 tests du parent REPORTS-MVP-02 restent inchangés (refus env, anonyme, forgé, origine/site/méthode, politique/domaine/session révoqués, téléchargement, zéro/partiel/vide). Le parcours Playwright hérité est à rejouer également : aucune garde ni UI modifiée.

Première passe : 81/82 ciblés, échec réel du garde de propriétés JSON en phase de complétion (`fcMoyenne`) avant projection ; l'oracle est repositionné et la limite documentée, sans cacher ce comportement. Passe finale 8/8 nouveaux tests locaux, 98/98 ciblés (5 suites), 2 271/2 271 régression (179 suites), TypeScript, lint, format, marque et diff conformes. SQL sans socket local uniquement et JSON réel ; ni exécution PG réel ni navigateur local revendiquées. PR diagnostic requise pour les quatre contrôles standard existants.

## Coordination et porte de sortie

Aucun changement de `journal.ts`. Compare P0-B-FIX `5da01fea` : seuls import et gardes de lecture/transaction autour des lignes 1764/1771/1787 de postgres.ts. Nouveau hunk au bloc sorties vers ligne 526 ; P1-C `b257c3eb` aucun changement de ces trois dépôts. `git apply --cached --check` du **seul delta dépôts** sur les arbres exacts P0-B-FIX et P1-C, dans des index temporaires séparés, passe des deux côtés, sans application ni fusion. Cela prouve la compatibilité textuelle seulement, non la cohérence de l'arbre commun, à tester plus tard après autorisation.

Le NO-GO reste absolu pour production : revue de finalité/consentement/juriste, EFVP et traitement des données dérivées, sécurité d'un futur arbre intégré (dont P0/P1C), accès et audit, stratégie de rétention, garanties du JSON et revue des autres chemins d'accès. Le rapport sans identifiants peut être personnel quand associé au compte ; aucun certificat de conformité, de consentement ou de sécurité globale. Aucune ouverture à des comptes réels, production, dépense, paiement, activation ni fusion. Ne pas modifier les quatre verrous commerciaux ni les automatisations.
