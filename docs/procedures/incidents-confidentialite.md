# Procédure : incidents de confidentialité

> **Brouillon interne, à faire valider** par la personne responsable de la protection des renseignements personnels et
> par le juriste. Écrit le 13 décembre 2026 à partir du code de la branche de travail. Les passages entre crochets
> (`[À CONFIRMER]`, `[À DÉCIDER]`, `[À COMPLÉTER]`) sont des manques connus.

Un **incident de confidentialité** est tout accès, toute utilisation ou toute communication d'un renseignement
personnel que la loi n'autorise pas, ou sa perte, ou toute autre atteinte à sa protection (Loi 25 ; le RGPD parle de
« violation de données à caractère personnel »). Exemples pour BENEX ATHLETIC : une base ou une sauvegarde lisible par un
tiers, un mot de passe d'administration ou une clé divulgués, une sortie privée visible par d'autres membres à cause
d'une erreur, un courriel de service envoyé à la mauvaise personne, la perte de données à la suite d'une panne.

## 1. Rôles et contacts

| Rôle                                            | Personne                                                             |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| Responsable de la protection des renseignements | `[À COMPLÉTER]`                                                      |
| Personne technique (serveur, base, sauvegardes) | `[À COMPLÉTER]`                                                      |
| Juriste                                         | `[À COMPLÉTER]`                                                      |
| Hébergeur, fournisseur de la base, Amazon SES   | Assistance de chaque fournisseur : `[À COMPLÉTER à la souscription]` |

Les contrats avec les fournisseurs doivent les obliger à prévenir BENEX ATHLETIC sans délai de tout incident qui touche ses
données. `[À VÉRIFIER à la souscription]`

## 2. Délais à connaître

| Cadre                         | Obligation                                                                                                                                                                                                                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loi 25 (Québec)               | Prendre sans attendre les mesures pour diminuer le risque ; si l'incident présente un **risque de préjudice sérieux**, aviser **avec diligence** la Commission d'accès à l'information et chaque personne concernée ; inscrire **chaque** incident au registre, même sans avis (art. 3.5 à 3.8) `[À CONFIRMER]`                        |
| RGPD (personnes dans l'Union) | Notifier l'autorité de contrôle **dans les 72 heures** après en avoir pris connaissance, sauf si l'incident ne présente pas de risque ; informer les personnes sans tarder si le **risque est élevé** ; documenter chaque violation (art. 33 et 34). Autorité compétente pour une entreprise établie hors de l'Union : `[À CONFIRMER]` |
| Loi fédérale (Canada)         | Si elle s'applique, déclaration au Commissariat en cas de risque réel de préjudice grave et registre gardé 24 mois `[À CONFIRMER]`                                                                                                                                                                                                     |

Le délai de 72 heures part du moment où l'équipe sait, avec une certitude raisonnable, qu'un incident a eu lieu : il
n'attend pas la fin de l'enquête. Une notification peut être complétée ensuite.

## 3. Étapes

### 3.1 Signaler (tout de suite)

Toute personne de l'équipe qui soupçonne un incident prévient la personne responsable et la personne technique, par
téléphone ou de vive voix, puis par écrit. Sources possibles : alerte du contrôle des sauvegardes
(`npm run sauvegarde:controler -- --alerter`), message d'un membre, avis d'un fournisseur, comportement anormal vu dans
les journaux du serveur, perte d'un appareil ou d'une clé.

Noter dès ce moment, en heure UTC : quand l'incident a été découvert, par qui, et ce qui est connu. Ces notes ouvrent
la fiche du registre (section 4).

### 3.2 Contenir (dans l'heure)

Choisir les mesures selon le cas ; noter chacune avec son heure.

- **Sessions volées ou appareil perdu par un membre** : supprimer toutes les sessions de ce compte. La réinitialisation
  du mot de passe le fait déjà (toutes les sessions du compte sont révoquées).
- **Adresse d'un compte changée sans la personne** (elle a reçu l'avis « L'adresse courriel de votre compte BENEX ATHLETIC a
  été changée » à son ancienne adresse) : elle rétablit elle-même cette adresse depuis le lien « Ce n'était pas moi »
  de l'avis, valable 7 jours ; elle choisit un nouveau mot de passe et toutes les sessions du compte sont fermées. Le
  changement supposait de connaître son mot de passe : lui conseiller de le changer partout où elle l'utilisait. Si la
  page répond que l'adresse est désormais liée à un autre compte (cas d'une sauvegarde restaurée), ou si le lien a
  expiré, l'équipe n'a pas d'outil pour rendre l'adresse : vérifier l'identité (`docs/procedures/demandes-droits.md`,
  section 4), puis supprimer le compte si la personne le demande (section 9 de la même procédure), et traiter le cas
  comme un incident. `[À DÉCIDER : outil de l'équipe pour rendre un compte à la personne]`
