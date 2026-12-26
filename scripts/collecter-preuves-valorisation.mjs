import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const commandes = ['lint', 'typecheck', 'format:check', 'test', 'verif', 'build'];
const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
if (git.status !== 0) throw new Error('Commit Git non identifiable');
const preuves = [];
for (const commande of commandes) {
  const debut = Date.now();
  const resultat = spawnSync('npm', ['run', commande], {
    stdio: 'inherit',
    timeout: 600_000,
    shell: process.platform === 'win32',
  });
  preuves.push({
    commande: 'npm run ' + commande,
    code: resultat.status,
    succes: resultat.status === 0 && !resultat.error,
    dureeMs: Date.now() - debut,
  });
}
const rapport = {
  commit: git.stdout.trim(),
  date: new Date().toISOString(),
  node: process.version,
  preuves,
  limite: 'Contrôles techniques locaux, sans validation juridique, scientifique ou financière.',
};
const dossier = join(process.cwd(), '.benex-evidence');
mkdirSync(dossier, { recursive: true });
writeFileSync(join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
if (preuves.some((preuve) => !preuve.succes)) process.exitCode = 1;
