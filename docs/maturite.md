# Maturité : douze domaines et huit moteurs

Page produite par `tests/maturite.ts` et vérifiée par `tests/unit/maturite.test.ts`. Ne pas la modifier à la main.

La part est le nombre de critères remplis sur le nombre de critères applicables, sans pondération. Elle ne dit rien de la qualité, de la valeur financière ni de la validité scientifique. Un critère rempli cite un fichier du dépôt ; le résultat des tests se lit dans la CI du commit. **Aucun domaine n’est en service, aucun moteur n’est validé scientifiquement.**

## Domaines

| Nom               | Critères remplis | Part | Ce qui manque                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Dépend de                                                                       |
| ----------------- | ---------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Athlete           | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Zones propres à la personne ; passeport de carrière en aperçu fermé. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                         | Comptes, journal                                                                |
| Coach             | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Paiement coupé ; durée de garde d’un suivi terminé à décider. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                | Athlete, accords de partage ; Stripe pour la vente                              |
| Performance Lab   | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Écran des mesures ; stratégie de course en aperçu fermé. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Journal, moteurs                                                                |
| Health & Recovery | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Deux lectures de récupération à départager par une personne qualifiée. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                       | Accords santé et récupération, relecture qualifiée                              |
| Nutrition         | 5 / 8            | 63 % | Toutes les fonctions demandées sont présentes : Historique des déclarations. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Relecture par une ou un nutritionniste ; accord particulier avant tout stockage |
| Academy           | 6 / 11           | 55 % | Données gardées à l’identique en JSON et PostgreSQL : Modules lus gardés dans le profil ; aucun test PostgreSQL propre à l’Academy. Accès d’une autre personne refusé, avec test : Aucun test propre à l’Academy. Toutes les fonctions demandées sont présentes : Vidéos à tourner ; suivi des connaissances : règles seules. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                | Contenus, vidéos                                                                |
| Community         | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Liste des fonctions attendues à confirmer. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Modération, décision d’ouverture                                                |
| Events            | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Aucun calendrier officiel relié ; aucune inscription à une course. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                           | Community, Performance Lab                                                      |
| Camps             | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Aucun stage réel écrit ; ni inscription ferme, ni liste d’attente, ni paiement. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                              | Lieu, dates, prix, assurance, contrat                                           |
| Marketplace       | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Catalogue et commandes ; seuls les partenaires existent. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Contrats de vente ; paiement interdit                                           |
| Enterprise        | 1 / 11           | 9 %  | Page dans l’application : Aucune page. Page en français et en anglais : Dépend de la page. Données gardées à l’identique en JSON et PostgreSQL : Aucune table. Accès d’une autre personne refusé, avec test : Modèle d’essai seulement, hors application. Parcours testé dans un navigateur, ordinateur et mobile : Aucun parcours. Contrôle d’accessibilité automatique dans ce parcours : Dépend du parcours. Export et suppression du compte couverts : Dépend des données. Toutes les fonctions demandées sont présentes : Tout l’espace d’organisation. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis | Rôles d’organisation, contrat                                                   |
| Data Hub          | 8 / 11           | 73 % | Toutes les fonctions demandées sont présentes : Aucune montre reliée ; accès pour des tiers : modèle d’essai. Relu par une personne qualifiée : Aucune relecture qualifiée consignée. En service : Rien n’est en service ; feu vert écrit requis                                                                                                                                                                                                                                                                                                                                                                                                                                                | Contrats avec les fabricants de montres                                         |

### Athlete

- [x] Règles écrites et testées : `tests/unit/tableau-athlete.test.ts`
- [x] Page dans l’application : `app/mon-espace/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/journal-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/journal-serveur.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/premier-parcours.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/premier-parcours.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/protection-donnees.ts`
- [ ] Toutes les fonctions demandées sont présentes : Zones propres à la personne ; passeport de carrière en aperçu fermé
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Coach

- [x] Règles écrites et testées : `tests/unit/coaching.test.ts`
- [x] Page dans l’application : `app/mon-espace/coach/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/coach/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/coaching-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/sec-p1c-coach-revocation.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/coaching.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/coaching.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/identites-suivi.ts`
- [ ] Toutes les fonctions demandées sont présentes : Paiement coupé ; durée de garde d’un suivi terminé à décider
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Performance Lab

