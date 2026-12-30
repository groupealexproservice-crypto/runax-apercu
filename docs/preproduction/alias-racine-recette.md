# Alias et aperçu de recette

L'alias `RUNAX_RECETTE_ALIAS_HOTE=runax.ca` exige `RUNAX_RECETTE_DOMAINE_TECHNIQUE` (hôte Railway technique exact). L'identité Next reste technique ; le portail vérifie Host et HTTPS puis traduit l'origine des écritures seulement si elle correspond à l'alias exact. Les redirections restent sur l'origine publique, les cookies host-only et la garde préproduction inchangée.

`RUNAX_RECETTE_ACCUEIL_PUBLIC=true` ne fonctionne qu'avec l'alias explicite. Il ouvre GET/HEAD des pages accueil et présentation des espaces en FR/EN, et les seuls actifs statiques présents dans le build. Aucune API, écriture, action React, requête RSC, inscription ou page privée anonyme. Les cookies du visiteur ne sont pas relayés et les cookies de réponse sont supprimés sur cette surface. Les liens de l'aperçu chargent leur destination en entier ; les espaces protégés demandent toujours Basic puis connexion fictive. L'aperçu n'est ni une ouverture commerciale ni une validation SEC-P0-A/B. Sans ce drapeau, toutes les requêtes restent authentifiées.

Pas de DNS ni déploiement dans cette branche ; sauvegarder la zone, préserver les courriels, vérifier TLS et les limites de l'offre Railway avant toute bascule. Le domaine technique reste fermé sous alias. Aucun frais autorisé.
