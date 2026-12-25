# Règles pour les mineurs — brouillon

> **Brouillon à faire relire par un juriste. Ne pas publier tel quel.**
> Version de travail du 24 décembre 2026, écrite à partir de ce que fait le code. Les passages `[À COMPLÉTER : …]` ou
> `[À DÉCIDER : …]` sont à trancher par BENEX ATHLETIC ; les notes « Note pour le juriste » signalent un point à vérifier.
> Version anglaise : `minors-policy.en.md`.

## 1. Principe

BENEX ATHLETIC n'est pas destiné aux enfants. Pour créer un compte, il faut avoir l'âge minimal fixé pour son pays ou sa région
de résidence, entre 13 et 16 ans. **Aucun consentement parental n'est prévu** : une personne qui n'a pas cet âge ne
peut pas créer de compte, même avec l'accord d'un parent.

Sans compte, le site reste consultable par tous : cours, outils et pages publiques ne demandent aucune donnée. Aucune
sortie, aucun profil et aucun commentaire de membre n'est visible sans être connecté.

## 2. Âge minimal par pays ou région

| Code  | Pays ou région                        | Âge minimal |
| ----- | ------------------------------------- | ----------- |
| CA-QC | Canada — Québec                       | 14 ans      |
| CA    | Canada — autre province ou territoire | 13 ans      |
| DE    | Allemagne                             | 16 ans      |
| AT    | Autriche                              | 14 ans      |
| BE    | Belgique                              | 13 ans      |
| BG    | Bulgarie                              | 14 ans      |
| CY    | Chypre                                | 14 ans      |
| HR    | Croatie                               | 16 ans      |
| DK    | Danemark                              | 13 ans      |
| ES    | Espagne                               | 14 ans      |
| EE    | Estonie                               | 13 ans      |
| US    | États-Unis                            | 13 ans      |
| FI    | Finlande                              | 13 ans      |
| FR    | France                                | 15 ans      |
| GR    | Grèce                                 | 15 ans      |
| HU    | Hongrie                               | 16 ans      |
| IE    | Irlande                               | 16 ans      |
| IS    | Islande                               | 13 ans      |
| IT    | Italie                                | 14 ans      |
| LV    | Lettonie                              | 13 ans      |
| LI    | Liechtenstein                         | 16 ans      |
| LT    | Lituanie                              | 14 ans      |
| LU    | Luxembourg                            | 16 ans      |
| MT    | Malte                                 | 13 ans      |
| NO    | Norvège                               | 13 ans      |
| NL    | Pays-Bas                              | 16 ans      |
| PL    | Pologne                               | 16 ans      |
| PT    | Portugal                              | 13 ans      |
| RO    | Roumanie                              | 16 ans      |
| GB    | Royaume-Uni                           | 13 ans      |
| SK    | Slovaquie                             | 16 ans      |
| SI    | Slovénie                              | 15 ans      |
| SE    | Suède                                 | 13 ans      |
| CH    | Suisse                                | 16 ans      |
| CZ    | Tchéquie                              | 15 ans      |
| AUTRE | Autre pays                            | 16 ans      |

Ce tableau est celui du code (`lib/domain/age.ts`). Il reprend l'âge du consentement numérique de l'article 8 du RGPD
dans chaque pays de l'Union européenne, de l'Espace économique européen, en Suisse et au Royaume-Uni ; 14 ans au Québec
(article 4.1 de la Loi sur la protection des renseignements personnels dans le secteur privé) ; 13 ans ailleurs au
Canada et aux États-Unis (COPPA). Pour un pays absent de la liste, l'âge le plus protecteur s'applique : 16 ans.

Les âges se règlent sans changer le code, par pays (`RUNAX_AGE_MINIMUM_PAR_PAYS`, par exemple « FR=15,US=16 ») et pour
les autres pays (`RUNAX_AGE_MINIMUM_AUTRES`). Le serveur refuse de démarrer si une valeur sort des bornes de 13 à 16
ans ou vise un pays inconnu.

> **Note pour le juriste** : confirmer chaque âge et la liste des pays proposés. Au Canada hors Québec, aucune loi ne
> fixe un âge : 13 ans suit la position du Commissariat à la protection de la vie privée sur le consentement des
> enfants ; à confirmer.

## 3. Vérification de l'âge

- À l'inscription, la personne choisit son pays ou sa région de résidence et entre sa date de naissance. Le serveur
  calcule l'âge en années révolues et le compare au minimum du pays.
- Le formulaire ne dit pas d'avance quel âge est demandé. Après un refus, la date saisie n'est pas renvoyée dans le
  formulaire, et le message indique l'âge requis : « BENEX ATHLETIC est ouvert à partir de 14 ans pour Canada — Québec. Vous ne
  pouvez pas encore créer de compte. »
- **La date de naissance n'est jamais gardée.** Le compte garde seulement le pays et l'âge minimal appliqué.
- Aucune pièce d'identité n'est demandée. C'est une déclaration : rien n'empêche techniquement une nouvelle tentative
  avec une autre date.

> **Note pour le juriste** : dire si cette déclaration suffit au regard du risque (aucune donnée sensible n'est
> exigée, tout est privé par défaut) ou s'il faut un frein de plus, par exemple bloquer l'inscription pendant 24 heures
> dans le navigateur après un refus.

## 4. Protections qui s'appliquent à tout le monde

BENEX ATHLETIC ne garde pas la date de naissance : il ne sait donc pas quels membres sont mineurs. Les réglages par défaut sont
les plus protecteurs pour tous :

- profil privé et sorties privées par défaut ; partager demande une action expresse et une adresse confirmée ;
- aucune sortie, aucun profil, aucun commentaire n'est visible sans être connecté, et les pages où des membres se montrent
  ne sont pas proposées aux moteurs de recherche ;
