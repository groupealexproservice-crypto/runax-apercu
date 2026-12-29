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
- Palette minérale, graphite et cobalt dans les deux thèmes, contrastes mesurés. Pages d'erreur dans la langue du membre, signal
  quand une page tarde.
- Score, estimation de course, adaptation, athlète numérique et hub disent leur source, leur période, leur méthode et leur limite,
  ou la raison de leur absence.
- Académie : un quiz par module, corrigé et expliqué, que la personne reprend, refait ou efface. Elle seule voit ses essais.
- Organisations : les règles, les tables et le service existent et sont testés, l'espace reste fermé et une page le dit. Après une reprise, chaque organisation se ferme et chaque appartenance attend une nouvelle invitation.
- Zones d'allure : un test de 30 minutes, ou trois essais du même jour, donnent une limite avec sa marge d'erreur publiée. Des essais qui se contredisent ne donnent rien, et la page dit quand s'abstenir.
- Calendrier : il réunit les objectifs, les séances des plans que la personne y place et les événements. Une séance dure la veille d'une course A, ou deux courses le même jour, sont signalées avec la règle ; rien n'est changé à sa place.
- Compte neuf : chacun des cinq espaces dit ce qui manque, ce qui viendra et quoi faire, sans répéter qu'il n'y a rien.
- Page introuvable : elle se lit même sans JavaScript, dans la langue de l'adresse. Les quatre périodes d'Analyse tiennent sur une ligne de téléphone.
- Passeport de carrière : saisons, marques et courses terminées, recalculées du journal et des objectifs. Le document à emporter exclut les données Strava et dit combien de sorties manquent. Rien n'y est certifié.
- Petit téléphone : la première action d'un compte neuf se voit sans défiler, et le menu du bas tient à 320 px.
- Étiquettes nutritionnelles : la liste s'enregistre dans un fichier de l'appareil et se reprend plus tard. Le site n'en garde rien.
- Notifications : la sortie de club d'une personne en blocage ne s'y lit plus, comme sur la page du club.
- Import : deux pistes séparées ne sont plus reliées par une distance ou un dénivelé inventés. Un tour par kilomètre reste une seule course.
- Risk Monitor : une mesure impossible, négative ou hors échelle, ne donne plus de signal.
- Avis d'incident : la liste de l'équipe dit combien de messages ne sont pas arrivés. Après une reprise, les avis arrêtés en cours d'envoi sont comptés, à refaire.
- Reprise après une sauvegarde : les demandes de stage sont suspendues, jamais effacées. L'équipe ne les lit plus ; chacun confirme la sienne ou la retire. Stages et partenariats restent fermés jusqu'à ce que l'équipe les rouvre.
- Import : un fichier TCX dont l'heure n'a pas de fuseau est refusé avec la raison, comme un GPX. Un fichier FIT abîmé en cours de route est refusé au lieu d'être gardé à moitié.
- Performance et Intelligence : tous les chiffres d'une page viennent d'une seule lecture du journal. Une sortie changée pendant l'affichage ne donne plus deux valeurs différentes.
- Zones d'entraînement : trois zones d'allure tirées des deux seuils d'un test en laboratoire. Sans mesure, la page dit laquelle manque.
- La charge des sept derniers jours nomme les sources et les sports qu'elle a retenus, dans le journal comme sur la page Intelligence.
- Journal numéroté des révocations, avec un témoin chiffré hors de la base (migration 0036). Un premier journal ne s'ouvre que sur autorisation, la clé se change sans rien réécrire, et la reprise dit ce qui est prouvé. Construit et testé, pas activé.
- Un message reçu avant l'autorisation en cours d'un service n'entre plus au journal quand on reconnecte ce service.
- `www.runax.ca` mène à `runax.ca` en une redirection. Une commande vérifie, point par point, ce que sert une adresse, y compris les
  anciennes adresses de la boutique.
- Mise en ligne et retour arrière répétés en local, chronométrés, avec une fiche de retour par élément. En production, le serveur
  s'arrête si `RUNAX_STOCKAGE` ne vaut pas `postgres`.
- Contrôle d'accessibilité des parcours quatre fois plus rapide, avec les mêmes règles.

## 26 décembre 2026 — intelligence et second facteur

- Secret du second facteur chiffré lorsque `RUNAX_CLE_SECOND_FACTEUR` est réglée ; clé obligatoire en production.
- Délai maximal de 10 s sur les appels Stripe. Le paiement reste coupé.
- Page `/mon-espace/intelligence` : score, récupération, estimation, signaux, adaptation, athlète numérique, hub.
- Coach déterministe branché au journal autorisé, avec mémoire exportable et suppressible.
- Inventaire, backlog et limites mis à jour. `main` n’est pas modifiée.
- Registre des actifs dans `docs/valuation/` et tableau de bord interne `/administration/valorisation`.
