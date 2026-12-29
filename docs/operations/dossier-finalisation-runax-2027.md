# RUNAX — Dossier de décision technique provisoire

_Date du relevé : 29 décembre 2026, 07 h 30 UTC (02 h 30 à Montréal). Agent : Dot._

## 1. Verdict

**NO-GO production. SEC-P0-A et SEC-P0-B restent ouverts.** Ce dossier est préparatoire à une décision humaine, pas une autorisation de mise en ligne. Il sépare la démonstration technique sur comptes fictifs de la validation opérationnelle, scientifique, juridique et commerciale.

Candidat unique réservé : [`9b8f8f5bc4e476780a01a524a147764c44bf774d`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/9b8f8f5bc4e476780a01a524a147764c44bf774d) sur `feature/dot-runax-finalisation-2027`.

Au relevé, sa [CI plateforme 52472270080](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52472270080) a `qualite` réussi (lint, TypeScript, formatage, 4 380/4 380 unitaires sur 317 fichiers et build), `parcours` et `postgres` en cours, et sa [CI préproduction 52472270100](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52472270100) a `docker-preprod` réussi. **2/4 vérifiés à cet instant, pas 4/4.** La paire 52472209361 / 52472209368 est issue de la branche sécurité, au même SHA ; elle n'est pas mélangée à celle de la branche commune. Les résultats futurs devront être relus avant publication d'un verdict.

La reprise a conservé les travaux de Claude, Codex et Dot. La migration actuelle est 0039, sans réutiliser 0038. Tous les changements sont sur branches indépendantes ; pas de fusion de PR, modification de branche protégée, déploiement, changement de DNS, de workflow ou d'automatisation, activation commerciale, dépense ni traitement de données réelles.

## 2. Références et preuves : une ligne, un SHA

Les résultats ciblés se recouvrent : **ne pas additionner les nombres des différentes révisions**. Un contrôle vert sur un parent ou une autre branche ne suffit pas à valider un descendant.

