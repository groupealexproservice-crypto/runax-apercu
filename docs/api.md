# API de lecture : challenges collectifs, clubs publics et récap

Six adresses, en lecture seule, servies par le site. Elles ne disent rien de plus que les pages : ni nom, ni sortie d'une autre personne, ni brouillon, et un total seulement à partir de cinq participants (`SEUIL_PUBLIC`).

| Adresse                                  | Pour qui              | Réponse                                                                                              |
| ---------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET /api/challenges`                    | Tout le monde         | `{ challenges: […] }`, avec `?phase=en-cours`, `a-venir` ou `terminee`                               |
| `GET /api/challenges/[slug]`             | Tout le monde         | Le challenge, sa description, ses semaines et chaque version de son règlement                        |
| `GET /api/challenges/[slug]/progression` | Tout le monde         | Le total et chaque semaine                                                                           |
| `GET /api/challenges/[slug]/moi`         | La personne connectée | `{ participation }` : ses sorties, ses semaines, ses raisons ; `null` sans inscription               |
| `GET /api/clubs/[slug]/evenements`       | Tout le monde         | `{ club, fuseau, evenements: [{ id, titre, jour, annule }] }` : les sorties à venir d'un club public |
| `GET /api/recaps/[periode]`              | La personne connectée | `{ recap, challenges }` : ses totaux, ses jours, ses barres, ses repères et sa comparaison           |

- **Récap** : `[periode]` est un mois (« 2026-12 ») ou une année (« 2026 »). Il se calcule à chaque lecture, sans titre, note, effort ni lieu. Une période à venir ou mal écrite répond 404 (`docs/recap.md`).
- **Textes** : par langue, `{ "fr": …, "en": … }`. L'anglais n'y est que si le site le sert (`RUNAX_LANGUES`).
- **Unités** : mètres. Les jours sont ceux du fuseau du challenge ; les instants sont en UTC.
- **`total`** : `null` sous cinq participants, `calculeLe` dit quand il a été recalculé.
- **`demonstration`** : `true` pour un challenge d'exemple. Une page qui l'affiche doit le dire.
- **Clubs** : ni lieu, ni heure, ni nom. Un club réservé aux membres du site, ou privé, répond 404, même à ses membres (`docs/clubs.md`).
- **Erreurs** : `{ "erreur": "introuvable" }` (404), `"connexion"` (401), `"phase"` (400). Un brouillon répond 404, même à l'équipe.
- **Cache et référencement** : `no-store` et `noindex`, comme toute l'API.

La participation se lit avec la session du site (le même témoin de connexion que les pages). Aucune page d'un autre site ne peut lire ces réponses depuis un navigateur : l'API n'envoie pas d'en-tête CORS.

## Ce qui n'y est pas

Rejoindre, quitter, publier, clore une semaine : ces gestes passent par les formulaires du site, qui vérifient la session, l'origine de la demande, la limite de tentatives et, pour l'équipe, son accès. Les ouvrir à une application mobile demandera une connexion propre à l'application (jetons courts et révocables). Rien de cela n'existe aujourd'hui.

Les partenaires d'un challenge, ses codes et ses lots n'y sont pas non plus : la mention d'une marque, son texte approuvé et les règles d'un tirage se lisent ensemble, sur la page (`docs/partenaires.md`).

Les messages des services connectés ont leur propre adresse, décrite dans `docs/connecteurs.md`.
