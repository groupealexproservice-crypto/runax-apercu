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

## Codes

- **Phase d’un challenge** : `en-cours`, `a-venir`, `terminee`.
- **Phase d’une semaine** : `finie`, `en-cours`, `a-venir`. `close` devient `true` quand ses résultats ne changent plus.
- **Raison d’une sortie écartée** : `hors-periode`, `avant-inscription`, `sport`, `terrain`, `saisie-manuelle`, `distance`, `a-verifier`, `doublon`, `plafond`, `semaine-close`, `masquee`, `origine`.
- **Raison d’une semaine non validée** : la même liste, ou `aucune-sortie`.
- **État d’une barre du récap** : `compte`, `avant` (finie avant le premier jour du journal, donc jamais mesurée), `a-venir`.

## Exemples

Données inventées. Un test compare chaque exemple à une vraie réponse du code : mêmes champs, même nature.

### `GET /api/challenges`

```json
{
  "challenges": [
    {
      "slug": "ensemble-en-janvier",
      "page": "https://runax.ca/challenges/ensemble-en-janvier",
      "phase": "en-cours",
      "demonstration": false,
      "titre": { "fr": "Ensemble en janvier", "en": "Together in January" },
      "accroche": { "fr": "Cent kilomètres à plusieurs.", "en": "One hundred kilometres together." },
      "debut": "2027-01-04",
      "fin": "2027-01-31",
      "fuseau": "America/Montreal",
      "objectifM": 100000,
      "total": { "metres": 5200, "sorties": 1, "participants": 5, "calculeLe": "2027-01-05T14:00:00.000Z" }
    }
  ]
}
```

### `GET /api/challenges/[slug]`

`metres` d’une semaine est `null` tant que son total n’est pas public. Dans `regles`, `terrains` vide accepte tous les terrains, et `plafondJourM` `null` ne plafonne rien.

```json
{
  "slug": "ensemble-en-janvier",
  "page": "https://runax.ca/challenges/ensemble-en-janvier",
  "phase": "en-cours",
  "demonstration": false,
  "titre": { "fr": "Ensemble en janvier", "en": "Together in January" },
  "accroche": { "fr": "Cent kilomètres à plusieurs.", "en": "One hundred kilometres together." },
  "debut": "2027-01-04",
  "fin": "2027-01-31",
  "fuseau": "America/Montreal",
  "objectifM": 100000,
  "total": { "metres": 5200, "sorties": 1, "participants": 5, "calculeLe": "2027-01-05T14:00:00.000Z" },
  "description": { "fr": "Chacun court à son rythme.", "en": "Everyone runs at their own pace." },
  "semaines": [
    { "numero": 1, "debut": "2027-01-04", "fin": "2027-01-10", "phase": "en-cours", "close": false, "metres": null }
  ],
  "reglement": [
    {
      "version": 1,
      "effetLe": "2027-01-04",
      "enVigueur": true,
      "resume": { "fr": "", "en": "" },
      "regles": {
        "distanceMinM": 1000,
        "sports": ["course"],
        "terrains": [],
        "saisieManuelle": true,
        "depuis": "inscription",
        "plafondJourM": null,
        "delaiCorrectionJours": 3
      }
    }
  ]
}
```

### `GET /api/challenges/[slug]/progression`

```json
{
  "slug": "ensemble-en-janvier",
  "phase": "en-cours",
  "objectifM": 100000,
  "total": { "metres": 5200, "sorties": 1, "participants": 5, "calculeLe": "2027-01-05T14:00:00.000Z" },
  "semaines": [
    { "numero": 1, "debut": "2027-01-04", "fin": "2027-01-10", "phase": "en-cours", "close": false, "metres": null }
  ]
}
```

### `GET /api/challenges/[slug]/moi`

```json
{
  "participation": {
    "statut": "active",
    "inscritLe": "2027-01-04T13:00:00.000Z",
    "versionRegles": 1,
    "metres": 5200,
    "comptees": 1,
    "semaines": [
      {
        "numero": 1,
        "debut": "2027-01-04",
        "fin": "2027-01-10",
        "phase": "en-cours",
        "close": false,
        "admissible": true,
        "raison": null,
        "metres": 5200,
        "comptees": 1
      }
    ],
    "sorties": [
      {
        "sortieId": "02eda1ed-8a70-4ad4-9154-160041a2d87d",
        "date": "2027-01-05",
        "distanceM": 5200,
        "metres": 5200,
        "raison": null
      }
    ]
  }
}
```

### `GET /api/clubs/[slug]/evenements`

```json
{
  "club": "club-du-parc",
  "fuseau": "America/Montreal",
  "evenements": [
    { "id": "7c0d1c52-2f7e-4a55-9a60-0c1f4c1b2a10", "titre": "Sortie du samedi", "jour": "2027-01-09", "annule": false }
  ]
}
```

### `GET /api/recaps/[periode]`

`denivele` est `null` si aucune sortie ne l’a mesuré. `reperes` peut porter une régularité, une première distance ou un meilleur temps, chacun avec son `code`. Quand `comparaison.possible` est `true`, elle porte aussi `jusquAu` et `avant`, les totaux de la période d’avant.

