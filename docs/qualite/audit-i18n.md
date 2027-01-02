# Audit des traductions FR/EN

GROK-49, responsabilités 52. Base `40e88079`. Les clés manquantes bloquent ; les chaînes en dur et le mélange de langues sont un rapport.

Relevé : 0 écart(s) bloquant(s), 47 avertissement(s).

## Dictionnaires

`messages/fr.json`, `messages/en.json` et `lib/i18n/textes/*` ont les mêmes clés, sans texte vide.

## Administration

Les pages `app/administration` restent en français seulement (décision déjà en place). Elles sont hors de cet audit de chaînes en dur.

## Par page

### /challenges/[slug]

- app/challenges/[slug]/page.tsx : chaîne en dur : « Ouvrir sa fiche »

### /espaces/camps/[slug]

- app/espaces/camps/[slug]/page.tsx : chaîne en dur : « Ouvrir sa fiche »

## Composants

### components/campagnes/FicheEquipe.tsx

- chaîne en dur : « Publication »
- chaîne en dur : « Suivi »
- chaîne en dur : « Semaines »
- chaîne en dur : « Comptée à sa clôture »
- chaîne en dur : « Règlement »
- chaîne en dur : « Lire le règlement comme un participant »
- chaîne en dur : « Le challenge est terminé : son règlement ne change plus. »
- chaîne en dur : « Textes et objectif »

### components/campagnes/FormulairesEquipe.tsx

- chaîne en dur : « Les personnes inscrites sont prévenues dans Mon espace dès la publication. »

### components/connexions/FileEchecs.tsx

- chaîne en dur : « Aucun message en échec. »
- chaîne en dur : « Abandonner »

### components/i18n/riche.tsx

- chaîne en dur : « contenu »
- chaîne en dur : « politique de confidentialité »

### components/partenaires/FicheConcours.tsx

- chaîne en dur : « Concours réel »
- chaîne en dur : « Ce challenge est un exemple : seuls des essais y sont possibles. »
- chaîne en dur : « Aucun concours réel n’est ouvert : la page du challenge n’annonce aucun lot. »
- chaîne en dur : « Avant de l’ouvrir, il manque : »
- chaîne en dur : « Règles du tirage »
- chaîne en dur : « Validations écrites »
- chaîne en dur : « Preuve du tirage »
- chaîne en dur : « Fait le »
- chaîne en dur : « Clé de l’ordre »
- chaîne en dur : « Empreinte de la liste »
- chaîne en dur : « Aucun lot pour ce tirage. »

### components/partenaires/FicheMarque.tsx

- chaîne en dur : « Accord »
- chaîne en dur : « Noter un nouvel accord »
- chaîne en dur : « Rien ne s’affiche au public avant un accord signé. »
- chaîne en dur : « Accès à l’espace partenaire »
- chaîne en dur : « La marque y lit des totaux et confirme ses lots. Elle n’y voit aucun nom. »
- chaîne en dur : « Un accès s’ouvre après un accord signé. »
- chaîne en dur : « Fiche »
- chaîne en dur : « Challenges soutenus »
- chaîne en dur : « Voir la page du challenge »
- chaîne en dur : « Textes »
- chaîne en dur : « Lots »
- chaîne en dur : « Règles et tirages de ce challenge »
- chaîne en dur : « Codes »

### components/partenaires/FormulairesMarque.tsx

- chaîne en dur : « Aucun compte n’y a accès. »
- chaîne en dur : « Une correction retire la confirmation : la marque avait confirmé l’ancien texte. »
- chaîne en dur : « Aucun lot. »
- chaîne en dur : « Ajouter un lot »
- chaîne en dur : « Aucun code. »
- chaîne en dur : « Ajouter un code »
- chaîne en dur : « Aucune demande reçue. »

### components/stages/FicheEquipe.tsx

- chaîne en dur : « Demandes d’intérêt »

## Mélange de langues

Aucun mélange relevé par les motifs de mots outils.

Agent suggéré pour les pages encore en français dans le code : GROK-05 (design) ou le propriétaire de la page. GROK-49 ne modifie pas l’interface.
