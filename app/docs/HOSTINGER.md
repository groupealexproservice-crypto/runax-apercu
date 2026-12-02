# Mettre RUNAX en ligne chez Hostinger (application Node.js)

Forfait nécessaire : **Business Web Hosting** ou **Cloud** (Startup, Professional…), qui acceptent les
applications Node.js. Les forfaits « Single » et « Premium » ne suffisent pas. Un VPS convient aussi, mais
l'installation y est manuelle.

## Ce que fait la personne responsable du compte (une seule fois)

1. Acheter le forfait dans hPanel (aucun achat n'est fait par l'assistant).
2. Dans hPanel : **Sites web › Ajouter › Application Node.js**, puis **connecter GitHub** et autoriser
   l'accès au dépôt `runax-apercu`. Sans cette autorisation, Hostinger ne peut pas lire le code.
3. Indiquer à l'assistant que c'est fait. Il peut alors, par le connecteur Hostinger : créer le site,
   régler la version de Node.js, les variables d'environnement et le déploiement automatique.

## Réglages de l'application

| Réglage | Valeur |
|---|---|
| Dépôt et branche | `runax-apercu`, branche de mise en ligne choisie (par défaut la branche de développement) |
| Dossier de l'application (`root_directory`) | `app` |
| Version de Node.js | 22 (22.13 ou plus récent) ou 24 |
| Type d'application | `other` |
| Fichier de démarrage (`entry_file`) | `server/index.mjs` |
| Script de construction | aucun (tout est déjà prêt dans le dépôt) |
| Gestionnaire de paquets | npm |

## Variables d'environnement minimales

| Variable | Valeur |
|---|---|
| `RUNAX_DONNEES` | dossier **hors** du dossier déployé, par exemple `/home/<utilisateur>/runax-donnees` (base, photos, sauvegardes). Obligatoire : un déploiement remplace le dossier de l'application |
| `RUNAX_ORIGINE` | l'adresse publique, par exemple l'adresse temporaire Hostinger, puis `https://app.runax.ca` |
| `RUNAX_COOKIE_SECURE` | `1` |
| `HOST` | `0.0.0.0` (ou `127.0.0.1` si l'hébergeur le demande) ; `PORT` est fourni par Hostinger |
| `RUNAX_PROXY_CONFIANCE` | `1` : l'adresse des visiteurs vient du proxy Hostinger (limites anti-abus par adresse : 10 comptes par heure, 30 connexions par 15 min) |
| `RUNAX_ADMINS`, `RUNAX_COACHS`, `RUNAX_COACH_COURRIEL` | courriels de l'équipe et d'Alex |
| `RUNAX_CONTACT` | adresse de contact affichée dans Aide |
| `RUNAX_COURRIEL_MODE`, `RESEND_API_KEY`, `RUNAX_COURRIEL_EXPEDITEUR` | envoi réel des courriels (sinon rien n'est envoyé) |

Toutes les autres variables (boutique, paiement, IA, Strava, Google, notifications, chronométreur) sont
facultatives et décrites dans `DEPLOIEMENT.md`. Les secrets se saisissent dans hPanel ou par le connecteur,
jamais dans le code ni dans une conversation.

## Vérifications après le déploiement

1. `https://<adresse>/api/sante` répond `{"ok":true,…}`.
2. Créer le premier compte avec un courriel de `RUNAX_ADMINS` : il devient administrateur.
3. Sur iPhone : ouvrir l'adresse dans Safari, **Partager › Sur l'écran d'accueil**, puis suivre
   `ESSAIS-TELEPHONE.md` (essai terrain).
4. Une sauvegarde de la base apparaît chaque jour dans `RUNAX_DONNEES/sauvegardes` (14 jours gardés).
   Les photos sont dans `RUNAX_DONNEES/photos` : inclure ce dossier dans les sauvegardes de l'hébergeur.

## Domaine

Commencer avec l'adresse temporaire gratuite fournie par Hostinger. Pour `app.runax.ca`, il faudra ajouter
un enregistrement DNS chez le gestionnaire du domaine `runax.ca` : **décision et action de RUNAX**, rien
n'est modifié sans accord.

## Limites connues de l'hébergement mutualisé

- Le processus Node.js peut être arrêté quand le site est inactif, puis relancé à la visite suivante :
  le rappel de séance du matin peut alors partir avec du retard. Un VPS garde le serveur toujours actif.
- Un seul processus : convient au démarrage du Club ; à revoir au-delà de quelques milliers de membres actifs.
