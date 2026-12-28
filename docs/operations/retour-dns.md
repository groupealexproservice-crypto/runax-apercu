# Retour arrière : le DNS

_Jamais essayé : aucun enregistrement réel n'a été changé. Seul le titulaire du compte Hostinger fait ces gestes, avec l'accord écrit du dirigeant._

Remettre l'adresse `runax.ca` sur la boutique. C'est **le seul retour possible à la première mise en ligne**, quand aucune version précédente de la plateforme n'existe.

## Quand

Les cas sont dans `docs/operations/bascule-runax-ca.md`, « Arrêter et revenir en arrière ». Si le défaut vient du code et qu'une version précédente existe, `docs/operations/retour-application.md` est plus rapide.

## Gestes

1. Remettre les deux valeurs du geste 6 de `docs/operations/bascule-runax-ca.md` : l'enregistrement A de `runax.ca` et le CNAME de `www`. **Rien d'autre dans la zone.**
2. Vérifier chez deux résolveurs publics : `dig +short runax.ca @1.1.1.1`, puis `@8.8.8.8` ; de même pour `www.runax.ca`.
3. Comparer MX, SPF, DKIM et DMARC à l'export fait avant la bascule. Envoyer et recevoir un courriel.
4. Continuer avec `docs/operations/retour-boutique.md`.

## Durées

| Étape                                                          | Durée                                                            |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| Remettre les deux valeurs                                      | Quelques minutes, non mesuré                                     |
| Les visiteurs voient le retour, si le TTL a été baissé à 300 s | Au moins 5 minutes                                               |
| Les visiteurs voient le retour, si le TTL est resté à 14 400 s | Jusqu'à 4 heures : ne pas sauter les gestes 2 et 3 de la bascule |
| Shopify remet son certificat                                   | Non mesuré                                                       |

## Ce qui reste chez les visiteurs

- **HTTPS obligatoire pendant deux ans** pour qui a vu la plateforme. La boutique doit donc répondre en HTTPS, `www` compris.
- **Aucun ancien lien détourné.** Les renvois de la plateforme vers une autre page ou un autre hôte partent sans mise en mémoire (`no-store`, vérifié sur le serveur construit) : un lien de la boutique retrouve sa page dès que le DNS est revenu.

## Ce que ce retour ne fait pas

Il ne touche ni à la base ni aux comptes créés entre-temps. Garder l'application et sa base en place, sans rien supprimer. Les enregistrements d'envoi sous `courriel.runax.ca` peuvent rester : ils ne servent qu'à la plateforme.