- **Fuite possible des sessions de tout le monde** (base ou journaux exposés) : révoquer toutes les sessions avec
  `npm run sessions:revoquer -- --toutes`, lancée sur le serveur avec les mêmes variables que l'application. La
  commande affiche le nombre de sessions fermées ; chaque personne devra se reconnecter. Avec le stockage en fichier
  JSON, arrêter le serveur avant la commande et le redémarrer après ; avec PostgreSQL, ce n'est pas nécessaire.
- **Clé ou mot de passe d'un service divulgué** : le remplacer chez le fournisseur, mettre la nouvelle valeur dans les
  variables de l'hébergeur, redémarrer, puis supprimer l'ancienne valeur :
  - base PostgreSQL : nouveau mot de passe du rôle de l'application, puis `RUNAX_DATABASE_URL` ;
  - Amazon SES : nouveaux identifiants SMTP, puis `RUNAX_SMTP_UTILISATEUR` et `RUNAX_SMTP_MOT_DE_PASSE` ;
  - clé des sauvegardes : nouvelle clé dans `RUNAX_SAUVEGARDE_CLE`, l'ancienne dans
    `RUNAX_SAUVEGARDE_CLES_PRECEDENTES` tant que des sauvegardes faites avec elle existent (`docs/sauvegardes.md`,
    « Clé de chiffrement ») ; une clé volée rend lisibles les copies volées avec elle : les compter dans l'évaluation ;
  - clé des données de santé : la changer et réécrire les valeurs avec `npm run donnees:rechiffrer` (`docs/sauvegardes.md`,
    « Clé des données de santé »). Volée avec une copie de la base, elle rend lisibles des mesures de santé et les secrets
    des seconds facteurs : le compter dans l'évaluation, et demander à ces personnes de refaire leur second facteur.
- **Compte d'administration compromis** : retirer son adresse de `RUNAX_ADMIN_EMAILS` et redémarrer ; réinitialiser
  son mot de passe ; relire le journal de l'équipe (`/administration/journal`) pour voir ce qui a été fait.
