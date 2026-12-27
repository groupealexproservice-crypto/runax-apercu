# CAREER-MVP-01 — Passeport sportif et intérêts de partenariat (prototype isolé)

Date : 27 décembre 2026 (UTC). Base : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Branche indépendante `codex/career-mvp01-passport`. **Prototype sans route ni stockage ni partage : un brouillon de projection, jamais un passeport publié.** Module indépendant `lib/career/passport.ts` ; aucun moteur sportif ni modèle de données existant modifié.

## Contrat v1

- `projectPassport(entrée, dateRéférence)` est un calcul pur de projection, sans horloge cachée, accès compte ou réseau. Un objet JSON volontaire préfiltré est attendu ; `preparePublicDraft: true` est nécessaire. Il ne représente ni consentement légal, ni autorisation de lecture du compte, ni publication.
- La projection reconstruite contient seulement `schemaVersion: 1` et `status: 'draft-not-published'` lorsqu'aucune entrée n'est admissible. Les sections absentes sont omises : absence de données ne crée ni résultat, score, classement, titre, partenaire ou prédiction. Aucune identité publique par défaut. Chaque entrée de chaque collection nécessite DEUX déclarations strictes : `public: true` (choix explicite de ce champ/tuple) et `origin: 'manual'` (origine déclarée, non authentifiée).
- Le nom d'affichage est un champ distinct explicitement choisi, 60 caractères maximum, NFC, lettres/diacritiques, espaces simples internes, apostrophe et tiret ; pas de chiffre, URL, balise, caractères de contrôle, bidi ou ligne nouvelle. Les disciplines, méthode, état, sources, jalons et intérêts de partenariat sont enums fermés ; aucune zone de texte libre, URL, sponsor nommé, lien externe ou contenu importé. Les dates civiles ISO sont strictes (jour réel, années 1900–2100) et les résultats/jalons ne peuvent pas dépasser une date de référence explicite fournie par l'appelant ; objectif date cible égale ou postérieure. Les distances sont entiers 100–1 000 000 m, durées 1–604 800 s ; bornes de format technique, non physiologiques.
- Choix d'un résultat = choix atomique de discipline/date/distance (m)/temps (s)/méthode de déclaration/état. La méthode est chronométrage personnel ou résultat de course déclaré. L'état est `declared` ou `to-review` uniquement. Un objectif est une discipline/date cible/distance déclarées ; son temps cible facultatif est un choix distinct. Source facultative d'un résultat = objet séparé choisi manuellement : déclaration de l'athlète ou référence de résultats publics déclarée ; la source est un **type de déclaration**, pas une preuve ni une URL. Si une source explicitement sélectionnée est invalide (y compris origine Strava), le résultat est omis. Un objectif et un jalon sont uniquement déclarés. Les intérêts de partenariat sont des intentions génériques (essais produit, soutien événementiel, recherche de commandite), sans marque, partenaire, affiliation ou contact confirmés.
- Chaque collection est limitée à 20 entrées; au-delà elle est omise (pas de troncature silencieuse). Les entrées non admissibles sont omises et les données numériques et dates hors contrat ne sont jamais corrigées par estimation. Le prototype ne renvoie pas les données invalides ni un message contenant leur valeur. L'intégration future devra présenter les erreurs de saisie à l'auteur en privé et permettre révision/confirmation du brouillon.
- Champs propres de données seulement : ni accès à getter, ni `toJSON`, ni coercition ; noms et enums copiés par valeur, tableaux et objets reconstruits. L'ajout de clés inattendues (identifiants internes, contact, date de naissance/âge, santé, GPS, adresse, Strava, partenaire, URL, constructeur/prototype) ne les exporte pas. Rien n'est fusionné avec une entrée, même si elle comporte des objets supplémentaires. Des objets exécutables/proxies ne sont pas un format d'entrée pris en charge (JSON normalisé requis). Les limites du module ne sont pas une défense réseau complète ; validation de taille/profondeur avant parsing reste nécessaire.

## Exemple exclusivement fictif

```json
{
  "preparePublicDraft": true,
  "publicName": { "public": true, "origin": "manual", "value": "Athlète Fictif" },
  "results": [
    {
      "public": true,
      "origin": "manual",
      "discipline": "road-running",
      "date": "2027-01-10",
      "distanceMetres": 10000,
      "durationSeconds": 2700,
      "method": "self-timed",
      "state": "to-review",
      "source": { "public": false, "origin": "manual", "kind": "athlete-statement" }
    }
  ],
  "partnershipInterests": [{ "public": true, "origin": "manual", "kind": "seeking-sponsorship" }]
}
```

