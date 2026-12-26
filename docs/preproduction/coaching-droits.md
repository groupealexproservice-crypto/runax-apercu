# Cycle d’abonnement et droits du coaching

Le coaching humain coûte 35 $ CA par mois avant taxes (`PRIX_ABONNEMENT_HT_CENTS = 3500`).

`lib/domain/droits-coaching.ts` décrit :

- le cycle : aucun, en cours, à jour, impayé, résilié
- le suivi coach-athlète : proposition, accord, programmes publiés, fin
- les droits : tant que Stripe et Shopify sont fermés, le suivi d’aperçu n’exige pas d’abonnement payé
- l’encaissement : toujours faux dans ce lot

Le brouillon de facture reste non émis (`numero: null`, `encaisse: false`).

La page `/mon-espace/coaching` affiche le cycle d’abonnement et rappelle que le suivi d’aperçu n’encaisse rien tant que les paiements sont fermés.
