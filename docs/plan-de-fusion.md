# Plan de fusion : de la version réunie à `main`

_Mise à jour : 23 décembre 2026. Les deux versions du site sont réunies sur cette branche, sous le nom BENEX ATHLETIC.
**Rien n'est fusionné dans `main`** : cette étape demande votre accord écrit. Ce document dit ce que la réunion a gardé,
ce qu'elle n'a pas repris, ce qui reste à faire, puis comment fusionner et revenir en arrière. Il remplace le plan écrit
quand les deux versions étaient encore séparées._

## 1. Où en est la réunion

| Élément                                 | État                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vos décisions                           | Nom public : BENEX ATHLETIC. Prix du coaching : 35 $ CA par mois, avant taxes, à la place de 109 $ et 199 $. Reçues le 22 décembre 2026                        |
| Branche `claude/runax-audit-dev-8k40nr` | Un commit de fusion à deux parents : `b79d1e0` (cette branche) et `ee1c0dc` (demande n° 19, qui contient `main` et les demandes n° 13, 14, 16, 17 et 18)       |
| Point commun réel                       | `d6151ba` (15 décembre). Git ne le voit pas, parce que la demande n° 12 a été fusionnée en écrasant ses commits : il a été donné à la main                     |
| Conflits réglés                         | 52 fichiers ; 33 une fois le nom remplacé des deux côtés. Les autres fichiers ont aussi été relus : un ajout sans conflit peut contredire une règle de l'autre |
| `main` et demandes ouvertes             | Non modifiés : `main` est à `f0ab6e4`, la demande n° 19 à `ee1c0dc`                                                                                            |

## 2. Ce que la version réunie contient

| Venu de cette branche                                                                                                                         | Venu de `main` et des demandes n° 13 à 19                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Anglais de toutes les pages lues par les membres, éteint par défaut (`RUNAX_LANGUES`)                                                         | Nom public dans `lib/ecosysteme/marque.ts`, huit pages `/espaces`, palettes sombre et claire                                         |
| Générateur de plan : sortie longue du lundi ; dates et heures de Montréal                                                                     | Second facteur facultatif à la connexion (n° 13)                                                                                     |
| Langue du texte lu gardée avec chaque accord (migration `0018_langue_consentements.sql`)                                                      | Paiement Stripe, coupé tant que les clés manquent (n° 14)                                                                            |
| Décisions de modération motivées et contestables, durées de conservation, outils de l'équipe                                                  | Messages entre athlète et coach (n° 16), alertes de suivi, séances à répétitions, rappels et modules de l'académie (n° 17)           |
| Contrôles à chaque parcours : accessibilité, espacement, titres, zones, rien de coupé à 320 px ; bandeau de témoins dès la lecture de la page | Dessin du tracé et bilans de récupération (n° 18) ; suivi d'une sortie par le téléphone, clubs, défis, événements et records (n° 19) |

## 3. Ce qui n'a pas été repris, et pourquoi

- **Photo d'accueil** (`public/images/coureur-hero.jpg`) : aucune source ni licence n'accompagne le fichier, et le site
  dit qu'aucune photo de tiers n'est utilisée. Une photo à vous, avec l'accord des personnes visibles, peut la
  remplacer.
- **Piste animée** (`components/scene/`) : elle n'était affichée sur aucune page.
- **Envoi des positions GPS au serveur** (`lib/serveur/trace-gps.ts`, `lib/actions/suivi.ts`) : l'autre version envoyait
  la trace, que le serveur réduisait à un dessin. Le dessin est maintenant calculé dans le navigateur : ni latitude ni
  longitude ne quittent l'appareil, les zones de confidentialité s'appliquent et la politique reste vraie.
- **« Athlète international depuis 2015 »** : aucune source dans le dépôt. La page Athlète et coach garde le palmarès
  marqué « à valider ».
- **Semaine type de l'accueil** (`ObjectifsSemaine`) : refaite dans les deux langues, présentée comme un exemple
  (`components/vitrine/SemaineExemple.tsx`).

Le détail et les raisons sont dans `docs/decisions.md`, « Réunion des deux versions ».

## 4. Ce qui reste à faire sur cette branche avant `main`

