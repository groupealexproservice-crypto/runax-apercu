# SEC-P1-C — révocation d'un suivi coach entre garde et lecture

Branche indépendante `codex/sec-p1c-coach-revocation`, parent exact `20b21b5df1ed2ffe323b6bebded2f2d5a673591c` (P0-A validé). [Réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112830963), [défaut et correction réservée](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112861790).

## Référence rouge

Six échecs/9, trois témoins verts sur vrai stockage JSON synthétique : la barrière attend l'achèvement d'un retrait réel (affectation ou rôle) après la garde initiale et avant la lecture suivante. Les services et les deux fonctions de page Next sont réels, rendus via React SSR; seuls l'identité de requête, la date, le choix du stockage et les barrières sont injectés. Journal retourne titre/distance de 5 km alors que le retrait est commis avant le deuxième snapshot; dashboard rend « Sommeil : 7 h 13 par nuit en moyenne, sur 3 nuits saisies en 7 jours » (donnée synthétique) malgré retrait avant lecture; détail rend alerte de santé + champ identifiant après retrait et avant poste. Ces requêtes n'avaient pas encore rendu leur réponse. Refetch séparé et actions anciennes après retrait, B/D témoin, santé distincte : témoins verts. Aucun incident ni compte réel.

La recette PG doit aussi éprouver la décision déjà démarrée avec fin de suivi commise entre lecture non verrouillée de l'affectation et mutation. Ce cas est spécifique à READ COMMITTED, JSON sérialise ses transactions. Pas de résultat PG supposé.
