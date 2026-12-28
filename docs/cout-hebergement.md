# Coût d'hébergement : estimation

_Tarifs publics lus le 25 décembre 2026. C'est une estimation, pas un devis : aucun compte n'a été ouvert et rien n'a été acheté. Montants avant taxes, pour un mois de 730 heures._

## En bref

| Hébergeur et taille                               | Par mois                |
| ------------------------------------------------- | ----------------------- |
| Amazon Web Services à Montréal, pour ouvrir       | 28 $ US, soit 41 $ CA   |
| Amazon Web Services à Montréal, avec secours      | 129 $ US, soit 186 $ CA |
| OVHcloud à Beauharnois, avec secours pour la base | 242 $ CA                |

Le choix du fournisseur suit l'évaluation des facteurs relatifs à la vie privée, pas ce tableau (`docs/mise-en-ligne.md`, points 1.6 et 2.1).

Les tarifs d'AWS ont été relus le 28 décembre 2026 : inchangés. Autres hébergeurs, offres gratuites et réglage des courriels : `docs/operations/infrastructure-runax-ca.md`.

## Ce que le site demande

- **Un processus Node toujours actif.** Pendant la série complète des parcours de test, il a occupé au plus 551 Mo de mémoire. 2 Go devraient suffire pour ouvrir, si le site est construit ailleurs (intégration continue).
- **PostgreSQL géré, à Montréal**, avec 14 jours de sauvegardes et un retour possible à un instant donné.
- **Une copie chiffrée des sauvegardes**, gardée 30 jours hors du serveur.
- **L'envoi des courriels** par Amazon SES, région de Montréal.

## Amazon Web Services, Montréal (`ca-central-1`)

| Poste       | Pour ouvrir                                                                        | $ US      | Avec secours                                                                            | $ US       |
| ----------- | ---------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------- | ---------- |
| Application | Une machine Lightsail de 2 Go (0,01612 $ l'heure)                                  | 11,77     | Deux machines de 4 Go (0,03225 $ l'heure chacune) et un répartiteur (0,02419 $ l'heure) | 64,75      |
| Base        | RDS PostgreSQL `db.t4g.micro` (0,018 $ l'heure) et 20 Go de disque (0,127 $ le Go) | 15,68     | RDS `db.t4g.small` sur deux sites (0,070 $ l'heure) et 20 Go de disque (0,254 $ le Go)  | 56,18      |
| Copies      | 5 Go sur S3 (0,025 $ le Go)                                                        | 0,12      | 20 Go                                                                                   | 0,50       |
| Courriels   | 5 000 envois par SES (0,16 $ les mille)                                            | 0,80      | 50 000 envois                                                                           | 8,00       |
| **Total**   |                                                                                    | **28,37** |                                                                                         | **129,43** |

Sauvegardes automatiques de RDS : de 0 à 35 jours, au choix. Un volume est compris ; au-delà, 0,105 $ US le Go.

## OVHcloud, Beauharnois

| Poste       | Choix                                                                  | $ CA       |
| ----------- | ---------------------------------------------------------------------- | ---------- |
| Application | Une machine `d2-4` de 4 Go                                             | 18,31      |
| Base        | PostgreSQL « Business DB1-4 » : deux machines, 14 jours de sauvegardes | 221,77     |
| Copies      | 20 Go de stockage objet (0,01606 $ le Go)                              | 0,32       |
| Courriels   | 5 000 envois par Amazon SES                                            | 1,15       |
| **Total**   |                                                                        | **241,55** |

L'offre d'entrée, à 91,11 $ CA, ne garde que 2 jours de sauvegardes : elle ne tient pas la règle des 14 jours. Avant de choisir, vérifier dans la console d'OVHcloud que PostgreSQL est proposé à Beauharnois.

## Ce qui n'est pas compté

Le nom de domaine, les taxes, la surveillance, l'avis du juriste et l'évaluation de la vie privée, un fournisseur de vidéo, les frais de Stripe si les paiements ouvrent, et les accès que demanderaient les services de montres.

## Coût par membre actif

Le coût dépend peu du nombre de membres : 41 $ CA par mois font 41 cents par membre pour 100 membres actifs, et 8 cents pour 500. C'est un calcul, pas une prévision. Une fois le site ouvert, l'équipe divise la facture du mois par les membres actifs de la page Indicateurs (`docs/indicateurs.md`).

## Sources

- Listes de prix officielles d'AWS pour Montréal : [Lightsail](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonLightsail/current/ca-central-1/index.json) (publiée le 7 décembre 2026), [RDS](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/ca-central-1/index.json) (18 décembre), [S3](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ca-central-1/index.json) (14 décembre) et [SES](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonSES/current/ca-central-1/index.json) (18 décembre).
- [Durée de garde des sauvegardes de RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html).
- [Prix d'OVHcloud au Canada](https://www.ovhcloud.com/en-ca/public-cloud/prices/) et [limites de son PostgreSQL](https://docs.ovhcloud.com/en/guides/public-cloud/databases/postgresql-capabilities).
- Taux de change : 1,4339 $ CA pour 1 $ US le 24 décembre 2026, [Banque du Canada](https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=3).
