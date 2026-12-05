// Usage : node --disable-warning=ExperimentalWarning scripts/sauvegarde.mjs <dossier de destination vide> [dossier de données]
// Restauration : arrêter le serveur, copier runax.sqlite et photos/ dans le dossier de données, redémarrer,
// puis `node scripts/sauvegarde.mjs --verifier <dossier>`. Un exercice de restauration doit être daté (docs/DEPLOIEMENT.md).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sauvegarder, verifierSauvegarde } from '../server/sauvegarde.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [a, b, c] = process.argv.slice(2);
if (a === '--verifier' && b) { console.log(JSON.stringify(verifierSauvegarde(path.resolve(b)))); }
else if (a) { console.log(JSON.stringify(sauvegarder(path.resolve(c || process.env.RUNAX_DONNEES || path.join(RACINE, 'donnees')), path.resolve(a)))); }
else { console.error('Usage : sauvegarde.mjs <destination vide> [données]  |  sauvegarde.mjs --verifier <dossier>'); process.exit(2); }
