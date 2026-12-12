# RUNAX — plateforme de course à pied

Plateforme francophone (Montréal) pour apprendre à courir, s'entraîner avec méthode et prendre soin de son corps :
cours, vidéothèque, plans d'exemple, outils de calcul, repères santé et communauté. Piste, route et trail.

> **État : aperçu non publié.** Rien n'est en ligne officiellement, aucun paiement n'est actif, aucun déploiement n'a été fait.
> Le site est en `noindex` tant que `NEXT_PUBLIC_INDEXABLE` n'est pas `true`.

## Ce qui fonctionne aujourd'hui

| Zone                                                                          | État                                                        |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Pages de contenu (six fiches de cours, méthodes, santé, athlète, FAQ, légal)  | Publiées en aperçu                                          |
| Chronomètre, minuteur d'intervalles, calculateur d'allure (estimation Riegel) | Fonctionnels, calculs dans le navigateur                    |
| Import de sortie GPX, TCX, FIT                                                | Fonctionnel, analyse locale, rien n'est envoyé              |
| Générateur de plan                                                            | Plans **d'exemple** uniquement, à valider par un entraîneur |
| Vidéothèque                                                                   | Catalogue avec états réels ; **aucune vidéo publiée**       |
| Abonnement 35 $ CA HT (40,24 $ TTC au Québec)                                 | Affiché, **paiement non activé**                            |
| Bandeau de témoins, Alex (désactivé par défaut)                               | Fonctionnels                                                |
| Comptes, profils, partage de sorties, communauté                              | **Non construits** (voir `docs/feuille-de-route.md`)        |
| Connexions aux montres (Garmin, COROS, Polar, Suunto, Strava)                 | **Non connectées**                                          |
| Application mobile (App Store, Google Play)                                   | **Non publiée**                                             |

## Démarrer

```bash
npm ci
cp .env.example .env.local      # puis renseigner au besoin ; aucun secret n'est requis pour l'aperçu
npm run dev                     # http://localhost:3000
```

## Commandes

| Commande                      | Rôle                                                                    |
| ----------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                 | Serveur de développement                                                |
| `npm run build` / `npm start` | Build de production et serveur                                          |
| `npm run lint`                | ESLint (règles Next.js, `no-explicit-any` en erreur)                    |
| `npm run typecheck`           | TypeScript en mode strict                                               |
| `npm run format:check`        | Prettier                                                                |
| `npm test`                    | Tests unitaires (domaine, carte du site)                                |
| `npm run verif`               | Logo officiel (empreinte), termes interdits, prix                       |
| `npm run e2e`                 | Tests de bout en bout : chaque page répond 200, analyse axe WCAG 2.2 AA |
| `npm run qualite`             | Lint, typecheck, tests, vérification de marque et build                 |

## Structure

- `app/` : routes (App Router), styles (`app/styles/*.css`), polices locales (`app/fonts/`).
- `app/[...slug]/` : pages de contenu rendues depuis le registre `lib/contenu/`.
- `components/` : composants d'interface, outils, layout (en-tête, pied, bandeau, Alex).
- `lib/domain/` : logique pure et testée (temps, allures, Riegel, intervalles, chrono, taxes, plan, vidéothèque, traces GPX/TCX/FIT).
- `lib/contenu/` : textes des pages et catalogue de vidéos. Toute page publiée y figure et dans `lib/navigation.ts`.
- `proxy.ts` : adresses françaises et en-têtes de sécurité (CSP à nonce).
- `scripts/verif-marque.mjs` : garde-fous de marque et de contenu.
- `docs/` : architecture, déploiement, conformité, points à confirmer, feuille de route.

## Règles de contenu

- Aucune fausse photo, aucun faux témoignage, aucune vidéo présentée comme tournée.
- Les allures cibles ne sont confirmées que si le coach les a validées.
- Les éléments de santé sont de l'information générale, jamais un diagnostic.
- Les données importées restent dans le navigateur ; les données issues de Strava ne sont jamais affichées à d'autres personnes ni utilisées par l'IA.
- Aucun secret dans le dépôt : les clés vont dans les variables d'environnement serveur (voir `.env.example`, noms seulement).

## Documentation

- [Architecture](docs/architecture.md)
- [Déploiement](docs/deploiement.md)
- [Conformité (Loi 25, santé, données)](docs/conformite.md)
- [Points à confirmer avant publication](docs/a-confirmer.md)
- [Feuille de route : phases 2 et 3](docs/feuille-de-route.md)

## Archive

L'application précédente (Node, SQLite, PWA) est conservée sur la branche `archive-avant-refonte-application`
(commit `36ebab7`). Rien n'a été supprimé sans sauvegarde.
