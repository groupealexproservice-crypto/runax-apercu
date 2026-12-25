# Partenaires, lots et tirages

Une marque peut soutenir un challenge collectif. Cette page dit ce qu'elle voit, ce qui s'affiche, comment un lot se tire au sort, et ce qui empêche un concours de s'ouvrir avant d'être prêt.

**État** : aucune marque n'est partenaire aujourd'hui, et aucun concours réel ne peut s'ouvrir. Les données de démonstration montrent une marque inventée, étiquetée comme telle.

Pages : `/partenaires` (pour une marque), `/challenges/<adresse>` (soutiens, codes et lots), `/mon-espace/partenaire` (espace d'une marque), `/administration/partenaires` et `/administration/challenges/<id>/concours` (équipe).

## Qui voit quoi

| Qui                | Lit                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tout le monde      | la marque, son texte approuvé, ses codes sans leur valeur, et les lots d'un concours ouvert                                                                             |
| Personne inscrite  | en plus, le code qu'elle demande, s'il est ouvert                                                                                                                       |
| Marque             | ce qui est convenu, ses lots et ses codes, et des totaux à partir de 5 personnes : inscriptions, personnes actives, sorties, kilomètres, semaines validées et codes lus |
| Équipe             | les marques et leurs accords, le nombre de lectures d'un code, le pseudo des personnes tirées au sort                                                                   |
| Marque, **jamais** | un nom, un pseudo, une adresse, une sortie, un parcours, une donnée de santé                                                                                            |

Sous 5 personnes, la page dit « Moins de 5 » au lieu du nombre. Les visites de la page ne sont pas mesurées : elle le dit aussi.

## Une marque, de la demande à la fin

1. **Demande.** Le formulaire de `/partenaires` garde l'entreprise, le nom, l'adresse et le message, après un accord lu en entier (`ACCORD_DEMANDE`). Aucun courriel ne part : l'équipe lit la demande dans l'administration, puis répond elle-même. Elle s'efface 12 mois après, ou avant sur demande.
2. **Fiche.** L'équipe crée la marque. Tant qu'aucun accord n'est signé, rien ne s'affiche.
3. **Accord.** L'équipe note sa date et la référence du document, qu'elle garde ailleurs. Le site ne garde pas le document.
4. **Accès.** Elle ouvre l'espace partenaire à un compte dont l'adresse est confirmée.
5. **Challenge.** Elle relie la marque à un challenge, écrit le texte affiché dans les deux langues, note ce qui est convenu, puis approuve. Il faut l'accord et les deux textes.
6. **Fin.** Terminer l'accord retire la marque des pages, ferme ses accès et bloque tout tirage réel. Un nouvel accord ne rouvre pas les accès d'avant.

Une marque d'exemple ne se relie qu'à un challenge d'exemple, et l'inverse. Elle ne figure jamais sur `/partenaires`.

## Lots et codes

- Un **lot** se rattache à une semaine du challenge, ou au tirage final. Un **code** a des dates, des conditions, et s'ouvre à l'inscription ou dès la première sortie comptée, quelle que soit sa distance.
- Rien ne s'affiche avant une confirmation : celle de la marque dans son espace, ou celle de l'équipe d'après un écrit. Corriger un lot ou un code retire sa confirmation.
- Un code n'est envoyé à la page qu'après le geste « Lire mon code ». Le site note qui l'a lu et quand ; la marque lit un nombre.
- Le site ne mesure pas les achats. La marque peut écrire le nombre d'utilisations qu'elle a comptées ; il est présenté comme sa déclaration.
- Les kilomètres n'ouvrent aucun avantage, et aucun partenaire ne touche à un plan d'entraînement.

## Tirage au sort

**Qui participe.** Les personnes toujours inscrites qui ont validé la semaine, une fois celle-ci close ; pour le tirage final, celles qui ont le nombre de semaines demandé. Une chance par personne, quel que soit le nombre de sorties ou de kilomètres. En sont écartés : l'équipe (`RUNAX_ADMIN_EMAILS`), les coachs, les comptes de la marque, les territoires non admis, et les personnes qui ont déjà un lot, selon la règle choisie (`une-fois` ou `semaines`).

**L'ordre.** Une clé de 32 octets est tirée au hasard par le serveur. Chaque personne reçoit l'empreinte

```text
sha256(clé | identifiant du challenge | numéro de la semaine | identifiant du compte)
```

et l'ordre croissant de ces empreintes est l'ordre du tirage (`lib/serveur/tirage.ts`). Le numéro du tirage final est 0. Les lots se donnent dans cet ordre.

**La preuve.** Le tirage garde sa clé, le nombre de personnes, l'empreinte de leur liste triée et les règles appliquées. « Refaire et comparer » recalcule tout sans rien écrire, et répond : mêmes personnes, liste changée depuis (un départ, une suppression de compte), ou personnes différentes, à examiner.

**La suite.** Personne n'est prévenu par le site. L'équipe vérifie chaque personne, puis lui écrit elle-même ; elle note ensuite : lot accepté, lot remis, ou personne écartée (ne peut pas participer, a refusé, n'a pas répondu dans le délai). Le lot passe alors à la personne suivante de l'ordre. Un refus ou une absence de réponse ne se note qu'après la vérification.

## Essai ou concours réel

Un **essai** fait le même calcul sur une semaine close. Il ne donne aucun lot, ne prévient personne et s'efface après 30 jours.

Un **concours réel** ne s'ouvre que si rien ne manque :

- le réglage du serveur `RUNAX_CONCOURS_REELS=true`, éteint par défaut ;
- un vrai challenge, publié ;
- six validations écrites, chacune avec la référence de son document : avis juridique, règlement complet, territoires et âge, confirmation des lots, réclamations, renseignements personnels ;
- au moins un territoire dans les règles et au moins un lot ;
- chaque lot confirmé, avec un accord signé et un partenariat approuvé.

À l'ouverture, les lots s'affichent, et les règles comme les lots ne changent plus. Tout est vérifié de nouveau avant chaque tirage réel, qui ne se fait qu'une fois.

Le site ne juge aucun de ces documents et n'affirme aucune règle de droit. Les questions pour le juriste sont dans `docs/a-confirmer.md`.

## Ce qui est gardé

| Donnée                      | Durée                                                                       |
| --------------------------- | --------------------------------------------------------------------------- |
| Demande d'une marque        | 12 mois, ou moins sur demande                                               |
| Code lu, accès à une marque | jusqu'à la suppression du compte (accès : aussi à la fin de l'accord)       |
| Essai de tirage             | 30 jours                                                                    |
| Tirage réel                 | à décider avec un juriste avant le premier concours ; aucune purge en place |

À la suppression d'un compte, sa place dans un tirage reste, sans lien avec la personne. L'export d'un compte contient ses codes lus, ses accès et ses tirages, essais compris.

## Pour le code

- Règles pures : `lib/domain/partenaires.ts`, `lib/domain/concours.ts`. Serveur : `lib/serveur/partenaires.ts`, `lib/serveur/concours.ts`, `lib/serveur/tirage.ts`. Gestes : `lib/actions/partenaires.ts` (public, membres et marques), `lib/actions/partenaires-equipe.ts`, `lib/actions/concours-equipe.ts`. Textes : `lib/i18n/textes/partenaires.ts`.
- Données : migration `0024`, onze tables décrites dans `lib/serveur/depots/decrites.ts`.
- Verrous, dans l'ordre : marque, partenariat, concours du challenge, puis lot ou code. Un accord ne se termine donc pas pendant une approbation, ni un lot ne change pendant un tirage.
- Chaque geste sensible de l'équipe est inscrit au journal (`marque.*`, `partenariat.*`, `concours.*`, `tirage.*`, `gagnant.suivre`, `demande.supprimer`).
- Tests : `tests/partages/partenaires-serveur.ts` et `tests/partages/concours-serveur.ts` sur les deux stockages, `tests/unit/{partenaires,concours,tirage,actions-partenaires,pages-partenaires,pages-partenaires-equipe}.test.ts`, `tests/e2e/partenaires.spec.ts`.

## Ce qui n'existe pas

Aucun paiement, aucune commande, aucun envoi de lot, aucun courriel aux gagnants ou aux marques, aucune mesure de visite ou d'achat, aucun mur de logos.
