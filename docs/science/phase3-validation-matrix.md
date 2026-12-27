# Phase III — Matrice de validation scientifique
Annexe proposée au Master Blueprint 2027. Référence candidate 937bbe30 ; contrat SCI-03 e8d66b3e ; preuves SCI-02 49ead571 ; SCI-03 PG 45a06a9 (CI à confirmer). Aucun moteur déclaré validé cliniquement.

## Portes communes
G1 : unité, domaine fini, provenance, fenêtre, version, couverture et abstention explicites.
G2 : oracle indépendant et tests de propriétés, cas limites et données manquantes.
G3 : parité JSON/PG et restitution UI/API ; isolation, consentement courant et retrait.
G4 : validation prospective sur données autorisées, protocole préenregistré, résultats et limites publiés. Pas de seuil clinique implicite.
G5 : surveillance des dérives, version figée, retour arrière et revue humaine des changements.
G1–G3 sont nécessaires à une bêta technique ; G4–G5 nécessaires avant revendication de performance prédictive. La sécurité P0 reste un verrou global indépendant.

| ID | Moteur | Critère exécutable proposé | Évidence / limite |
|---|---|---|---|
| SCI-V01 | Sport Intelligence | même séance canonique et version => mêmes métriques ; doublon sans effet ; absence de données => abstention | SCI-03 charge, couverture à étendre |
| SCI-V02 | Performance Score | score borné, monotone sur composante favorable isolée selon méthode documentée ; poids et données absentes explicites | définir méthode avant test ; pas de score inventé |
| SCI-V03 | Recovery | retrait/expiration masque dérivés ; absence HRV/sommeil ne vaut pas zéro ; changement de source signalé | SEC-P0-A/B bloquants |
| SCI-V04 | Adaptive Training | aucune augmentation automatique sans données suffisantes ; limites de charge configurées et explicables ; validation humaine possible | définir politique et scénarios contradictoires |
| SCI-V05 | Digital Athlete | état reproductible à date donnée ; aucune donnée future ; retrait invalide dérivés ; comparaison à historique autorisé | lecture statistique, pas de jumeau physiologique validé |
| SCI-V06 | Race Predictor | identité, homogénéité, composition Riegel avant arrondi, monotonie, abstention hors domaine | SCI-02 16 tests ; calibration réelle non démontrée |
| SCI-V07 | Risk Monitor | signal non diagnostique ; données absentes => abstention ; aucune probabilité de blessure sans calibration | ACWR descriptif uniquement |
| SCI-V08 | Data Hub | import idempotent, unités SI, source et consentement, isolation, fenêtre civile et changement horaire | imports existants ; connecteurs externes non validés |

## Protocole de calibration prospective
Pour Race Predictor, figer version, horizon et critères d'éligibilité avant observation. Séparer athlètes entre calibration et évaluation, éviter fuite temporelle, conserver prédictions émises avant course. Rapporter effectif, couverture, erreur absolue médiane en secondes et relative, biais signé, quantiles d'erreur, résultats par distance et niveau lorsque effectifs suffisants. Comparer à une référence simple Riegel. Ne pas nommer intervalle de confiance une fourchette heuristique ; évaluer couverture empirique si intervalle prédictif défini. Aucun recrutement ni collecte réelle autorisé par cette annexe.

## Backlog proposé
SCI-V01 à V08 : ChatGPT définit contrats/oracles ; Dot attribue les implémentations ; Codex réserve chemins et produit preuves. Chaque lot fournit SHA, fixtures synthétiques, commande, résultat, limites et statut G1–G5. Aucun pourcentage global sans inventaire et dénominateur approuvés. Aucun changement applicatif dans cette annexe. NO-GO production, zéro dépense.
