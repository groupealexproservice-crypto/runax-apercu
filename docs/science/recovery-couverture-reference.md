# Recovery Index : couverture des références

Cette correction ne modifie ni la formule de score, ni ses coefficients, ni ses seuils de fatigue et de
sommeil, ni les règles de consentement ou de sélection calendaire. Elle porte pourtant la version 6 : pour un
même historique, la confiance et la référence affichées peuvent changer, et deux lectures différentes ne
partagent pas un numéro.

La référence personnelle existe seulement si au moins une observation historique valide a contribué
à la moyenne de fatigue ou à la moyenne de durée du sommeil. Une note seule, une mesure invalide ou
une qualité du sommeil historique seule (non utilisée dans ces moyennes) ne suffit pas.

La confiance du score est une **catégorie de couverture technique**, pas une probabilité ou une
validation clinique. Elle conserve les seuils produit de 2 et 5 observations, appliqués au minimum
des nombres de mesures de fatigue et de durée valides (les deux séries n'ont pas à être appariées
par date, chacune calcule sa moyenne propre). Elle reste insuffisante si une référence n'a pas
deux mesures, moyenne si chacune en a au moins deux et élevée si chacune en a au moins cinq
et que les deux charges sont connues ; la réduction élevée vers moyenne en absence de charge est
inchangée. Cette convention ne prétend pas définir une taille d'échantillon physiologiquement valide.

Vérification sur données fictives :

- Aujourd'hui : fatigue 3, sommeil 450 min, qualité 3, charge stable de 100/100. Score 68
  (50 + 8 + 10). Cinq notes antérieures gardées sans aucune mesure ne modifient rien : référence
  aucune et confiance insuffisante, comme sans historique.
- Cinq fatigues historiques valides de 2 sans durée de sommeil : référence personnelle partielle,
  score 45 (50 − 15 + 10), confiance insuffisante.
- Deux observations valides par série donnent une confiance moyenne, cinq par série donnent une
  confiance élevée avec charges complètes. Les bilans vides ou invalides n'augmentent jamais la
  catégorie. Un zéro n'est pas une mesure valide pour la fatigue ou le sommeil de cet indice.
- Les tests partagés sauvegardent effectivement les notes et mesures via les services de données
  puis lisent le résultat du moteur. Ils ne simulent aucune mesure physiologique réelle.

Aucun de ces résultats ne constitue une validation scientifique ou clinique.
