# Procédure : modération de la communauté

> **Brouillon interne, à faire valider** par BENEX ATHLETIC et par le juriste. Écrit le 13 décembre 2026 à partir du code de la
> branche de travail. `docs/a-confirmer.md` demande qu'aucune modération ne soit ouverte sans procédure écrite : celle-ci
> doit être adoptée, avec ses délais, avant l'ouverture de la communauté.

## 1. Ce qui peut être signalé et par qui

- **Contenus** : une sortie partagée (titre et notes), un commentaire, un profil (pseudo et présentation), un club, un
  challenge ou un événement (nom, lieu et description). BENEX ATHLETIC ne reçoit ni photo ni vidéo de membres.
- **Messages** : il n'existe pas de messagerie entre membres. Un fil existe entre une athlète et le coach qu'elle a
  accepté ; seules ces deux personnes et l'équipe le lisent. Un message ne se signale pas en ligne : la personne écrit à
  l'adresse de contact. L'équipe n'ouvre un fil (Administration › Messages) que pour répondre à une demande ou à un
  problème : chaque ouverture et chaque envoi sont inscrits au journal. `[À DÉCIDER : qui en a le droit]`
- **Membres connectés** : bouton « Signaler », avec un motif (contenu inapproprié ou offensant, harcèlement ou menace,
  renseignements personnels publiés, spam ou publicité, autre raison) et des précisions facultatives. Ils suivent
  ensuite l'état de leur signalement dans Mon espace › Modération (« Vos signalements »).
- **Personnes sans compte** : par l'adresse de contact (`CONTACT_EMAIL`). La plateforme n'a pas de formulaire pour
  elles : une personne de l'équipe ouvre alors le signalement depuis son propre compte et note l'origine dans les
  précisions, sans le nom ni l'adresse de la personne. `[À CONFIRMER : suffisant pour l'article 16 du DSA]`

## 2. Qui modère

- Seuls les comptes dont l'adresse figure dans `RUNAX_ADMIN_EMAILS`, et a été confirmée par le lien reçu, voient
  l'administration. Ajouter ou retirer une personne demande de modifier cette variable chez l'hébergeur et de
  redémarrer. Un compte de l'équipe qui change d'adresse perd l'administration tant que la nouvelle n'y figure pas. `[À DÉCIDER : liste des personnes]`
- Au moins **deux personnes** sont prévues : une contestation est confiée à une autre personne que celle qui a décidé
  (conseillé à l'écran, non imposé par le code). `[À DÉCIDER]`
- Chaque décision est prise par une personne, sans outil automatisé ; l'exposé des motifs le dit.

## 3. Délais proposés

| Situation                                                                                          | Délai proposé `[À DÉCIDER]`              |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Lire un nouveau signalement                                                                        | 2 jours ouvrables                        |
| Menace, harcèlement, renseignements personnels d'une autre personne, contenu manifestement illégal | Le jour même                             |
| Répondre à une contestation                                                                        | 14 jours                                 |
| Message reçu à l'adresse de contact au sujet d'un contenu                                          | Accusé de réception en 2 jours ouvrables |

Pendant les absences, la liste des signalements ouverts est vérifiée au moins une fois par semaine. `[À DÉCIDER]`

## 4. Décider

Dans `/administration/signalements` :

1. **Lire le contenu en entier**, dans son contexte (la sortie et ses commentaires).
2. Le comparer aux **six règles de la communauté** publiées (respect des personnes ; ni harcèlement ni menace ; vie
   privée d'autrui ; ni spam ni publicité ; santé et sécurité ; contenu illégal), et non à un goût personnel.
3. Choisir :
   - **Classer** : aucune règle n'est enfreinte. Le contenu reste visible ; la personne qui a signalé voit que le
     signalement est traité.
   - **Masquer** (sortie, commentaire, club, challenge ou événement) : choisir la règle et écrire une explication de 10 à 1 000 caractères, lue par
     l'auteur. Écrire des faits (« le commentaire publie le numéro de téléphone d'une autre personne »), sans jugement
     sur la personne et sans recopier le renseignement en cause.
   - **Appliquer les mesures** (profil) : cocher au moins une mesure, choisir la règle et écrire l'explication, comme
     pour un contenu. Voir ci-dessous.
   - **Langue de l'explication** : elle est montrée telle quelle, sans traduction. Si la carte dit que la personne
     reçoit ses courriels en anglais, l'écrire en anglais : elle doit comprendre la décision pour pouvoir la contester.
     `[À DÉCIDER : qui écrit en anglais, et que faire si personne n'est disponible]`
   - **Club masqué** : ses challenges disparaissent avec lui. Il n'est transmis à personne si son créateur supprime son
     compte : il part avec le compte.
4. La personne visée reçoit un courriel sans détail qui l'invite à se connecter ; elle trouve dans Mon espace ›
   Modération la règle, l'explication et le bouton pour contester pendant **183 jours**, avec la date et l'heure de fin
   du délai (heure de Montréal).

**Profil signalé** : l'équipe ne masque pas un compte. Si le pseudo ou la présentation enfreint une règle, elle choisit
une mesure ou les deux :

- **Remplacer le pseudo par un pseudo neutre** : le serveur tire un pseudo de la forme `membre-` suivi de 6 caractères
  (`membre-3f2a1c`), libre et jamais retiré. Le pseudo retiré est gardé tant que la décision est en vigueur : personne
  ne peut le prendre, ni à l'inscription ni dans son profil, pas même la personne visée (le message ne dit pas
  pourquoi).