```json
{
  "recap": {
    "periode": { "cle": "2027-01", "genre": "mois", "debut": "2027-01-01", "fin": "2027-01-31" },
    "jusquAu": "2027-01-05",
    "enCours": true,
    "totaux": { "sorties": 1, "metres": 5200, "dureeS": 1560, "jours": 1, "denivele": null },
    "autres": { "seances": 0, "dureeS": 0 },
    "joursCourus": ["2027-01-05"],
    "barres": [{ "debut": "2027-01-04", "fin": "2027-01-10", "metres": 5200, "sorties": 1, "etat": "compte" }],
    "regularite": { "semaines": 1, "actives": 1, "serie": 1, "depuis": "2027-01-05" },
    "plusLongue": { "id": "f2bbe2ee-073c-4588-a48a-447a41f18596", "date": "2027-01-05", "distanceM": 5200 },
    "reperes": [],
    "comparaison": {
      "possible": false,
      "avec": { "cle": "2026-12", "genre": "mois", "debut": "2026-12-01", "fin": "2026-12-31" },
      "depuis": "2027-01-05"
    }
  },
  "challenges": []
}
```

## Les autres adresses

Elles ne servent pas à lire le site depuis une application. Chacune répond autre chose qu’une page.

| Adresse                                            | Pour qui                              | Ce qu’elle fait                                                                                             |
| -------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /api/sante`                                   | La surveillance de l’hébergeur        | `{ "etat": "ok" }` (200) ou `"indisponible"` (503), sans détail (`docs/mise-en-ligne.md`)                   |
| `GET /mon-espace/export`                           | La personne connectée                 | Le fichier JSON de tout son compte ; 401 sans session                                                       |
| `GET /mon-espace/export/lisible`                   | La personne connectée                 | Sa copie HTML autonome, en français ou en anglais ; réponse privée sans cache.                              |
| `GET /mon-espace/carriere/document`                | La personne connectée                 | Son passeport de carrière, une page HTML à télécharger, sans script                                         |
| `GET /mon-espace/performance/rapports/[id]/export` | La personne à qui est le rapport      | Ses chiffres en CSV, dans la langue de la page, sans sa note ; 404 pour toute autre personne, coach compris |
| `POST /api/rapport-charge-volume`                  | Un compte d’essai désigné             | Son rapport privé ; 404 tant que l’essai n’est pas ouvert (`docs/science/reports-mvp02-prive.md`)           |
| `POST /api/integrations/[fournisseur]/webhook`     | Un service connecté, par sa signature | Reçoit ses messages ; 404 tant qu’il est fermé (`docs/connecteurs.md`)                                      |
| `POST /api/stripe/webhook`                         | Stripe, par sa signature              | Reçoit les avis de paiement ; 404 tant que le paiement est fermé                                            |
| `POST /api/shopify/webhook`                        | Shopify, par sa signature             | N’ouvre jamais le coaching ; 404 tant que ce paiement est fermé                                             |

## Connecteurs partenaires, fermés par défaut

Ces adresses n’existent pas tant que `RUNAX_GARMIN_ACTIF` ou `RUNAX_COROS_ACTIF` n’est pas `true` et que la configuration n’est pas complète. Aucun connecteur n’est déclaré opérationnel (`docs/integrations/coros-garmin.md`).

| Adresse                                 | Pour qui               | Ce qu’elle fait                                                         |
| --------------------------------------- | ---------------------- | ----------------------------------------------------------------------- |
| `GET /api/integrations/garmin/oauth`    | La personne connectée  | Départ OAuth Garmin ; 404 tant que le connecteur est fermé              |
| `GET /api/integrations/garmin/rappel`   | Le retour OAuth Garmin | Échange le code ; 404 tant que le connecteur est fermé                  |
| `POST /api/integrations/garmin/webhook` | Garmin, message signé  | Reçoit un push ou un ping ; 404 tant que le connecteur est fermé        |
| `GET /api/integrations/coros/oauth`     | La personne connectée  | Départ OAuth COROS ; 404 tant que les URL partenaires manquent          |
| `GET /api/integrations/coros/rappel`    | Le retour OAuth COROS  | En attente de l’accès partenaire ; 404 tant que le connecteur est fermé |
| `POST /api/integrations/coros/webhook`  | COROS, message signé   | Reçoit un push ; 404 tant que le connecteur est fermé                   |

`GET /mon-espace/export/lisible?lang=fr` ou `?lang=en` télécharge une copie HTML autonome du compte connecté.
Le téléchargement est privé et désactive la mise en cache. Une session absente donne 401, des paramètres invalides
donnent 400 et une clé sans libellé donne 503. L’adresse ne reçoit aucun identifiant de compte.

## Ce qui n'y est pas

Rejoindre, quitter, publier, clore une semaine : ces gestes passent par les formulaires du site, qui vérifient la session, l'origine de la demande, la limite de tentatives et, pour l'équipe, son accès. Les ouvrir à une application mobile demandera une connexion propre à l'application (jetons courts et révocables). Rien de cela n'existe aujourd'hui.

Les partenaires d'un challenge, ses codes et ses lots n'y sont pas non plus : la mention d'une marque, son texte approuvé et les règles d'un tirage se lisent ensemble, sur la page (`docs/partenaires.md`).
