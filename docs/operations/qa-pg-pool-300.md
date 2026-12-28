# QA-PG-POOL-300 · Révocations concurrentes sur PostgreSQL

Les douze séries ont chacune confirmé les 300 retraits journalisés attendus. Le délai de connexion observé pendant
les suites parallèles précédentes ne s’est pas reproduit dans cette campagne. SEC-P0-B reste ouvert.

## Reproduction locale

Le même banc a été copié dans deux arbres de travail isolés aux révisions `d6406f3f9630d173721fe4a72c6f2f13cf8a955c`
et `218a6622e4bfd91eb3628365526ab7225abb06cc`. La seconde révision ajoute seulement un test et sa documentation de
conservation. Les deux arbres utilisent Node 22.22.1, PostgreSQL 16.16, deux processeurs logiques de quota et le témoin
fictif dans un dossier temporaire en mémoire. Le banc impose une adresse locale et un nom de base jetable.

```sh
RUNAX_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55416/runax_test \
  npx vitest run --config vitest.qa-pg-pool-300.config.ts
```

Chaque révision passe trois séries au repos, puis trois avec un seul fil de calcul. Ce fil travaille pendant 85 ms par
période de 100 ms. Chaque série crée une base neuve, prépare ses accords et ouvre son journal avant la mesure. Elle
effectue un contrôle léger de dix retraits journalisés, puis 300 retraits ordinaires et 300 retraits journalisés dans
des phases distinctes. La taille du pool reste à dix et le délai d’acquisition à 5 000 ms. Le banc émet les mesures
agrégées en JSON, sans identifiant de compte ni chaîne de connexion.

## Mesures

Chaque plage donne les valeurs minimale et maximale observées sur trois séries, en millisecondes. Le temps de la
requête de verrou inclut le traitement SQL et le trajet de réponse. Des relevés de `pg_stat_activity` distincts
confirment si des connexions PostgreSQL attendent effectivement un verrou.

| Révision et profil | Acquisition p50 | Acquisition p95 | Acquisition max. | Transaction p95 | Requête de verrou p95 | Lot journalisé |
| ------------------ | --------------: | --------------: | ---------------: | --------------: | --------------------: | -------------: |
| `d6406f3f`, repos  |       825–1 361 |     1 766–2 245 |      1 877–2 332 |          96–130 |                78–103 |    1 931–2 369 |
| `d6406f3f`, CPU    |       713–1 044 |     1 356–1 945 |      1 435–2 024 |          65–105 |                 54–90 |    1 465–2 054 |
| `218a6622`, repos  |         599–724 |     1 197–1 303 |      1 270–1 354 |           64–71 |                 50–62 |    1 293–1 391 |
| `218a6622`, CPU    |       739–1 210 |     1 696–2 132 |      1 780–2 233 |          99–110 |                 84–93 |    1 839–2 288 |

- Le contrôle léger a confirmé 10/10 retraits dans chaque série, avec un p95 d’acquisition de 22 à 118 ms. Les lots
  sans journal ont confirmé 300/300, avec un p95 de 439 à 968 ms et aucun verrou SQL observé par l’échantillonneur.
- Le pool a atteint dix connexions prises et dix inactives à des instants différents. La file a culminé à 300 demandes
  au lancement du lot. Les lots journalisés ont atteint neuf connexions PostgreSQL en attente de verrou.
- La préparation a duré de 1 737 à 2 830 ms par série et les chronomètres des lots démarrent après cette phase. Le profil
  CPU a fait varier les temps entre séries. La variabilité et l’ordre fixe des exécutions empêchent d’attribuer les
  écarts entre les deux révisions à leur code.
- Chaque série a vérifié 310 retraits de santé et 300 retraits de récupération en base. Les 310 entrées de retrait de
  santé étaient continues, concordantes avec le témoin et couvertes par sa dernière confirmation.

La plus longue acquisition de cette campagne a laissé une marge de 2 668 ms sous le délai du pool. Cette marge vaut
pour le matériel, la charge et le témoin fictif utilisés. Les délais constatés pendant les suites concurrentes restent
une limite à reproduire avec une contention contrôlée plus proche de l’environnement cible. Aucun réglage du pool ni
code applicatif n’a été changé dans ce lot.
