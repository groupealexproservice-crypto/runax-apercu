# Décisions de coordination

- La PR nº 45 reste en brouillon et ne doit jamais être fusionnée. Aucune modification du candidat, des branches protégées, des paiements ou des automatisations dans COORD-01.
- Conserver le [registre qualité existant](quality-register.md). Dater et rattacher les nouvelles observations à un SHA dans [le fil nº 46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46).
- Séparer la valeur RPE saisie, la charge calculée et la valeur historique persistée. Un zéro dans un champ ne détermine pas la validité des autres.
- Les sondes numériques ne valident ni la calibration sportive ni les parcours utilisateur. Les changements de comportement restent à instruire par les responsables de chaque lot.

## Décisions enregistrées au 27 décembre 2026

- Le candidat exact 937bbe30 a validé ses quatre contrôles et reste intact. Voir [décision finale Phase II](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5e215f1a463d09c3c1c2c390c0f140a59731cdad/docs/operations/decision-finale-phase2.md). GO technique pour préparation ; NO-GO production.
- Aucun résultat isolé n'est une preuve de raccord global ; les tests des quatre contrôles devront être rejoués sur le futur candidat autorisé. Proscrire fusion des PR diagnostiques, modifications protégées, activation commerciale et dépenses.
- P0-A/P0-B corrigés et testés sur branches autonomes. La reprise après restauration exige une autorité durable de consentement indépendante et testée en conditions réelles ; prototype mémoire non équivalent. Voir [preuve de référence](https://github.com/groupealexproservice-crypto/runax-apercu/blob/d6cd8d613ebbd75004b897a63f7eb29113d2af40/docs/operations/sec-p0b-durable-proof-reference.md).
- Options confidentialité A (séparation stricte assistant/récupération) et B (accord distinct, dérivé minimal) testées mais **non arbitrées**, revue juridique nécessaire. [Diligence](https://github.com/groupealexproservice-crypto/runax-apercu/blob/6bc032aaae3debb3c1af2b6de8428e68c9df88ad/docs/strategy/privacy-readiness-2027.md). Pas d'inférence physiologique inventée.
- [Destination opérationnelle](https://github.com/groupealexproservice-crypto/runax-apercu/blob/035141529ed61c837a39012486a8e8edd3f6a1df/docs/operations/destination-preproduction-2027.md) officielle Next/PostgreSQL non démontrée ; aucune intervention sur les hébergements existants.
- Le Blueprint 2027 définit objectifs-cible et hypothèses de tarification, non fonctionnalité commercialement disponible ou valorisation acquise. Les chiffres de maturité 22/36 techniques (61,1 %) et 22/48 globaux (45,8 %) concernent uniquement cette grille auditable au SHA gelé, et non un pourcentage arbitraire de construction totale.
