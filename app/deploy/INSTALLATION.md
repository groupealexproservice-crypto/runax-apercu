# Installation de RUNAX sur un VPS Ubuntu

**Choix retenu** : un serveur virtuel (VPS) Ubuntu LTS, Node.js 22, service systemd, Caddy pour le HTTPS,
sauvegardes SQLite. Fournisseur recommandé : Hostinger VPS (compte déjà utilisé). La configuration reste
la même chez un autre fournisseur de VPS.

**État** : préparée et vérifiée en local (démarrage du serveur avec le modèle de production, réponse
HTTP 200 sur `/api/config`). **Non testée sur un serveur réel** : à valider à la première installation.

Les valeurs entre crochets sont à remplacer. Aucune clé ne doit être saisie dans le dépôt.

## 1. Serveur et domaine
1. Créer un VPS Ubuntu LTS (vérifier la version supportée au moment de l'achat).
2. Créer un enregistrement DNS `A` (et `AAAA` si IPv6) pour le domaine choisi, pointant vers le serveur.
3. Se connecter en SSH avec une clé (pas de mot de passe). Désactiver la connexion par mot de passe.

## 2. Paquets et utilisateur
```bash
apt update && apt upgrade -y
apt install -y sqlite3 curl ca-certificates
# Node.js 22.13 ou plus récent (source officielle NodeSource ou gestionnaire de versions)
node -v
# Utilisateur dédié, sans connexion interactive
useradd --system --home /var/lib/runax --shell /usr/sbin/nologin runax
install -d -o runax -g runax -m 750 /var/lib/runax /opt/runax
install -d -o root -g root -m 755 /etc/runax
```

## 3. Code de l'application
```bash
cd /opt/runax
git clone --branch [branche-ou-etiquette] https://github.com/groupealexproservice-crypto/runax-apercu.git src
cp -r src/app ./app && chown -R runax:runax /opt/runax/app
cd /opt/runax/app && sudo -u runax npm ci --omit=dev
```

## 4. Réglages
```bash
cp /opt/runax/app/deploy/runax.env.modele /etc/runax/runax.env
chmod 600 /etc/runax/runax.env && chown root:root /etc/runax/runax.env
nano /etc/runax/runax.env   # remplir les valeurs entre crochets
```
Le serveur refuse de démarrer si le mode `resend` est demandé sans clé ni expéditeur : c'est voulu.

## 5. Service systemd
```bash
cp /opt/runax/app/deploy/runax.service /etc/systemd/system/runax.service
systemctl daemon-reload
systemctl enable --now runax
systemctl status runax --no-pager
curl -s http://127.0.0.1:8080/api/config | head -c 200
```

## 6. HTTPS avec Caddy
1. Installer Caddy selon la documentation officielle (paquet Debian/Ubuntu).
2. Copier `deploy/Caddyfile` dans `/etc/caddy/Caddyfile`, remplacer `app.exemple.ca` par le domaine.
3. `systemctl reload caddy`, puis vérifier `https://[domaine]/api/config`.
4. Le GPS d'un téléphone n'est accordé qu'en HTTPS : ce point est bloquant.

## 7. Sauvegardes
```bash
cp /opt/runax/app/deploy/sauvegarde.sh /usr/local/bin/runax-sauvegarde
chmod 750 /usr/local/bin/runax-sauvegarde
/usr/local/bin/runax-sauvegarde              # premier test
(crontab -l 2>/dev/null; echo '0 3 * * * /usr/local/bin/runax-sauvegarde') | crontab -
```
Une sauvegarde qui n'a jamais été restaurée ne compte pas : tester la restauration sur une copie
(`sqlite3 copie.sqlite 'PRAGMA integrity_check;'`) avant l'ouverture au public.

## 8. Contrôles avant ouverture
- [ ] `https://[domaine]/api/config` répond, avec un certificat valide.
- [ ] `RUNAX_COURRIEL_MODE=resend` et aucun message de mode console dans `journalctl -u runax`.
- [ ] `RUNAX_COOKIE_SECURE=1`.
- [ ] Un courriel de confirmation arrive réellement (domaine vérifié chez Resend).
- [ ] Webhook Shopify : `https://[domaine]/api/webhooks/shopify`, avec le secret dans `RUNAX_SHOPIFY_WEBHOOK_SECRET`.
- [ ] Strava et Google : adresses de retour `https://[domaine]/api/connexions/strava/retour` et `.../google/retour`.
- [ ] Restauration de sauvegarde testée.
- [ ] Essai GPS sur téléphones réels (iPhone et Android).

## 9. Mises à jour
```bash
cd /opt/runax/src && git pull
rsync -a --delete /opt/runax/src/app/ /opt/runax/app/ --exclude donnees --exclude node_modules
cd /opt/runax/app && sudo -u runax npm ci --omit=dev
systemctl restart runax
```
Sauvegarder avant chaque mise à jour.
