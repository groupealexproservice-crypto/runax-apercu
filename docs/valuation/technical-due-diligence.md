# Due diligence technique

Sources initiales : README.md, docs/architecture-benex.md, PR #18, #19, #22. Vérifier les branches et conflits avant intervention. Reproduire npm ci, lint, typecheck, format:check, test, verif, build, e2e et test:postgres dans un environnement autorisé et isolé. Enregistrer commit, environnement, résultat et logs expurgés. Auditer permissions, sauvegardes, restauration, dépendances, confidentialité et coûts. Aucun test exécuté dans ce cycle documentaire. Paiements, montres et publication mobile restent bloqués selon documentation.

## Collecte reproductible

Après `npm ci`, exécuter `node scripts/collecter-preuves-valorisation.mjs` dans un environnement isolé. Le rapport local `.benex-evidence/rapport.json` contient le commit, la date, la version Node et les résultats des six commandes. Ne pas publier les rapports confidentiels. Les contrôles ne prouvent pas la valeur marchande ni la validation individuelle de chaque actif. Les parcours navigateur et PostgreSQL restent contrôlés séparément par la CI.
