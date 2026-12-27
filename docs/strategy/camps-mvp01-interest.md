# CAMPS-MVP01-INTEREST — intérêt non réservant

Base : 937bbe30a32aa706906d29ee9a587b0e81dba5be. Registre #46.

## État et séparation

- `lib/domain/camps.ts` contient déjà inscription, capacité, attente et annulation avec promotion ; `CAMPS_PUBLIES` est vide. Ses trois tests sont conservés.
- `app/espaces/camps/page.tsx` délègue à la page générique ; `lib/ecosysteme/espaces.ts` annonce qu'aucun stage n'est ouvert et aucun prix encaissé.
- Ce prototype distinct ne reprend ni inscription ni attente. Aucun catalogue réel, formulaire, route, appel aux actions existantes ou changement d'interface.

## Contrat de référence

Deux instants UTC canoniques et fuseau IANA valides ; la fin suit le début. La vue affiche le fuseau déclaré et les heures locales. Niveaux découverte, pratique régulière et avancée : descriptifs, sans évaluation médicale ou mesure de compétence.

Capacité totale entière positive, ou null si inconnue. « Offerte » signifie que l'intérêt peut être exprimé, non que des places sont disponibles. Inconnue et complète refusent toute nouvelle expression. Capacité inconnue entraîne disponibilité inconnue, même si la source disait offerte. Aucune déduction de places restantes à partir de la capacité ou de l'intérêt. Début passé bloque une nouvelle expression.

État local : identifiant fictif du stage, révision et booléen. Révision suivante valide exprime ou retire l'intérêt. Rejeu exact de la dernière commande idempotent : il confirme l'état local précédent, jamais la disponibilité courante. Conflit de même révision, rejeu plus ancien et saut refusés. Retrait possible malgré modification de l'offre, expiration ou capacité inconnue. Aucun compteur modifié ; deux stages ne partagent pas une intention. Projection FR/EN minimale et avertissement « Aucune place réservée ou garantie » / « No place reserved or guaranteed ».

## Limites et suite

Aucune identité, coordonnées, montant, calendrier réel, persistance, inscription, réservation, liste d'attente, paiement, réseau ou runtime. Une révision est un exemple local et non un contrôle de concurrence distribué. Les entrées ne constituent pas une autorité serveur. Le niveau et le fuseau ne démontrent pas la sécurité d'un stage. Avant tout vrai parcours : décision séparée sur organisateur, validation du catalogue, fraîcheur de capacité, conditions, protection des données, concurrence et accessibilité ; aucun nouveau prix ni ouverture décidés ici.

Tests : cas synthétiques FR/EN, capacité inconnue/invalide/complète et période, retrait/rejeu/conflits, séparation des stages, projection minimale et témoin du domaine d'inscription existant. Aucun CI ni navigateur lancé pour cette référence pure non raccordée.