- [x] Règles écrites et testées : `tests/unit/performance-lab.test.ts`
- [x] Page dans l’application : `app/mon-espace/performance/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/performance/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/performance-lab-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/lab-revocation.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/laboratoire.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/laboratoire.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/performance-lab-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Écran des mesures ; stratégie de course en aperçu fermé
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Health & Recovery

- [x] Règles écrites et testées : `tests/unit/fraicheur-bilan.test.ts`
- [x] Page dans l’application : `app/mon-espace/pilotage/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/pilotage/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/versions-accord-recuperation.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/sec-p0a-consentement-alertes.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/consentement-intelligence.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/coaching.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/sec-p0a-consentement-alertes.ts`
- [ ] Toutes les fonctions demandées sont présentes : Deux lectures de récupération à départager par une personne qualifiée
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Nutrition

- [x] Règles écrites et testées : `tests/unit/nutrition-declaree.test.ts`
- [x] Page dans l’application : `app/outils/nutrition/page.tsx`
- [x] Page en français et en anglais : `app/outils/nutrition/page.tsx`
- [ ] Données gardées à l’identique en JSON et PostgreSQL : sans objet, rien n’est gardé
- [ ] Accès d’une autre personne refusé, avec test : sans objet, rien n’est gardé
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/calendrier-nutrition.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/calendrier-nutrition.spec.ts`
- [ ] Export et suppression du compte couverts : sans objet, rien n’est gardé
- [ ] Toutes les fonctions demandées sont présentes : Historique des déclarations
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Academy

- [x] Règles écrites et testées : `tests/unit/academie.test.ts`
- [x] Page dans l’application : `app/mon-espace/academie/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/academie/page.tsx`
- [ ] Données gardées à l’identique en JSON et PostgreSQL : Modules lus gardés dans le profil ; aucun test PostgreSQL propre à l’Academy
- [ ] Accès d’une autre personne refusé, avec test : Aucun test propre à l’Academy
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/langues.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/langues.spec.ts`
- [x] Export et suppression du compte couverts : `tests/unit/academie.test.ts`
- [ ] Toutes les fonctions demandées sont présentes : Vidéos à tourner ; suivi des connaissances : règles seules
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Community

- [x] Règles écrites et testées : `tests/unit/communaute.test.ts`
- [x] Page dans l’application : `app/communaute/page.tsx`
- [x] Page en français et en anglais : `app/communaute/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/communaute-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/clubs-serveur.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/clubs.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/clubs.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/communaute-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Liste des fonctions attendues à confirmer
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Events

- [x] Règles écrites et testées : `tests/unit/competition-calendar.test.ts`
- [x] Page dans l’application : `app/mon-espace/calendrier/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/calendrier/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/calendrier.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/calendrier.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/calendrier-nutrition.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/calendrier-nutrition.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/performance-lab-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Aucun calendrier officiel relié ; aucune inscription à une course
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Camps

- [x] Règles écrites et testées : `tests/unit/camps-interet.test.ts`
- [x] Page dans l’application : `app/espaces/camps/page.tsx`
- [x] Page en français et en anglais : `app/espaces/camps/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/stages-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/stages-serveur.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/stages.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/stages.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/stages-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Aucun stage réel écrit ; ni inscription ferme, ni liste d’attente, ni paiement
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Marketplace

- [x] Règles écrites et testées : `tests/unit/partenaires.test.ts`
- [x] Page dans l’application : `app/partenaires/page.tsx`
- [x] Page en français et en anglais : `app/partenaires/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/partenaires-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/partenaires-serveur.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/partenaires.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/partenaires.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/partenaires-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Catalogue et commandes ; seuls les partenaires existent
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Enterprise

- [x] Règles écrites et testées : `tests/unit/enterprise-mvp01-roles.test.ts`
- [ ] Page dans l’application : Aucune page
- [ ] Page en français et en anglais : Dépend de la page
- [ ] Données gardées à l’identique en JSON et PostgreSQL : Aucune table
- [ ] Accès d’une autre personne refusé, avec test : Modèle d’essai seulement, hors application
- [ ] Parcours testé dans un navigateur, ordinateur et mobile : Aucun parcours
- [ ] Contrôle d’accessibilité automatique dans ce parcours : Dépend du parcours
- [ ] Export et suppression du compte couverts : Dépend des données
- [ ] Toutes les fonctions demandées sont présentes : Tout l’espace d’organisation
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

### Data Hub

- [x] Règles écrites et testées : `tests/unit/connecteurs.test.ts`
- [x] Page dans l’application : `app/mon-espace/connexions/page.tsx`
- [x] Page en français et en anglais : `app/mon-espace/connexions/page.tsx`
- [x] Données gardées à l’identique en JSON et PostgreSQL : `tests/postgres/connecteurs-serveur.test.ts`
- [x] Accès d’une autre personne refusé, avec test : `tests/partages/connecteurs-serveur.ts`
- [x] Parcours testé dans un navigateur, ordinateur et mobile : `tests/e2e/connecteurs.spec.ts`
- [x] Contrôle d’accessibilité automatique dans ce parcours : `tests/e2e/connecteurs.spec.ts`
- [x] Export et suppression du compte couverts : `tests/partages/connecteurs-serveur.ts`
- [ ] Toutes les fonctions demandées sont présentes : Aucune montre reliée ; accès pour des tiers : modèle d’essai
- [ ] Relu par une personne qualifiée : Aucune relecture qualifiée consignée
- [ ] En service : Rien n’est en service ; feu vert écrit requis

## Moteurs

| Nom               | Critères remplis | Part | Ce qui manque                                                                                                                                                                                                                                                                                                                   | Dépend de                                 |
| ----------------- | ---------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Intelligence      | 7 / 10           | 70 % | Toutes les entrées attendues sont lues : Réunit les sept autres ; mêmes manques. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique                                                                            | Les sept autres moteurs                   |
| Digital Athlete   | 6 / 10           | 60 % | Lecture testée dans un navigateur : Aucune vérification propre à ce moteur. Toutes les entrées attendues sont lues : Habitudes, contraintes et préférences. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique | Journal, profil de coureur, tests validés |
| Race Predictor    | 6 / 10           | 60 % | Lecture testée dans un navigateur : Aucune vérification propre à ce moteur. Toutes les entrées attendues sont lues : Dénivelé, météo et terrain. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique            | Journal, tests, course visée              |
| Performance Score | 6 / 10           | 60 % | Lecture testée dans un navigateur : Aucune vérification propre à ce moteur. Toutes les entrées attendues sont lues : Tests validés et discipline. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique           | Journal avec effort ressenti              |
| Recovery Index    | 7 / 10           | 70 % | Toutes les entrées attendues sont lues : Fréquence cardiaque et variabilité. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique                                                                                | Accord récupération, bilans               |
| Risk Monitor      | 7 / 10           | 70 % | Toutes les entrées attendues sont lues : Antécédents ; volontairement non lus. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique                                                                              | Journal, bilans avec accord               |
| Adaptive Training | 6 / 10           | 60 % | Lecture testée dans un navigateur : Aucune vérification propre à ce moteur. Toutes les entrées attendues sont lues : Contenu du plan enregistré. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique            | Séances prévues, charge, bilans           |
| Data Hub          | 6 / 10           | 60 % | Lecture testée dans un navigateur : Aucune vérification propre à ce moteur. Toutes les entrées attendues sont lues : Montres. Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée. Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique                               | Journal, imports                          |

### Intelligence

- [x] Calcul écrit : `lib/intelligence/moteur.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/intelligence.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [x] Lecture testée dans un navigateur : `tests/e2e/consentement-intelligence.spec.ts`
- [ ] Toutes les entrées attendues sont lues : Réunit les sept autres ; mêmes manques
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Digital Athlete

