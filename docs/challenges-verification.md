# Challenges, clubs, partenaires et récap : ce qui est démontré

Chaque critère d'acceptation de la demande, et l'essai qui le démontre. Les essais de `tests/partages/` sont joués deux fois : sur le stockage en fichier et sur PostgreSQL. Ceux de `tests/e2e/` se jouent dans un navigateur, sur un écran d'ordinateur et un écran de téléphone, avec les deux stockages. `tests/unit/verification.test.ts` refuse une ligne dont l'essai n'existe plus.

## 1. Rejoindre un challenge une fois, et voir où l’on en est

- Deux envois au même instant ne font qu’une inscription, et la personne lit son statut.
  - `tests/partages/campagnes-serveur.ts` : « une personne s’inscrit une fois, même avec deux envois en même temps, et voit son statut »
- Dans un vrai navigateur, un double clic inscrit une seule fois.
  - `tests/e2e/challenges-collectifs.spec.ts` : « l’équipe publie un challenge ; une personne le rejoint depuis sa page, y ajoute une sortie, la corrige et repart »
- Partir, puis revenir, ne crée pas de seconde inscription.
  - `tests/partages/campagnes-serveur.ts` : « un départ retire les kilomètres des semaines ouvertes ; un retour les retrouve sans double inscription »

## 2. Une activité compte une fois, et suit ses corrections

- Le même message d’un service, reçu dix fois, l’un après l’autre ou au même instant, ne donne qu’une contribution.
  - `tests/partages/connecteurs-serveur.ts` : « une activité entre au journal, privée ; le même message envoyé dix fois ne compte qu’une fois »
  - `tests/partages/connecteurs-serveur.ts` : « dix envois au même instant ne créent qu’une sortie »
  - `tests/e2e/connecteurs.spec.ts` : « le même message reçu dix fois n’ajoute qu’une sortie ; elle suit les corrections du service, jusqu’au retrait de l’accès »
- La même course venue de deux sources ne compte qu’une fois ; la personne peut dire qu’il y en a deux.
  - `tests/partages/campagnes-serveur.ts` : « ne compte qu’une fois la même sortie venue de deux sources, sauf si la personne dit qu’il y en a deux »
  - `tests/partages/connecteurs-serveur.ts` : « la même course, importée d’un fichier puis reçue du connecteur, ne compte qu’une fois »
- Une correction, une suppression et une restauration suivent dans le total.
  - `tests/partages/campagnes-serveur.ts` : « suit une sortie ajoutée, corrigée puis supprimée, sans total négatif »
  - `tests/partages/connecteurs-serveur.ts` : « une correction suit au journal et au total, sans toucher aux mots de la personne »
  - `tests/partages/connecteurs-serveur.ts` : « une suppression retire la sortie et ses kilomètres ; un vieux message ne la ramène pas, une restauration oui »
- Un accès retiré arrête tout ce qui arrive ensuite.
  - `tests/partages/connecteurs-serveur.ts` : « accès retiré par la personne : plus rien n’entre, et les sorties restent, ou partent si elle le demande »

## 3. Règles, dates et heures

- 1 000 m comptent, 999 m non, et 999,6 m ne s’arrondissent pas.
  - `tests/unit/contributions.test.ts` : « compte 1 000 m, pas 999 m »
  - `tests/unit/connecteurs.test.ts` : « 999,6 m ne deviennent pas 1 000 m »
- Avant l’inscription, hors des dates ou dans un autre sport, une sortie est écartée, et la page dit pourquoi.
  - `tests/partages/campagnes-serveur.ts` : « écarte une sortie d’avant l’inscription, à vélo, sous un kilomètre ou hors des dates, et dit pourquoi »
  - `tests/unit/pages-campagnes.test.ts` : « à une personne inscrite : ses kilomètres, ses semaines, et pourquoi une sortie ne compte pas »
- Le dernier soir, 23 h 30 compte ; après minuit, non.
  - `tests/partages/campagnes-serveur.ts` : « compte au bon jour une sortie de 23 h 30 le dernier soir, et écarte celle d’après minuit »
