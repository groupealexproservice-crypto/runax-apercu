# Héberger runax.ca : prix, courriels et ce qui manque

_Relevé du 28 décembre 2026. Aucun compte n'a été ouvert, rien n'a été acheté ni réglé. Montants par mois, avant taxes._

## En bref

- **Rien de durable et de gratuit ne convient.** Le moins cher qui respecte les décisions prises (base gérée, à Montréal) coûte environ **41 $ CA par mois** chez Amazon Web Services.
- **Sans compte Amazon SES, le serveur de production refuse de démarrer.** Aucun compte autorisé n'est connu de l'équipe. C'est le premier verrou à lever.
- **À décider par le dirigeant** : le fournisseur, la dépense, la personne qui ouvre les comptes. L'évaluation de la vie privée vient avant (`docs/mise-en-ligne.md`, points 1.6 et 2.1).

## Les hébergeurs comparés

Il faut un processus Node 22 toujours actif (Next.js 16), 2 Go de mémoire, PostgreSQL 16 et un disque ou une base qui survit aux mises à jour. Le détail du calcul est dans `docs/cout-hebergement.md`.

| Choix                                                                         | Où                                                                      | Prix                                                   | Verdict                                                                                               |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| **AWS, base gérée** : Lightsail 2 Go, RDS PostgreSQL, S3, SES                 | Montréal                                                                | 28,37 $ US, soit 41 $ CA [1]                           | **Conseillé.** Respecte D3 et D4 : 14 jours de sauvegardes, retour à un instant donné, un seul compte |
| **Une seule machine**, PostgreSQL installé dessus : Lightsail 2 Go, S3 et SES | Montréal                                                                | 12,69 $ US, soit 18 $ CA [1]                           | Demande de revenir sur D4. Mises à jour, sauvegardes et pannes à la charge de l'équipe                |
| La même chose chez OVHcloud, VPS-1 de 4 Go                                    | Beauharnois                                                             | de 4,54 à 6,20 $ selon la page, devise à confirmer [2] | Même réserve                                                                                          |
| OVHcloud, base gérée avec secours                                             | Beauharnois                                                             | 242 $ CA                                               | Respecte D4, près de six fois plus cher                                                               |
| DigitalOcean                                                                  | Toronto                                                                 | base dès 15 $ US, machine en plus [2]                  | Les données sortent du Québec                                                                         |
| Railway, Render                                                               | Aucune région au Canada [2]                                             | Railway : dès 5 $ US, puis l'usage                     | Les données sortent du Canada                                                                         |
| Fly.io                                                                        | Toronto pour l'application, mais pas dans la liste de sa base gérée [2] | Base gérée : dès 4 $ US, 38 $ US pour l'offre courante | Base hors du Canada                                                                                   |
| Hostinger, déjà fournisseur du domaine et des courriels                       | Aucun centre canadien trouvé [2]                                        | Non établi pour ce site                                | À ne pas exclure : le compte et ses forfaits n'ont pas pu être lus                                    |

## Gratuit : durable ou non

