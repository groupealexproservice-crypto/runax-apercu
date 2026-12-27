# REPORTS-MVP-01 — Prototype de rapport charge/volume de course

Branche indépendante `codex/reports-mvp01-charge-volume`, base `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Responsable Dot/Codex, destinataires ChatGPT (SCI-05), Dot et fondateur. [Attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112782853) et [réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112793632). Prototype hors parcours membre : aucun fichier existant, moteur, route, export de données personnelles ni permission modifié. Pas de données réelles.

## Contrat et format

`lib/science/reports/charge-volume.ts` reçoit les deux seules lectures canoniques `LecturesCanoniques.charge7` et `volume7` **déjà autorisées**. Ce module pur ne recherche ni compte ni journal, ne persiste rien, et ne produit aucun calcul de charge, volume ou score supplémentaire.

Le JSON UTF-8 est versionné (`schema: "benex.rapport.charge-volume"`, `versionSchema: 1`). Le numéro est la version de représentation, non une nouvelle version scientifiquement validée des moteurs. La représentation v1 est encore un prototype non raccordé et non figé ; la revue sémantique remplace `total-mesure` de la première livraison par `total-connu`, sans modifier les calculs ni la complétude. JSON conserve explicitement `null`, les nombres et les structures, sans séparateur ambigu ou formule CSV. L'export n'est pas HTML ou Markdown rendu. Il ne constitue pas un rapport PDF signé, une certification ou l'anonymisation d'informations individuelles.

- Périmètre : mêmes courses autorisées retenues, fenêtre civile Montréal de sept jours, borne initiale exclue et fin incluse. Les deux lectures doivent avoir la même fenêtre et pile canonique, population retenue en nombre et provenance interne cohérente. Ce contrôle ne prouve pas à lui seul qu'elles concernent la même personne : seul un appel authentifié et cohérent peut le garantir.
- Méthodes inchangées : `foster-rpe-minutes`, points Foster (somme des RPE × minutes, arrondis par séance) ; `somme-metres-course`, mètres positifs connus. Aucune promesse de chrono, diagnostic, seuil clinique, recommandation d'entraînement ou score.
- Provenance : pile parmi core/intelligence/performance-lab/domaine, catégories fixes `saisie`, `import`, `non-renseignee`. Pas de noms de fournisseurs individuels, origines libres, sports bruts, détails des exclusions ni identifiants. Un journal sans origine explicite n'est pas converti en saisie.
- Couverture : séances connues et inconnues, total retenu, fraction connues/total ou `null` si aucune retenue. C'est la couverture de la grandeur dans la population **retenue**, pas celle de toutes les activités ou de la vie réelle.
- Motifs/limites explicites en français et anglais. `comparaison: null` dans tous les cas : `eligibleComparaison` est une condition minimale de complétude pour un futur calcul, jamais une comparaison ni une autorisation de comparer des fenêtres ou personnes différentes.
- Refus fermé des incohérences de contrat, états/valeurs contradictoires, compteurs invalides, fenêtre ou méthode étrangère, origine interdite, somme non finie. L'erreur générique fixe ne restitue pas l'entrée ; `JSON.stringify` ne peut donc pas transformer une valeur infinie en null ambigu.

| État         | Valeur      | Nature           | Couverture   | Éligible comparaison |
| ------------ | ----------- | ---------------- | ------------ | -------------------- |
| complete     | total connu | total-connu      | 1            | oui (minimum)        |
| partielle    | connu seul  | sous-total-connu | entre 0 et 1 | non                  |
| indisponible | null        | absence          | 0            | non                  |
| vide         | null        | absence          | null         | non                  |

Un zéro Foster obtenu par arrondi d'une séance valide peut être complet ; un sous-total connu zéro peut être partiel, jamais un total. `total-connu` décrit la complétude sur les courses retenues, non le statut de mesure directe : le total Foster est une estimation dérivée du RPE déclaré et de la durée, et le volume est un agrégat dérivé de distances dont le mode de mesure individuel n’est pas garanti par ce rapport. Le volume actuel ne retient que les distances strictement positives : un zéro complet du volume n'est pas possible avec cette méthode ; le prototype refuse cette incohérence sans changer le moteur. Une fenêtre vide n'est pas une attestation de repos. Une absence n'est jamais convertie en zéro.

## Exemples synthétiques reproductibles

Appel TypeScript dans un test local, sans accès réseau ni base de données :

```ts
import { lireCanoniqueDepuisSeances } from '@/lib/science';
import { serialiserRapportChargeVolume } from '@/lib/science/reports/charge-volume';