- Les jours de changement d’heure commencent et finissent à la bonne heure.
  - `tests/unit/fuseaux.test.ts` : « donne le début UTC d’un jour, l’hiver, l’été et les jours de changement d’heure »
- Un nouveau règlement ne juge jamais une sortie d’avant sa date.
  - `tests/partages/campagnes-serveur.ts` : « une nouvelle version s’applique aux sorties à partir de sa date, jamais à celles d’avant »

## 4. Vie privée

- Chaque page, chaque geste et chaque adresse demande qui est là, sauf ce qui est public.
  - `tests/unit/gardes.test.ts` : « chaque geste demande un compte ou l’équipe, sauf ceux qu’on fait sans être connecté »
  - `tests/unit/gardes.test.ts` : « une page de l’équipe renvoie à la connexion, et n’existe pas pour les autres »
  - `tests/unit/gardes.test.ts` : « une page de Mon espace demande un compte et ne s’indexe pas »
  - `tests/unit/gardes.test.ts` : « chacune a sa protection : publique et en lecture seule, session, ou message signé »
- Une personne ne lit que ses propres données.
  - `tests/unit/api-challenges.test.ts` : « dit les miennes : distance, semaines, et pourquoi une sortie ne compte pas ; null sans inscription »
  - `tests/unit/api-challenges.test.ts` : « ni nom, ni titre, ni note, ni identifiant interne ; la réponse ne change pas avec la personne connectée »
  - `tests/unit/api-recaps.test.ts` : « rend le récap de la personne connectée, sans titre, note ni effort »
- L’heure de départ, qui dit des habitudes, n’est lue que par la personne.
  - `tests/partages/journal-serveur.ts` : « l’heure de départ, qui dit des habitudes, n’est lue que par la personne »
- Une marque ne lit que des sommes, à partir de cinq personnes : ni nom, ni adresse, ni sortie, ni trace.
  - `tests/partages/partenaires-serveur.ts` : « ne montre que des sommes, et rien sous cinq personnes »
  - `tests/partages/concours-serveur.ts` : « d’une semaine close, la marque lit combien l’ont validée, à partir de cinq personnes »
- Un visiteur ne lit ni le lieu, ni l’heure d’une sortie de club, ni aucun nom.
  - `tests/partages/clubs-serveur.ts` : « un club public se lit sans compte : ni lieu, ni heure, ni nom, et un effectif à partir de cinq »
  - `tests/e2e/clubs.spec.ts` : « un club de bout en bout : ce que lit un visiteur, une invitation, une sortie, ses notifications, puis un retrait »
- L’export d’un compte ne contient personne d’autre, et sa suppression retire ses lignes.
  - `tests/partages/campagnes-serveur.ts` : « l’export d’un compte dit ses inscriptions, ses sorties jugées et ses semaines, sans personne d’autre »
  - `tests/partages/campagnes-serveur.ts` : « la suppression d’un compte retire ses lignes ; les semaines closes gardent leur somme, sans personne »

## 5. Compteurs, pannes et résultats

- Le total reste exact quand tout arrive en même temps, et le recalcul le confirme ou le répare.
  - `tests/partages/campagnes-serveur.ts` : « envois, clôture, départ et suppression de compte en même temps laissent un total exact »
  - `tests/partages/campagnes-serveur.ts` : « la réconciliation ne change rien à un total juste, et répare un total faussé »
- Une panne se voit : ce qui attend et ce qui a échoué sont dits, puis repris sans rien perdre.
  - `tests/unit/connexions.test.ts` : « dit ce qui attend et ce qui est en échec, sans laisser croire que tout est à jour »
  - `tests/partages/connecteurs-serveur.ts` : « un traitement en panne est repris plus tard, sans rien perdre ni répondre une erreur »
  - `tests/partages/connecteurs-serveur.ts` : « après cinq essais, le message attend l’équipe : elle le relance, ou l’abandonne et son contenu part »
- Aucun nombre n’est inventé : sous cinq participants, le total se tait ; ce qui n’est pas mesuré le dit.
  - `tests/unit/pages-campagnes.test.ts` : « sous le seuil, aucun nombre : la page dit quand le total s’affichera »
  - `tests/unit/recap.test.ts` : « avant le journal, rien n’est mesuré : ni zéro kilomètre, ni semaine vide »