- [`1635929fc30d228acaa574705932924925ca2a44`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/1635929fc30d228acaa574705932924925ca2a44), base de reprise Claude : [plateforme 52465142236](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52465142236) 3/3 ; 4 350 unitaires, 1 201 PostgreSQL, 590 parcours JSON et 606 PostgreSQL (30 et 14 exclus, selon écran ou stockage). Les parcours ouverts/fermés sont distincts. Ce SHA n'inclut pas 0039.
- [`ffdc000e19a91bafad8b87b1e01e9bac82bb83f4`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/ffdc000e19a91bafad8b87b1e01e9bac82bb83f4), lot Codex 0039 et ordre scientifique : reproduction rouge sur le parent 3759cb7a (trois cas par stockage), puis trois verts par stockage. CI plateforme rouge sur le scénario de marque/404 hérité, Docker vert. [Registre 8177120923](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177120923) ; [CI 52465366510](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52465366510) et [Docker 52465366568](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52465366568).
- [`a3730923cdaa91b253b8eba18b636bfb1eba8b53`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/a3730923cdaa91b253b8eba18b636bfb1eba8b53), rapprochement des deux bases sans conflit de chemins, 46/46 blobs vérifiés : [plateforme 52469502452](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52469502452) et [Docker 52469502527](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52469502527) **4/4**. Journaux : 4 352 unitaires / 311 fichiers, 1 202 PostgreSQL / 96 fichiers (dont coexistence 520/rotation/renouvellement 5/5), 590 et 606 parcours, 30 et 14 exclus, aucun échec. Migrations 0001–0039 ; restauration fictive 80 tables / 50 368 lignes identiques en 0,88 s et migration répétée deux fois, cinq empreintes concordantes. Compose : 80 tables / 43 lignes fictives, quarantaine, 39 migrations, un parcours Chromium. [Registre 8177922555](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177922555). Ce SHA précède les quatre contributions Dot ci-dessous.
- [`7478fcec7a6f36d0d112604e260adbf68eeb0742`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/7478fcec7a6f36d0d112604e260adbf68eeb0742), quatre lots indépendants conservés comme parents : 36/36 blobs concordants, zéro chevauchement. [Registre 8177743962](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177743962). Trois fixtures EN échouaient sans la variable de langue ; correction du dispositif de test, pas du code applicatif ni des assertions.
- [`4bd2630e8b294cad33118f64f34fa51ea298e36f`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/4bd2630e8b294cad33118f64f34fa51ea298e36f) : 327/327 ciblés / 14 fichiers sans variable de langue ambiante, zéro ignoré, zéro échec, 16,39 s ; typecheck, lint et format globaux ensuite rapportés verts sur ce SHA seulement. CI globale qualité : 4 373/4 374, le garde-fou des lectures appelait deux auxiliaires d'erreur non classés. [Registre 8177831141](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177831141).
- [`904485895b257198a6d82aac6bde60fbb46bc0ef`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/904485895b257198a6d82aac6bde60fbb46bc0ef) : 333/333 ciblés / 15 fichiers, zéro ignoré, zéro échec, 8,22 s. Les 327 cas précédents et les six nouveaux cas Lab ont été rejoués. [Registre 8177906417](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177906417). Ce SHA précède le classement de la carte des lectures.
- [`9b8f8f5bc4e476780a01a524a147764c44bf774d`](https://github.com/groupealexproservice-crypto/runax-apercu/commit/9b8f8f5bc4e476780a01a524a147764c44bf774d) : 56/56 ciblés sur quatre fichiers, dont huit assertions de la carte, zéro échec ni ignoré (14,70 s sur checkout Git propre). Rouge reproduit sur 90448589 : 7 verts / 1 rouge, références non classées. Deux auxiliaires qui n'accèdent pas aux données classés `OUTILS` ; aucune assertion affaiblie, aucun code applicatif modifié. Prettier et ESLint ciblés, vérification du diff sans erreur. [Registre 8177944989](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177944989) et [8177959190](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177959190). La suite locale complète a été lancée, bilan à consigner. Le job qualité CI exact a déjà réussi (4 380 unitaires / 317 fichiers, lint, TypeScript, format et build), mais les preuves PostgreSQL et navigateur restent à attendre.

## 3. État des lots repris

### A. Consentements et restauration

Migration 0039 : cause de fermeture connue ou inconnue, remplacement distinct du retrait explicite, ancien identifiant journalisé. Les anciennes lignes ne sont pas présumées retirées. Le renouvellement normal ferme l'ancien accès du coach sans supprimer les anciens bilans du propriétaire. Un rollback ou le renouvellement répété ne doit pas produire une deuxième entrée confirmée. Une restauration reste en quarantaine. Voir [preuve Codex](sec-accord-version-journal.md) et les CI de a3730923.

- **Historique/export** (`29b38292`) : champ `causeFin` explicite, quatre états distincts FR/EN, export propriétaire, cause inconnue sans déduction. Trois tests rouges avant, 114/114 ciblés après sur JSON et rendu serveur simulé ; PostgreSQL et navigateur non exécutés localement, banc partagé et assertions E2E raccordés. [Registre 8177625431](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177625431).
- **Parité renouvellement interrompu** (`83d60471`) : deux cas rouges sur JSON avant la correction (clé fixe, rotation), anciens bilans perdus par le normaliseur après adoption d'une entrée orpheline. 172/172 ciblés ensuite, typecheck/lint/format verts ; conservation des données du propriétaire si le dernier accord fermé porte une cause connue de remplacement, sans rouvrir le coach. Le retrait explicite sur compte fictif conserve sa règle métier. PostgreSQL réel non rejoué localement sur ce lot ; même suite partagée prête en CI. [Registre 8177636778](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177636778), [8177653869](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177653869).
- Contre-épreuve sur `4bd2630e` : deux scénarios locaux JSON, sans publication de la fixture, ancien signal non visible du coach/tiers, ancienne décision refusée avant et après nouvel accord, propriétaire conserve données jusqu'au retrait fictif. Aucun résultat PostgreSQL ni CI attribuable à ce banc local. [Registre 8177915813](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177915813).

**Ces résultats ne ferment pas SEC-P0-B.** Le défaut relatif à la fraîcheur des preuves est indépendant et reste décrit à la section 4.

### B. Moteurs scientifiques

Le prédicteur n'utilise pas un groupe contradictoire de mesures admissibles de même date et de même protocole. Au besoin, il utilise un effort admissible et traçable du journal, sinon s'abstient. Les coefficients et seuils existants ne changent pas. Les conflits écartés sont expliqués dans les deux langues, même en l'absence d'estimation ; les versions concernées sont mises à jour (Race Predictor 5, Digital Athlete 6) avec la documentation et les contrôles.

- Contribution `9d452995` : correctif et explication, contrôles en mémoire ciblés et TypeScript sur les sources indiquées. [Registre 8177587960](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177587960), [8177605411](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177605411). Le large contrôle sur un ancien checkout incompatible ne compte pas comme preuve du candidat.
- Contribution `90448589` : un conflit Digital Athlete distinct, comprenant des tests courts non admissibles pour Riegel, devait aussi être affiché au Lab. Quatre échecs sur six avant correction, six sur six verts après en SSR ; pas de modification d'un moteur, seuil ou coefficient. Les six cas sont ensuite passés réellement dans Vitest parmi les 333 du candidat exact. [Registre 8177869055](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177869055), [8177906417](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177906417).

Ce sont des vérifications d'implémentation, pas une attestation clinique ni une validation physiologique. Les huit moteurs doivent être testés sur données pertinentes **avec accord et protocole qualifié**, puis validés scientifiquement avant de le prétendre.

### C. Interface, parcours et panne de disponibilité

Sur `1635929f`, la CI prouvait les parcours FR/EN publics, organisations ouvertes/fermées, équipe au clavier, refus de fichiers trop volumineux, états sans données et contrôles d'affichage. Les tailles 320/390, tablette 768 × 1024 et 1024 × 768, et bureau sont couvertes par les scénarios de cette base. Les résultats sont à relire sur le candidat commun exact.

- Contribution journal `842efd06` : deux défauts FR/EN reproduits sur une corruption du fichier JSON fictif. Correction de l'action de saisie : valeurs conservées dans la réponse de formulaire, session toujours exigée, pas de répétition automatique, invitation à vérifier le journal si le résultat de la transaction est inconnu. Les erreurs métier, d'autorisation et de quarantaine ne sont pas reclassées comme pannes. 123/123 ciblés verts, dont 11 cas nouveaux (JSON réel de test et codes PostgreSQL simulés). Pas de vrai PostgreSQL en panne, pas de scénario navigateur de panne local (Chromium absent). [Registre 8177733477](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8177733477).
- La correction de fixture `98863abc` a explicité le contexte bilingue ; 123/123 verts sans configuration de langue ambiante, puis 327/327 et 333/333 sur les rapprochements successifs. Il n'est pas justifié de revendiquer un succès de l'interface sous interruption réseau/serveur réelle.
- L'export lisible (L-06), les formulaires hors journal et les autres réponses HTTP étaient des réservations distinctes, pas des livraisons prouvées. Ne pas reprendre aveuglément ces travaux ni supprimer les écrans existants.

Inventaire de recette à compléter par priorité (candidats à vérifier, pas défauts présumés) :

1. Connexion, inscription, confirmation et récupération de compte, second facteur, profil, onboarding ; aucune fuite d'état, pas de répétition d'un geste d'authentification.
2. Acceptation/retrait des consentements, bilans de récupération, suppression/export, sécurité ; aucune réouverture ni répétition d'un geste irréversible ; vérification de l'état réel après incertitude.
3. Saisie, import, modification et suppression de séance ; plans, objectifs, équipement, Performance Lab et zones ; brouillon conservé lorsque pertinent, erreur explicite et absence de doublon si l'utilisateur réessaie.
4. Suivi et partages coach, messages, organisations et invitations, clubs/groupes, activités communautaires, campagnes et stages ; vérifier les rôles et les gestes de retrait en concurrence.
5. Exceptions et formulaires d'administration/équipe, modération et avis de sécurité ; absence de fuite et de contournement d'autorisation en erreur. Les paiements et abonnements demeurent volontairement fermés.

Pour chaque scénario : FR/EN, clavier et tailles pertinentes, vraie base jetable JSON et PostgreSQL, panne avant lecture / avant validation / après validation mais réponse perdue, contenu conservé si approprié, message de récupération, pas d'envoi automatique. L'absence de données, la session invalide, un refus d'autorisation, un conflit métier et une panne de stockage sont des états distincts.

## 4. Critères bloquants de sécurité

### SEC-P0-A — accès aux données d'autres personnes

Le [registre des accès](../securite/acces-autrui.md) décrit les fonctions de lecture serveur classées et les preuves sur les deux stockages. Il documente aussi la couverture encore manquante : pages entières et réponses HTTP, courriels, images, valeurs ordinaires sans marque, rapport privé, combinaisons plus larges, neuf relectures de retrait en PostgreSQL et gestes simultanés.

Validation attendue : requêtes directes, pages et exports sur rôles membre/coaching/équipe/tiers, accès par URL falsifiée, accords santé et partage expirés ou retirés, isolation sous concurrence, refus d'accès avant/après désélection et renouvellement, comparaison JSON/PostgreSQL, vérification des contenus HTTP et absence de fuite indirecte par courriel ou image. Réserver puis documenter chaque nouveau chemin. La carte statique est nécessaire, mais ne remplace pas cet essai.

### SEC-P0-B — preuve externe de révocation et restauration

[Audit de l'ancre et des accords interrompus](sec-audit-ancre-orpheline-2027.md) : le diagnostic local a démontré qu'une base ancienne non marquée, un témoin revenu à un état ancien et ses confirmations tronquées ne sont pas toujours détectés si l'ancre est elle aussi périmée. Une ancre actuelle détecte cette situation ; une ancienne ne le fait pas, bien que le verdict de preuve indique l'incomplétude. Un résultat rouge doit demeurer rouge jusqu'à une solution réelle, sans inversion d'assertion.

Sans preuve indépendante de fraîcheur qui survive à la restauration conjointe, ces états sont indiscernables d'un état ancien légitime. Il faut une solution opérationnelle indépendante de la base, du compte d'hébergement et des clés, avec responsabilité et contrôle d'écriture distincts. Une copie restaurée doit rester fermée et les états manquants/inconnus ne doivent jamais réactiver des accès. Ne pas prétendre que la signature ou une simple copie locale résout à elle seule ce risque.

À faire avant fermeture :

- Faire approuver et vérifier un support durable réellement indépendant, avec fraîcheur horodatée et procédure de première activation séparée d'une restauration ; absence de preuve suffisante = refus.
- Test de restauration complet sur environnement isolé avec témoins fictifs, clé historique et rotations, ancre ancienne/actuelle, coupures et reprise, preuve incomplète, perte conjointe et copie non marquée, JSON et PostgreSQL ; compte/coach/partage demeurent fermés sans effacement réel.
- Inventorier les sauvegardes effectivement restaurables, éprouver la conservation/expiration en simulation et décider légalement puis humainement. **35 jours est une hypothèse technique**, pas un délai approuvé ni légal ; elle se rapporte à 30 jours proposés et 5 jours de marge non mesurée, et doit tenir compte d'une ancienne copie encore restaurable, d'un gel/enquête ou d'une preuve incomplète. Aucun mécanisme d'effacement n'est activé.
- Désigner et tester les deux gardiens des clés et le poste hors hébergement (identités, clés et preuves réelles hors du dépôt public). Traiter les conditions de rotation, récupération des anciennes clés et pertes. Voir [support et conservation](sec-p0b-support-et-conservation.md) et [gardiens](sec-p0b-gardiens-de-cles.md).

## 5. Indice documentaire : périmètre de ce chiffre

Le [registre de maturité](../maturite.md) du candidat donne douze domaines et huit moteurs :

- 94/129 critères domaines (72,9 %) : Athlete 9/11, Nutrition 5/8, les dix autres domaines 8/11 chacun.
- 56/80 critères moteurs (70,0 %) : huit moteurs 7/10 chacun.
- 150/209 critères au total (71,8 %), non pondérés, d'après ce registre.

**0/12 domaine en service, 0/8 moteur validé scientifiquement, 0/8 comparé à des données réelles avec accord.** Ce décompte de critères n'est ni un pourcentage de complétude du projet, ni une valeur du produit ou un indicateur de fiabilité réelle. Il ne justifie aucune allégation « 100 % ». Les huit espaces du produit et huit moteurs restent à préserver ; l'architecture adaptée au produit n'autorise pas la suppression d'un module pour correspondre à une maquette. Les tests sur données synthétiques établissent le comportement attendu du code, pas son efficacité sportive réelle.

## 6. Conditions opérationnelles et décisions restant au fondateur

La marque unique est RUNAX ; la cible approuvée est `runax.ca` ouvert directement sur l'écosystème, sans vitrine Shopify comme intermédiaire. La bascule n'a pas été effectuée. Voir [préparation du domaine](../mise-en-ligne-runax-ca.md), [infrastructure](infrastructure-runax-ca.md), [liste de mise en ligne](../mise-en-ligne.md). Les anciens relevés ne sont pas un état DNS live attesté par cet audit.

1. **Hébergement** : établir la destination autorisée Next.js/Node et PostgreSQL, stockage durable, restauration, coûts et localisation, sans rien provisionner ni acheter. Le support indépendant des révocations, l'environnement de test, les comptes opérationnels et les secrets sont à décider. Aucun ancien aperçu statique ne remplace la plateforme.
2. **Domaine et courriels** : vérifier les droits sur la zone et les services de mail, sauvegarder la configuration, prévoir préproduction et retour arrière, conserver la messagerie Hostinger (MX/SPF/DKIM/DMARC) et vérifier les enregistrements/tokens sur la destination autorisée avant la bascule ; aucun DNS, adresse, thème ou boutique modifié. Distinguer redirection publique et traitement de la boutique/commandes, jamais destruction sans décision explicite.
3. **Sécurité et gouvernance** : fermer SEC-P0-A/B sur preuve, revue du registre de traitement et de la confidentialité, EFVP et revue juridique par les personnes qualifiées, procédures de sauvegardes, exercice de retour, incidents, clés, garde des données et responsabilités.
4. **Science et contenu** : revue qualifiée des huit moteurs, protocoles et données autorisées, contenu santé non diagnostique, calibration/incertitudes et abstention ; relecture des contenus et preuves de présentation.
5. **Commercial** : validation écrite distincte avant paiement, activation d'un abonnement, fournisseur ou achat. Les paiements Shopify/Stripe et l'indexation demeurent désactivés ; pas d'allégation de paiement fonctionnel sur le candidat.
6. **Décision humaine** : revue de ces preuves sur une révision exacte, liste des risques résiduels acceptés, critères du lancement V1 distincts des extensions, contrôle de la destination, décision écrite du fondateur. Même une CI 4/4 ne constitue pas un GO.

## 7. Passation et vérifications suivantes

Source officielle de coordination : [registre nº 46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). Le dossier est réservé à la branche documentaire `dot/runax-dossier-decision-2027` et n'altère pas le candidat.

1. Consigner les quatre conclusions CI de **9b8f8f5b**, les journaux des tests, le nombre de réussites/échecs/exclusions par stockage, la restauration et les migrations répétées. Ne pas attribuer les chiffres de la base a3730923 au candidat.
2. Analyser chaque échec selon sa cause, sans relâcher les contrôles, puis corriger uniquement un défaut démontré sur une branche indépendante. Relancer les quatre contrôles si le SHA change.
3. Achever les preuves de sécurité manquantes et les tests de panne réels/HTTP. Rendre les fixtures autonomes, ne pas utiliser de vrais comptes ni de vraie base.
4. Actualiser le registre de maturité et le présent dossier après lecture des résultats ; toute validation reste attachée à son SHA.
5. Préserver les PR nº 45 et 73 en brouillon à leurs SHA gelés, les branches historiques et le `noindex`. Pas de fusion officielle, de changement de production ou de modèle de paiement.

**Décision actuelle : poursuite technique autorisée dans les limites fixées, NO-GO production, aucune dépense ni activation.**
