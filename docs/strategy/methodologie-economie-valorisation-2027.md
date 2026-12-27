# BENEX ATHLETIC — méthodologie économique et valorisation 2027
## Annexe de décision : passer d'un actif logiciel à une entreprise vérifiable

**Statut : proposition paramétrique, non commerciale, non contractuelle, non financièrement engagée.** La référence de produit est le [Master Blueprint 2027, section 8](https://github.com/groupealexproservice-crypto/runax-apercu/blob/0a64dfa3c8e3b64d3387b4b8a24a68e70b9a03bb/docs/strategy/BENEX-ATHLETIC-MASTER-BLUEPRINT-2027.md). La présente annexe ne le remplace pas. Référence technique figée : `937bbe30a32aa706906d29ee9a587b0e81dba5be` ; coordination [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112099454).

**Aucun nombre de clients, d'utilisateurs payants, de chiffre d'affaires, de coût interne, de marge, de financement ou de valeur actuelle de BENEX n'est fourni ni estimé ici.** Toutes les valeurs numériques des scénarios sont des paramètres de calcul synthétiques, et non des offres réelles, données du marché, prévisions ou budgets approuvés. Les montants sont des CAD hors taxes et les unités de temps sont indiquées. NO-GO production en vigueur jusqu'à validation de SEC-P0-A/B ; aucune activation paiement, acquisition, contact, dépense ni mise en production ne découle du document.

## 1. Modèle commercial cible : propositions à éprouver

| Offre (hypothèse déjà publiée dans le Blueprint) | CAD/mois | Segment et raison de payer à tester | Garde de validation |
| --- | ---: | --- | --- |
| Free | 0 | Découverte B2C, journal et fonctions centrales à définir | Coût par actif, activation et rétention sans promesse illimitée |
| Plus | 14,99 | Utilisateur régulier, valeur additionnelle démontrable | Différence claire par rapport au gratuit, volonté de payer |
| Performance | 29,99 | Athlète recherchant analyses et suivi avancés | Indicateurs compréhensibles, validité scientifique et utilité vérifiées |
| Human Coaching | 35 | B2C, accompagnement humain à périmètre explicite | Temps chargé par athlète, capacité, coût total, contrat et qualité du service |
| Coach Pro | 49–149 | Coach indépendant B2B, gestion d'athlètes | Temps administratif économisé, droits multi-comptes, limites de sièges |
| Club | 199–499 | Clubs et équipes B2B | Gestion de groupes, adoption coach/athlète, sécurité et preuve au niveau organisation |
| Enterprise | Sur devis | Fédérations, universités, organisations | Besoin réel, périmètre, SLA, intégration, sécurité et cycle de vente à chiffrer |

**Ne pas confondre hypothèse de prix et proposition de valeur livrée.** Les fonctionnalités finales et droits de chaque offre ne sont pas arrêtés ; une offre Human Coaching peut être un abonnement distinct ou un supplément, mais jamais deux recettes supposées pour la même personne sans contrat explicite. Pour les scénarios ci-après, les quatre niveaux B2C sont **exclusifs** ; les sièges B2B additionnels sont uniques et ne recoupent pas ces actifs B2C. Un athlète servi par une organisation est un utilisateur, pas nécessairement un payeur. Les coûts du coach humain fourni à un abonné sont distincts de ceux d'un compte Coach Pro utilisant le logiciel.

Autres sources de revenus à valider séparément :

| Flux cible | Modèle vérifiable | Ne pas compter comme MRR SaaS |
| --- | --- | --- |
| Formation / Academy | places effectivement vendues × prix net reconnu ; coût contenu, droits, prestation | vente ponctuelle, promesse de catalogue |
| Stages / événements | participants × prix net ; coût encadrement, lieu, annulation, capacité | réservations non confirmées, flux de partenaires |
| Licence/API professionnelle | forfait récurrent contractualisé, plus usage mesuré si autorisé ; coût calcul, intégration, support | test, pilote gratuit, usage variable non garanti |
| Marketplace / commission | GMV réalisé × taux de commission contractuel, moins avoirs/remboursements applicables | le GMV complet si BENEX n'est pas le principal de la vente |
| Contrats Enterprise | abonnement périodique net et sièges inclus ; frais de mise en place distincts | engagement non signé, configuration, consulting ponctuel |

Reconnaissance comptable et distinction agent/principal selon contrats : à confirmer avec comptable avant comptabilisation. Aucune des hypothèses n'affirme un catalogue, une licence, un fournisseur ou un paiement opérationnel.

## 2. Définitions, revenus et contribution

### Revenus récurrents

Pour un mois et une offre i, noter n_i = abonnements payants actifs, p_i = prix mensuel net reconnu hors taxe après remise/avoir applicable, hors essai gratuit et hors vente ponctuelle :

- MRR = somme(i, n_i × p_i). B2C et B2B séparés ; Enterprise utilise uniquement la part récurrente signée/reconnue. Un abonnement annuel reconnu mensuellement n'est pas 12 mois de MRR.
- ARR = 12 × MRR, rythme annualisé du mois observé ; ce n'est ni chiffre d'affaires annuel garanti, ni trésorerie encaissée, ni valorisation.
- Variation MRR = nouvelles souscriptions + expansion + réactivation − contraction − résiliation. Conserver un pont réconcilié avec les écritures.
- CA de période = revenus récurrents effectivement reconnus + revenus non récurrents reconnus, avec règles et taxes distinctes. Encaissements, créances et reports de revenu suivis dans un tableau de trésorerie différent.

Avant lancement, mesurer des signaux d'intérêt ou des intentions de payer indépendamment de transactions : aucun MRR ne doit être attribué à des abonnements fictifs, liens de paiement désactivés, visiteurs ou simples inscrits.

### Coûts directement attribuables (hors taxes, même période)

- Infrastructure, stockage, transfert, sauvegarde et observabilité : coût par actif et/ou par volume d'usage ; distinguer minimum fixe, paliers et coût marginal.
- Calcul/IA : requêtes × coût unitaire mesuré par type, limite de calcul, volume retenu, licences et accès données réellement autorisés. Pas de réutilisation de données non consenties.
- Support/modération variables : minutes réellement passées × coût chargé, escalades, charge du gratuit. B2B : coût des sièges réellement actifs plus support/intégration spécifique par organisation.
- Paiement : taux proportionnel f × base facturée selon conditions + forfait q × transactions, frais litiges/échecs/remboursements et change. Les taux des scénarios ne sont pas des tarifs d'un prestataire ; établir le coût réel à contrat confirmé.
- Livraison coaching : coût chargé de la capacité humaine et de la supervision, avec mesure du temps réel (voir section 3).
- Formation/stage/licence : coûts spécifiques par unité réellement livrée. Commission : coût de traitement, support et réconciliation, distinct du coût/produit brut du partenaire.

Formule simplifiée pour le récurrent :

Cvar = Cinfra + Ccalcul + Clicences + Csupport + Cpaiement + Ccoach + Corg + autres coûts directement attribuables.

Contribution brute de gestion G = MRR − Cvar ; taux de contribution = G/MRR si MRR > 0. Inclure le coût des utilisateurs gratuits dans la contribution de la cohorte B2C pour éviter de majorer artificiellement sa rentabilité. La classification de marge brute comptable peut différer : rapprocher les charges avec les écritures et conserver la convention.

Résultat d'exploitation simplifié = G + contribution non récurrente − frais fixes − acquisition/vente incrémentale. Ne pas appeler ce résultat EBITDA, bénéfice net, flux de trésorerie ou rentabilité fiscale. Les frais fixes incluent ingénierie/administration, assurances, conformité, minimum d'infrastructure et salaires fixes non déjà imputés aux coûts directs. Documenter l'allocation pour éviter la double imputation de temps et de charges.

## 3. Coaching humain : vérifier avant de vendre à 35 CAD/mois

Définir par athlète et par mois :

- t = minutes de contact direct + préparation des séances et analyses + messages, suivi, administration spécifique au compte + supervision imputable.
- h = coût horaire **chargé** (rémunération, charges applicables, congés/temps non facturable et frais dédiés suivant convention ; aucun montant réel supposé ici).
- coût coach/athlète = h × t/60.
- contribution Human Coaching = P − (fP + q) − coût opérationnel variable par actif v − h × t/60 − autres coûts attribuables.
- temps maximum de rentabilité unitaire t0 = 60 × [P − fP − q − v − autres]/h, si numérateur positif.
- pour une cible de contribution m en part de P, t_m = 60 × [P(1−m) − fP − q − v − autres]/h.

Si une cible m impose moins de temps que nécessaire pour délivrer correctement le coaching, **l'offre n'est pas viable au périmètre promis** à ce coût. Réexaminer service, segmentation, plafonds explicites, prix et valeur perçue ; ne pas dégrader discrètement le suivi, ne pas remplacer le coach humain par une IA présentée comme humaine.

Capacité : minutes spécifiques aux clients disponibles par coach et par mois U après tâches structurelles, aléas et périodes d'absence. Nombre de coachs en équivalents temps = N_h × t/U ; pour un planning réel arrondir par capacité contractuelle et garde, prévoir pics et indisponibilités. Ne pas compter une disponibilité fractionnaire comme un coach réellement recruté. Les scénarios prennent U = 7 200 minutes/mois (120 h) à titre purement calculatoire ; pas une norme de travail.

## 4. Acquisition, fidélité, LTV et seuil de rentabilité

### Cohortes, pas de vanity metrics

- CAC B2C (par canal/cohorte) = dépenses incrémentales d'acquisition + effort marketing/vente chargé attribuable + coûts d'acquisition spécifiques / nouveaux clients payants réellement acquis. Mesurer activation distinctement de conversion. CAC B2B = coût chargé du cycle de vente/marketing imputé, par nouvelle organisation signée, et non par siège.
- Churn logos mensuel = clients payants perdus parmi les clients payants au début / clients du début. Rétention de cohorte à t = proportion de la cohorte de départ encore payante à t. Réactivation traitée séparément. Même logique pour organisations.
- Churn MRR brut = (MRR perdu + contraction)/MRR de départ. NRR = (MRR initial − perte − contraction + expansion)/MRR initial des mêmes clients ; nouveaux clients exclus. Distinguer métriques compte, organisation, revenu et cohortes.
- Coût mensuel de remplacement stationnaire = N × churn × CAC (B2C/B2B distincts). Ce n'est pas un budget de croissance ou une prédiction ; en dynamique N_t = N_{t−1}(1−churn_t)+nouveaux_t, avec changement de plan et activation modélisés sans double comptage.
- Contribution mensuelle unitaire g par cohorte = recettes récurrentes nettes moins coûts directement imputables, y compris gratuit/free-to-paid et coaching le cas échéant. LTV contribution = somme sur t de survie de cohorte S_t × g_t/(1+d)^t, horizon observable ou argumenté, d taux mensuel de prudence documenté. Ne pas extrapoler indéfiniment une cohorte jeune. Payback cohortes = premier mois où contribution cumulée couvre CAC.

Approximation exploratoire uniquement si churn c > 0, contribution g > 0 et paramètres stationnaires : LTV ~ g/c ; payback statique ~ CAC/g ; ratio LTV/CAC. Ces métriques ignorent variations de rétention, temps d'acquisition, expansion et coûts fixes. Si échantillon trop faible, churn nul/non observable, g négatif ou dénominateur nul : montrer « non mesurable » plutôt qu'une LTV infinie. Pour un acheteur, privilégier l'historique de cohortes réconcilié et sensibilité à l'incertitude, pas un ratio optimiste.

Sur un mix donné et des coûts variables au prorata, multiplier les effectifs par un facteur k. Si G − coût de remplacement stationnaire R > 0, alors k* = frais fixes/(G−R), point mort simplifié. Sinon aucun point mort linéaire n'existe. Les effectifs sont à arrondir par plan/organisation ; paliers d'infrastructure, charges fixes, capacité de coach et CAC qui augmentent avec le volume invalident l'extrapolation linéaire. Pour une décision réelle, simuler mois par mois au lieu d'appliquer mécaniquement ce facteur.

## 5. Trois scénarios fictifs reproductibles

Les valeurs ci-dessous sont volontairement inventées comme **fixture mathématique** ; elles ne correspondent à aucun niveau atteint, nombre de prospects, facture, coût ou objectif approuvé de BENEX. Tous les abonnements sont mensuels, une transaction par payeur; aucun revenu non récurrent, aucun défaut de paiement ni taxe; f = 2,5 % et q = 0,30 CAD par transaction, hypothèses arbitraires (pas tarifs réels). Coach Pro retient 79, Club 299 à l'intérieur des fourchettes du Blueprint ; Enterprise 1 000 CAD dans cet exercice seulement (pas prix proposé ni réel). Pro/Club/Enterprise produisent respectivement 10/40/150 actifs additionnels uniques chacun ; support spécifique b2b arbitraire 10/40/150 CAD par organisation et par mois, distinct du coût par actif.

### Entrées

| Hypothèse synthétique mensuelle | A — petit pilote | B — mix discipliné | C — stress de capacité |
| --- | ---: | ---: | ---: |
| Free actifs B2C | 500 | 2 000 | 10 000 |
| Plus | 50 | 250 | 1 000 |
| Performance | 25 | 125 | 500 |
| Human Coaching | 10 | 50 | 200 |
| Coach Pro | 3 | 10 | 40 |
| Club | 1 | 5 | 20 |
| Enterprise | 0 | 1 | 3 |
| Coût par actif (infra / calcul / support / licence) | 0,35 / 0,25 / 0,25 / 0,10 | 0,45 / 0,30 / 0,30 / 0,15 | 0,60 / 0,40 / 0,45 / 0,20 |
| Minutes coach (contact / préparation / suivi+admin) | 15 / 10 / 5 | 20 / 15 / 10 | 30 / 25 / 15 |
| Taux horaire chargé fictif h | 30 | 35 | 45 |
| Frais fixes simplifiés hors acquisition | 2 500 | 5 000 | 40 000 |
| Churn logos B2C / B2B | 6 % / 3 % | 5 % / 2 % | 7 % / 3 % |
| CAC B2C / B2B | 35 / 250 | 45 / 450 | 60 / 800 |

### Sorties calculées (CAD, sauf ratios et effectifs)

| Calcul | A | B | C |
| --- | ---: | ---: | ---: |
| Payeurs B2C / B2B (organisations) | 85 / 4 | 425 / 16 | 1 700 / 63 |
| Actifs B2C + sièges B2B uniques | 655 | 2 875 | 13 350 |
| MRR B2C | 1 849,25 | 9 246,25 | 36 985,00 |
| MRR B2B | 536,00 | 3 285,00 | 12 140,00 |
| MRR total synthétique | 2 385,25 | 12 531,25 | 49 125,00 |
| ARR à rythme du mois | 28 623,00 | 150 375,00 | 589 500,00 |
| Coûts directs par actifs (c × MAU) | 622,25 | 3 450,00 | 22 027,50 |
| Frais paiement | 86,33 | 445,58 | 1 757,03 |
| Coachs humains | 150,00 | 1 312,50 | 10 500,00 |
| Support org. additionnel | 70,00 | 450,00 | 1 650,00 |
| Cvar total | 928,58 | 5 658,08 | 35 934,53 |
| G contribution | 1 456,67 | 6 873,17 | 13 190,48 |
| G/MRR | 61,1 % | 54,8 % | 26,9 % |
| Coût remplacement stationnaire (R) | 208,50 | 1 100,25 | 8 652,00 |
| G − R − frais fixes | **−1 251,83** | **+772,92** | **−35 461,53** |
| Facteur point mort k* | 2,003× | 0,866× | 8,814× |

Les arrondis sont réalisés seulement pour l'affichage. B illustre une combinaison positive sur hypothèses, pas une entreprise déjà rentable. A finance encore son apprentissage ; C montre que volume et ARR peuvent croître alors que la contribution unitaire s'effondre et que le besoin de financement augmente. On ne peut soutenir le facteur de point mort C sans nouvelles capacités et recalibrage des coûts.

### Contrôle isolé du produit Human Coaching à 35 CAD

| Calcul par athlète | A | B | C |
| --- | ---: | ---: | ---: |
| Temps total mn/mois | 30 | 45 | 70 |
| Coût chargé coach | 15,00 | 26,25 | 52,50 |
| Contribution unitaire après paiement et coût par actif | 17,88 | 6,38 | −20,33 |
| Taux de contribution | 51,1 % | 18,2 % | −58,1 % |
| Temps maximal sans perte directe (mn) | 65,75 | 55,93 | 42,90 |
| Temps maximal pour 50 % contribution (mn) | 30,75 | 25,93 | 19,57 |
| Équivalent capacité coach à U=7 200 mn/mois | 0,04 | 0,31 | 1,94 |

50 % est un seuil illustratif de sensibilité, pas une obligation, un standard sectoriel ou une cible approuvée. C produit une perte directe avant les frais fixes. B peut sembler rentable au total alors que coaching individuel génère seulement environ 6,38 CAD de contribution. Isoler la rentabilité par service avant toute commercialisation et ne pas supposer des économies d'échelle humaines.

### Ratios acquisition / LTV (approximations stationnaires)

L'imputation directe B2C inclut tout le coût des actifs Free, B2B ne supporte que ses sièges uniques et support org. LTV = contribution moyenne mensuelle / logo churn, sans actualisation ; ce sont des fixtures de la formule, **non des LTV constatées**.

| Mesure | A | B | C |
| --- | ---: | ---: | ---: |
| Contribution B2C / payeur/mois | 12,61 | 10,98 | 3,38 |
| Contribution B2B / org./mois | 96,23 | 138,00 | 118,18 |
| LTV B2C approx. | 210,15 | 219,53 | 48,28 |
| LTV B2B approx. | 3 207,50 | 6 900,23 | 3 939,21 |
| LTV/CAC B2C | 6,00× | 4,88× | 0,80× |
| LTV/CAC B2B | 12,83× | 15,33× | 4,92× |
| Payback statique B2C / B2B (mois) | 2,78 / 2,60 | 4,10 / 3,26 | 17,75 / 6,77 |

Sous ces hypothèses C détruit de la contribution sur l'acquisition B2C (LTV approx. < CAC), malgré un ARR affiché plus élevé. Les ratios B2B flatteurs du scénario A sont artificiels sur seulement quatre organisations hypothétiques. Aucun « multiple de valorisation » ne doit être déduit de ces ratios.

### Reproduction (formules et contrôle arithmétique)

Avec p=Plus, v=Performance, h=Human Coaching, pro/club/ent=organisations et fFee/qFee les deux hypothèses de frais (les noms sont ici des quantités, non des prix) :

```text
Nc = p + v + h ; Nb = pro + club + ent
Rc = 14.99*p + 29.99*v + 35*h ; Rb = 79*pro + 299*club + 1000*ent
S = 10*pro + 40*club + 150*ent ; U = Free + Nc + S
MRR = Rc + Rb ; ARR = 12*MRR
c = infra + calcul + support + licence
Fc = 0.025*Rc + 0.30*Nc ; Fb = 0.025*Rb + 0.30*Nb
Coach = h*t*coûtHoraireChargé/60 ; Org = 10*pro + 40*club + 150*ent
Cvar = c*U + Fc + Fb + Coach + Org
G = MRR - Cvar ; R = Nc*churnC*CACc + Nb*churnB*CACb
NetSimplifié = G - R - FraisFixes
k = FraisFixes/(G-R) si G-R > 0, sinon non défini
gC = (Rc - c*(Free+Nc) - Fc - Coach)/Nc
gB = (Rb - c*S - Fb - Org)/Nb
LTVC = gC/churnC ; LTVB = gB/churnB
```

Contrôle indépendant en JavaScript des trois fixtures : Rc+Rb=MRR ; contributions B2C+B2B=G ; Cvar+G=MRR ; ARR/12=MRR ; k×(G−R)≈frais fixes ; résultats vérifiés sans source externe, arrondis à l'affichage. Le modèle n'intègre pas taxe, remises, remboursements, saisonnalité, recrutement par paliers, débiteurs, coûts juridiques ponctuels ou risque de change ; une version privée devra les mesurer séparément.

## 6. De la fonctionnalité à la preuve commerciale : quatre étapes

Les échéances sont relatives à une autorisation ultérieure de pilote, non promises. Les volumes et seuils proposés sont des exemples d'instruments de mesure, **pas de résultats**. Aucun pilote, inscription commerciale, campagne ou contact n'est autorisé par cette annexe.

| Étape | Livrables et mesure vérifiable | Décision de passage |
| --- | --- | --- |
| 0 — préparation avant pilote | Identifier tâches centrales, offres/droits, propositions de valeur B2C/B2B, dictionnaire des événements/KPI et politique de collecte minimale. Inventaire des actifs/licences et preuve des contrôles qualité/sécurité, remediation SEC-P0-A/B, procédure de restauration et rollback, vérifications fournisseur | NO-GO si accès/consentement non prouvés, conditions fournisseur ou finalités non validées, paiement fermé |
| 1 — découverte de marché | Protocole d'entretiens et tests de tâches synthétiques ; distinguer problème observé, fréquence, alternative, intention de payer et objection. Ex. préparer questionnement pour 30 athlètes, 3 coaches et 2 organisations (cible de recrutement, aucun contact réel ici) | Segment prioritaire sur éléments indépendants et qualité des observations, pas unanimité ou nombre d'inscrits |
| 2 — pilote contrôlé, après autorisations | Cohortes identifiées par période/segment, activation concrète (saisie/import autorisé réussi + première lecture utile), D7/D30, WAU/MAU, usage des fonctionnalités centrales, temps coach/support, incidents, disponibilité, feedback tâches mobile/desktop FR/EN. Choisir taille/durée et seuils à l'avance, compter exclusions et intervalles d'incertitude | Continuer si preuve d'usage répété et différenciation, données insuffisantes = inconclusif ; ne pas commercialiser prématurément |
| 3 — preuve de monétisation autorisée | Contrats/ventes réellement signés et reconnus, MRR net réconcilié, renouvellements/cohortes, coût unitaire par plan/organisation, CAC chargé par canal, churn, NRR, coûts d'intégration/support, trésorerie. Cohortes payantes de durée observable et concentration client | Revue sécurité, conformité, finance et produit ; aucune dépense ou activation sans validation dédiée |

Personnes et organisations pilotes doivent être anonymisées/pseudonymisées selon politique approuvée ; ne jamais publier leurs données, notes ou identifiants dans le dépôt public. Consentement, minimisation, retrait, suppression, licences, sécurité, usage de données en recherche et périmètre non diagnostique sont des prérequis distincts, pas certifiés ici. Aucune preuve d'efficacité clinique ne peut être déduite de questionnaires de satisfaction ou de tests logiciels.

### Tableau de bord mensuel minimal

| Catégorie | Mesures et preuves |
| --- | --- |
| Produit & adoption | individus uniques actifs vs inscrits, événement d'activation défini, DAU/WAU/MAU sur fenêtres cohérentes, rétention D7/D30, réussite des tâches et conversion par cohorte/plan |
| Qualité & confiance | erreurs/latence p50-p95 par chemin et environnement de mesure, tickets et délais, consentements/révocations testés, disponibilité et reprises réellement mesurées, couverture des flux de données autorisés ; aucun SLO promis sans mesure |
| Économie B2C | mix Free/payants, conversion, prix net moyen, MRR par plan, churn logos/MRR, contribution par plan et coût du gratuit, support, CAC et payback |
| Économie B2B | nombre d'organisations (logos) vs sièges actifs, MRR/ACV signés, concentration client, cycle de vente, coût d'intégration, expansion, GRR/NRR, rétention et coût support |
| Coaching | nombre d'athlètes actifs suivis par coach, temps réel de contact/préparation/messages/admin, revenu et contribution unitaire, charge/capacité et qualité perçue |
| Finance | CA reconnu, factures, créances, encaissements, coûts fixes/variables et contribution non récurrente, trésorerie, besoin mensuel net et runway sous hypothèses, résultat rapproché plutôt qu'une somme d'ARR |
| Science | version, provenance, couverture, critères d'abstention, jeux synthétiques autorisés, tests de référence, mesures d'erreur et limites lorsqu'une validation indépendante existe ; distinguer méthode informatique, étude empirique et affirmation clinique |

Définir chaque dénominateur et fenêtre, même référentiel source et version du calcul ; pour une cohorte réduite, donner compte brut, durée et incertitude. Les chiffres de l'annexe ne sont pas des KPI du tableau de bord. Une mesure de traction exige instrumentation et données recueillies avec autorisation, et une preuve de revenu exige rapprochement comptable, pas une page d'abonnement.

## 7. Data room : preuves requises pour un actif technologique valorisable

Préparer un index privé avec statut « à obtenir / vérifié / bloqué », propriétaire, date, source, droits d'accès et limites. Ne publier dans le dépôt public que la liste générique, pas les documents suivants ni leur contenu/confidentialité.

| Dossier | Pièces et questions à solder |
| --- | --- |
| Société et capital | constitution et gouvernance, contrats entre fondateurs, cap table pleinement diluée, options/dettes et engagements, propriété de domaine et marques ; avis qualifiés selon juridictions |
| Propriété intellectuelle | chaîne de titularité des contributions code, textes/visuels, contrats de cession/licence et droit d'exploiter, contributions d'agents/tiers et provenance, inventaire dépendances/SBOM, licences SPDX et obligations de redistribution ; dépôt public et absence de preuve de cession ne doivent pas être présentés comme exclusivité propriétaire |
| Actifs techniques | références Git figées, carte architecture/modules, couverture des cas critiques, reproductibilité des builds, inventaire de travaux réellement exécutés, preuves des tests/CI exactes et des limites, qualité des interfaces, dette technique, capacité, observabilité, procédures restauration/rollback |
| Données, intégrations et confidentialité | finalités et consentements, retrait/effacement, sous-traitants/localisation, garanties et licences d'utilisation des flux d'appareils, accès API/répartition propriétaires, procédures sécurité et réponse incident, traces minimales ; portes SEC-P0 fermées jusqu'à preuve |
| Validation scientifique | méthodes documentées, versions et tests synthétiques, protocoles empiriques, consentements/licences requis, évaluation externe lorsqu'elle existe, abstention et limites, qualification des assertions ; aucun diagnostic inventé |
| Preuve de marché | contrats/pilotes signés et renouvelés, preuves réelles de volonté de payer et alternatives, entonnoir commercial et cohortes, retours tâches, risques de concentration, propriété des données d'analyse |
| Finance | états périodiques conciliés, factures/banque, pont MRR/ARR, revenus récurrents vs services, créances, budget et prévisions paramétriques, CAC/cohorte, marge coaching/B2B, trésorerie/runway, contrôles et politique de reconnaissance |
| Risques et exploitation | dépendances externes et coûts futurs, vulnérabilités ouvertes, documentation sécurité/confidentialité et conformité à vérifier, continuité, équipe et capacité, règles de lancement, support et responsabilité |

IP = preuve de droits exploitables sur les actifs, non simple fait que du code existe. Les partenaires, logos, pilotes ou articles non confirmés ne doivent pas être présentés comme obtenus.

## 8. Méthode de valorisation : distinguer trois objets

### A. Coût de remplacement de l'actif logiciel aujourd'hui

Inventorier les composants **effectivement présents et vérifiés** (dépôt, architecture, interfaces, contenus, tests, données dont droits établis, outils internes). Évaluer ce qu'un tiers devrait reconstruire pour obtenir la même capacité à même niveau de vérification : heures réalistes par rôle × taux chargé documenté, avec hypothèses de réutilisation sous licences autorisées. Ajouter conception, QA, sécurité, migrations, documentation et exploitation préparatoire nécessaires à l'équivalent vérifié. Ne pas inclure fonctionnalités seulement planifiées ni traiter nombres de fichiers ou de tests comme heures facturables. Les taux/heures devront être documentés, bornés par devis ou références datées indépendantes, avec trois hypothèses et déduplication des lots partagés.

C_remplacement = somme(heures estimées_i × coût de réalisation_i) + coûts nécessaires non inclus. Distinguer coût brut de l'équivalent, risques/dette/obsolescence et coût de remédiation restant. Ne pas additionner à la fois anciennes factures et coût de reconstruction pour le même travail ni inclure propriété de tiers non transférable. Cela donne un **ordre de coût de reconstruction d'un actif**, pas le prix auquel un investisseur achèterait BENEX ou la valeur de son capital. Le coût de réalisation passé, le coût futur et la valeur économique sont trois notions distinctes.

### B. Valeur économique d'une entreprise en activité

Une entreprise vend, retient des clients, opère durablement, détient des droits exploitables et possède un modèle économique vérifiable. Si des recettes récurrentes réelles et durables apparaissent, utiliser une analyse de comparables **documentée au moment de la valorisation**, vérifiable sur sources officielles (données financières publiées, transactions lorsqu'elles sont divulguées) : même profil B2C/B2B, récurrence, marge et intensité de prestation humaine, croissance, taille, churn, risques de concentration, période et devise. Séparer revenus récurrents logiciels et services/coaching lorsque les economics diffèrent. Un prix d'action, une levée de fonds ou une capitalisation isolée ne sont pas directement un multiple d'ARR.

Variables : EV (valeur d'entreprise), revenu ou ARR constaté selon convention, multiple observé EV/mesure, ajustements justifiés et fourchette ; **aucun multiple n'est proposé ici** faute de données comparables datées et vérifiées. Ne pas appliquer un multiple SaaS de logiciel pur à des revenus de coaching humain sans ajustement justifié. Si absence de traction commerciale, comparables fragiles voire inexploitables ; reporter la conclusion de marché.

### C. Approche par flux futurs et valeur du capital

Préparer scénarios mensuels/annuels privés, documentant volumes, prix net, churn, CAC, charge réelle, coûts, besoin de fonds de roulement, fiscalité et capex ; scénarios plancher/central/haut avec hypothèses et sensibilités, non prévisions garanties. Dans une analyse de flux, EV = somme des flux libres actualisés + valeur résiduelle actualisée si celle-ci est défendable ; horizon, actualisation et valeur résiduelle à justifier indépendamment. Au stade sans historique, cette approche est très sensible aux hypothèses et ne remplace pas des preuves de marché.

Valeur des capitaux propres = EV + trésorerie excédentaire − dettes et autres ajustements justifiés ; distinguer dilution, droits préférentiels, cap table et prix d'une éventuelle opération. Cette annexe ne recommande aucun financement, prix d'investissement, action, transaction ou montant de valorisation. Toute estimation future exigera états financiers, conditions de marché et revue qualifiée. Aucun chiffre de valeur actuelle de BENEX n'est calculé dans les scénarios.

## 9. Règles de décision pour l'équipe

1. **Priorité à la recette de l'actif et à la confiance** : aucun pilote externe/lancement commercial tant que sécurité, droits, reprise et contrôles nécessaires ne sont pas autorisés et prouvés. La validation d'un moteur logiciel ne prouve ni bénéfice physiologique, ni valeur marché.
2. **Transformer le plan en hypothèses testables** : choisir un premier segment payeur, définir la valeur spécifique, mesurer coût du gratuit, temps de coaching et effort B2B ; arrêter une offre qui échoue sur contribution et qualité au lieu de masquer les coûts.
3. **Décision d'investissement par preuves** : rapprocher cohorts, revenu, marge, CAC et trésorerie. Ne pas accélérer des acquisitions dont le payback et contribution prudente ne sont pas défendables, ni inventer une LTV lorsque le churn reste inconnu.
4. **Avant toute valorisation chiffrée** : compléter la chaîne IP/licences, documentation et risques techniques, preuves de récurrence et rétention, comptabilité conciliée et sources indépendantes datées. Séparer coût de remplacement et valeur de marché ; aucun prix spéculatif.
5. **Coordination #46** : ChatGPT utilise cette annexe pour les hypothèses produit/marché, Dot pour les métriques et portes techniques, Codex pour une instrumentation et des contrôles seulement après attribution et autorisation. Les mesures réelles seront dans des espaces privés appropriés ; aucun renseignement confidentiel ni engagement externe dans ce dépôt.

Référence des seules hypothèses de prix : section 8 du Blueprint déjà public ci-dessus. Aucune source de données actuelles ni comparaison de marché numérique utilisée. Scénarios et seuils sont des constructions explicites, pas des statistiques sectorielles.
