/**
 * Aucun secret réel dans le dépôt : clés live, jetons, clés privées, URL de base avec un vrai mot de passe.
 * Les exemples fictifs des tests (example.test, « fictif », 127.0.0.1) restent permis.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RACINE = process.cwd();
const DOSSIERS = ['app', 'components', 'lib', 'scripts', 'tests', 'docs', 'messages'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.mjs', '.js', '.json', '.md', '.yml']);
const MOTIFS_STRICTS = [
  /sk_live_[A-Za-z0-9]+/,
  /rk_live_[A-Za-z0-9]+/,
  /BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/,
  /AKIA[0-9A-Z]{16}/,
  /RUNAX_CLE_SECOND_FACTEUR\s*=\s*['"]?[A-Za-z0-9+/]{20,}/,
];
const URL_BASE = /postgres(?:ql)?:\/\/([^:\s]+):([^@\s]+)@([^/\s?]+)/g;
const HOTES_FICTIFS = /^(localhost|127\.0\.0\.1|\[::1\]|h|hote|hote:port|db\.example\.test)$/i;
const SECRETS_FICTIFS = /fictif|example|MOT_DE_PASSE|motdepasse|utilisateur|secret-fictif|p%3A|\$\{/i;

function fichiers(dossier: string): string[] {
  const trouves: string[] = [];
  for (const nom of readdirSync(dossier)) {
    if (nom === 'node_modules' || nom === '.git' || nom === '.next') continue;
    const chemin = path.join(dossier, nom);
    const info = statSync(chemin);
    if (info.isDirectory()) trouves.push(...fichiers(chemin));
    else if (EXTENSIONS.has(path.extname(nom))) trouves.push(chemin);
  }
  return trouves;
}

describe('secrets dans le dépôt', () => {
  it('aucun fichier suivi n’embarque une clé live, une clé privée ou une URL de base réelle', () => {
    const suspects: string[] = [];
    const aLire = [...DOSSIERS.flatMap((d) => fichiers(path.join(RACINE, d))), path.join(RACINE, '.env.example')];
    for (const fichier of aLire) {
      if (fichier.endsWith(`${path.sep}secrets.test.ts`)) continue;
      const source = readFileSync(fichier, 'utf8');
      for (const motif of MOTIFS_STRICTS) {
        if (motif.test(source)) suspects.push(`${path.relative(RACINE, fichier)} :: ${motif}`);
      }
      for (const trouve of source.matchAll(URL_BASE)) {
        const motDePasse = trouve[2] ?? '';
        const hote = trouve[3] ?? '';
        if (SECRETS_FICTIFS.test(motDePasse) || HOTES_FICTIFS.test(hote) || motDePasse.includes('${')) continue;
        suspects.push(`${path.relative(RACINE, fichier)} :: url-base`);
      }
    }
    expect(suspects).toEqual([]);
  });
});
