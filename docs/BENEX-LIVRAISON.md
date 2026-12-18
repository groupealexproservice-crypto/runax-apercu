# BENEX ATHLETIC · Livraison du 18 décembre 2026

[Audit et matrice des huit espaces](BENEX-ETAT.md) · [Accueil](https://runax.ca) · [Outils](https://benex-athletic-production.up.railway.app/fr) · [Allures en anglais](https://benex-athletic-production.up.railway.app/en)

## Périmètre public

Shopify conserve le domaine et les contrats existants. Le thème actif « Copie de RUNAX – Aperçu LinkedIn Alexandre » présente la marque, le coaching sur demande et les liens externes. La section vêtements reste désactivée. Les pages secondaires, les widgets historiques et les redirections exigent encore une revue. Le référencement public complet reste à ouvrir après validation des contenus.

Railway sert seulement plateforme/ (Astro et Preact, nginx non privilégié). Les séances, plans et cours de ce site utilisent le navigateur. Effacer son stockage peut effacer la progression. Aucun transfert automatique vers app/ ou entre appareils. Les projets de préproduction privée et de production sont distincts. Surveiller la fin du crédit d’essai avant toute dépense.

## Changements depuis l’audit

- PR 10 vers codex/benex-athletic-20261218, fusion 5405154. Correctifs de dépendances, inscription discrète, second facteur TOTP provisionné par configuration, refus de réutilisation, fermeture des accès boutique. Double authentification 🟠 en attente de déploiement privé, d’enrôlement autonome et de récupération. Les droits de l’équipe exigent une adresse confirmée et un second facteur en production.
- Lot paiement en revue. Vérification de signature, devise, prix, quantité, remises, statut payé, doublons par commande et annulations liées. Les cas ambigus renvoient a_verifier. Il manque une file de traitement durable et une réconciliation avec les contrats. Le calcul historique à 31 jours ne doit pas servir de calendrier de facturation mensuelle.
- Shopify conserve le produit BENEX-COACH-35-CAD à 35 CAD, sans expédition, en brouillon avec forfait obligatoire. Aucun contrat mensuel activé. Ne pas remplacer le Club historique ni activer une vente ponctuelle.

## Reproduction

Node 24, npm et Chromium Playwright. Utiliser une copie de travail propre et uniquement des comptes fictifs. Exécuter chaque bloc depuis la racine.

```sh
cd plateforme
npm ci
npm run lint && npm test && npm run build
node scripts/verif-liens.mjs && npm run verif:marque && npm run verif:seo
npx playwright install chromium
CI=1 npm run test:e2e -- --workers=4
```

```sh
cd app
npm ci
npm test
NODE_PATH=../plateforme/node_modules npm run parcours
npm start
```

Pour le mobile, dans app/mobile, exécuter npm ci puis npm run configurer avec BENEX_APP_ORIGIN défini sur l’origine HTTPS définitive des comptes. Conserver les identifiants natifs existants. Vérifier permissions, GPS en arrière-plan, appareils physiques, achats numériques, confidentialité et signatures. Aucun envoi aux boutiques sans accord.

## Exploitation

1. Créer une branche depuis la branche de livraison, ouvrir une PR et vérifier les tests. Pour Railway, racine /plateforme, Dockerfile, SITE_URL égal à l’origine du site, port 8080, sonde /fr. La construction vérifie lint, tests, compilation, liens, marque et SEO. Tester la révision en préproduction puis fusionner par PR et contrôler le SHA déployé. Les contrôles navigateur restent à imposer automatiquement avant chaque promotion.
2. Vérifier la signature sur /fr, le titre sur /fr/plan et le résultat 5:00 min/km, 8:03 min/mile, 2:00 par 400 m sur /en pour 5 km en 25 min. Vérifier les liens depuis runax.ca. En cas de régression, redéployer la dernière image statique vérifiée et contrôler ces trois pages. Ne jamais restaurer les données avec l’image statique.
3. Pour le futur service séparé app/, consulter [l’installation](../app/deploy/INSTALLATION.md). Prévoir un seul processus SQLite avec stockage persistant RUNAX_DONNEES, RUNAX_ENV=production, RUNAX_ORIGINE en HTTPS, RUNAX_COOKIE_SECURE=1, RUNAX_COURRIEL_MODE=resend, RESEND_API_KEY et RUNAX_COURRIEL_EXPEDITEUR vérifié. Définir RUNAX_ADMINS, RUNAX_COACHS et BENEX_TOTP_JSON (adresses normalisées vers secrets Base32 individuels de 32 caractères) dans le coffre de secrets. Réserver RUNAX_CLE_CHIFFREMENT aux connexions externes. Ne jamais consigner les valeurs. Planifier les sauvegardes chiffrées hors hôte et tester une restauration isolée avant ouverture.
4. Après configuration du contrat, renseigner RUNAX_SHOPIFY_DOMAINE_INTERNE, RUNAX_SHOPIFY_WEBHOOK_SECRET, RUNAX_COACH_COURRIEL, BENEX_SKU_COACHING_35 et BENEX_URL_COACHING_35. Valider /api/webhooks/shopify sur données de test. Tester échéances calendaires, renouvellement refusé, reçus, taxes, annulation et remboursement complet ou partiel avant tout encaissement. Prévoir la surveillance des erreurs et la revue des droits ainsi que des textes FR et EN.

## Résultats observés

301 tests applicatifs réussis. 133 tests unitaires du site réussis. 248 tests navigateur réussis et 58 ignorés. Le parcours Chromium de l’application a validé 35 étapes, produit 97 captures et signalé zéro erreur JavaScript ou console. Positions simulées et cartes fictives. Les audits npm de l’application, du mobile et du site ne signalaient plus de vulnérabilité connue lors du contrôle. Ces résultats ne prouvent ni un paiement bancaire ni une conformité juridique ou WCAG.

La préproduction f336d19 a passé le contrôle Railway baad7535-8ac6-4d6b-9276-7f825a665a5f. La version publique précédente e74681c reste le point de retour vérifié. La V1 commerciale demeure bloquée. Voir les priorités de l’audit pour V2 et V3.

Railway a déployé 5405154 en production sous la référence 60bce064-3031-4c9e-a46f-a2780473a53e. Le contrôle navigateur associé porte la référence a0759948-0f84-4328-88af-68a420017cb8.
