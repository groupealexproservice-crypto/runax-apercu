# BENEX SCIENTIFIC CORE — référentiel commun de calcul

Date : 26 décembre 2026.  
Nom de travail : BENEX SCIENTIFIC CORE.  
Branche de cet inventaire : `feature/benex-revue-moteurs`, base lue `bdbe6eacf0bf119093fdce2233f761705994f50e`.  
Nature : inventaire vérifiable. Ce livrable ne change aucun moteur. Aucun moteur n’est déclaré terminé.

Les chiffres cités viennent de lectures de code et de sondes exécutées le 26 décembre 2026 sur un athlète fictif. Ils ne sont pas une validation clinique.

## 1. Périmètre

Trois piles calculent encore des lectures d’entraînement :

| Pile                       | Entrée serveur                                          | Page                                                                                  |
| -------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Intelligence               | `lireIntelligenceDe` dans `lib/serveur/intelligence.ts` | `/mon-espace/intelligence`                                                            |
| Performance Lab historique | `lireMoteursDe` dans `lib/serveur/performance-lab.ts`   | `/mon-espace/performance` via `lireMoteursLab()`                                      |
| Domaine journal            | `lib/domain/charge.ts`, `fenetres.ts`, `pilotage.ts`    | `/mon-espace/performance`, `/mon-espace`, `/mon-espace/coach`, `/mon-espace/pilotage` |

La page Performance lit à la fois le domaine (`semainesDe`, `acwrDe`, `monotonieDe`, `alertesFatigue`) et la pile Lab (`lireMoteursLab`). La page Intelligence ne lit que la pile Intelligence.

## 2. Fonctions dupliquées

| Rôle                            | Intelligence                                      | Performance Lab                                      | Domaine journal                               |
| ------------------------------- | ------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------- |
| Assemblage                      | `assemblerIntelligence`                           | `assemblerMoteurs`                                   | —                                             |
| Prédiction                      | `predireCourseIntelligence`                       | `predireCourse`                                      | `predireRiegel`                               |
| Athlète numérique               | `assemblerAthleteNumerique` (`lib/intelligence/`) | `assemblerAthleteNumerique` (`lib/performance-lab/`) | —                                             |
| Hub                             | `lireHub` (`lib/intelligence/`)                   | `lireHub` (`lib/performance-lab/`)                   | —                                             |
| Signaux                         | `signauxPrudents` (`lib/intelligence/risque.ts`)  | `signauxPrudents` (`lib/performance-lab/signaux.ts`) | `alertesFatigue`                              |
| Charge de fenêtre               | `chargeFenetre`                                   | somme `chargeSeance(...) ?? 0` dans `lireMoteursDe`  | `chargeSeance`, `semainesDe`, `syntheseHebdo` |
| ACWR / monotonie                | `rapportChargeAigueChronique`, `monotonieFoster`  | absents de la pile Lab                               | `acwrDe`, `monotonieDe`                       |
| Score, récupération, adaptation | présents                                          | absents                                              | alertes de pilotage distinctes                |

Les homonymes Lab et Intelligence ne partagent pas le même contrat.

## 3. Consommateurs

| Consommateur                           | Lit                                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `app/mon-espace/intelligence/page.tsx` | instantané Intelligence : score, récupération, prédiction, signaux, adaptation, athlète, hub |
| `app/mon-espace/performance/page.tsx`  | journal, `semainesDe`, ACWR, monotonie, alertes, Lab v1, moteurs Lab                         |
| `app/mon-espace/page.tsx`              | `semainesDe`                                                                                 |
| `app/mon-espace/coach/page.tsx`        | `semainesDe`, alertes                                                                        |
| `app/mon-espace/pilotage/page.tsx`     | alertes de `lib/domain/pilotage.ts`                                                          |
| `lib/serveur/pilotage.ts`              | `syntheseHebdo`, `signauxDeSuivi`                                                            |
| Coach déterministe                     | instantané Intelligence uniquement                                                           |

## 4. Unités

