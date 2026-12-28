# Journal des changements

## 28 décembre 2026 — RUNAX : identité, cinq espaces, objectifs, stages

Rien n'est en ligne ni fusionné dans `main` : tout est sur la branche du candidat rapproché.

- Le nom public est RUNAX, avec son logo officiel, dans les pages, les courriels, les icônes et les textes juridiques, en
  français et en anglais. La politique et chaque accord sont redemandés sous ce nom.
- Cinq espaces pour les membres : Aujourd'hui, Plan, Activités, Analyse, Communauté. Thème clair au départ, sombre gardé.
- Plusieurs objectifs par personne : courses et buts, priorités, compte à rebours, résultat relié au journal.
- Stages : l'équipe les écrit et les publie ; une personne signale son intérêt, sans engagement ni paiement.
- Scénarios scientifiques SCI-03 devenus des tests, sur les deux stockages. Sept écarts trouvés et corrigés dans les moteurs.
- Une copie de sauvegarde restaurée reste fermée quand on la recopie ou quand on la met à niveau.
- `www.runax.ca` mène à `runax.ca` en une redirection. Une commande vérifie, point par point, ce que sert une adresse.
- Contrôle d'accessibilité des parcours quatre fois plus rapide, avec les mêmes règles.

## 26 décembre 2026 — intelligence et second facteur

- Secret du second facteur chiffré lorsque `RUNAX_CLE_SECOND_FACTEUR` est réglée ; clé obligatoire en production.
- Délai maximal de 10 s sur les appels Stripe. Le paiement reste coupé.
- Page `/mon-espace/intelligence` : score, récupération, estimation, signaux, adaptation, athlète numérique, hub.
- Coach déterministe branché au journal autorisé, avec mémoire exportable et suppressible.
- Inventaire, backlog et limites mis à jour. `main` n’est pas modifiée.
- Registre des actifs dans `docs/valuation/` et tableau de bord interne `/administration/valorisation`.
