# Répartition des tâches indépendantes — ChatGPT et Codex

Date : 26 décembre 2026.  
Branche de ce document : `feature/benex-revue-moteurs`.  
Ce texte répartit du travail. Il ne contacte personne et n’autorise aucune fusion.

## Règles communes

- Travailler chacun sur une branche neuve, jamais sur la branche de l’autre.
- Ne pas pousser sur `main`, `gh-pages`, `feature/challenges-and-recap`, `feature/grok-super-lab-a`, `cursor/pole-a-moteurs-science`, ni sur les branches `codex/*`, `claude/*` et `cursor/*` déjà publiées.
- Ne pas modifier runax.ca, le DNS, Shopify, ni aucun secret.
- Ne pas fusionner la PR nº 30 ni la PR nº 26.
- Ne pas inventer de résultat de test. Coller la commande et la sortie.
- Une donnée physiologique absente reste absente. Elle ne devient ni 0, ni 50, ni 10 km.
- Aucun moteur n’est déclaré terminé sans preuve persistée et parcours utilisateur.

## État de départ utile

- Pôle A, moteurs approfondis : `cursor/pole-a-moteurs-science` à `cc5dd697`.
- Revue et correctifs : `feature/benex-revue-moteurs` à `7f8a6b14`, PR nº 30 vers `cursor/pole-a-moteurs-science`.
- Harmonisation après PR 24 : `feature/grok-super-lab-a` à `8dfd422`.
- Fiches : `docs/science/fiches-huit-moteurs.md`.
- Validation déjà écrite : `docs/science/validation-scientifique-moteurs.md`.

## ChatGPT — audit, science, documentation, architecture

ChatGPT ne pousse pas de code moteur. Il lit, compare et rend un avis écrit.

### 1. Audit des algorithmes sportifs

Fichiers : `lib/intelligence/charge-interne.ts`, `performance-score.ts`, `recovery-index.ts`, `prediction-course.ts`, `risque.ts`, `adaptatif.ts`, `lib/domain/riegel.ts`, `lib/domain/charge.ts`, `lib/domain/fenetres.ts`.  
Comparer Foster, Riegel, ACWR et les seuils 30 % / 1,5 / 10 jours avec `docs/science/validation-scientifique-moteurs.md` et `docs/sports-science-methodology.md`.  
Livrable : écarts formule par formule, sans patch.

### 2. Validation scientifique

Fichiers : `docs/science/fiches-huit-moteurs.md`, `docs/science/validation-scientifique-moteurs.md`, `lib/performance-lab/methodes.ts`.  
Vérifier que chaque source citée correspond à l’usage réel. Marquer ce qui est choix d’ingénierie.  
Livrable : liste des affirmations trop fortes, surtout ACWR, récupération et niveau.

### 3. Documentation

Fichiers : `docs/science/`, `docs/intelligence-moteurs.md` s’il réapparaît, `docs/known-limitations.md`, `docs/feature-inventory.md`, textes `lib/i18n/textes/intelligence.ts` et `performance.ts`.  
Constater que la page Intelligence n’affiche plus le texte d’inachèvement alors qu’aucun moteur n’est terminé.  
Livrable : passages à corriger, sans réécrire tout le dépôt.

### 4. Cohérence architecturale

Fichiers : `lib/intelligence/*`, `lib/performance-lab/moteurs.ts`, `athlete-numerique.ts`, `hub.ts`, `prediction.ts`, `signaux.ts`, `lib/serveur/intelligence.ts`, `lib/serveur/performance-lab.ts`, `app/mon-espace/intelligence/page.tsx`, `app/mon-espace/performance/page.tsx`.  
Décrire les deux piles encore vivantes. Dire laquelle la page Performance appelle.  
Livrable : carte des lectures, sans fusion de piles.

## Codex — tests, sécurité, performances, intégrations

Codex peut écrire des tests et des correctifs, chacun sur sa propre branche, sans écraser `feature/benex-revue-moteurs`.

### 5. Tests automatisés

Fichiers : `tests/unit/intelligence-moteurs.test.ts`, `intelligence.test.ts`, `intelligence-serveur.test.ts`, `tests/e2e/`, `tests/postgres/`.  
Ajouter les preuves manquantes : bilan partiel, tolérance sans charge d’avant, cible absente, séances manquées, page `/mon-espace/intelligence`.  
Commandes à relancer : `npm test`, `npm run test:postgres` si l’environnement le permet, `npm run e2e` seulement avec serveur local.  
Interdit : modifier les assertions pour les faire passer sans corriger le moteur.

### 6. Cybersécurité

Fichiers : `lib/serveur/intelligence.ts`, `lib/actions/intelligence.ts`, `lib/serveur/recuperation.ts`, `lib/domain/sorties.ts`, `lib/domain/consentements.ts`, `proxy.ts`.  
Vérifier session, accord `recuperation`, exclusion Strava, limitation du coach, export.  
Livrable : cas d’accès croisé et de bilan sans accord. Aucun secret dans le rapport.

### 7. Performances

Fichiers : `lib/intelligence/moteur.ts`, `lib/serveur/intelligence.ts`, `app/mon-espace/intelligence/page.tsx`.  
Mesurer le coût d’un assemblage sur un journal long, sans changer les formules.  
Livrable : temps observés et taille du journal d’essai. Pas d’optimisation spéculative.

### 8. Intégrations API

Fichiers : `lib/performance-lab/connecteurs-matrice.ts`, `docs/connecteurs.md`, `app/api/integrations/[fournisseur]/webhook`, `lib/serveur/journal.ts`.  
Constater qu’aucune montre n’alimente les huit moteurs. Strava reste exclu de l’IA.  
Livrable : écart entre connecteur annoncé et donnée réellement lue. Ne pas brancher un fournisseur.

## Branches à ne pas écraser

| Branche                                                                                | Raison                                                |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `main`                                                                                 | production / défaut ; aucune fusion sans accord écrit |
| `gh-pages`                                                                             | aperçu publié                                         |
| `feature/challenges-and-recap`                                                         | base de la PR nº 26                                   |
| `feature/grok-super-lab-a`                                                             | harmonisation à `8dfd422`                             |
| `cursor/pole-a-moteurs-science`                                                        | PR nº 26                                              |
| `feature/benex-revue-moteurs`                                                          | PR nº 30, fiches et correctifs de revue               |
| `codex/benex-athletic-20261218`, `codex/benex-v1-paiements`, `codex/benex-v1-securite` | travaux Codex déjà publiés                            |
| `claude/runax-audit-dev-8k40nr`, `claude/magical-mendel-65tgqs`                        | travaux Claude déjà publiés                           |
| autres `cursor/*` listées sur `origin`                                                 | pôles parallèles                                      |

## Ordre conseillé, sans dépendance bloquante

1. ChatGPT : audit des algorithmes et cohérence des deux piles.
2. Codex : tests qui prouvent les cas encore inventés.
3. ChatGPT : validation scientifique des textes.
4. Codex : sécurité de `lireIntelligenceDe` et du coach.
5. Documentation seulement après les preuves.

Chaque livrable revient dans le dépôt par une pull request distincte. Personne ne fusionne à la place de la direction.