1. **Textes juridiques et EFVP** : la politique, les accords, le registre et un premier brouillon d'EFVP disent depuis le
   23 décembre 2026 ce que la version réunie recueille. Ils restent à relire, à compléter et à signer avant toute
   ouverture (`docs/mise-en-ligne.md`, points 2.1 et 2.2).
2. **Règles alignées** (fait le 23 décembre 2026) : accord exprès pour les bilans de récupération, un seul circuit de
   signalement et de décision, export complet, durées de conservation, limites de fréquence, fils ouverts par l'équipe
   inscrits au journal (`docs/decisions.md`, « Protection des données »).
3. **Anglais des nouvelles pages** : fait le 23 décembre 2026. Seule la page Athlète et coach reste en français, jusqu'à
   la validation de son palmarès.
4. **Logo BENEX ATHLETIC** : aucun fichier n'est fourni. Le nom s'affiche en texte ; les icônes de l'application,
   provisoires, portent ses initiales.
5. **Un seul outil de construction** à partir d'ici : tout ajout fait en parallèle à `main` ou à une demande ouverte
   demanderait une nouvelle réunion.

## 5. À vérifier juste avant la fusion dans `main`

1. **Hébergeurs reliés au dépôt** : aucun ne doit déployer `main` automatiquement, sinon la fusion vaut mise en
   production. Ce réglage n'est pas visible depuis le dépôt.
2. **Aperçu hébergé de l'autre version** : `cursor-app.json` déclare une base PostgreSQL, et la fin de `npm run build`
   lance ses migrations quand elle est présente. N'y créer aucun vrai compte et n'y importer aucune vraie sortie avant
   l'EFVP. Si des données réelles y sont déjà, le dire avant toute fusion, et avant de reconstruire cet aperçu à partir
   de cette branche : la migration 0020 y effacerait les bilans de récupération, les alertes de santé et les messages
   automatiques gardés sans l'accord qu'ils demandent.
3. **GitHub Pages** : l'aperçu du 12 décembre reste publié depuis `gh-pages` (`8b8e227`), sous l'ancien nom. `main` ne
   contient plus le fichier qui le reconstruisait : rien ne le met à jour ni ne l'efface. Le garder ou le retirer, dans
   les réglages du dépôt, est un choix séparé.
4. **Rien n'a bougé** : `main` et la demande n° 19 sont toujours aux commits de la section 1. Sinon, reprendre d'abord
   leurs nouveaux commits dans cette branche.

## 6. Fusionner, après votre accord écrit

1. Ouvrir une demande de fusion de cette branche vers `main`. Les commits de `main` et de la demande n° 19 sont déjà
   dans l'historique de la branche : aucun conflit n'est attendu.
2. La fusionner avec « Create a merge commit ». Pas de fusion écrasée : c'est elle qui a rendu cette réunion longue, et
   `docs/passation.md` comme `docs/decisions.md` citent les commits par leur empreinte.
3. Les demandes n° 13, 14, 16, 17, 18 et 19 n'auront alors plus rien à ajouter. Les fermer est votre choix.

## 7. Revenir en arrière

- **Dans `main`** : `git revert -m 1 <commit de fusion>`, envoyé par une demande de fusion. Un nouveau commit remet le
  contenu d'avant ; l'historique n'est pas réécrit.
- **Sur cette branche** : la version d'avant la réunion reste lisible au commit `b79d1e0`.
- **Base de données** : aucune migration ne se défait seule. La 0019 supprime la table des anciens signalements de clubs,
  de challenges et d'événements, après les avoir copiés avec les autres. La 0020 supprime des données : les bilans de
  récupération, les alertes de santé et les messages automatiques gardés sans accord. Revenir avant l'une ou l'autre
  demande une sauvegarde. Après la mise en ligne, en prendre une juste avant chaque migration (`docs/sauvegardes.md`,
  « Avant une migration »).

## 8. Ce que la fusion ne fait pas

Elle ne met rien en production, ne touche ni au DNS, ni au domaine `runax.ca`, ni à la boutique Shopify, et n'active
aucun service. La mise en ligne suit sa propre liste (`docs/mise-en-ligne.md`).