| Grandeur                     | Intelligence                                     | Lab                                            | Domaine                            |
| ---------------------------- | ------------------------------------------------ | ---------------------------------------------- | ---------------------------------- |
| Distance                     | mètre                                            | mètre ; `unites.ts` convertit aussi km et mile | mètre                              |
| Durée                        | seconde                                          | seconde                                        | seconde                            |
| Allure                       | s/km                                             | s/km                                           | s/km                               |
| Charge Foster                | RPE × minutes, arrondi                           | RPE × minutes, arrondi                         | RPE × minutes, arrondi             |
| Charge de repli Intelligence | somme des RPE, sans durée                        | n’existe pas                                   | n’existe pas                       |
| Jour civil                   | fourni par l’appelant ; hub : `America/Montreal` | hub Lab : `America/Montreal`                   | `dateDuJour` Montréal côté serveur |
| Prédiction                   | secondes                                         | secondes                                       | secondes                           |

## 5. Contrats : donnée absente, zéro réel, charge partielle

| Cas                            | Intelligence actuelle                                                                    | Lab / domaine actuels                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Aucune séance notée            | `chargeFenetre` rend `null`                                                              | `lireMoteursDe` rend `null` seulement si aucun RPE ; `semainesDe.charge` rend `0`                  |
| Séance sans RPE                | ignorée dans `chargeFenetre` ; monotonie annulée si le jour n’a aucune charge calculable | `chargeSeance` rend `null`, puis `?? 0` dans les sommes Lab, fenêtres et alertes                   |
| RPE présent, durée absente     | `chargeFenetre` additionne les RPE seuls                                                 | `SeanceCharge.dureeS` est obligatoire ; une durée ≤ 0 rend `chargeSeance` `null`, puis souvent `0` |
| Semaine de pilotage incomplète | hors pile Intelligence                                                                   | `syntheseHebdo` : `suffisant: false` et `charge: 0`                                                |
| Cible de course absente        | `null`, estimation vide                                                                  | `null`, estimation vide depuis `bdbe6eac`                                                          |
| Distance hub absente           | total `null`                                                                             | le hub Lab ne lit pas les distances                                                                |
| Journal vide, totaux           | mètres Intelligence `0` pour un ensemble vide                                            | volumes domaine `0` pour un ensemble vide                                                          |

Un zéro réel et une donnée absente ne sont pas encore distingués partout. `semainesDe` expose `sansRpe`, mais la charge de la semaine reste un nombre, y compris quand une séance n’a pas de RPE.

## 6. Divergences constatées pour un même athlète

Athlète fictif, jour `2026-12-26`, stockage JSON temporaire. Sorties :

- 24 déc. : 10 000 m, 2 400 s, RPE 7, saisie
- 22 déc. : 10 000 m, 3 600 s, RPE 4, saisie
- 20 déc. : 8 000 m, 2 400 s, RPE absent, saisie
- 18 déc. : marche 4 000 m, saisie
- 25 déc. : 21 000 m, 7 000 s, RPE 5, origine Strava

Aucune course Lab enregistrée.

| Lecture          | Intelligence                                               | Lab / domaine                                              | Écart                                                                |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Volume 7 jours   | `metres7 = 28 000`, 3 séances                              | semaine Performance : `distanceM = 49 000`, 4 courses      | la semaine domaine compte la sortie Strava                           |
| Charge 7 jours   | `charge7 = 520` (280 + 240 ; RPE absent ignoré)            | charge Lab / semaine : `1103` (280 + 240 + 0 + 583 Strava) | Strava et le `?? 0` du RPE absent                                    |
| Athlète, séances | 3                                                          | 5                                                          | Lab compte marche et Strava                                          |
| Athlète, mètres  | 28 000                                                     | 53 000                                                     | même cause                                                           |
| Hub, séances     | 4 (marche encore lue, Strava déjà retiré par l’assembleur) | 5                                                          | Lab ne retire pas Strava dans `lireHub`                              |
| Hub, Strava      | `instantane.stravaExclues = 1`, `hub.stravaExclues = 0`    | pas de compteur Strava                                     | deux compteurs Intelligence déjà divergents                          |
| Prédiction       | `estimeS = null`, cible `null`                             | `estimeS = null`, cible `null`                             | même refus faute de cible ; les sources d’effort restent différentes |
| Signaux          | `historique-court`                                         | `historique-court`                                         | Lab n’a ni ACWR ni monotonie                                         |

Sondes de fonctions pures, hors serveur :

