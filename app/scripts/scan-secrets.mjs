// Recherche de secrets dans les fichiers suivis par git (ou, hors git, dans le dossier) : clés d'API, jetons, clés
// privées, affectations suspectes. Code de sortie 1 si un motif est trouvé ; n'affiche JAMAIS la valeur trouvée
// (fichier, ligne, nature seulement). Aucun service externe. Limite : un secret sans forme reconnaissable passe.
// Usage : node scripts/scan-secrets.mjs [dossier]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

export const MOTIFS = [
  ['clé Anthropic', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['clé de type sk-', /\bsk-[A-Za-z0-9]{32,}\b/],
  ['clé AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['jeton GitHub', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['jeton GitHub (fin)', /\bgithub_pat_[A-Za-z0-9_]{50,}\b/],
  ['jeton Shopify', /\bshp(?:at|ss|ca|pa)_[a-f0-9]{32}\b/],
  ['clé Stripe', /\b[sr]k_live_[A-Za-z0-9]{20,}\b/],
  ['jeton Slack', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['clé Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['clé Resend', /\bre_[A-Za-z0-9]{24,}\b/],
  ['clé privée', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['affectation suspecte', /\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*\s*=\s*['"]?(?![A-Za-z_-]*(?:exemple|example|test|fictif|changeme|xxx|votre)\b)[A-Za-z0-9+/=_-]{24,}['"]?\s*$/m],
];
const IGNORES = [/(^|\/)node_modules\//, /(^|\/)donnees\//, /(^|\/)web\/vendor\//, /(^|\/)_paquet[^/]*\//, /\.(png|jpe?g|gif|webp|ico|woff2?|pdf|zip|gz)$/i];

export function scannerTexte(nom, texte) {
  const trouves = [];
  texte.split('\n').forEach((ligne, i) => {
    for (const [nature, re] of MOTIFS) if (re.test(ligne)) trouves.push({ fichier: nom, ligne: i + 1, nature });
  });
  return trouves;
}

function fichiers(racine) {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: racine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
  } catch {
    const sortie = [];
    const marcher = (d) => { for (const e of readdirSync(path.join(racine, d))) { const p = path.join(d, e); if (statSync(path.join(racine, p)).isDirectory()) { if (!/^(node_modules|\.git)$/.test(e)) marcher(p); } else sortie.push(p); } };
    marcher('.'); return sortie;
  }
}

export function scannerDossier(racine) {
  const trouves = [];
  for (const f of fichiers(racine)) {
    const rel = f.split(path.sep).join('/');
    if (IGNORES.some((re) => re.test(rel))) continue;
    const p = path.join(racine, f);
    let st; try { st = statSync(p); } catch { continue; }
    if (!st.isFile() || st.size > 2e6) continue;
    const buf = readFileSync(p);
    if (buf.includes(0)) continue; // binaire
    trouves.push(...scannerTexte(rel, buf.toString('utf8')));
  }
  return trouves;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const trouves = scannerDossier(path.resolve(process.argv[2] || '.'));
  for (const t of trouves) console.error(`SECRET POSSIBLE : ${t.fichier}:${t.ligne} (${t.nature})`);
  console.log(JSON.stringify({ secretsPossibles: trouves.length }));
  process.exit(trouves.length ? 1 : 0);
}