## 6. Tirages en essai, et aucun envoi réel

- Une semaine et le lot final se tirent en essai, et chaque essai se refait à l’identique.
  - `tests/partages/concours-serveur.ts` : « un essai attend une semaine close et un lot »
  - `tests/partages/concours-serveur.ts` : « le tirage final demande le nombre de semaines validées choisi »
  - `tests/partages/concours-serveur.ts` : « la même graine rend le même ordre ; une liste changée ou un résultat retouché se voient »
- Les gagnants d’avant sont écartés, selon la règle choisie.
  - `tests/partages/concours-serveur.ts` : « les gagnants d’avant sont écartés : de tout le challenge, ou des autres semaines seulement »
- Un vrai tirage reste fermé tant qu’il manque une seule validation.
  - `tests/partages/concours-serveur.ts` : « reste fermé tant qu’il manque une validation, un lot confirmé, un territoire ou le réglage du serveur »
  - `tests/partages/concours-serveur.ts` : « une démonstration n’en ouvre jamais »
- Un essai ne prévient personne ; hors production, aucun courriel ne sort de la liste permise.
  - `tests/partages/concours-serveur.ts` : « chaque graine sort du hasard du serveur, et un essai ne prévient personne »
  - `tests/unit/courriel.test.ts` : « n’envoie qu’aux domaines de la liste blanche »
  - `tests/unit/courriel.test.ts` : « par défaut : développement, mode console, aucun envoi »

## 7. Récap, états vides et accès

- Sans sortie, chaque page dit quoi faire.
  - `tests/unit/pages-recap.test.ts` : « sans course, elle dit comment en ajouter une »
  - `tests/unit/pages-campagnes.test.ts` : « vide, dit quoi faire selon que la personne a un compte ou non »
- L’image d’un récap se fait sur l’appareil, sans lieu, sans nom par défaut, sans rien envoyer.
  - `tests/unit/image-recap.test.ts` : « par défaut, ni nom, ni durée, ni repère daté »
  - `tests/e2e/recap.spec.ts` : « le récap suit le journal, se lit page par page, et son image se garde sans rien envoyer »
  - `tests/partages/recap-serveur.ts` : « une image ne reprend rien de Strava ; la même course, écrite à la main, y compte à sa place »
- Un repère est un fait du journal, jamais une étiquette.
  - `tests/unit/pages-recap.test.ts` : « les repères sont des faits du journal et des semaines validées ; sans repère, la page n’existe pas »
  - `tests/unit/recap.test.ts` : « une première distance demande cinq sorties plus courtes avant elle »

## Contrôlé sur chaque écran des parcours

`verifierAccessibilite` (`tests/e2e/controles.ts`) passe sur chaque page visitée, dans chacun de ses états :

- aucune violation des règles automatiques WCAG 2.2 AA d'axe, dans le thème sombre et dans le clair ;
- aucun texte coupé, aucun texte sur un autre, aucun bloc collé au précédent, y compris à 320 px de large ;
- avec le réglage « moins d'animations » de l'appareil, plus rien ne bouge.

Les gestes importants se font aussi sans souris : rejoindre un réglage et l'enregistrer, quitter un challenge, répondre à une sortie de club, feuilleter un récap. À chaque arrêt de la touche Tab, l'élément et son cadre se voient, et rien ne les recouvre (`allerAuClavier`).

## Ce que ces essais ne prouvent pas

- **Appareils** : les écrans de téléphone sont simulés dans Chromium. Aucun iPhone, aucun Android, aucun autre navigateur n'a été tenu en main.
- **Lecteur d'écran** : les règles automatiques ne remplacent pas une personne qui s'en sert tous les jours.
- **Services de montres** : seul le connecteur d'essai est branché. Aucun fournisseur réel n'a donné d'accès (`docs/connecteurs.md`).
- **Hébergement** : tout a tourné sur une machine de développement et dans l'intégration continue. Les contrôles à refaire sur le vrai serveur sont dans `docs/mise-en-ligne.md`.
- **Droit** : le règlement des concours, l'âge, les territoires et la conservation attendent un avis juridique (`docs/a-confirmer.md`).