- `chargeFenetre([{ rpe: 5 }, { rpe: 4 }])` rend `9`. La durée manque : la somme des RPE sert encore de repli.
- `chargeFenetre([{ rpe: 5, dureeS: 1800 }, { rpe: 4 }])` rend aussi `9`. Une seule durée manquante fait basculer toute la fenêtre hors Foster.
- `chargeSeance(5, 1800)` rend `150`. Les deux unités ne sont pas comparables.
- `predireCourse` sur la sortie lente du 22 déc. vers 10 km rend `3600` s. Intelligence, sur la sortie rapide du 24 déc., rend `2400` s. Lab prend `retenues[0]` après `versJournal`, donc la plus récente course non doublon, Strava compris. Intelligence choisit le meilleur équivalent 10 km parmi les efforts autorisés, ou un test validé.
- Athlète Lab, trois lignes sans filtre sport ni Strava : 3 séances, 35 000 m. Athlète Intelligence, mêmes lignes avec sport et origine : 1 séance, 10 000 m.

## 7. PR nº 36, lecture seulement

PR : https://github.com/groupealexproservice-crypto/runax-apercu/pull/36  
Branche : `codex/benex-donnees-absentes`  
Tête vérifiée le 26 décembre 2026 : `f7bc620ce21948d14d62bc2283c4eabba22a1d95`.  
Base déclarée : `bdbe6eacf0bf119093fdce2233f761705994f50e`.  
Cette branche Codex n’a pas été modifiée. Sa correction n’est pas reproduite ici.

Constats sur cette tête, sans en reprendre le code :

- `lib/intelligence/charge-interne.ts` est inchangé. `chargeFenetre` additionne encore les RPE seuls quand une durée manque (`return notees.reduce((total, s) => total + (s.rpe ?? 0), 0)`).
- `lib/domain/pilotage.ts` enregistre encore `charge: 0` lorsque la semaine n’est pas suffisante. Le commentaire de la PR dit que ce zéro est un marqueur interne masqué, parce que le champ historique n’accepte pas `null`.

Sur la branche actuelle, hors PR 36 :

- `chargeFenetre` fait le même repli RPE.
- `syntheseHebdo` rend `charge: 0` dès qu’il y a moins de deux efforts notés. Sonde : une séance RPE 6 → `{ charge: 0, suffisant: false, seancesRpe: 1 }`. Semaine vide → `{ charge: 0, suffisant: false }`.

## 8. Convergence progressive proposée

Aucun moteur n’est terminé. La convergence ne doit pas migrer tout le produit d’un coup.

1. **Contrat unique de calcul**, dans le domaine, pas dans une page. Chaque lecture rend `{ valeur, etat }` avec `etat` parmi `complete`, `partielle`, `indisponible`. `valeur` n’est un nombre que si `etat = complete`. Un zéro réel reste `0` seulement dans cet état. Une charge partielle ne devient ni `0`, ni une somme de RPE, ni une somme Foster trouée.
2. **Filtres communs** : Strava exclu de tout calcul d’IA et de toute lecture Performance destinée à l’athlète ; doublon compté une fois ; sport `course` exigé pour les moteurs de course. Une origine ou un sport absent reste indisponible.
3. **Adaptateurs de pages historiques**. `/mon-espace/performance`, `/mon-espace` et le coach continuent d’appeler leurs fonctions actuelles. Un adaptateur traduit le contrat unique vers les champs déjà affichés. Tant que l’adaptateur n’est pas prouvé, la page historique ne change pas de source.
4. **Ordre** : charge de fenêtre, puis volume et filtres, puis prédiction, athlète, hub, signaux. Score, récupération et adaptation restent dans Intelligence jusqu’à preuve persistée et parcours.
5. **Pas de migration générale**. Pas de suppression de `lib/performance-lab/` dans ce jalon. Pas de fusion de PR. La PR 36 reste une branche séparée, à relire sur son commit exact.

## 9. Ce qui n’est pas prouvé

- Aucun parcours navigateur des pages Intelligence et Performance n’a été rejoué pour cet inventaire.
- Les sondes serveur utilisent le stockage JSON temporaire, pas PostgreSQL.
- L’affichage réel de `syntheseHebdo.charge = 0` sur les pages coach et pilotage n’a pas été ouvert ici.
- La PR 36 n’a pas été exécutée localement dans ce livrable. Seuls sa tête, `chargeFenetre` et `syntheseHebdo` ont été lus.
- L’égalité des deux piles après une future convergence n’existe pas encore.

## 10. Suite

Le contrat et les adaptateurs sont dans `docs/science/contrat-benex-scientific-core.md` et `lib/science/`. Cet inventaire n’est pas réécrit.
