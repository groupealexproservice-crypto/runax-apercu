# CHRONO-MINUTES-01 — contre-vérification indépendante

Base exacte `937bbe30a32aa706906d29ee9a587b0e81dba5be`, [attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8117180760). Le commit local ChatGPT `7ec0fd27806c674452910394c5758aa79b178395` annoncé dans #46 n'a pas été récupéré ; ce patch et ses tests sont indépendants, aucune équivalence de blobs présumée.

## Reproduction et correction

Sur le candidat exact, 4/5 nouveaux tests échouent : `clock(60000)` donne `1000:00`, mais `duration` refuse, contrairement à `16:40:00`. Le journal réel JSON refuse donc la valeur valide avant écriture. Un seul changement de regex : alternatives explicites `m:ss` (1 à 4 chiffres minutes cumulées) et `h:mm:ss` (1 à 3 chiffres heures, minutes/secondes 00–59). Pas de changement de `clock`, format horaire existant, GPX, moteur scientifique ou limite journal `DUREE_MAX_S=72*3600`. Le parseur reste un parseur générique : 4320:01 est syntaxiquement valide, mais `validerSortie` le refuse comme `72:00:01`. Aucun zéro, négatif, décimal, 5 chiffres minutes ou 4 chiffres heures. Les anciennes représentations horaires sont préservées (999:59:59 syntaxiquement accepté, refus journal).

Appels effectifs exacts : `lib/domain/sorties.ts:195` valide durée puis plafond, `lib/actions/journal.ts` appelle validation avant `creerSortie`/`modifierSortie` pour saisie/import/suivi. `lib/serveur/plans-enregistres.ts:189` parse cible s/km puis `intervals` ; `lib/actions/plans.ts:155` parse chaque temps de répétition puis `compare`, `clock` ligne165 affiche allure réelle. Aucun autre appel métier identifié. Les nouvelles représentations en minutes ne rendent possible aucune grandeur numérique qui n'était déjà représentable en h:mm:ss pour ces deux appelants ; pas de changement d'unités ou de bornes supplémentaires ici. Le formulaire journal et l'édition utilisent `formaterTemps` pour relecture horaire, pas `clock`. Aucun changement d'interface/GPX.

## Preuves et limites

5/5 nouveaux après correctif, 83/83 ciblés (fusion/GPX, sorties, plans et actions). Aller-retour exhaustif pour chaque seconde entière 1 à 259200. Trois vraies sorties JSON synthétiques avec 59999, 60000, 259200 s, total exact 379199 s, trois séances et compte B vide. Même suite PG préparée, parcours navigateur desktop/mobile vérifie saisie à 1000:00, 4320:00, relecture en 16:40:00 et 72:00:00, refus 4320:01 et journal sans sortie invalide. Aucun résultat PG/navigateur présumé avant CI. Aucun changement candidat, branche ChatGPT, production, activation, coût ou fusion. PR diagnostique brouillon uniquement ; NO-GO maintenu.

Régression locale : 2193/177 unité, TypeScript, ESLint ciblé, Prettier et diff-check réussis ; 5 PG collectés/sautés faute de serveur local et 2 parcours navigateur découverts (pas de Chromium local exécuté). Les quatre contrôles réels auront leur propre SHA de preuve.
