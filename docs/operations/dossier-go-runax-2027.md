# Dossier GO : ouvrir RUNAX sur runax.ca

Pour Alexandre Ben Amor. État au 30 décembre 2026. Rien ici n'est exécuté : chaque ligne marquée « accord » attend votre réponse écrite.

## En une minute

- **Ouverture publique : NON aujourd'hui.** Le produit fonctionne et il est contrôlé. Il manque un hébergement au Québec, l'envoi des
  courriels, des noms de responsables et trois relectures par des personnes qualifiées : cela ne dépend pas du code. Côté technique,
  il reste à contrôler ce que répondent tous les formulaires et à brancher le support extérieur du nº 8.
- **Site d'essai privé : possible dès votre accord**, sans dépense nouvelle, sur un serveur déjà payé, avec des comptes fictifs seulement.
- **Coût pour ouvrir : environ 41 $ CA par mois**, avant taxes, chez Amazon Web Services à Montréal, courriels compris. C'est une
  estimation sur tarifs publics (`docs/cout-hebergement.md`), pas un devis.

## Ce qui est prêt, et la preuve

| Sujet                                 | Preuve                                                                                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Une version entièrement contrôlée     | `3bbeac43` : les quatre contrôles GitHub réussis, dont 1 232 tests PostgreSQL et 620 parcours de navigateur. **La version servie sera une autre : elle devra les repasser** |
| Personne ne lit la donnée d'un autre  | 131 pages et réponses demandées par 13 personnes fictives, en français et en anglais, sur les deux stockages : aucune donnée lue sans droit                                 |
| Un accès retiré le reste              | Journal signé hors de la base ; le serveur refuse de démarrer si sa preuve a plus de 26 heures ; essayé sur le vrai serveur, y compris quand elle expire en marche          |
| Un visiteur arrive sur RUNAX          | Chaque page publique relue sans compte : aucune boutique, aucun autre site, aucune donnée de membre                                                                         |
| Sauvegarde et restauration            | Rejouées à chaque contrôle GitHub sur 80 tables et 50 368 lignes fictives, identiques après restauration                                                                    |
| Site d'essai privé                    | Essayé en local à côté d'une application témoin, restée inchangée : mot de passe à l'entrée, retrait en 4 secondes (`docs/preproduction/serveur-existant.md`)               |
| Bascule et retour arrière de runax.ca | Huit gestes réversibles, écrits et relus, jamais exécutés (`docs/operations/bascule-runax-ca.md`)                                                                           |

**Ce que ces preuves ne disent pas.** Aucun domaine n'a servi de vraies personnes. Aucun moteur de calcul n'a été validé par un scientifique.
Le relevé de maturité, 150 critères sur 209, porte sur la documentation et la technique, pas sur l'usage réel.

## Ce qui bloque

| Nº  | Il manque                                                                                   | Qui                                       | Coût                                                           |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------- |
| 1   | Un hébergeur au Québec : application, base PostgreSQL gérée, copies chiffrées               | Vous                                      | Environ 41 $ CA par mois                                       |
| 2   | Un compte Amazon SES à Montréal pour les courriels. Sans lui, le serveur ne démarre pas     | Vous ouvrez le compte                     | Compris ci-dessus (0,16 $ US les mille envois)                 |
| 3   | L'évaluation des facteurs relatifs à la vie privée, puis la relecture des textes juridiques | Une personne qualifiée, que vous mandatez | À demander : aucun devis reçu                                  |
| 4   | Une relecture des contenus de santé et de nutrition                                         | Un professionnel de la santé              | À demander : aucun devis reçu                                  |
| 5   | Une validation des huit moteurs de calcul                                                   | Une personne du domaine scientifique      | À demander. Sans elle, ils restent présentés comme estimations |
| 6   | Identité légale, adresse, responsable de la protection des renseignements, contact public   | Vous                                      | Aucun                                                          |
| 7   | Deux gardiens de clés et un poste de copie, puis leur essai réussi                          | Vous les désignez                         | Aucun                                                          |
| 8   | Un support extérieur pour la preuve des retraits                                            | Vous, avec l'hébergeur                    | Selon l'hébergeur                                              |
| 9   | La durée de garde de cette preuve : 35 jours et 5 de marge, une hypothèse                   | Avec la personne du nº 3                  | Aucun                                                          |

Les nº 7, 8 et 9 gardent **SEC-P0-B ouvert**. **SEC-P0-A** se ferme sur la version finale, une fois le passage complet rejoué. Tant que l'un
des deux est ouvert, la réponse reste NON.

## Vos réponses, dans l'ordre

Une réponse courte suffit, par exemple « 1 oui, 2 non ».

1. **Contrôle GitHub coupé en deux** sur la branche de travail (accord). Sans lui, un contrôle lent est arrêté à 25 minutes et doit être
   relancé. Gratuit tant que le dépôt est public.
2. **Site d'essai privé** sur le serveur déjà payé, comptes fictifs, mot de passe à l'entrée, jamais à l'adresse runax.ca (accord).
3. **Hébergeur et dépense** : Amazon Web Services à Montréal est conseillé (accord). Autres choix chiffrés :
   `docs/operations/infrastructure-runax-ca.md`.
4. **Les personnes** : responsable de la vie privée, deux gardiens de clés, modération, gestion d'un incident.
5. **Les trois relectures** : qui, et avec quel budget.
6. **L'adresse de contact publique.**
7. **Le paiement** reste fermé. L'ouvrir est une décision à part, après l'ouverture gratuite.

## À préparer par le titulaire des comptes

Ces valeurs se saisissent chez l'hébergeur, jamais dans GitHub ni dans une conversation : `RUNAX_DATABASE_URL`,
`RUNAX_CLE_SECOND_FACTEUR`, `RUNAX_SAUVEGARDE_CLE`, `RUNAX_REVOCATIONS_CLE`, `RUNAX_SMTP_UTILISATEUR`, `RUNAX_SMTP_MOT_DE_PASSE`. Les réglages qui
ne sont pas secrets (`CONTACT_EMAIL`, `PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`, `RUNAX_ADMIN_EMAILS`) et leur rôle sont dans
`docs/mise-en-ligne.md`, section 4.2.

## Le jour venu

1. La version choisie passe les quatre contrôles et le passage complet des accès (`RUNAX_P0A_COMPLET=1`).
2. Elle tourne à l'adresse provisoire de l'hébergeur, avec des comptes fictifs. Une sauvegarde y est créée, relue et restaurée.
3. Vous exportez la zone DNS et copiez la boutique. **Rien n'est supprimé** : produits, clients, commandes et courriels restent.
4. Vous donnez l'accord de bascule. Les huit gestes suivent, une personne ayant accès au domaine et à la boutique étant présente.
5. L'équipe contrôle `runax.ca` : certificat, connexion, export, courriel reçu et envoyé, anciennes adresses.

**Revenir en arrière** : remettre les deux valeurs DNS notées avant la bascule. Quelques minutes de geste, puis au moins 5 minutes de
délai avant que les visiteurs le voient, plus sur certains réseaux. On revient sans attendre si une page montre la donnée d'une autre personne, si la connexion échoue,
si le certificat manque après 30 minutes ou si un courriel n'arrive pas.

## À signer

| Décision                                           | Version exacte | Réponse | Date et nom |
| -------------------------------------------------- | -------------- | ------- | ----------- |
| Site d'essai privé                                 |                |         |             |
| Hébergement et dépense mensuelle                   | Sans objet     |         |             |
| SEC-P0-A et SEC-P0-B fermés, preuves lues          |                |         |             |
| Ouverture de runax.ca aux visiteurs, sans paiement |                |         |             |
