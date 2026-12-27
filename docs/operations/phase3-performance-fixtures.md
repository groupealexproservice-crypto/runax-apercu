# OPS-III-04A — baseline de calcul sur fixtures synthétiques

**Statut : mesure locale, à contre-vérifier.** Registre [#46, mission 8111951071](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111951071). Base applicative figée `937bbe30a32aa706906d29ee9a587b0e81dba5be`, arbre `86457442bdcdbef8af22593f1aa10cd64c1547f0`. Aucun code applicatif, cache, dépendance ou workflow modifié. Aucun accès à un athlète, base de données, API, navigateur, réseau, secret ou production.

## Reproduire

Dans une copie locale de la branche de ce dossier, avec les dépendances verrouillées déjà installées et Node compatible avec [le chargeur TS existant](../../scripts/chargeur-ts.mjs) :

```sh
node --expose-gc --import ./scripts/chargeur-ts.mjs scripts/bench-phase3-fixtures.ts
# Essai rapide / taille configurable, sans changer le harnais :
node --expose-gc --import ./scripts/chargeur-ts.mjs scripts/bench-phase3-fixtures.ts --sizes=0,100 --iterations=3 --warmups=1
```

Le [harnais](../../scripts/bench-phase3-fixtures.ts) émet un JSON incluant SHA/arbre, Node/V8, environnement non identifiant, compte de répétitions, états/valeurs, p50/p95/min/max et heap V8. Le SHA observé pendant cette mesure est celui du candidat exact, avec seulement le nouveau script de mesure non suivi. Si l'exécution est répétée sur le commit documentaire de la branche, le SHA sera différent : vérifier qu'aucun code applicatif n'a changé. Les dépendances déjà présentes sur une copie locale avaient un fichier de verrouillage d'empreinte SHA-256 identique : `841f53f1ca5368cee851ecfe3c625fedc684e2379d080a8b213ce43d5c3c6d`. Rien n'a été téléchargé.

## Périmètre et méthode

- Les tailles 0, 100, 1 000 et 10 000 désignent les **entrées brutes**, distribuées artificiellement sur 140 jours (jusqu'au 26 décembre 2026 inclus) et non le volume réel d'un athlète. Champs déterministes : distances finies positives, durées entières en minutes, RPE 3–8 ou absent, origine saisie/fichier/Strava, doublons marqués et marche. Les tests/bilans sont vides, aucun accord récupération, cible 10 km. Les volumes élevés sont des cas de stress non physiologiques.
- Point d'entrée 1 : [`lireCanoniqueDepuisSeances`](../../lib/science/adaptateurs.ts), charge et volume glissants 7 jours avec le filtrage canonique réel. Point d'entrée 2 : [`assemblerIntelligenceEtContrat`](../../lib/intelligence/moteur.ts), assemblage pur moteur + contrat, sans service réseau ni stockage. Point 3 : [`choisirEffortPrediction`](../../lib/intelligence/prediction-course.ts), sur sorties autorisées préparées hors chronométrage puis copiées par appel comme à l'entrée moteur. Il s'agit d'une mesure isolée de ce sous-chemin, **pas** d'une attribution exclusive du temps de l'assemblage ; ne pas additionner ou soustraire les quantiles.
- Jour fixé, aucun aléa ni I/O pendant le chronométrage. Un calcul initial, 10 appels d'échauffement, GC explicite, 100 appels mesurés **par taille et par opération**, dans l'ordre croissant des tailles et les trois opérations dans l'ordre du tableau. Deux processus Node distincts exécutés avec mêmes paramètres. Le temps inclut seulement l'appel de fonction (y compris création d'objets par cette fonction) ; contrôle de déterminisme JSON et mémoire hors chronométrage. Quantiles nearest-rank (indices 50 et 95 après tri des 100 mesures), millisecondes. Durées, états, valeurs et comptes ne sont pas des résultats en cache d'un appel antérieur.
- Le heap V8 est relevé juste avant les 100 appels (après GC), après chaque appel (maximum échantillonné), puis après GC final (delta vs avant). Ce n'est ni le pic instantané d'allocations, ni RSS, ni la consommation de PostgreSQL/serveur. La collecte, le JIT, le contexte partagé et l'ordre des essais affectent la variabilité ; pas de contention contrôlée ni attribution exclusive du CPU.
- Environnement observé : Linux x64, Node v24.24.0, V8 13.6.233.17-node.66, CPU AMD EPYC 9V74 80-Core Processor, parallélisme disponible 9, mémoire annoncée par OS 10451402752 octets (pas une garantie de quota). Démarrage des deux processus 2026-12-27T04:34:54.647Z et 2026-12-27T04:35:24.198Z ; les mesures ci-dessous sont réellement observées, non extrapolées.

## Latences mesurées (ms, 100 appels par cellule)

| Entrées | Opération                       |      A p50 |      A p95 |     B p50 |      B p95 |
| ------: | ------------------------------- | ---------: | ---------: | --------: | ---------: |
|       0 | Canonique charge+volume         |   0.002634 |   0.005949 |  0.003124 |   0.007932 |
|       0 | Assemblage Intelligence+contrat |   0.024767 |   0.070256 |  0.039079 |   0.091638 |
|       0 | Sélection effort prédiction     |   0.000531 |   0.001072 |  0.000581 |   0.001092 |
|     100 | Canonique charge+volume         |   0.008052 |   0.036986 |  0.008793 |   0.038778 |
|     100 | Assemblage Intelligence+contrat |   1.733193 |   2.152874 |  1.735737 |   3.501427 |
|     100 | Sélection effort prédiction     |   0.355586 |   0.423759 |  0.355335 |   0.436648 |
|    1000 | Canonique charge+volume         |   0.077056 |   0.129946 |  0.078418 |   0.143516 |
|    1000 | Assemblage Intelligence+contrat |  12.705816 |  19.806502 | 12.686951 |  16.816836 |
|    1000 | Sélection effort prédiction     |   2.267849 |   3.365402 |  2.278374 |   3.788280 |
|   10000 | Canonique charge+volume         |   0.260973 |   2.422251 |  0.357609 |   0.472312 |
|   10000 | Assemblage Intelligence+contrat | 137.375042 | 228.436196 | 99.046221 | 231.292729 |
|   10000 | Sélection effort prédiction     |  47.820475 |  83.117435 | 28.272361 |  42.654247 |

## Heap V8 (octets, avant / maximum échantillonné / delta après GC)

| Entrées | Opération                       | Processus A                  | Processus B                  |
| ------: | ------------------------------- | ---------------------------- | ---------------------------- |
|       0 | Canonique charge+volume         | 13950232 / 14445672 / -20272 | 13927360 / 14515368 / +5832  |
|       0 | Assemblage Intelligence+contrat | 13994328 / 17780288 / +72104 | 14026632 / 17776576 / +36136 |
|       0 | Sélection effort prédiction     | 14039712 / 14189368 / +3000  | 14036152 / 14136792 / +2896  |
|     100 | Canonique charge+volume         | 14126616 / 15854512 / +22112 | 14122552 / 15836440 / +28744 |
|     100 | Assemblage Intelligence+contrat | 14216960 / 18544120 / +83024 | 14213344 / 18541040 / +82856 |
|     100 | Sélection effort prédiction     | 14259920 / 18430008 / +13128 | 14256200 / 18420032 / +13128 |
|    1000 | Canonique charge+volume         | 14384824 / 18539360 / +27880 | 14381160 / 18995960 / +9856  |
|    1000 | Assemblage Intelligence+contrat | 14449008 / 22982824 / -4040  | 14445240 / 22951144 / +77344 |
|    1000 | Sélection effort prédiction     | 14402104 / 22752864 / +1320  | 14398440 / 22768472 / +1352  |
|   10000 | Canonique charge+volume         | 15562112 / 29585816 / +29888 | 15558536 / 29583400 / +29720 |
|   10000 | Assemblage Intelligence+contrat | 15626800 / 82864712 / +24056 | 15623136 / 82849016 / +24056 |
|   10000 | Sélection effort prédiction     | 15607960 / 82682144 / +5032  | 15604296 / 82678480 / +5032  |

Les deltas après GC peuvent être négatifs (collecte de données résiduelles) et sont faibles relativement aux allocations échantillonnées. Ils ne démontrent pas l'absence ou la présence d'une fuite mémoire durable. Un maximum échantillonné peut inclure du garbage accumulé sous GC automatique. Une mesure de pic RSS, un profil d'allocations et un test de charge HTTP/DB distincts restent à réaliser.

## Résultats métier déterministes

Les **deux exécutions** concordent sur tous les champs suivants. Le harnais recalcule indépendamment le total de charge mesurable et le volume (durées en multiples entiers d'une minute), vérifie état et comptes canoniques, puis la valeur/état de la charge et le volume du contrat d'assemblage. Il refuse la divergence de la sérialisation complète d'un appel à l'autre à chaque taille/opération. Aucune comparaison clinique, interprétation sportive ou nouvelle règle n'est déclarée.

| Entrées | Courses autorisées (historique) | Courses retenues 7 j | Charge 7 j valeur / état / connu:inconnu | Volume 7 j m / état | Score valeur / état | Estimation cible (s) |
| ------: | ------------------------------: | -------------------: | ---------------------------------------- | ------------------- | ------------------- | -------------------: |
|       0 |                               0 |                    0 | null / vide / 0:0                        | null / vide         | null / vide         |                 null |
|     100 |                              80 |                    6 | 1108 / complete / 6:0                    | 27021 / complete    | null / indisponible |                 4109 |
|    1000 |                             811 |                   47 | 7828 / partielle / 45:2                  | 235015 / complete   | null / indisponible |                 3405 |
|   10000 |                            8104 |                  408 | 67280 / partielle / 376:32               | 2039762 / complete  | null / indisponible |                 3399 |

Le zéro n'est pas substitué à l'absence de données ; le cas vide est null. La charge partielle ne devient pas comparable. Les temps et prédictions à 1 000/10 000 entrées sont uniquement des résultats synthétiques, pas des recommandations.

## Hypothèse d'amélioration ciblée (sans patch)

Aux 10 000 entrées, l'assemblage pur présente p95 = 228,436 et 231,293 ms (p50 = 137,375 et 99,046 ms). Le sous-chemin de sélection d'effort présente p95 = 83,117 et 42,654 ms sur 8 104 courses retenues. Les mesures ne sont pas un profil inclusif, mais désignent **une seule piste à vérifier** : dans `choisirEffortPrediction`, le classement par équivalent 10 km recalcule cet équivalent dans le comparateur de tri. Évaluer séparément un calcul de clé unique par effort puis choix du minimum avec le même départage par date et ordre stable, en reproduisant les valeurs et conditions d'abstention avant/après, sans toucher les formules. Une mesure comparative sur mêmes tailles/runner, profil CPU, nouveaux tests ciblés et régression complète devront être réservés avant décision. Aucun gain de performance n'est revendiqué ici.

Critère proposé : résultat strictement identique (effort choisi, valeurs, sources et état) sur fixtures et propriétés de départage, puis médiane/p95 comparables sur deux SHA et le même environnement ; pas de cache partagé ni usage de données réelles. Le présent dossier n'est **pas** un benchmark de charge concurrente en production, pas un seuil de service garanti, pas un contrôle de disponibilité, pas une validation de SCI-03/04 ou des huit moteurs. La mise en production demeure NO-GO, aucune fusion, dépense ou activation.