- [x] Calcul écrit : `lib/intelligence/athlete-numerique.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/intelligence.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [ ] Lecture testée dans un navigateur : Aucune vérification propre à ce moteur
- [ ] Toutes les entrées attendues sont lues : Habitudes, contraintes et préférences
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Race Predictor

- [x] Calcul écrit : `lib/intelligence/prediction-course.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/sci02-riegel-references.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [ ] Lecture testée dans un navigateur : Aucune vérification propre à ce moteur
- [ ] Toutes les entrées attendues sont lues : Dénivelé, météo et terrain
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Performance Score

- [x] Calcul écrit : `lib/intelligence/performance-score.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/score-comparabilite-invariant.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [ ] Lecture testée dans un navigateur : Aucune vérification propre à ce moteur
- [ ] Toutes les entrées attendues sont lues : Tests validés et discipline
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Recovery Index

- [x] Calcul écrit : `lib/intelligence/recovery-index.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/audit-8-moteurs-recuperation-distinction.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [x] Lecture testée dans un navigateur : `tests/e2e/consentement-intelligence.spec.ts`
- [ ] Toutes les entrées attendues sont lues : Fréquence cardiaque et variabilité
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Risk Monitor

- [x] Calcul écrit : `lib/intelligence/risque.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/sci03-charge-references.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [x] Lecture testée dans un navigateur : `tests/e2e/sci01-signaux-rpe.spec.ts`
- [ ] Toutes les entrées attendues sont lues : Antécédents ; volontairement non lus
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Adaptive Training

- [x] Calcul écrit : `lib/intelligence/adaptatif.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/audit-8-moteurs-journal-strava.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [ ] Lecture testée dans un navigateur : Aucune vérification propre à ce moteur
- [ ] Toutes les entrées attendues sont lues : Contenu du plan enregistré
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique

### Data Hub

- [x] Calcul écrit : `lib/intelligence/hub.ts`
- [x] Formules, coefficients et limites documentés : `docs/science/formules-huit-moteurs.md`
- [x] Tests automatiques : `tests/unit/intelligence.test.ts`
- [x] S’abstient si une donnée manque, avec test : `tests/unit/intelligence-moteurs.test.ts`
- [x] Même lecture en JSON et PostgreSQL : `tests/postgres/huit-moteurs-serveur.test.ts`
- [x] Affiché avec ses limites, dans les deux langues : `app/mon-espace/intelligence/page.tsx`
- [ ] Lecture testée dans un navigateur : Aucune vérification propre à ce moteur
- [ ] Toutes les entrées attendues sont lues : Montres
- [ ] Comparé à des données réelles, avec accord : Aucune donnée réelle utilisée
- [ ] Validé par une personne qualifiée en sciences du sport : Aucune validation scientifique
