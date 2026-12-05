// Intégration continue : le scanner de secrets reconnaît les formes usuelles (valeurs fictives construites à l'exécution,
// jamais écrites dans le dépôt), n'affiche jamais la valeur, et le dépôt lui-même est propre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scannerTexte, scannerDossier } from '../scripts/scan-secrets.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const a = (n, c = 'a') => c.repeat(n);

test('scanner : formes usuelles détectées (valeurs fictives assemblées à l’exécution)', () => {
  const fictifs = {
    'clé Anthropic': ['sk', 'ant', a(30)].join('-'), 'clé AWS': 'AKIA' + a(16, 'A'), 'jeton GitHub': 'ghp_' + a(36, 'b'),
    'jeton Shopify': 'shpat_' + a(32, '1'), 'clé Stripe': 'sk_live_' + a(24, 'c'), 'jeton Slack': 'xoxb-' + a(20, '2'),
    'clé Google': 'AIza' + a(35, 'd'), 'clé privée': '-----BEGIN ' + 'PRIVATE KEY-----',
  };
  for (const [nature, valeur] of Object.entries(fictifs)) {
    const r = scannerTexte('x.txt', `ligne 1\nconst k = "${valeur}";\n`);
    assert.equal(r.length >= 1, true, nature);
    assert.equal(r[0].ligne, 2);
    assert.equal(JSON.stringify(r).includes(valeur), false, 'la valeur ne sort jamais dans le résultat');
  }
  assert.equal(scannerTexte('.env', 'RESEND_API_KEY=' + a(40, 'e')).length, 1, 'affectation suspecte');
});

test('scanner : textes inoffensifs et placeholders ne déclenchent rien', () => {
  for (const t of ['ANTHROPIC_API_KEY=', 'RUNAX_CLE_CHIFFREMENT=(32 octets en base64)', 'secret: "cle-fictive-de-test"', 'const clef = process.env.RUNAX_COURRIEL_CLE;', 'STRAVA_CLIENT_SECRET=exemple-a-remplacer-par-votre-valeur', 'Un sk-court ne compte pas']) {
    assert.deepEqual(scannerTexte('x', t), [], t);
  }
});

test('le dépôt (fichiers suivis) ne contient aucun secret reconnaissable', () => {
  const trouves = scannerDossier(RACINE);
  assert.deepEqual(trouves, [], JSON.stringify(trouves));
});

test('workflow de tests : lecture seule, sans secret, sans publication ; npm audit et scan de secrets présents', () => {
  const y = readFileSync(path.join(RACINE, '..', '.github', 'workflows', 'tests-app.yml'), 'utf8');
  assert.match(y, /permissions:\s*\n\s+contents: read/);
  assert.equal(/\$\{\{\s*secrets\./.test(y), false, 'aucun secret référencé');
  assert.equal(/git push|contents: write|x-access-token/.test(y), false, 'aucune publication');
  assert.match(y, /npm test/); assert.match(y, /npm audit/); assert.match(y, /scan-secrets/);
});
