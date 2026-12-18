// Démarrage : node --disable-warning=ExperimentalWarning server/index.mjs
import { creerApp } from './app.mjs';

const { serveur, conf } = creerApp();
serveur.listen(conf.port, conf.hote, () => {
  console.log(`BENEX ATHLETIC écoute sur http://${conf.hote}:${conf.port} (données : ${conf.dossierDonnees})`);
  console.log(`Fond de carte : ${conf.carte.tuiles}`);
  if (conf.courriel.mode === 'console') console.log('Courriels : mode console — rien n’est envoyé, les liens s’affichent ici. À ne pas utiliser en ligne.');
  if (process.env.RUNAX_SANS_GARDE_DEMARRAGE === '1') console.log('ATTENTION : RUNAX_SANS_GARDE_DEMARRAGE=1 désactive la garde de démarrage (tests seulement).');
  if (!conf.cookieSecurise) console.log('Cookie de session sans attribut Secure : réglez RUNAX_COOKIE_SECURE=1 derrière HTTPS.');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => serveur.close(() => process.exit(0)));