| Offre                                                 | Durable ?                                                                                          |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Certificat HTTPS (Let's Encrypt)                      | **Oui**                                                                                            |
| Zone DNS chez Hostinger                               | **Oui**, déjà en service avec le domaine                                                           |
| Construire et tester sur GitHub Actions, dépôt public | **Oui** tant que le dépôt reste public                                                             |
| Crédits d'essai AWS, jusqu'à 200 $ US                 | **Non** : six mois [2]                                                                             |
| SES gratuit                                           | **Non** : supprimé pour les nouveaux clients le 21 juillet 2026 [2]                                |
| Oracle « Always Free »                                | **Non garanti** : une machine peu utilisée peut être reprise, et l'offre a été réduite en 2026 [2] |
| Render                                                | **Non** : le site s'endort après 15 minutes, la base expire après 30 jours [2]                     |
| Supabase                                              | **Non** : mise en pause après une semaine calme, aucune sauvegarde automatique [2]                 |
| Vercel « Hobby »                                      | **Non** : usage personnel et non commercial seulement [2]                                          |
| Railway                                               | **Non** : pas de domaine à soi dans l'offre gratuite [2]                                           |
| Google Cloud, petite machine gratuite                 | **Non** pour nous : États-Unis seulement [2]                                                       |

## Les courriels : Amazon SES, Montréal

### Ce que cela coûte

0,16 $ US les mille messages, sans abonnement : 0,80 $ US pour 5 000 [1]. Ne pas choisir les formules « Pro » (105 $ US) ni « Enterprise » (500 $ US).

### Ce qu'il faut, dans l'ordre

1. Un compte AWS au nom de l'entreprise, ouvert par la personne autorisée.
2. Le sous-domaine d'envoi déclaré dans SES. Proposé : `courriel.runax.ca`. Ce nom est libre dans le DNS public au 28 décembre 2026.
3. Les enregistrements ci-dessous, posés chez Hostinger (accord écrit).
4. La sortie du « bac à sable ». Un compte neuf envoie au plus 200 messages par jour, et seulement à des adresses vérifiées [2]. AWS examine la demande ; le délai n'est pas connu.
5. Les identifiants SMTP, saisis chez l'hébergeur, jamais dans le dépôt.

### Les enregistrements DNS à ajouter

| Nom                                            | Type  | Valeur                                             |
| ---------------------------------------------- | ----- | -------------------------------------------------- |
| Trois noms en `…._domainkey.courriel.runax.ca` | CNAME | Données par SES (`….dkim.amazonses.com`)           |
| `retour.courriel.runax.ca`                     | MX    | `10 feedback-smtp.ca-central-1.amazonses.com`      |
| `retour.courriel.runax.ca`                     | TXT   | `v=spf1 include:amazonses.com ~all`                |
| `_dmarc.courriel.runax.ca`                     | TXT   | `v=DMARC1; p=none; rua=mailto:<boîte de l'équipe>` |

Les valeurs affichées par SES font foi. **Tout est sous `courriel.runax.ca`** : les MX, le SPF, le DKIM et le DMARC de `runax.ca`, qui servent aux courriels Hostinger, ne changent pas. Ne pas ajouter Amazon au SPF de `runax.ca`.

### Si un réglage manque

Essayé sur la version construite `b99683a`, en configuration de production, sans réseau extérieur :

| Réglage                                                  | Le serveur                                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Rien, ou expéditeur seul                                 | s'arrête (code 1) et nomme la variable                                                                                               |
| `RUNAX_COURRIEL_MODE=console`                            | s'arrête : ce mode n'envoie rien                                                                                                     |
| Un autre serveur d'envoi, par exemple celui de Hostinger | s'arrête : Amazon SES `ca-central-1` exigé (D3)                                                                                      |
| Expéditeur en `@runax.ca`                                | s'arrête : sous-domaine dédié exigé (D16)                                                                                            |
| SES sans identifiants                                    | s'arrête et nomme les deux variables                                                                                                 |
| Tout est rempli, mais les identifiants sont faux         | **démarre**. Selon le code, chaque message est alors essayé 5 fois en 81 minutes, puis abandonné ; seul le journal du serveur le dit |

Ce refus protège les membres : il ne se contourne pas. Changer de fournisseur d'envoi, c'est revoir la décision D3.

**À vérifier à la main** : `RUNAX_STOCKAGE=postgres`. S'il est oublié, le serveur de production démarre quand même, `/api/sante` répond 200, et les comptes vont dans un fichier local que la mise en ligne suivante peut effacer. Constaté le 28 décembre 2026, signalé au responsable de ce contrôle.

## Ce qu'il manque pour prouver un hébergement durable sans dépense

Cette preuve n'existe pas. « Sans aucune dépense » est même impossible tant que la décision D3 tient : SES facture chaque envoi, 0,16 $ US les mille, et demande un moyen de paiement. Pour le reste, il faudrait :

1. un compte ouvert par la personne autorisée, avec les conditions écrites de l'offre ;
2. la région canadienne vraiment proposée à ce compte ;
3. PostgreSQL 16 et un disque qui survivent à une mise à jour, à un redémarrage et à 30 jours sans visite ;
4. une copie chiffrée, relue puis restaurée hors de cette machine ;
5. `runax.ca` et `www` avec un certificat renouvelé tout seul.

Les points 3 et 5 demandent des semaines. **Tant qu'ils ne sont pas prouvés, l'hébergement gratuit reste une hypothèse.**

## Une fois l'hébergeur choisi

1. Lancer la version sur l'adresse provisoire de l'hébergeur, avec des comptes fictifs.
2. Vérifier avec `node scripts/verifier-mise-en-ligne.mjs` (`--commit` pour la version exacte).
3. Contrôler que l'hébergeur accepte `runax.ca` à la racine et `www`, et qu'il ajoute l'adresse du visiteur à la fin de `X-Forwarded-For`.
4. Suivre `docs/operations/bascule-runax-ca.md`. Les retours arrière ont leurs fiches : `docs/operations/retour-application.md`, `retour-dns.md`, `retour-boutique.md` et `retour-base.md`.

## Sources et limites

**[1] Lu directement le 28 décembre 2026** : listes de prix officielles d'AWS pour Montréal, [Lightsail](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonLightsail/current/ca-central-1/index.csv) (publiée le 7 décembre), [RDS](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/ca-central-1/index.csv) (18 décembre), [S3](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ca-central-1/index.csv) (14 décembre), [SES](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonSES/current/ca-central-1/index.csv) (18 décembre). Taux de 1,4339 $ CA du 24 décembre, repris de `docs/cout-hebergement.md`.

**[2] Lu par un moteur de recherche le 28 décembre 2026, page non ouverte** (accès réseau fermé) : à relire avant d'acheter. OVHcloud ([VPS](https://www.ovhcloud.com/en-ca/vps/), [Canada](https://www.ovhcloud.com/en-ca/vps/vps-canada/)), DigitalOcean ([régions](https://docs.digitalocean.com/platform/regional-availability/), [bases](https://www.digitalocean.com/pricing/managed-databases)), Railway ([régions](https://docs.railway.com/deployments/regions), [offres](https://docs.railway.com/pricing/plans)), Render ([régions](https://render.com/docs/regions), [gratuit](https://render.com/docs/free)), [Fly.io](https://fly.io/mpg/), [Hostinger](https://www.hostinger.com/web-apps-hosting/nextjs-hosting), [Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Supabase](https://supabase.com/docs/guides/platform/free-project-pausing), [Vercel](https://vercel.com/legal/terms), [Google Cloud](https://docs.cloud.google.com/free/docs/free-cloud-features), SES ([envoi](https://docs.aws.amazon.com/ses/latest/dg/getting-started-sending.html), [domaine de retour](https://docs.aws.amazon.com/ses/latest/dg/mail-from.html), [fin de la gratuité](https://aws.amazon.com/fr/blogs/messaging-and-targeting/the-amazon-ses-free-tier/)).

Certificat et GitHub Actions : règles connues, non relues ce jour. DNS public interrogé le 28 décembre 2026 par `dns.google`.
