# MARQUE-RUNAX-01 : la plateforme s'appelle RUNAX

Décision d'Alexandre Ben Amor, 27 décembre 2026 : le nom public est **RUNAX**, sans « Athletic », et le domaine officiel est
`runax.ca`. Il remplace BENEX ATHLETIC, choisi le 22 décembre 2026. Ce document dit ce qui a changé, ce qui garde l'ancien
nom et pourquoi. Aucune mise en ligne, aucun changement de DNS, de boutique ou de paiement n'en fait partie.

## Changé

| Quoi                                                                                                                     | Où                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nom affiché, une seule source : pages, titres, courriels, métadonnées, manifeste, images de partage, données structurées | `lib/ecosysteme/marque.ts` (`MARQUE`), `messages/*.json` (`{marque}`)                                                                                     |
| Logo officiel dans l'en-tête, le menu du téléphone, le pied de page et la page hors ligne, dans la couleur du texte      | `components/ui/Marque.tsx`, `lib/ecosysteme/logo-officiel.ts` (produit), `public/hors-ligne.html`                                                         |
| Icône d'onglet, icône Apple, icônes 192 et 512, icône adaptable : symbole du logo, blanc sur `#111114`                   | `app/icon.svg`, `app/apple-icon.png`, `public/icones/*`, `scripts/marque.mjs`, `scripts/generer-icones.mjs`                                               |
| Contrôle du logo : empreinte du fichier reçu et de tout ce qui en est tiré                                               | `npm run verif` (`scripts/verif-marque.mjs`)                                                                                                              |
| Cache de l'application installée, version 3 : l'ancienne icône et l'ancienne page hors ligne quittent les appareils      | `public/sw.js`                                                                                                                                            |
| Clé du thème choisi, `runax-theme` ; l'ancienne est lue une fois, puis retirée                                           | `lib/theme.ts`, `components/layout/ThemeInitial.tsx`                                                                                                      |
| Fichiers téléchargés : `runax-charge-volume.json`, `runax-passeport-brouillon-v1.json`, `runax-passport-draft-v1.json`   | `app/api/rapport-charge-volume/route.ts`, `components/career/PassportDraftForm.tsx`                                                                       |
| Politique et conditions, version 2026-12-27 : acceptées de nouveau à la prochaine visite                                 | `lib/domain/comptes.ts`, `lib/contenu/{runax,legal-en}.ts`, `app/compte/politique/page.tsx`                                                               |
| Accords santé, récupération, coaching et demande de partenariat, version 2026-12-27                                      | `lib/domain/consentements.ts`, `lib/domain/partenaires.ts`                                                                                                |
| Page Licences : le logo est un fichier fourni, tracés inchangés                                                          | `lib/contenu/{runax,legal-en}.ts`                                                                                                                         |
| Documents vivants et brouillons juridiques, FR et EN                                                                     | `AGENTS.md`, `README.md`, `docs/architecture-benex.md`, `docs/a-confirmer.md`, `docs/application-installable.md`, `docs/procedures/*`, `docs/juridique/*` |

La politique publiée dit maintenant aussi ce que garde l'équipement de course : le nom de chaque paire de chaussures, ses
kilomètres d'avant et la paire portée à chaque sortie, vus de la personne seule.

## Ce que devient une personne qui avait déjà accepté

- **Aucun accord n'est présumé.** Le nom fait partie du texte lu. La politique est redemandée à la prochaine visite, avec la
  liste de ce qui a changé depuis la version acceptée. Chaque accord de santé est redemandé à part.
- **D'ici là, rien de neuf n'est gardé** : pas de fréquence cardiaque sur un nouvel import, pas de nouveau bilan, et le
  coach ne lit plus aucune donnée de santé.
- **Rien n'est perdu sans un geste** : ce qui était gardé le reste, vu de la personne seule. Retirer l'ancien accord
  l'efface, comme avant.
- **L'export rend le texte lu**, mot pour mot, sous le nom d'alors (`lib/domain/consentements-remplaces.ts`, empreintes
  vérifiées). C'est le seul endroit où une personne peut encore lire « BENEX ATHLETIC ».

Preuve sur les deux stockages : `tests/partages/accords-ancien-nom.ts`.

## Gardé, et pourquoi

| Identifiant                                                                                              | Où                                                          | Pourquoi                                                                              |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `benex-second-facteur`                                                                                   | `lib/serveur/chiffrement-secret.ts`                         | Lié au chiffrement : le changer rendrait illisible chaque secret déjà gardé           |
| `benex.rapport.charge-volume`                                                                            | `lib/science/reports/charge-volume.ts`                      | Format du rapport : un fichier déjà téléchargé reste reconnu                          |
| `benex-coaching-humain-personnalise`                                                                     | `lib/domain/checkout-shopify.ts`, `.env.example`            | Identifiant du produit dans la boutique, jamais affiché                               |
| `benex-theme`                                                                                            | `lib/theme.ts`                                              | Lue une fois, pour garder le thème déjà choisi                                        |
| « BENEX » et « RUNAX » réservés                                                                          | `lib/domain/comptes.ts`, `lib/domain/social.ts`             | Personne ne peut se faire passer pour l'équipe, sous l'un ou l'autre nom              |
| `benex-preproduction`                                                                                    | `infra/preproduction/compose.yml`                           | Nom technique des conteneurs d'essai ; le changer laisserait les anciens derrière lui |
| Noms de migrations, de tables, de branches et de documents (`architecture-benex.md`, `backlog-benex.md`) | dépôt                                                       | Cités ailleurs ; l'historique ne se réécrit pas                                       |
| Décisions, audits et rapports datés                                                                      | `docs/decisions.md`, `docs/operations/*`, `docs/archives/*` | Ils disent ce qui était vrai à leur date                                              |

Dans une application d'authentification, une entrée déjà enregistrée garde l'étiquette « BENEX ATHLETIC » : ses codes restent
justes, et une nouvelle activation porte RUNAX.

`tests/unit/nom-et-prix.test.ts` relit le code, les messages, la page hors ligne et le manifeste, et refuse l'ancien nom
partout ailleurs que dans cette liste.

`tests/e2e/marque.spec.ts` relit ce que le site envoie, sur les deux stockages : chaque page à adresse fixe, en français et en
anglais, pour un visiteur, un membre, l'équipe et un coach, une adresse inconnue, le manifeste, la page hors ligne et le
service worker. Le titre de chaque page porte RUNAX ; l'ancien nom n'y est nulle part, sauf la clé `benex-theme` ci-dessus. Les
pages à adresse variable (une sortie, un club, un challenge) prennent leur nom à la même source, vérifiée dans le code.

## À confirmer

- Qui détient les droits du logo (auteur, date, cession), pour la page Licences.
- Relecture par un juriste des textes du 27 décembre, comme des précédents.
