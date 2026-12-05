// Rotation de la clé de chiffrement des jetons de connexion.
// 1) Sauvegarder (scripts/sauvegarde.mjs). 2) Définir RUNAX_CLE_CHIFFREMENT (nouvelle) et RUNAX_CLE_CHIFFREMENT_ANCIENNE.
// 3) node --disable-warning=ExperimentalWarning scripts/rotation-cle.mjs            → à blanc (comptes seulement)
//    node --disable-warning=ExperimentalWarning scripts/rotation-cle.mjs --appliquer → rechiffre en une transaction
// 4) Quand le bilan indique 0 à rechiffrer et 0 illisible, retirer RUNAX_CLE_CHIFFREMENT_ANCIENNE et redémarrer.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireCle } from '../server/chiffrement.mjs';
import { ouvrirBase } from '../server/db.mjs';
import { rechiffrerJetons } from '../server/rotation.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dossier = path.resolve(process.env.RUNAX_DONNEES || path.join(RACINE, 'donnees'));
const cles = [lireCle(process.env.RUNAX_CLE_CHIFFREMENT || ''), lireCle(process.env.RUNAX_CLE_CHIFFREMENT_ANCIENNE || '')].filter(Boolean);
if (!cles.length) { console.error('RUNAX_CLE_CHIFFREMENT absente.'); process.exit(2); }
const base = ouvrirBase(dossier);
const bilan = rechiffrerJetons(base, cles, { appliquer: process.argv.includes('--appliquer') });
console.log(JSON.stringify(bilan));
process.exit(bilan.illisibles ? 1 : 0);
