# ALLURE-ARRONDI-01 — contre-vérification indépendante

Base `937bbe30a32aa706906d29ee9a587b0e81dba5be`, [attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8118323164). Le commit privé ChatGPT 8343757a n'a pas été récupéré ; correction et preuves indépendantes, pas d'identité de patch supposée.

## Preuve et correction

Avant : 2/3 tests rouges sur copie exacte, `indicateurs(4400,891)` retourne 202.49999999999997 s/km puis `3:22 /km` au lieu de 202,5 et `3:23 /km`. Les services réels JSON `journalDe` et `sortieCommunautaire` rendent aussi 3:22. Les témoins volume, durée et charge RPE 5 = 74 points sont verts, A/B et partage inchangés. Après : 3/3 verts. La formule est identique algébriquement (secondes × 1000 / mètres) ; multiplication avant division pour ne pas perdre la demi-seconde ; repli sur l'ordre préexistant quand le numérateur n'est pas fini (évite un nouveau débordement hors domaine, `Number.MAX_VALUE` témoin). Zéros/négatifs rendent null et « — » comme avant ; entrées non finies gardent l'abstention d'affichage existante, aucune nouvelle validation des données brutes. Journal réel borné à 300 km/72 h, aucune modification du domaine ou de la vitesse/charge.

Contrôle arithmétique indépendant, non exhaustif : 8 019 000 couples `m=100..300000` pas 100 et `s=1..259200` pas 97. Oracle entier `floor((2*s*1000+m)/(2*m))`, comparé à Math.round(s/(m/1000)) puis Math.round(s*1000/m) : 301 écarts anciens, zéro nouveau. Ce n'est pas une validation scientifique.

## Consommateurs

`lib/serveur/journal.ts:91` (`versDetail`) et `lib/serveur/communaute.ts:167` (`carteDe`) seuls consommateurs effectifs d'indicateurs : pages journal/détail, communauté, cartes/records/coach qui reprennent le libellé. Récap `lireRecap` emploie `versJournal` mais `recapDe` n'affiche pas d'allure moyenne, cumule mètres/secondes, preuves réelles privé et partageable inchangées (4 400 m, 891 s, 1 sortie). Classement de records `recordsDuJournal` utilise sa propre division de comparaison non arrondie : préservée ; aucune affirmation de correction des égalités flottantes de ce classement. Import/GPX, calculateur et huit moteurs ont des voies distinctes, aucun code changé. Aucun nouveau coefficient ou arrondi de charge.

Régression locale : 32/32 ciblés (4 suites), 2191/177 unité, TS, ESLint ciblé, format/diff verts. 3 PG collectés/sautés (pas de serveur local), deux E2E découverts : formulaire réel 4,4 km/14:51/RPE5, détail et journal 3:23, charge74, récap 4,4 km. Aucun navigateur local exécuté ni preuve PG présumée. PR diagnostique DRAFT sur base isolée exacte, quatre CI standard. NO-GO, aucune fusion, activation, dépense ou production.
