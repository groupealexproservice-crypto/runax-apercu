// Crée une paire de clés VAPID pour les notifications push. À copier dans les variables
// d'environnement du serveur (jamais dans le code, jamais dans un message).
import { createECDH } from 'node:crypto';
const e = createECDH('prime256v1');
e.generateKeys();
console.log(`RUNAX_VAPID_PUBLIQUE=${e.getPublicKey().toString('base64url')}`);
const k = e.getPrivateKey();
console.log(`RUNAX_VAPID_PRIVEE=${Buffer.concat([Buffer.alloc(32 - k.length), k]).toString('base64url')}`);
console.log('RUNAX_VAPID_CONTACT=mailto:adresse-de-l-equipe@exemple.ca');
