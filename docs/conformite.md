# Conformité

Ce document liste ce qui est en place et ce qui reste à faire. Il ne remplace pas un avis juridique.

## Renseignements personnels (Loi 25, Québec)

| Point                                                      | État                                                                                                                                                                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Politique de confidentialité                               | Rédigée (responsable, données, témoins, qui voit quoi, export et suppression, conservation). Mentions « à confirmer » à relire par un juriste                                                                 |
| Responsable de la protection des renseignements personnels | À désigner : variables `PRIVACY_OFFICER_NAME` et `PRIVACY_OFFICER_EMAIL`. Tant qu'elles sont vides, la politique indique « à désigner »                                                                       |
| Collecte des comptes                                       | Pseudo, courriel, mot de passe haché (scrypt), biographie facultative, confirmation d'âge. Aucune donnée de paiement                                                                                          |
| Collecte du journal et de la communauté                    | Sorties saisies (privées par défaut), profil, bravos, commentaires, signalements, blocages                                                                                                                    |
| Plans enregistrés                                          | Paramètres et plan d'exemple gardés dans Mon espace, au plus 10 par compte. Chaque plan porte la mention « Exemple : à valider par un entraîneur avant usage ». Inclus dans l'export, supprimé avec le compte |
| Fichiers GPX, TCX, FIT                                     | Lus dans le navigateur. Seuls la date, les chiffres et le titre sont enregistrés, et seulement si la personne le demande ; le tracé n'est pas conservé                                                        |
| Position GPS                                               | Non enregistrée, non partagée. La fonction est désactivée (`GPS_FEATURE_ENABLED`)                                                                                                                             |
| Droit d'accès et de portabilité                            | Export JSON depuis Mon espace, sans mot de passe ni empreinte de session                                                                                                                                      |
| Droit de rectification                                     | Profil et sorties modifiables à tout moment                                                                                                                                                                   |
| Droit de suppression                                       | Suppression du compte depuis Mon espace : sessions, sorties, commentaires, bravos, blocages, plans enregistrés et signalements de la personne                                                                 |
| Procédure de traitement des demandes                       | **À écrire** avant ouverture : délais, vérification d'identité, réponse                                                                                                                                       |
| Incidents de confidentialité (registre, avis)              | **À écrire** avant ouverture                                                                                                                                                                                  |
| Conservation                                               | Compte tant qu'il existe. Les signalements visant un contenu supprimé sont gardés sans ce contenu. Durées exactes à confirmer                                                                                 |
| Évaluation des facteurs relatifs à la vie privée (EFVP)    | **À faire** avant l'ouverture publique des comptes et de la communauté                                                                                                                                        |
| Hébergement et transferts hors Québec                      | À préciser au déploiement                                                                                                                                                                                     |

## Témoins (cookies)

- Témoin de session `runax-session` : nécessaire à la connexion. Il est httpOnly, SameSite lax, `secure` en production, et dure 30 jours. Il ne sert ni à la publicité ni à la mesure d'audience. Côté serveur, seule l'empreinte du jeton est conservée.
- Le bandeau permet de tout refuser (bouton « Tout refuser »). Le choix est mémorisé dans le navigateur (`localStorage`).
- Aucun outil de mesure d'audience ni de publicité n'est installé dans l'application. Tout outil futur ne se chargera qu'après accord de la personne.

## Mots de passe et connexion

- Au moins 12 caractères. Le mot de passe est haché avec scrypt et un sel aléatoire ; il n'apparaît dans aucun export.
- Les tentatives de connexion sont limitées par adresse et par courriel (fenêtre de 15 minutes).
- Pour un courriel déjà utilisé, le serveur ne révèle pas si un compte existe (`lib/serveur/comptes.ts`). Le pseudo, lui, est public et indique s'il est pris.
- **Réinitialisation du mot de passe : absente.** Le site n'envoie aucun courriel ; une personne qui perd son mot de passe ne peut pas le récupérer pour l'instant. À construire avant l'ouverture.
- Âge : la personne déclare avoir au moins 14 ans à l'inscription (case à cocher). Aucune vérification d'âge ni consentement parental n'est en place : à valider avec un juriste (`docs/a-confirmer.md`).

## Journal et communauté

- Une sortie est privée par défaut. Le partage vers les membres exige une case de consentement. Retirer une sortie du fil la retire de la vue des autres ; elle reste dans le journal de son auteur.
- Le profil est privé par défaut : la case « profil public » doit être cochée.
- Aucune position GPS n'est partagée et aucun suivi en direct n'existe.
- Signalement (cinq motifs) et blocage existent en aperçu. Les décisions de modération et les suppressions de compte sont inscrites dans un journal qui ne contient aucun texte saisi (`lib/serveur/audit.ts`). **Le processus de modération reste à écrire** : délais de traitement, décisions motivées, personnes autorisées, durée de conservation du journal.
- Équipe : seules les adresses listées dans `RUNAX_ADMIN_EMAILS` accèdent à l'administration (signalements et journal des décisions).
- **Règle d'accès de l'équipe** : une sortie privée n'est visible de l'équipe que si elle fait l'objet d'un signalement ouvert (`sortieVisible`, `lib/domain/communaute.ts`). Une sortie signalée peut être masquée. Tout autre accès supposerait une décision écrite de RUNAX.
- **Données Strava** : le brief exige qu'elles restent exclues des usages IA couverts par la politique Strava, y compris les données dérivées. Le modèle de données réserve l'origine « strava » : ces sorties ne peuvent ni être partagées (`peutPartager`) ni servir à l'IA (`usageIaAutorise`). Aucune connexion à Strava n'est active.

## Santé et performance

- La section santé se présente comme de l'information générale. Elle ne remplace ni un diagnostic, ni un traitement, ni l'avis d'un professionnel (`lib/contenu/sante.ts`). Les éléments médicaux sont présentés comme de l'information ou de l'auto-déclaration, jamais comme un diagnostic.
- Les allures cibles ne sont présentées comme confirmées que si le coach RUNAX les a validées (exigence du brief).
- Les plans enregistrés sont des exemples de structure, générés à partir des réponses de la personne. Ils ne tiennent pas compte de son historique médical : la mention figure sur chaque plan.
- Relecture des contenus par un physiothérapeute à faire avant l'ouverture.

## Accessibilité

- Analyse automatique axe (WCAG 2.2 AA) dans les tests de bout en bout : pages publiques sur bureau et mobile (`tests/e2e/parcours.spec.ts`), et étapes du parcours de compte (inscription, connexion, espace, sortie, partage, communauté, administration, suppression) dans `tests/e2e/comptes.spec.ts`.
- Une cible tactile trop petite (lien dans un petit texte, 17 px de haut) a été relevée puis corrigée.
- Ces mesures sont **automatiques seulement**. Un test manuel au clavier et avec lecteur d'écran reste à faire, ainsi qu'un test sur téléphone réel pour les cibles tactiles.

## Marque et contenus

- Le logo officiel est vérifié par empreinte SHA-256 (`npm run verif`). Le même script bloque les termes interdits par le brief, par exemple « fondateur » (`scripts/verif-marque.mjs`).
- `public/` ne contient que le logo officiel. Aucune photo de RUNAX, de membre ou de tiers n'est ajoutée.
- Les crédits et licences sont listés sur `/legal/licences`.
- Les 9 fiches de la vidéothèque sont au statut « vidéo à produire » (`lib/contenu/videos.ts`) : aucune vidéo RUNAX n'est publiée.
- Les comptes de test utilisent le domaine réservé `@example.test` et sont identifiables comme tels.
