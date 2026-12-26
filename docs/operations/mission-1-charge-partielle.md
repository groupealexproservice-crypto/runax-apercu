# Mission Codex 1 — intégrité de la charge cumulative

Base réactualisée : `bdbe6eacf0bf119093fdce2233f761705994f50e` de la PR 30. Les corrections publiées de la PR 30 sont conservées sans duplication. Priorité de l'ordre nº 04 : charge de la page Performance et affectation des données absentes.

- `chargeCumulee` représente quatre états : complète ; partielle (somme connue et nombre de séances inconnues) ; indisponible (séances toutes inconnues) ; vide (aucune séance). Zéro calculé à partir de données valides demeure zéro, y compris un arrondi RPE × durée à zéro.
- `chargeComparable` retourne uniquement une somme complète, sinon null. Les alertes du journal, les tendances, la monotonie et l’ACWR du suivi, les signaux du Lab, le score et les signaux de l'Intelligence utilisent des comparaisons complètes. Dans une série quotidienne exclusivement destinée à la monotonie ou l'ACWR, un jour sans séance reste un zéro de repos enregistré ; une journée avec une séance non mesurable bloque la comparaison.
- L'interface Performance affiche la charge partielle connue ou indisponible dans la jauge, le tableau et les données du graphique, sans plot ni comparaison trompeuse. Le résumé coach affiche aussi l'état.
- Le pilotage ancien persiste un champ numérique non nullable ; l'indicateur suffisant est désormais faux pour toute semaine partielle, ce qui empêche l'affichage de la sentinelle numérique et les comparaisons. Une migration explicite vers un champ nullable et un état de complétude persistant reste à coordonner avec le pôle infrastructure. Aucun changement de schéma dans cette PR.
- La fonction historique `chargeFenetre` reste disponible pour compatibilité avec ses tests mais ne nourrit plus les comparaisons de ces moteurs. Ne pas réutiliser une somme de RPE nus comme charge RPE × minutes.

## Tests

Nouveaux tests couvrant tous les RPE valides, un ou plusieurs manquants, tous inconnus, un zéro réel, journal vide, alertes, score, monotonie et rendu Performance FR/EN. Les anciennes assertions de zéro pour une charge totalement inconnue sont remplacées par des attentes exactes null/état indisponible. Aucune assertion affaiblie.

Exécution locale précédente (base historique 3c615cd, avant arrivée des corrections concurrentes de la PR 30 et du nouvel ordre) : `npm test` a rendu 1998/1998 tests, 136 suites ; tests ciblés 43/43. Ces résultats décrivent **uniquement** le brouillon historique, pas ce nouveau commit. Exécuteur réinitialisé à 21:10 UTC et clone absent ; cette PR a été construite sur la nouvelle base par le connecteur GitHub. **Aucun résultat local du présent commit n'est établi**. Le CI exact de ce commit doit passer (format, typecheck, tests unitaires, PostgreSQL et E2E).

Intégrer après revue de la PR 30 sur une branche de réconciliation ; aucune fusion ni déploiement autorisé. Aucune activation Shopify, aucune dépense, aucune branche Grok écrasée.

## Validation après restauration de l'exécuteur, 26 décembre 2026

La branche `codex/benex-donnees-absentes` publiée a été reclonée à `d7f1c46b9cec674ca95e0fe8ccf4b830273aace1`. Les cinq fichiers nécessitant un formatage ont été formatés ; la première suite globale a révélé une attente d'interface coach qui décrivait une charge partielle sans le préciser (« 240 »). L'attente exacte a été corrigée en « 240 (partielle) » / « 240 (partial) », les autres assertions sont conservées.

```
vitest run (8 fichiers ciblés)
Test Files  8 passed (8)
     Tests  103 passed (103)
  Duration  2.98s

npm test
Test Files  136 passed (136)
     Tests  2009 passed (2009)
  Duration  22.11s

npm run typecheck   : exit 0
npm run lint        : exit 0
prettier --check sur les fichiers M1 : All matched files use Prettier code style!
```

Le dernier changement de test est compris dans la suite globale 2009/2009. Tests PostgreSQL et parcours navigateur complets : non exécutés localement, CI de la PR requise. La validation locale du rendu FR/EN est incluse dans les tests unitaires de pages. Les résultats historiques du brouillon 3c615cd ne sont pas utilisés comme preuve de cette livraison.
