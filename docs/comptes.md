# Comptes membres : conception (lot 5)

État : **non activé**. Le drapeau `COMPTES_ENABLED` reste `false` tant que le coach n'a pas ouvert, à son nom, un hébergeur avec fonctions serveur et une base de données (point 10 de `a-confirmer.md`). Aucun compte de service n'est créé par Claude.

## Ce qui fonctionne déjà, sans compte

| Fonction                                      | Où                                                         | Stockage                                           |
| --------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| Plan et suivi des séances                     | `/fr/plan`, `/fr/plan/calendrier`                          | `runax.plan`                                       |
| Tableau de bord de progression                | `/fr/progression`                                          | lit `runax.plan`, `runax.sorties`, `runax.records` |
| Résumés de sorties importées (sans GPS)       | bouton « Ajouter à ma progression » de `/fr/outils/import` | `runax.sorties`                                    |
| Records personnels saisis                     | `/fr/progression`                                          | `runax.records`                                    |
| Inventaire, export JSON, suppression complète | `/fr/mes-donnees`                                          | toutes les clés `runax.*`                          |

Le tableau de bord n'affiche que des données réelles. Sans données, il montre un état vide qui explique comment commencer. Aucune donnée d'exemple n'y est mêlée.

## Ce qui viendra avec les comptes

1. **Inscription** : courriel et mot de passe (12 caractères au moins, vérifié contre les fuites connues sans envoyer le mot de passe), consentements séparés et non cochés.
2. **Vérification du courriel** : lien à usage unique, valide 24 h.
3. **Connexion et déconnexion** : session en témoin `HttpOnly`, `Secure`, `SameSite=Lax`, renouvelée à la connexion ; limitation des essais.
4. **Mot de passe oublié** : lien à usage unique, valide 1 h, réponse identique que l'adresse existe ou non.
5. **Espace membre** : profil (langue, discipline), plan, progression, consentements (activité, course gratuite, infolettre) modifiables, export JSON et suppression du compte.
6. **Pages réservées protégées côté serveur** : contrôle de session dans la fonction serveur avant tout rendu, jamais seulement dans le navigateur.
7. **Reprise des données de l'appareil** : à la première connexion, proposition d'importer `runax.plan`, `runax.sorties` et `runax.records` dans le compte, avec accord explicite ; sinon rien n'est envoyé.

## Choix techniques proposés

- **Mots de passe** : Argon2id, jamais stockés en clair ni journalisés.
- **Base** : tables `membres`, `sessions`, `jetons` (vérification et réinitialisation, stockés hachés), `consentements` (fin, date, version du texte), `plans`, `sorties`, `records`. Suppression du compte : effacement en cascade, journal technique sans contenu personnel.
- **Hébergement** : le site reste statique ; les routes `/api/compte/*` passent en fonctions serveur sur l'hébergeur choisi (Cloudflare Pages Functions, Netlify Functions ou Vercel Functions), avec une base compatible (Cloudflare D1, Neon ou Supabase en région canadienne si possible).
- **Courriel transactionnel** : fournisseur à choisir (point 10), domaine d'envoi `runax.ca` configuré par le coach.
- **Lieu de traitement** : à inscrire dans la politique de confidentialité et l'EFVP avant ouverture.

## Pour activer

1. Le coach ouvre l'hébergeur, la base et le service de courriel à son nom, et donne l'accès.
2. Les secrets vont dans l'hébergeur (jamais dans le dépôt) : chaîne de connexion de la base, clé du service de courriel, secret de session.
3. Mise en œuvre des routes, tests de bout en bout sur l'aperçu, mise à jour de la politique de confidentialité et de l'EFVP.
4. `COMPTES_ENABLED=true` sur l'aperçu seulement, puis en production après le « oui » écrit du coach.