Référence `2027-01-15`, résultat purement fictif de forme stable (la source non choisie n'est pas exposée) :

```json
{
  "schemaVersion": 1,
  "status": "draft-not-published",
  "publicName": "Athlète Fictif",
  "results": [
    {
      "discipline": "road-running",
      "date": "2027-01-10",
      "distanceMetres": 10000,
      "durationSeconds": 2700,
      "method": "self-timed",
      "state": "to-review"
    }
  ],
  "partnershipInterests": ["seeking-sponsorship"]
}
```

Les libellés FR/EN sont fournis par `passportLabels` (résultat déclaré/non vérifié, unités m et s explicitement indiquées comme mètres et secondes, état à vérifier, aucun partenariat confirmé). La sérialisation JSON n'est pas un rendu HTML : une future interface doit utiliser uniquement des nœuds de texte pour les valeurs, ne jamais interpréter du HTML ni créer des liens à partir d'un champ arbitraire.

## Portes obligatoires avant intégration future

1. **Autorisation avant lecture** : authentification, identité du compte et rôle autorisé résolus côté serveur, isoler les comptes, finalité passeport distincte, contrôle de consentement courant avant toute récupération de données admissibles. Ne pas charger historique de compte, données de santé, adresse/GPS ou sources Strava ; le prototype ne doit jamais être alimenté par import ni moteurs scientifiques. `origin: 'manual'` est une déclaration de l'entrée, ne constitue pas une vérification serveur. Restriction de source obligatoire en amont.
2. **Préparation ≠ partage** : chaque champ/tuple explicitement sélectionné, source et temps cible facultatifs indépendants ; affichage privé exact et révision par l'auteur, étape distincte d'autorisation de partage avec audience/destinataire/version/finalité/expiration explicites. Aucun partage par défaut, publication automatique, contact sponsor, candidature, export PDF/réseau, index public ni lien permanent dans ce MVP. Ne pas déduire du brouillon un consentement à des partenaires, IA ou traitement commercial.
3. **Données et identité** : l'affichage volontaire d'un nom et d'un résultat peut identifier une personne même sans ID interne ; aucune garantie d'anonymisation ni détection sémantique de toutes les informations personnelles cachées dans un nom. Contrôles supplémentaires de minimisation et revue privée par auteur ; interdire contact, profil de mineur ou donnée sensible sans périmètre et autorisation distinctement établis. Pas de preuve d'identité ou de résultat vérifié. Si une référence publique ou preuve documentaire est ajoutée ultérieurement, vérifier droits, provenance, authentification, intégrité, identité et admissibilité avant tout badge ; ne pas inventer de partenaire.
4. **Révocation** : refaire le contrôle du consentement et des permissions juste avant la lecture ou génération puis juste avant chaque envoi ; retrait = refus, pas de réutilisation du brouillon mis en cache. Tester changement de compte, révocation, destinataire non autorisé, expirations et droits de suppression ; ne pas promettre d'effacement d'une copie déjà reçue sans mécanisme réel. Prévoir journal d'audit minimal sans données personnelles inutiles.
5. **Sécurité** : limites de taille brute/profondeur avant parsing JSON, schéma d'entrée/version, requêtes protégées, validation côté serveur, contrôle d'accès, tests de non-interférence et projection avant export ; stockage éventuel seulement après validation privée de la finalité/politique de rétention/consentement. Les tests présents vérifient l'isolement des projections pures, pas celui d'une base de comptes ni de contrôles d'accès réseau. Aucune route ni persistance créée.

## Validation de ce lot

Tests purement synthétiques dans `tests/unit/career-passport.test.ts` : absence de choix global/individuel, provenance non autorisée, format strict, dates bissextiles/futures, limites, champs supplémentaires, injection, accesseurs/toJSON et héritage, isolation des copies, sortie déterministe et libellés localisés. Aucun résultat d'athlète, source réelle, publication, contact ou partenaire stocké. Les tests ne couvrent pas les futures routes ni UI (absentes), ni les preuves sportives, ni la sécurité d'un partage réel.

Résultats locaux : 67/67 tests ciblés ; non-régression 2 255/2 255 tests (177 fichiers), TypeScript, ESLint ciblé et global, format des trois fichiers et contrôle marque verts. Build applicatif et navigateur non nécessaires ici : aucun point d'entrée runtime ni rendu n'existe, cette validation ne les présume pas. Statut : prototype indépendant validé localement, aucune intégration ou autorisation de mise en production. Aucun paiement, activation, dépense, fusion ou modification du candidat.