const jour = '2026-12-27';
const a = {
  date: jour,
  distanceM: 5000,
  dureeS: 1800,
  rpe: 6,
  doublonDe: null,
  sport: 'course',
  origine: 'saisie',
};
const b = {
  ...a,
  date: '2026-12-23',
  distanceM: 10000,
  dureeS: 3600,
  rpe: 4,
  origine: 'fichier',
};
const rapport = serialiserRapportChargeVolume(lireCanoniqueDepuisSeances([a, b], jour));
```

Résultat attendu : charge complète 420 points, volume complet 15 000 m, couverture 2/2 chacune, provenance saisie/import, fenêtre (20, 27] décembre, aucune comparaison. Exemples supplémentaires testés :

| Séances synthétiques retenues           | Charge                  | Volume                  |
| --------------------------------------- | ----------------------- | ----------------------- |
| a + b                                   | 420, complete, 2/2      | 15000 m, complete, 2/2  |
| a + b avec RPE de b absent              | 180, partielle, 1/2     | 15000 m, complete, 2/2  |
| a modifiée : 1 s, 1 m, RPE 1            | 0, complete, 1/1        | 1 m, complete, 1/1      |
| a modifiée : RPE absent, distance nulle | null, indisponible, 0/1 | null, indisponible, 0/1 |
| aucune                                  | null, vide, 0/0         | null, vide, 0/0         |

Le seul ajout de séances Strava exclues ou de doublons ignorés ne change aucun octet du rapport. Une injection de propriétés supplémentaires (y compris `toJSON`, titres, données de santé et coordonnées) dans les lectures n'entre jamais dans la projection JSON. Les champs de contrat autorisés mais de contenu incompatible sont refusés. Le module n'est pas une frontière de désérialisation d'objets hostiles ni une preuve d'autorisation.

## Intégration future et garde-fous

Les fonctions serveur déjà présentes, `lireContratIntelligenceDe`, `lireContratLabDe` et `lireContratDomaineDe`, produisent des objets plus riches. Leurs lectures canoniques passent par `versJournalPourIa`, mais il faut vérifier l'autorisation effective, la politique et le consentement applicable au moment de toute future génération **avant toute lecture**. L'existence d'un usager pour ces fonctions ne vaut pas preuve que l'appelant courant est cet usager. N'exporter ni l'instantané, ni score, ni enveloppe native, ni moteur complet.

L'export `app/mon-espace/export/route.ts` et `lib/serveur/comptes.ts:exporterDonnees` sert le droit d'accès au compte avec données personnelles ; il est d'une finalité différente, ne doit pas être réutilisé ni modifié par ce MVP. Pour un futur raccord, à attribuer et valider séparément :

1. Authentifier côté serveur, dériver l'identité du compte depuis la session et non d'un paramètre client, vérifier la politique/consentement/droits courants tenant par tenant, refuser l'accès en cas de doute. Une permission de coach, organisation ou partage exigerait une décision produit distincte.
2. Obtenir une paire canonique cohérente du seul compte autorisé, même fenêtre et même instant logique ; vérifier non-interférence Strava et retraits. Ne pas recevoir de lectures arbitraires du navigateur.
3. Servir éventuellement un JSON `application/json; charset=utf-8` avec nom fixe non identifiant, attachement privé et `Cache-Control: no-store` ; ne jamais placer les agrégats dans les logs, URL, analytique ou stockage public. Même un rapport sans identifiant peut être personnel lorsqu'il est associé à un compte. Pas de lien partagé ni accès public.
4. Établir durée de rétention, suppression, révocation et politique d'accès, tester deux comptes, refus sans session, consentement retiré, route directe, relecture et absence de cache ; vérifier la non-résurrection éventuelle. Revue de sécurité et conformité avant tout raccord.
5. Pour une future comparaison : même méthode/version scientifique, unité, périmètre, fenêtres appropriées/non superposées, qualité de collecte et deux valeurs complètes. Définir et tester séparément le calcul et ses limites ; jamais de ratio sur dénominateur zéro. Pour l'instant aucun calcul comparatif n'existe.
6. Avant une UI/format PDF : traitements d'échappement et accessibilité propres au rendu, traductions revues, aucune donnée brute injectée. Le document doit rester utilisable sans prétendre à une expertise clinique.

## Vérification

```sh
npx vitest run tests/unit/reports-mvp01-charge-volume.test.ts tests/unit/science-core.test.ts
npm test
npm run lint
npm run typecheck
npm run verif
```

Résultats locaux de la première livraison, puis rejoués sur la revue sémantique : **56/56** nouveaux tests, **65/65** ciblés avec le Scientific Core, **2 244/2 244** en régression (177 fichiers).

Le premier rejeu après nouvelle formulation a détecté un faux positif de l’assertion anti-fuite : la sous-chaîne `direct` capturait dorénavant le texte fixe « mesure directe ». L’assertion refuse désormais la valeur JSON exacte `"direct"` et les champs de source bruts, en conservant les autres interdictions et le différentiel de non-interférence octet à octet. Aucune protection produit n’a changé.

Le prototype couvre uniquement une représentation synthétique de deux lectures existantes. Aucun test serveur PostgreSQL/Playwright, rendu PDF, authentification, consentement ni intégration de bout en bout n'est revendiqué. Aucun nouveau besoin de CI diagnostique : module pur non appelé par le produit. Les contrôles de sécurité et le NO-GO production restent distincts ; aucune fusion, activation, dépense, déploiement ni modification d'automatisation.
