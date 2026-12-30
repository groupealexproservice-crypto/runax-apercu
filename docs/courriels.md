# Courriels de la plateforme

Onze courriels, tous en texte seul : il n’existe pas de version HTML. Neuf partent vers les comptes, en français ou en anglais selon le choix de la personne. Deux préviennent l’équipe, en français seulement : une sauvegarde manque, ou le serveur ne pourra bientôt plus redémarrer.

## Les lire sans en envoyer

```
npm run courriels:apercu -- --dossier apercu-courriels
```

Ouvrir ensuite `index.html` dans ce dossier : quand part chaque courriel, à qui, et son texte dans chaque langue. La commande fait les vrais gestes avec un compte fictif, dans un stockage temporaire effacé à la fin. Elle n’ouvre aucune connexion et ne lit pas les données du serveur.

Les liens, l’expéditeur et le contact viennent des mêmes variables que le serveur. Pour voir ce que les gens recevront une fois le domaine relié :

```
NEXT_PUBLIC_SITE_URL=https://runax.ca RUNAX_LANGUES=fr,en \
RUNAX_COURRIEL_EXPEDITEUR='RUNAX <ne-pas-repondre@courriel.runax.ca>' \
npm run courriels:apercu -- --dossier apercu-courriels
```

## Ce que les tests vérifient

`tests/partages/courriels-envoyes.ts`, sur le fichier JSON et sur PostgreSQL, lit chaque courriel tel qu’un serveur de messagerie local le reçoit :

- l’expéditeur, le destinataire et l’objet exacts ;
- un texte complet, sans trace de HTML ni valeur manquante ;
- des liens qui partent tous de `NEXT_PUBLIC_SITE_URL`, chacun seul sur sa ligne, vers une page qui existe ;
- aucun nom d’une autre personne, aucune donnée de santé, aucun mot de passe, aucune adresse d’hébergeur.

## En ajouter un

1. Le modèle va dans `MODELES_COURRIEL` (`lib/serveur/modele.ts`) et son texte dans `lib/serveur/courriel/gabarits.ts`.
2. Le code ne compile plus tant que l’exemple (`scripts/courriels-exemples.ts`) et les attentes (`tests/partages/courriels-envoyes.ts`) manquent.
3. Un fichier qui enverrait un courriel sans passer par la file fait échouer `tests/unit/courriels-envoyes.test.ts`.

## Avant l’ouverture

`CONTACT_EMAIL` doit être réglée. Sans elle, trois courriels (adresse changée, adresse rétablie, avis d’incident) mènent à la page de contact, qui n’en donne pas non plus. En production, le serveur refuse de démarrer tant qu’il manque cette adresse ou la personne responsable de la vie privée (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`).
