# ACADEMY-MVP01-PROGRESS — progression éducative, prototype

Branche indépendante `codex/academy-mvp01-progress`, parent exact `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Responsable Dot/Codex ; destinataires ChatGPT science/produit, Dot et fondateur. [Attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8115087851), [réserve](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8115107684).

## Inventaire et non-duplication

`lib/domain/academie.ts` offre déjà six modules FR/EN, filtres discipline/niveau, exigences profil/RPE, liste de lectures marquées et progression idempotente. `app/mon-espace/academie/page.tsx`, `components/academie/FormulaireModule.tsx` et `lib/actions/academie.ts` affichent et enregistrent ces lectures dans le profil via le service existant. `lib/contenu/apprendre.ts` et `apprendre-en.ts` proposent des fiches écrites ; les vidéos indiquées restent à produire. `app/espaces/academy/page.tsx` constitue une vitrine de l'écosystème. Le présent lot ne duplique pas ces contenus ni leur mécanisme de marquage ; il étudie exclusivement une progression de compréhension versionnée avec dépendances et tentatives, inexistante dans ce contrat.

## Nouveau contrat pur

`lib/domain/academie-progression.ts` reçoit un catalogue fictif explicite et une liste ordonnée d'événements synthétiques. Deux sections de littératie des données et de lecture de quiz, aucune préconisation médicale, biomécanique ou physiologique. Catalogue `fixture-1` ; chaque section et chaque question/choix portent un identifiant local, libellés et contenu FR/EN. La vue de lecture ne restitue pas la clé de correction. Aucune identité de personne, date, stockage, réseau, prix, autorisation commerciale, paiement ou score d'athlète.

- Catalogue incomplet, traduction manquante, identifiant répété, dépendance inconnue/non antérieure, quiz vide ou réponse correcte inexistante : abstention sans état/progression projetée.
- Lecture volontaire (déclaration, pas preuve d'attention) requise ; section dépendante bloquée tant que les prérequis ne sont pas terminés.
- Une tentative exige le nombre exact de réponses et des choix connus. Incomplète, invalide ou bloquée : aucun compteur/score ni achèvement ajouté. Une tentative complète incrémente, résultat `connaissances: { correctes, total }` distinct du score sportif, zéro explicite possible. Pas de résultat avant une tentative complète : null. Achèvement uniquement si toutes réponses correctes sur ce petit quiz fictif. Nouvelle tentative permise avant achèvement, état terminé reste stable ensuite. Ce seuil n'est **pas** une validation pédagogique, une compétence ou qualification professionnelle.
- Rejeu exact d'un événement déjà traité : ignoré. Un identifiant réutilisé avec autre contenu : abstention du lot (pas de progression partielle). Un événement bloqué rejoué n'est jamais activé après coup ; il faut une nouvelle action explicite. Version non conforme refusée, aucun transfert automatique d'une version à une autre.
- Projection déterministe de la version, états, tentatives, résultats et décisions fixes ; pas de restitution d'identifiants d'événements ou de propriétés additionnelles.

Le prototype est gratuit au sens où aucun contrôle de paiement ni offre n'existe ; il ne s'agit pas d'une publication de cours. Il n'est référencé par aucune route ou action. Les entrées TypeScript sont des objets ordinaires de confiance issus de fixtures, pas une frontière de validation d'un JSON hostile ; une intégration future exige validation runtime stricte, catalogue approuvé, droits/consentement/stockage et sécurité, sans assimiler quiz et score sportif.

## Exemples et tests

- Aucune action : non-lue, 0 tentative, connaissances null.
- Lecture puis réponse fausse : lue, 1 tentative, 0/1 ; réponse correcte ultérieure : terminée, 2 tentatives, 1/1.
- Section seconde : déverrouillage après section première terminée, lecture explicite puis quiz complet ; 1/2 ne termine pas, 2/2 termine.
- Réponses manquantes ou inconnues : pas de score, aucun compteur. Rejeu exact et conflit, version antérieure, dépendance et traduction manquante, parité identifiants FR/EN, clé de correction absente de la vue et non-projection des métadonnées hors contrat.

`tests/unit/academie-progression.test.ts` et tests Academy historiques : 14 nouveaux tests, 19/19 ciblés avec Academy historique, 2202/2202 régression complète (177 suites), TypeScript, format et marque conformes. Aucun CI supplémentaire nécessaire pour ce module pur non raccordé. Une future recette devra vérifier les accès, les tests avec apprenants réels autorisés et la qualité scientifique des contenus séparément. Aucun produit/module Académie existant modifié, aucune fusion, activation, dépense, production ou automatisation.

## Suite du 28 décembre 2026

Le moteur est raccordé, pour les quiz seulement : `corrigerEssai` compte les bonnes réponses d'un essai gardé par
`lib/serveur/academie.ts` (migration 0033). Le catalogue fictif de ce prototype vit maintenant dans
`tests/fixtures/catalogue-educatif.ts` ; les questions servies viennent des six modules publiés. Les liens d'une section à l'autre
et le rejeu d'événements restent des règles testées, sans page. Règles et preuves : `docs/academie.md`. Aucun essai avec des
personnes réelles n'a eu lieu.