- **Retirer la présentation** : elle est effacée du profil et gardée dans la décision le temps de la contestation, pour
  pouvoir la rendre. Elle est effacée à la réponse de l'équipe, ou par la purge planifiée après 183 jours sans
  contestation.

Le reste du profil (visibilité, sorties, commentaires) ne change pas. La personne peut aussitôt choisir un autre pseudo
ou écrire une autre présentation, dans le respect des règles ; Mon profil le lui dit. Un profil peut porter plusieurs
décisions à la fois (par exemple, une nouvelle présentation retirée à son tour). Le lien de l'ancien pseudo ne mène plus
au profil. La liste des signalements affiche le profil sous son pseudo actuel ; la page des contestations montre le
pseudo retiré et la présentation gardée. « Rétablir » n'existe pas pour un profil : la mesure se lève par la
contestation de la personne. Suspendre ou fermer un compte reste à décider (`docs/a-confirmer.md`, point 6).

## 5. Contestations

Dans `/administration/contestations` :

- Dans les deux cas, écrire une réponse de 10 à 1 000 caractères qui répond aux arguments de l'auteur, en anglais si la
  carte le demande (section 4). L'auteur reçoit un courriel sans détail et lit la réponse, telle quelle, dans
  Mon espace › Modération.
- **Accepter** : le contenu est rétabli et la décision est levée. Pour un profil, le pseudo d'origine et la
  présentation sont rendus, sauf ce que la personne a remplacé entre-temps (un autre pseudo, une nouvelle
  présentation) ; le pseudo d'origine n'est plus retiré, la personne peut le reprendre elle-même.
- **Rejeter** : le contenu reste masqué. Pour un profil, la présentation gardée est effacée et le pseudo reste retiré.
- La personne qui décide de la contestation n'est pas, si possible, celle qui a masqué le contenu.
- La réponse rappelle les autres recours (tribunaux ; dans l'Union européenne, un organisme de règlement
  extrajudiciaire certifié), tels que publiés dans les conditions d'utilisation. `[À CONFIRMER]`

## 6. Cas urgents

- **Danger immédiat pour une personne** (menace de mort, intention de se blesser) : masquer le contenu et appeler les
  services d'urgence du lieu concerné s'il est connu (911 au Canada). `[À CONFIRMER : conduite exacte]`
- **Contenu manifestement illégal** : le masquer, garder les éléments utiles et demander l'avis du juriste sur une
  déclaration aux autorités, qui peut être obligatoire selon la nature du contenu. `[À CONFIRMER]`
- **Renseignements personnels d'une autre personne** : masquer d'abord (règle « Vie privée d'autrui »), puis traiter
  comme un incident de confidentialité possible si des renseignements sensibles ont été exposés
  (`docs/procedures/incidents-confidentialite.md`).
- **Membre qui semble avoir moins que l'âge minimal** : ne pas l'interroger dans la communauté ; suivre la section 6 de
  `docs/juridique/regles-mineurs.fr.md`, puis la section 9 de `docs/procedures/demandes-droits.md` pour supprimer le
  compte.

## 7. Traces et durées

- Chaque décision (masquer, rétablir, mesure sur un profil, classer, contester, accepter, rejeter) est inscrite dans
  le journal de l'équipe (`/administration/journal`), sans texte saisi : qui, quand, quelle action, sur quel objet. Le
  journal ne garde ni le pseudo retiré ni la présentation. Un fil ouvert par l'équipe y est inscrit aussi.
- Durées (`lib/domain/conservation.ts`) : signalements fermés, 1 an après leur fermeture ; décisions levées, 1 an
  après leur levée ; présentation retirée d'un profil, le temps de la contestation (183 jours sans contestation, ou
  jusqu'à la réponse) ; pseudo retiré, tant que la décision est en vigueur ; journal de l'équipe, 2 ans. Elles sont
  appliquées par la purge planifiée. Une décision part avec le compte de la personne visée : son pseudo retiré redevient
  alors libre. `[À CONFIRMER : garder ou non une liste de pseudos interdits]`
- Rapport de transparence et base de données de transparence de l'Union : à vérifier selon la taille de BENEX ATHLETIC
  (dispense des petites entreprises). `[À CONFIRMER]`

## 8. Revue

Une fois par trimestre : nombre de signalements, délais réels, contestations acceptées, règles le plus souvent en
cause. Ajuster les règles ou les délais avec l'accord de BENEX ATHLETIC ; toute modification des règles publiées passe par une
nouvelle version des conditions d'utilisation. `[À DÉCIDER]`