- d'un club public, une personne sans compte lit le nom, la présentation, le titre et le jour des prochaines sorties, et le
  nombre de membres à partir de 5 : jamais un pseudo, un lieu ni une heure ;
- aucune position partagée, en direct ou après coup : le suivi en direct et les fichiers de montre sont lus dans le
  navigateur, et seul un dessin du tracé sans latitude ni longitude, sans les 200 premiers et derniers mètres, peut être
  gardé ;
- pas de messagerie privée entre membres de la communauté : les échanges se limitent aux commentaires sur les sorties
  partagées et aux nouvelles d'un club, que tous ses membres lisent et peuvent signaler. Un fil de suivi n'existe qu'entre un athlète et le coach qui lui est assigné ; l'équipe autorisée
  peut le lire. Ce fil n'accepte ni photo ni vidéo ;
- blocage de chaque membre ; signalement de chaque sortie, commentaire, profil, club, nouvelle de club, challenge et événement ;
  modération faite par des personnes ;
- un challenge collectif ne montre jamais qui participe, ne classe personne et ne demande aucune distance par personne : la
  page ne donne qu'une somme, à partir de 5 participants ;
- une marque qui soutient un challenge ne lit que des totaux, à partir de 5 personnes ; aucun concours avec des lots ne
  s'ouvre sans une validation écrite des territoires et de l'âge.
  `[À DÉCIDER : une personne mineure peut-elle lire un code, ou participer à un tirage ?]` ;
- aucune publicité ciblée, aucune mesure d'audience, aucun profilage publicitaire, aucune recommandation automatique. Des
  alertes de charge et de récupération sont calculées automatiquement : ce sont des repères, sans décision automatique ;
- la fréquence cardiaque et les bilans de récupération ne sont gardés qu'avec un accord exprès pour chacun ; la fréquence
  cardiaque et le détail des bilans ne sont visibles que par la personne ;
- un coach, après l'accord de l'athlète, voit le pseudo, les programmes, les sorties (même privées, sauf celles de
  Strava), le dessin du tracé s'il a été gardé, les plans enregistrés, les alertes d'entraînement et le fil de ce suivi ;
  la durée moyenne du sommeil et les alertes de santé, seulement avec l'accord « récupération ». Il ne voit ni la
  fréquence cardiaque, ni la position, ni les notes, ni le profil de coureur.

## 5. Ce qui reste à décider

- `[À DÉCIDER : faut-il demander à l'inscription « Avez-vous 18 ans ou plus ? » et garder cette seule réponse, pour
appliquer des règles propres aux mineurs ?]` Sans cette information, une règle réservée aux mineurs ne peut pas être
  appliquée.
- **Coaching** : `[À DÉCIDER : un mineur peut-il être suivi par un coach ? Faut-il l'accord d'un parent ?]` Aujourd'hui,
  rien ne le distingue d'un adulte.
- **Offres payantes** : avant l'ouverture des paiements, décider si un mineur peut s'abonner ou acheter une offre, et
  à quelles conditions.
- **Sorties en groupe** (par exemple la sortie gratuite à Montréal, encore « à confirmer ») : `[À DÉCIDER : âge
minimal, présence ou accord d'un parent, décharge.]`
- **Événements et clubs créés par des membres** : `[À DÉCIDER : un mineur peut-il proposer un événement ou une sortie de club,
s'y inscrire, ou entrer dans un club ? Avec l'accord d'un parent ?]` Aujourd'hui, tout membre dont l'adresse est confirmée
  peut proposer un événement, créer un club ou entrer dans un club ouvert, et y lire les lieux de rendez-vous ; tout membre peut
  s'inscrire à un événement. Des adultes et des mineurs qui ne se connaissent pas peuvent donc se retrouver au même endroit.
- **Comptes créés avant le 13 décembre 2026** : ils ont déclaré 14 ans par une case à cocher, sans pays. Aucun compte
  réel n'existe : à décider seulement si des comptes sont migrés.

> **Note pour le juriste** : vérifier, pour les pays visés, les règles propres aux services utilisés par des mineurs
> (par exemple le code de conception adaptée à l'âge du Royaume-Uni, ou l'article 28 du règlement européen sur les
> services numériques et son exemption pour les petites entreprises).

## 6. Si un enfant a créé un compte

Si BENEX ATHLETIC apprend qu'un compte appartient à une personne sous l'âge minimal (signalement d'un parent, d'un membre ou
constat de l'équipe), le compte est supprimé et la personne ou son parent en est informé.

L'équipe supprime le compte depuis la page d'administration « Comptes » (`app/administration/comptes/page.tsx`). Elle
cherche le compte par son pseudo ou son adresse courriel exacts et retape le pseudo pour confirmer. Les données
supprimées sont les mêmes que lorsque la personne supprime elle-même son compte. La suppression est inscrite au
journal des décisions de l'équipe, sans pseudo ni adresse ; le motif est consigné dans le registre des demandes, tenu
hors de la plateforme. La plateforme n'envoie aucun avis, puisque l'adresse disparaît avec le compte : l'équipe répond
elle-même à la personne ou à son parent. Marche à suivre : section 9 de `docs/procedures/demandes-droits.md`.

Un parent peut écrire au responsable de la protection des renseignements personnels : `[À COMPLÉTER : adresse]`.

## Sources dans le code

- âges, bornes et réglage : `lib/domain/age.ts` ;
- validation de l'inscription et message de refus : `lib/domain/comptes.ts` ;
- visibilité : `lib/domain/communaute.ts` ;
- positions GPS : `lib/domain/confidentialite-gps.ts` ;
- coaching : `lib/serveur/coaching.ts` ;
- point par point : `docs/conformite.md`, section « Âge minimal, données de santé et accords ».
