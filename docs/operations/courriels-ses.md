# Courriels transactionnels et Amazon SES

Préparation demandée par la décision D8 (1er janvier 2027). Ce document dit ce que le dépôt fait déjà, et les gestes
que **seul le propriétaire** peut faire. Aucun compte AWS n’est ouvert ici. Aucun DNS n’est modifié. Aucun renseignement
juridique n’est inventé : raison sociale, adresse et NEQ restent « à fournir » tant qu’ils ne sont pas saisis.

Les courriels préparés sont **transactionnels seulement** (LCAP) : confirmation d’adresse, mot de passe, second facteur,
bienvenue, abonnement, facture, paiement refusé, renouvellement, annulation, remboursement, export, suppression, message
de l’athlète et coach, accusé d’assistance. Aucune infolettre, aucune promotion.

## État dans le dépôt

| Élément                              | État                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------ |
| Envoi par défaut                     | mode console, rien ne part                                               |
| SMTP vers SES `ca-central-1`         | déjà exigé en production (`RUNAX_COURRIEL_*`, `RUNAX_SMTP_*`)            |
| API SES                              | adaptateur prêt, `RUNAX_SES_ACTIF=false` par défaut                      |
| Modèles FR/EN HTML + texte           | `lib/serveur/courriel/modeles-transactionnels.ts`                        |
| Pied de page légal                   | champs `RUNAX_IDENTITE_*` vides ; envoi réel bloqué tant qu’ils manquent |
| File transactionnelle                | idempotente, reprises, journal sans adresse                              |
| Rebonds et plaintes                  | `POST /api/ses/notifications`, fermé tant que SES est inactif            |
| File des comptes (liens de sécurité) | inchangée, texte seul, pour les parcours déjà en place                   |

L’assistant automatisé n’est jamais présenté comme un coach. Le titre public reste « Athlète et coach ».

## Ce que le propriétaire doit faire

Rien de ce qui suit ne doit être fait par un agent : compte payant, DNS, secrets.

### 1. Ouvrir ou choisir le compte AWS, région Canada (Centre)

1. Compte AWS, région `ca-central-1` (Montréal), conformément à la décision D3.
2. Console SES : [https://console.aws.amazon.com/ses/](https://console.aws.amazon.com/ses/).
3. Guide de départ : [Getting started with sending email](https://docs.aws.amazon.com/ses/latest/dg/getting-started-sending.html).

### 2. Vérifier le sous-domaine d’envoi

Le dépôt exige un sous-domaine dédié, par exemple `courriel.runax.ca`, jamais le domaine principal (décision D16).

1. Créer l’identité de domaine dans SES.
2. Documentation : [Domain and email identities](https://docs.aws.amazon.com/ses/latest/dg/verify-addresses-and-domains.html).

### 3. Publier DKIM, SPF (MAIL FROM) et DMARC

À faire chez le fournisseur DNS, avec accord écrit. Valeurs exactes fournies par SES après création de l’identité.

| Rôle                          | Documentation officielle                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Easy DKIM (CNAME)             | [https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim-easy.html](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim-easy.html) |
| SPF et MAIL FROM personnalisé | [https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-spf.html](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-spf.html)             |
| DMARC                         | [https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dmarc.html](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dmarc.html)         |

Le guide de départ liste les six enregistrements habituels : trois CNAME DKIM, MX et TXT SPF sur le sous-domaine
`incoming`, TXT DMARC sur `_dmarc`. Ne pas inventer les jetons DKIM : les copier depuis SES.

### 4. Sortir du bac à sable

Tant que le compte est dans le bac à sable : destinataires vérifiés seulement, 200 messages par 24 h, 1 message par
seconde. Demande de production : [https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html).

Dans la demande, choisir **TRANSACTIONAL**. Indiquer l’adresse réelle du site et une adresse de contact déjà reçue.
AWS annonce une première réponse sous 96 heures.

### 5. Brancher les rebonds et les plaintes

1. Créer un sujet SNS dans `ca-central-1`.
2. Y publier les événements Bounce et Complaint de SES.
3. Abonner `https://<hôte-du-site>/api/ses/notifications` (HTTPS).
4. Vérifier la signature SNS : [https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html](https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html).
5. Renseigner `RUNAX_SES_SNS_TOPIC_ARN` avec l’ARN réel, chez l’hébergeur.

### 6. Fournir l’identité légale

Saisir chez l’hébergeur, jamais dans le dépôt :

- `RUNAX_IDENTITE_RAISON_SOCIALE`
- `RUNAX_IDENTITE_ADRESSE`
- `RUNAX_IDENTITE_NEQ`

Tant qu’un champ manque, le pied de page dit « à fournir » et l’envoi réel est refusé. Ces textes ne sont pas un avis
juridique et n’ont pas été relus par un avocat.

### 7. Activer l’envoi, plus tard

Seulement après les étapes 1 à 6, et une autorisation écrite d’envoi réel :

- SMTP déjà prévu : `RUNAX_COURRIEL_MODE=smtp` et les identifiants SMTP SES ;
- ou API : `RUNAX_SES_ACTIF=true`, `RUNAX_SES_REGION=ca-central-1`, clés IAM à privilège minimal (`ses:SendEmail`).

Les secrets restent chez l’hébergeur.

## Coûts publics SES

Relevé le 2 janvier 2027 sur [https://aws.amazon.com/ses/pricing/](https://aws.amazon.com/ses/pricing/). Les prix
changent : revérifier la page avant tout engagement. Aucune dépense n’est faite par ce lot.

| Offre                                                              | Envoi sortant (0 à 10 millions / mois) | Forfait mensuel            |
| ------------------------------------------------------------------ | -------------------------------------- | -------------------------- |
| À la carte                                                         | 0,10 $ US / 1 000 courriels            | aucun                      |
| Essentials (défaut des nouveaux comptes depuis le 21 juillet 2026) | 0,16 $ US / 1 000 courriels            | aucun                      |
| Pro                                                                | 0,22 $ US / 1 000 courriels            | 105 $ US / compte / région |
| Enterprise                                                         | 0,23 $ US / 1 000 courriels            | 500 $ US / compte / région |

S’y ajoutent, selon l’usage : 0,12 $ US / Go de pièces jointes ; SNS pour les avis de rebond ; éventuels modules
(adresses IP dédiées, Mail Manager). Le palier Essentials à 0,16 $ US / 1 000 correspond déjà à l’estimation citée
dans `docs/operations/infrastructure-runax-ca.md`.

Exemple public AWS : 250 000 messages Essentials de 32 Ko ≈ 40,96 $ US par mois.

## Limites

- Aucun envoi réel n’a été fait.
- La file transactionnelle est en mémoire dans le processus : un redémarrage l’efface. La file durable des comptes
  reste la table `courriels`.
- Les suppressions de rebond sont en mémoire : à persister avant l’ouverture réelle.
- Le branchement des événements d’abonnement, d’export et de coach vers cette file attend les modules concernés.
