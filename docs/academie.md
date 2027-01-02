# Académie

Des modules courts de méthode, lus par la personne, puis vérifiés par un quiz. **Aucune vidéo, aucun certificat, aucune formation
reconnue** : la page le dit. Chaque contenu porte la mention « relecture professionnelle requise ». Les droits par forfait
suivent le contrat `docs/academie-droits-grok-06.md` ; GROK-06 branchera le forfait réel.

## Où

| Page                            | Pour qui                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `/espaces/academy`              | Tous : les cinq parcours, leurs modules, le nombre de questions, et ce qui n'existe pas   |
| `/apprendre`                    | Tous : cours et méthodes écrits                                                           |
| `/mon-espace/academie`          | Une personne connectée : ses modules par parcours, ce qu'elle a lu, l'état de chaque quiz |
| `/mon-espace/academie/[module]` | Une personne connectée : le quiz, la correction, ses essais                               |

## Règles

- **Modules proposés** selon la discipline et le niveau du profil de coureur. « Lu » se marque à la main, une fois le profil (et,
  pour l'effort, une séance notée) en place.
- **Questions** tirées des modules publiés : chaque bonne réponse vient du résumé ou d'une étape, que la correction cite. Rien de
  neuf n'est affirmé dans un quiz. Aucune question ne porte sur la personne ni sur sa santé.
- **Bonnes réponses gardées par le serveur** (`lib/serveur/academie-questions.ts`). Elles ne partent vers le navigateur qu'avec la
  correction. Un test refuse tout composant qui importerait ce fichier.
- **Essai** : gardé, repris, puis envoyé une seule fois. Un second envoi rend le premier résultat. Une réponse manquante est
  nommée. 50 essais gardés par quiz ; les effacer permet de recommencer.
- **Un quiz qui change** prend une nouvelle version : les réponses en cours ne sont pas reprises, les anciens résultats restent.
- **Pour la personne seule** : ni le coach, ni un club, ni l'équipe n'ont de page qui montre un essai. Tout est dans l'export et
  part avec le compte. Aucun classement, aucune série de jours, aucun rappel.
- **Reprise après une sauvegarde** : un essai effacé après elle peut revenir. Il n'ouvre aucun accès.

## Changer une question

Modifier `lib/serveur/academie-questions.ts`, augmenter la `version` du module, puis mettre à jour le contrat de
`tests/unit/academie-quiz.test.ts`. Français et anglais ensemble.

Code : `lib/domain/academie.ts` (modules, parcours), `lib/domain/academie-lecons.ts` (leçons débutant, intermédiaire, avancé),
`lib/domain/academie-droits.ts` (forfaits), `lib/domain/academie-progression.ts` (correction), `lib/serveur/academie.ts`
(essais). Preuves : `tests/unit/academie-quiz.test.ts`, `tests/unit/academie-droits.test.ts`,
`tests/partages/academie-serveur.ts` (JSON et PostgreSQL), `tests/unit/pages-academie.test.ts`, `tests/e2e/academie.spec.ts`.

## Production humaine encore requise

Les vidéos de technique, d’échauffement et de préparation physique ne sont pas tournées. La relecture en santé, en préparation
physique et en nutrition du sport n’est pas consignée. La gestion administrative des contenus n’est pas ouverte.