- **Erreur du code qui montre des données à tort** : arrêter la fonction en cause (retour à la version précédente du
  code, ou mise hors service chez l'hébergeur `[À COMPLÉTER selon l'hébergeur]`), puis corriger avec un test qui
  reproduit l'erreur.
- **Fichiers en cache chez les visiteurs** (application installable) : `RUNAX_PWA_DESACTIVEE=true`, puis redémarrer
  (`docs/application-installable.md`). Le service worker ne garde aucune page ni donnée de compte.
- **Données perdues ou abîmées** : restauration selon `docs/sauvegardes.md`, y compris la réapplication des
  suppressions de comptes (étape 6).
- **Garder les preuves** : exporter les journaux du serveur qui couvrent la période avant qu'ils ne soient effacés
  (garde d'au moins 35 jours chez l'hébergeur) ; ne rien supprimer qui pourrait servir à comprendre l'incident.

### 3.3 Évaluer (dans les 24 heures)

Répondre par écrit, dans la fiche :

1. Quels renseignements sont touchés ? Repères pour BENEX ATHLETIC (`docs/juridique/registre-traitements.fr.md`) : adresse
   courriel, pseudo, présentation, pays, sorties (dates, distances, durées, notes), **fréquence cardiaque** et **bilans
   de récupération** avec les alertes de santé (données de santé, gardées seulement avec les accords « sante » et
   « recuperation »), **messages entre une athlète et son coach**, accords, signalements et décisions de modération,
   clubs, challenges et événements, données de coaching. La date de naissance n'est jamais gardée ; un tracé gardé ne contient ni latitude ni longitude ; les mots
   de passe sont gardés sous forme d'empreinte (scrypt) et les sessions sous forme d'empreinte.
2. Combien de personnes, dans quels pays (le pays de résidence est dans le compte) ? Y a-t-il des mineurs ?
3. Qui a pu y accéder, et les renseignements ont-ils pu être utilisés ?
4. **Risque** : sensibilité des renseignements, conséquences possibles (hameçonnage, atteinte à la réputation,
   révélation d'un état de santé), probabilité d'un mauvais usage (Loi 25, art. 3.7 `[À CONFIRMER]`). Conclure :
   aucun risque, risque, risque de préjudice sérieux ou risque élevé.

Le juriste valide la conclusion quand il y a un risque.

### 3.4 Aviser (selon la conclusion)

- **Commission d'accès à l'information** (risque de préjudice sérieux) : avis écrit, avec le formulaire de la
  Commission. `[À COMPLÉTER : lien et contenu exigé]`
- **Autorités de l'Union** (risque) : dans les 72 heures. `[À CONFIRMER : autorité compétente]`
- **Personnes concernées** (risque de préjudice sérieux ou risque élevé) : message simple, dans leur langue (la
  langue des courriels du compte), qui dit ce qui s'est passé, quels renseignements sont touchés, ce que BENEX ATHLETIC a fait,
  ce que la personne peut faire (changer son mot de passe ailleurs s'il était le même, se méfier des messages qui
  imitent BENEX ATHLETIC) et qui contacter. Un message par personne, jamais une liste d'adresses visible. Outil : page
  **Administration › Avis d'incident** (`/administration/avis`), réservée à l'équipe :
  1. **Écrire** le texte une fois, en français et en anglais, dans six rubriques : ce qui s'est passé ; date ou
     période ; renseignements touchés ; conséquences possibles ; ce que BENEX ATHLETIC a fait ou va faire ; ce que la personne
     peut faire. Aucun renseignement sur une personne : le même texte part à tous les comptes visés. Les coordonnées
     s'ajoutent seules : la personne responsable de la protection des renseignements personnels
     (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`), à défaut l'adresse de contact de BENEX ATHLETIC (`CONTACT_EMAIL`).
  2. **Choisir les comptes** : tous, ou une liste de pseudos ou d'adresses exactes (1 000 au plus). Une ligne qui ne
     correspond à aucun compte bloque la préparation : rien n'est gardé tant que la liste n'est pas corrigée.
  3. **Relire** la page de l'avis : le courriel tel qu'il partira dans chaque langue, et le nombre de comptes. La faire
     relire par le juriste. Une version préparée s'envoie dans les 7 jours, sinon elle est retirée.
  4. **Envoyer** : cocher que l'incident est inscrit au registre et que l'évaluation conclut à un risque de préjudice
     sérieux, puis écrire `ENVOYER`. Chaque compte reçoit son message par la file d'envoi, dans la langue de ses
     courriels ; l'envoi est inscrit au journal de l'équipe (sans le texte). Un avis envoyé ne se modifie plus : une
     correction passe par un nouvel avis.
  5. **Suivre** la page de l'avis (messages envoyés, en échec, annulés) et **copier** dans le registre le texte, la
     date d'envoi et le nombre de messages : la plateforme ne garde le texte que 60 jours après l'envoi.

  Une personne sans compte, ou qu'un message n'atteint pas (échec, compte supprimé entre-temps), est avisée autrement,
  avec le juriste : avis public ou autre moyen. `[À CONFIRMER : cas et forme de l'avis public]` (règlement sur les
  incidents de confidentialité ; RGPD, art. 34.3 c).

- **Fournisseurs** concernés, et toute autre personne ou organisme qui peut réduire le risque, avec l'accord du
  juriste.

### 3.5 Clore

- Cause, correction et test qui empêche le retour du problème ; mise à jour de la documentation touchée.
- Leçons retenues et date de clôture dans la fiche.
- Si l'incident vient d'une règle du code, ajouter la règle aux tests (par exemple un parcours navigateur).

## 4. Registre des incidents

Le registre est tenu **hors de ce dépôt** (le dépôt est public), dans un espace réservé à l'équipe, et il reçoit
**tous** les incidents, même ceux sans risque. `[À DÉCIDER : outil et emplacement]`

| Champ                  | Contenu                                                                    |
| ---------------------- | -------------------------------------------------------------------------- |
| Numéro                 | Suite chronologique                                                        |
| Date ou période        | De l'incident (ou estimation), en UTC                                      |
| Découvert le           | Date et heure, par qui                                                     |
| Description            | Ce qui s'est passé, sans copier les renseignements touchés                 |
| Renseignements touchés | Catégories (section 3.3), nombre de personnes, pays                        |
| Évaluation du risque   | Conclusion et raisons ; validation du juriste                              |
| Avis                   | Commission, autorités, personnes : dates, ou raison de ne pas aviser       |
| Mesures                | Prises pour contenir et pour éviter que cela se reproduise, avec les dates |
| Clôture                | Date, personne                                                             |

Durée de conservation du registre : au moins cinq ans après la date à laquelle l'incident a été connu (règlement sur
les incidents de confidentialité) `[À CONFIRMER]`.

## 5. Exercice

Avant l'ouverture, puis une fois par an : un exercice sur table (par exemple « une copie de sauvegarde et sa clé ont
été publiées par erreur »), chronométré du signalement jusqu'à la décision d'aviser. L'exercice comprend la
préparation d'un avis dans l'outil (section 3.4), sa relecture, puis son **abandon** : rien n'est envoyé. Le noter
dans le registre comme exercice. `[À DÉCIDER : date du premier exercice]`
