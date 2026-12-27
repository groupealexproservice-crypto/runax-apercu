# CHARGE-ACTIVITES-01 — contre-vérification indépendante

Base figée : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. La contribution locale ChatGPT annoncée au registre #46 (8120124991) n'est pas accessible ; aucun import ni présomption de validation.

## Preuve indépendante

Le seul lecteur de `textesEspaces[langue].totaux` est `BlocCharge` dans `components/ecosysteme/pages.tsx`. Il lit le vrai journal du compte courant et appelle `syntheseCharge`. Celle-ci compte les activités dédoublonnées, tous sports, et toutes leurs durées ; les distances et la comparaison des semaines civiles concernent les kilomètres courus uniquement. Une marche la semaine précédente n'empêche donc pas le code `reprise` si la semaine actuelle contient des kilomètres courus et la précédente aucun.

Trois échecs avant correction sur le stockage JSON réel (création de sorties, lecture et calcul non simulés) : journal vide anglais « No runs in the log yet. », marche seule comptée comme « Runs in the log », et reprise après la marche précédente décrite en français comme une semaine sans sortie. Les assertions numériques précèdent celles des textes : elles passent déjà sur la base. Les nouveaux tests vérifient 3 entrées réelles (marche 2500 m/1800 s le 20 décembre, course 5000 m/1800 s le 27 et copie dédoublonnée), 2 activités, 5000 m courus, 3600 s, 5000 m sur la semaine actuelle et zéro sur les deux fenêtres précédentes. Chaque fenêtre de 7 jours contient exactement une séance de 30 minutes, charge 150 à RPE 5, avec 0/5000 m courus respectivement. Le compte B reste vide. Le journal vide et la marche seule conservent les codes et nombres historiques, sans donner à zéro le sens d'une donnée manquante.

Seuls six libellés FR/EN de `lib/i18n/textes/espaces.ts` changent : activités au journal, aucune activité enregistrée, reprise de course après une semaine sans kilomètres courus enregistrés. Aucun changement de conditions, calculs, seuils, score, moteur, stockage, données historiques, consentement ni composant. « Enregistrés » ne suppose pas un repos mesuré ni une absence réelle de pratique.

## Portée des autres lecteurs

- Les autres lectures de `textesEspaces` concernent navigation, état, stages et aide, pas ces totaux. Les récaps utilisent `courses(comptees)` (intention course à pied distincte).
- À examiner séparément : `app/mon-espace/page.tsx` affiche `sorties.length` et `sorties[0]` (entrées brutes, non seulement la course), avec « Runs in your log »/« Latest run » en anglais (`lib/i18n/textes/espace.ts`). `app/mon-espace/coach/page.tsx` affiche également `sorties.length` avec « Runs in the log » (`lib/i18n/textes/espace-coach.ts`). Ces compteurs n'ont pas exactement le même contrat que BlocCharge.
- `app/mon-espace/performance/page.tsx` utilise `uneFois(sorties)` pour les activités du jour et leurs durées, mais « Today: {n} run(s) » en anglais (`lib/i18n/textes/performance.ts`). Le titre général et la légende du tableau, eux, distinguent déjà kilomètres courus, durée et charge tous sports. Ces trois autres surfaces sont hors de cette correction et nécessitent réservation/test propres avant modification.

## Validation

3/3 rouges puis 3/3 verts ; 17/17 ciblés avec comptage et performance. Les wrappers PostgreSQL réutilisent les mêmes fixtures. Le parcours Playwright utilise réellement le serveur bilingue existant (port 3101) sur les deux stockages, crée trois entrées via formulaire, vérifie leur présence, recharge FR puis EN : cinq totaux exacts, libellés et reprise, ainsi que les deux lignes exactes du tableau Performance (1 séance, 30 min, 150, 0 sans effort, 0/5 km). Le journal vide est également vérifié dans les deux langues. Les assertions de texte utilisent la normalisation des espaces de Playwright ; pas de regex fragile. PostgreSQL et navigateur réels restent à constater sur CI exacte (pas d'instance locale). Aucun merge, déploiement, frais, activation ou changement du candidat.
