/**
 * Façade HTTPS d'essai, sur ce poste seulement : joue le rôle de l'hébergeur devant la plateforme, pour répéter une mise
 * en ligne et éprouver scripts/verifier-mise-en-ligne.mjs sans domaine, sans hébergeur et sans réseau.
 *
 * Les certificats sont tirés au hasard à chaque appel et ne quittent pas la mémoire : aucune clé n'est écrite dans le
 * dépôt, et aucun navigateur ne les accepterait. Node ne sait pas en créer : la structure X.509 est écrite ici, en DER.
 */
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { once } from 'node:events';
import http from 'node:http';
import https from 'node:https';

/** Un élément DER : étiquette, longueur, contenu. */
function der(etiquette, ...contenus) {
  const corps = Buffer.concat(contenus);
  const n = corps.length;
  const longueur = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return Buffer.concat([Buffer.from([etiquette, ...longueur]), corps]);
}
const suite = (...contenus) => der(0x30, ...contenus);
const identifiant = (hexa) => der(0x06, Buffer.from(hexa, 'hex'));
const ECDSA_SHA256 = suite(identifiant('2a8648ce3d040302'));
const NOM_COMMUN = identifiant('550403');
const AUTRES_NOMS = identifiant('551d11');

/** Date au format UTCTime (AAMMJJHHMMSSZ). */
const date = (instant) =>
  der(0x17, Buffer.from(`${instant.toISOString().replace(/[-:T]/g, '').slice(2, 14)}Z`, 'ascii'));

/** Certificat signé par lui-même pour ces noms. `cle` et `certificat` sont en PEM. */
export function certificatDEssai(
  noms,
  { debut = new Date(Date.now() - 3_600_000), fin = new Date(Date.now() + 90 * 86_400_000) } = {},
) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const nom = suite(der(0x31, suite(NOM_COMMUN, der(0x0c, Buffer.from('Certificat d’essai')))));
  const contenu = suite(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.concat([Buffer.from([1]), randomBytes(8)])),
    ECDSA_SHA256,
    nom,
    suite(date(debut), date(fin)),
    nom,
    publicKey.export({ type: 'spki', format: 'der' }),
    der(0xa3, suite(suite(AUTRES_NOMS, der(0x04, suite(...noms.map((n) => der(0x82, Buffer.from(n, 'ascii')))))))),
  );
  const signature = der(0x03, Buffer.from([0]), sign('sha256', contenu, privateKey));
  const base64 = suite(contenu, ECDSA_SHA256, signature)
    .toString('base64')
    .replace(/.{64}(?=.)/g, '$&\n');
  return {
    cle: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    certificat: `-----BEGIN CERTIFICATE-----\n${base64}\n-----END CERTIFICATE-----\n`,
  };
}

/**
 * Ouvre les deux ports de l'hébergeur, HTTPS et HTTP, sur 127.0.0.1. `repondre` reçoit chaque requête ; `recues` garde
 * « méthode adresse » de chacune. `vers` se donne à verifierMiseEnLigne.
 */
export async function ouvrirFacade({ cle, certificat }, repondre) {
  const recues = [];
  const servir = (securise) => (requete, reponse) => {
    recues.push(`${requete.method} ${securise ? 'https' : 'http'}://${requete.headers.host}${requete.url}`);
    repondre(requete, reponse, securise);
  };
  const serveurs = [https.createServer({ key: cle, cert: certificat }, servir(true)), http.createServer(servir(false))];
  for (const serveur of serveurs) {
    serveur.listen(0, '127.0.0.1');
    await once(serveur, 'listening');
  }
  const [securise, enClair] = serveurs.map((serveur) => serveur.address().port);
  return {
    vers: { ip: '127.0.0.1', https: securise, http: enClair },
    recues,
    async fermer() {
      for (const serveur of serveurs) {
        serveur.closeAllConnections();
        await new Promise((fin) => serveur.close(fin));
      }
    },
  };
}

/**
 * Ce que fait un hébergeur : HTTP renvoie vers HTTPS, et HTTPS est transmis au serveur Node de ce port, avec l'hôte demandé
 * et le protocole d'origine.
 */
export function relayerVers(port) {
  return (requete, reponse, securise) => {
    const hote = requete.headers.host;
    if (!securise) {
      reponse.writeHead(308, { location: `https://${hote.replace(/:\d+$/, '')}${requete.url}` }).end();
      return;
    }
    const relais = http.request(
      {
        host: '127.0.0.1',
        port,
        method: requete.method,
        path: requete.url,
        headers: {
          ...requete.headers,
          'x-forwarded-proto': 'https',
          'x-forwarded-host': hote,
          'x-forwarded-for': '203.0.113.7',
        },
      },
      (recue) => {
        reponse.writeHead(recue.statusCode, recue.headers);
        recue.pipe(reponse);
      },
    );
    relais.on('error', () => reponse.writeHead(502).end());
    requete.pipe(relais);
  };
}
