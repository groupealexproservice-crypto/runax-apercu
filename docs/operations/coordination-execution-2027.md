# BENEX ATHLETIC — Direction de construction et intégration 2027

Mandat d'Alexandre Ben Amor, Founder & CEO — 27 décembre 2026.
Responsable de coordination scientifique et produit : ChatGPT. Propositions d'attribution à confirmer par chaque responsable dans [le registre #46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). Ce document complète, sans remplacer, le Blueprint et les décisions techniques existantes.

## 1. Point de départ vérifié

- [Blueprint stratégique](https://github.com/groupealexproservice-crypto/runax-apercu/blob/0a64dfa3c8e3b64d3387b4b8a24a68e70b9a03bb/docs/strategy/BENEX-ATHLETIC-MASTER-BLUEPRINT-2027.md) : 12 domaines cibles, huit moteurs, un compte et un socle.
- Candidat Phase II figé à `937bbe30a32aa706906d29ee9a587b0e81dba5be`, [PR45 diagnostique](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45). Ne pas modifier ce candidat ni fusionner cette PR.
- [Plan de raccord 02](https://github.com/groupealexproservice-crypto/runax-apercu/blob/9ea112991039ccf720c5eafa8321f1d1b6bb14a9/docs/operations/raccord-2027-02.md) : validations autonomes et collisions recensées, pas de preuve d'assemblage. À actualiser notamment avec PR70–72 et les lots plus récents.
- Claude : [b46e9460](https://github.com/groupealexproservice-crypto/runax-apercu/commit/b46e9460c68dace897346f571094bbdd71fd3a7b), branche divergente (+1/-107 au relevé), garde coach santé concurrente de [PR51](https://github.com/groupealexproservice-crypto/runax-apercu/pull/51), réexposition historique lors du réaccord contraire au contrat technique actuellement testé par Codex. Voir [transmission](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8122364519). Conserver les preuves, pas de reprise brute ni d'affaiblissement de la garde ; arbitrage produit/juridique distinct.
- [PR72](https://github.com/groupealexproservice-crypto/runax-apercu/pull/72), `6c5a5a533e3acd5a68f89f4c5fbfad4925459e4d`, 4/4 CI annoncées dans [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8122303122) : amélioration autonome du bilan du journal, parent PR71 ; ne pas confondre avec une intégration globale.
- [Preuve P0-B après redémarrage](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8120638334) : fixture sur une seule machine, non équivalente à une autorité durable indépendante réelle.

Les preuves CI autonomes s'appliquent à leurs SHA respectifs. Un prototype pur, une recette locale et une fonctionnalité disponible en exploitation ne sont pas interchangeables. Production NO-GO tant que SEC-P0-A/P0-B et les autres portes applicables ne sont pas satisfaites, sans contournement.

## 2. Répartition des travaux immédiats

| Priorité / mission proposée | Responsable | Résultat attendu |
| --- | --- | --- |
| P0 — COORD-CLAUDE-02 | Claude + Dot, revue ChatGPT | Accusé réception, contrôle des refs, abandon du chevauchement actif sans supprimer la branche historique, choix de base exact documenté. |
| P0 — RELEASE-RACCORD-2027-03 | Dot, exécution Codex | Feuille de parenté et raccord réels en environnement isolé si les autorisations effectives le permettent, avec preuve de régression combinée. Aucun changement du candidat gelé ni intégration officielle. |
| P0 — SEC-P0B-AUTHORITY | Dot/Codex, contre-revue ChatGPT | Plan et démonstration des invariants d'autorité indépendante, persistance, restauration, fencing, refus en cas de preuve manquante ; blocage maintenu tant que preuve opérationnelle absente. |
| P1 — CLAUDE-ACADEMY-02 | Claude, revue Dot et ChatGPT | Un parcours Academy utilisable de bout en bout sur code existant, testé sur comptes fictifs et deux stockages ; pas de nouveau prototype dupliqué. |
| P1 — DESIGN-E06 / SCI-QUALITY | ChatGPT | Contrats d'expérience et de science, états honnêtes, contre-revue des nouvelles contributions ; prendre des lots indépendants et testables. |
| P2 — CLAUDE-NEXT | Claude après livraison et réservation | Examiner Events puis Camps ; réutiliser prototypes et préparer une tranche réellement exercée, seulement après validation des dépendances et finalités. |

### Claude — premier chantier produit

1. Relire le registre et la cartographie de référence. Confirmer un nouveau périmètre de travail depuis la base commune choisie, sans réutiliser automatiquement la branche ancienne.
2. Academy : `lib/domain/academie.ts` contient six modules existants, leurs langues et règles de progression ; `/espaces/academy` existe. La progression déclarée n'est pas une certification de compétence. Le prototype de quiz [7a391c80](https://github.com/groupealexproservice-crypto/runax-apercu/commit/7a391c80c034f03aa4f577e056ade7555d2c3e90) est déjà disponible comme référence locale, pas un module publié. Ne pas recréer le moteur.
3. Vérifier le parcours réel : nouveau compte, profil absent, prérequis, module lu volontairement, rechargement, répétition idempotente, changement FR/EN, changement de profil, compte B distinct. Identifier un manque démontré dans l'expérience, notamment reprise claire du parcours et explication de l'état. Corriger le manque sur les seuls composants Academy nécessaires. Aucun nouveau conseil de santé, règle de charge, vidéo fictive, certification, paiement ou nouvelle collecte.
4. Réserver les chemins exacts et le SHA dans #46 avant toute écriture. Préférer des fichiers propres à Academy. Les fichiers partagés (dont `components/ecosysteme/pages.tsx`, textes et actions globales) ne sont modifiables qu'après accord de Dot sur les intersections, notamment PR71/72. Ne pas modifier sécurité, migrations ou moteurs de façon concurrente. Si le parcours est déjà complet, publier la preuve et proposer le lot Events suivant au lieu d'inventer une fonctionnalité.
5. Livrable : code, tests et PR diagnostique isolée ; exemples fictifs, écrans FR/EN à 320/390/768/1280 px, clavier, focus, aucun débordement. Cas négatifs + positifs, JSON et PostgreSQL, navigateur, lint, typecheck, build, quatre CI exactes si gratuites et disponibles. Distinguer ce qui est testé réellement de ce qui est simulé ou bloqué. Pas de publication publique.
6. Réutiliser ensuite les lots existants Events [1d32a127](https://github.com/groupealexproservice-crypto/runax-apercu/commit/1d32a127e469c001b2a24a94b275a6637f760282) et Camps [881a8cff](https://github.com/groupealexproservice-crypto/runax-apercu/commit/881a8cff40419cd4aa67dc385742e439befb795a). Ne pas annoncer d'événement confirmé, de réservation réelle, de disponibilité ni de prix sans donnée autorisée.

### Dot — convergence technique

- Actualiser le graphe des SHA, parents, chaînes et intersections depuis raccord-2027-02 ; inclure notamment PR70/71/72, et identifier les références à conserver seulement en tests.
- Comparer Claude b46e9460 avec SEC-P0-A et P1-C/P1-D ; conserver les garanties côté serveur, périodes de consentement et interdiction de réanimation non arbitrée. Préserver la PR de Claude comme preuve indépendante, sans la fusionner en l'état.
- Prioriser un **assemblage de recette isolé** sur copie jetable/worktree ou branche dédiée autorisée, distinct du candidat de référence : sécurité d'abord, puis science/import, expérience, puis tranches métier prêtes. Appliquer seulement des deltas identifiés par SHA, jamais les PR diagnostiques comme fusions directes ; pas d'écrasement de branches, pas de force push. Si une restriction effective empêche cet assemblage, documenter le blocage et poursuivre la recette locale autorisée.
- Pour chaque incrément : diff net, arbre final, suites unitaires/integration/PG, parcours navigateur FR/EN desktop et mobile, restauration, tests négatifs intercomptes. Mesurer le passage combiné et faire une revue humaine/agent indépendante au SHA final. Une CI rouge bloque le lot ; aucune suppression d'assertion pour obtenir du vert.
- SEC-P0-B : maintenir la quarantaine. Une fixture HMAC ou un journal sur le même stockage ne démontre ni complétude ni non-réversibilité en environnement réel. Preuves de restauration, absence/rollback de l'autorité, fenêtre et ordre, crash, réaccord, fencing et redémarrage sur environnement autorisé nécessaires. Aucun provisioning ni frais.
- Définir un seul candidat futur de recette, une seule liste de portes de livraison et une seule décision de passage sur preuves. La production et la fusion officielle ne deviennent autorisées qu'après satisfaction des conditions du fondateur et vérification de la destination, des droits, du retour arrière et de toutes les CI.

## 3. Définition de « terminé »

Un lot n'est pas terminé parce qu'il compile ou qu'un écran est dessiné. Il doit satisfaire les critères applicables :
- Fonction réelle : trajet utilisateur complet, état vide/partiel/erreur, résultat observable et persistance si nécessaire.
- Données : propriété, provenance, unité, isolation, consentement et révoquabilité ; aucune donnée artificielle présentée comme réelle.
- Science : formule documentée, domaine de validité, tests de référence, abstention et incertitude. Aucun diagnostic.
- UX : navigation cohérente, FR/EN, clavier, focus, contrastes et responsive ; aucune promesse de service indisponible.
- Qualité : tests ciblés avant/après, suite combinée sur même SHA, CI et résultats exacts avec exclusions explicites.
- Exploitation : destination, migrations, sauvegarde/restauration, supervision, rollback, aucun secret ou activation non autorisée.
- Transmission : branche, SHA initial/final, chemins, commandes, résultat et limite, responsable du prochain contrôle.

Statuts : À TRAITER → ATTRIBUÉ (acceptation attestée) → EN COURS → À VÉRIFIER → VALIDÉ pour un périmètre nommé → PRÊT POUR INTÉGRATION. BLOQUÉ indique la dépendance et le critère de sortie. Une validation locale ou autonome ne vaut pas validation globale.

## 4. Mesure de progression et coordination

Le registre #46 reste la source d'attribution en temps réel. Chaque cycle commence par les changements distants et les réservations, se termine par un résultat et le prochain lot. Dot tient le tableau de livraison : 12 domaines et huit moteurs, preuves de niveau distinct (code, test local, CI, recette combinée, exploitation). ChatGPT contre-vérifie les modèles, l'expérience et les preuves. Claude propose et construit par parcours utilisateur. Codex réalise les tests et corrections attribués.

Pourcentage par domaine : critères d'acceptation applicables définis et figés, nombre effectivement démontré / nombre applicable. Publier le dénominateur et les critères bloqués, inconnus ou non applicables. Ne pas moyenner arbitrairement des domaines ni additionner des tests de SHA distincts. Les pilotes, la traction, les revenus et la valorisation commerciale sont des preuves distinctes de la maturité logicielle.

Restrictions maintenues : zéro dépense supplémentaire ; aucune activation de paiements, API tierce réelle ou commerce ; aucune modification des automatismes, aucune donnée sensible, aucun contournement sécurité, aucune destruction de contributions. Toutes les PR diagnostiques restent préservées. NO-GO production jusqu'aux portes validées. Aucun agent ne prétend avoir reçu, exécuté ou validé une mission sans preuve.
