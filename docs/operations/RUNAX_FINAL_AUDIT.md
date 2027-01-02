# RUNAX — Audit indépendant (gabarit)

Ce fichier est un gabarit vide pour l’auditeur indépendant. Il ne contient aucun verdict.

## Identification

| Champ                 | À remplir par l’auditeur                   |
| --------------------- | ------------------------------------------ |
| Nom de l’auditeur     |                                            |
| Organisme             |                                            |
| Date du début         |                                            |
| Date de fin           |                                            |
| SHA exact audité      |                                            |
| Branche               |                                            |
| Environnement observé |                                            |
| Dépôt                 | `groupealexproservice-crypto/runax-apercu` |

## Indépendance

| Question                                                | Réponse |
| ------------------------------------------------------- | ------- |
| L’auditeur a-t-il écrit le code audité ?                |         |
| L’auditeur a-t-il un intérêt commercial dans RUNAX ?    |         |
| Les preuves ont-elles été rejouées, ou seulement lues ? |         |

## Périmètre

Cocher seulement ce qui a été réellement examiné.

- [ ] Inventaire git, PR, CI
- [ ] SEC-P0-A
- [ ] SEC-P0-B
- [ ] Version web ordinateur
- [ ] Web mobile
- [ ] Douze domaines
- [ ] Huit moteurs
- [ ] Écart récupération 45 vs 67
- [ ] Intégrations sportives
- [ ] Paiements et facturation
- [ ] Déploiement recette
- [ ] Déploiement production
- [ ] Sauvegardes et restauration
- [ ] Courriels
- [ ] FR / EN
- [ ] Accessibilité
- [ ] Absence de secrets dans le dépôt

## Méthode

| Étape                                               | Fait ? | Preuve jointe |
| --------------------------------------------------- | ------ | ------------- |
| Relire le SHA exact                                 |        |               |
| Relire la CI 4/4                                    |        |               |
| Rejouer les tests convenus                          |        |               |
| Vérifier les drapeaux de paiement                   |        |               |
| Vérifier l’absence de données réelles               |        |               |
| Distinguer test logiciel et validation scientifique |        |               |

## Constats

| Id  | Gravité | Constat | Preuve | Recommandation |
| --- | ------- | ------- | ------ | -------------- |
|     |         |         |        |                |
|     |         |         |        |                |
|     |         |         |        |                |

## Écarts par rapport au tableau de commande

| Document                         | Écart observé |
| -------------------------------- | ------------- |
| `RUNAX_EXECUTIVE_STATUS.md`      |               |
| `RUNAX_FEATURE_MATRIX.md`        |               |
| `RUNAX_SECURITY_STATUS.md`       |               |
| `RUNAX_SCIENTIFIC_VALIDATION.md` |               |
| `RUNAX_COMMERCIAL_READINESS.md`  |               |
| `RUNAX_DEPLOYMENT_STATUS.md`     |               |
| `RUNAX_RELEASE_CHECKLIST.md`     |               |

## Verdict

| Champ                 | Valeur |
| --------------------- | ------ |
| GO / NO-GO recette    |        |
| GO / NO-GO production |        |
| GO / NO-GO paiements  |        |
| Réserves              |        |
| Signature             |        |
| Date                  |        |

## Annexes de l’auditeur

Joindre les journaux, captures sans donnée personnelle, et SHA des commandes rejouées.
