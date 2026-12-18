// Cohérence de marque et règles du fondateur (3 décembre 2026) :
// - Alex est l'assistant IA de BENEX ATHLETIC : jamais présenté comme un coach humain ni comme le fondateur ;
// - tarifs alignés sur runax.ca (Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA / mois, taxes en sus) ;
// - Club gratuit ; contact@runax.ca ; aucune mention « olympique » ni « Rio » dans les textes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireConfig, nomCoach, COACH_NOM_DEFAUT } from '../server/config.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fichiers(dossier, ext = /\.(mjs|js|html|json|md|css)$/) {
  const out = [];
  for (const n of readdirSync(dossier)) {
    if (['node_modules', 'vendor', 'captures', 'tests'].includes(n)) continue;
    const p = path.join(dossier, n);
    if (statSync(p).isDirectory()) out.push(...fichiers(p, ext));
    else if (ext.test(n)) out.push(p);
  }
  return out;
}
const SOURCES = [...['server', 'shared', 'web', 'config', 'docs', 'mobile'].flatMap((d) => fichiers(path.join(RACINE, d))), path.join(RACINE, '.env.exemple')];

test('tarifs : trois formules du site, taxes en sus, formations du site', () => {
  const f = JSON.parse(readFileSync(path.join(RACINE, 'config', 'offres.json'), 'utf8'));
  assert.equal(f.mentionTaxes, 'taxes applicables en sus');
  const coaching = f.offres.filter((o) => o.type === 'coaching');
  assert.deepEqual(coaching.map((o) => [o.formule, o.libelle, o.prix, o.devise, o.periode]), [
    ['personnalise', 'Coaching humain personnalisé', 35, 'CAD', 'mois'], ['plan', 'Plan', 49, 'CAD', 'mois'], ['suivi', 'Suivi avancé', 109, 'CAD', 'mois'], ['complet', 'Complet', 199, 'CAD', 'mois']]);
  assert.deepEqual(f.offres.find((o) => o.type === 'formation').prixListe, [79, 99, 119, 129]);
  // Aucun contenu inventé : les contenus restent à confirmer par BENEX ATHLETIC.
  for (const o of f.offres) assert.equal(o.contenu, null);
  // Le Club n'est jamais vendu.
  assert.ok(!f.offres.some((o) => /club/i.test(`${o.id} ${o.libelle}`)));
});

test('contact par défaut : contact@runax.ca', () => {
  assert.equal(lireConfig({}).contact, 'contact@runax.ca');
  for (const p of SOURCES) assert.ok(!readFileSync(p, 'utf8').includes('info@runax.ca'), `info@runax.ca dans ${path.relative(RACINE, p)}`);
});

test('Alex est une IA : jamais nom du coach humain', () => {
  assert.equal(nomCoach(undefined), COACH_NOM_DEFAUT);
  assert.equal(nomCoach('Alex'), COACH_NOM_DEFAUT);
  assert.equal(nomCoach('Coach Alex'), COACH_NOM_DEFAUT);
  assert.equal(nomCoach('Camille'), 'Camille');
  assert.equal(lireConfig({ RUNAX_COACH_NOM: 'Alex' }).coachNom, COACH_NOM_DEFAUT);
});

test('textes : aucune présentation d’Alex comme humain, aucun « olympique » ni « Rio »', () => {
  const interdits = [
    [/olympi/i, 'olympique'],
    [/\bRio\b/, 'Rio'],
    [/Alex[^.\n]{0,40}coach humain/i, 'Alex présenté comme coach humain'],
    [/Coaching avec Alex/i, 'Coaching avec Alex'],
    [/Validé par Alex/i, 'Validé par Alex'],
    [/Alex · coach/i, 'Alex · coach'],
    [/RUNAX_COACH_NOM[^\n]*`Alex`/, 'RUNAX_COACH_NOM = Alex'],
  ];
  const trouves = [];
  for (const p of SOURCES) {
    const t = readFileSync(p, 'utf8').split('\n');
    t.forEach((ligne, i) => {
      // Les lignes qui énoncent la règle elle-même (« jamais … Alex … coach humain ») sont permises.
      if (/jamais|n['’]est pas|ne suis pas|refusé/i.test(ligne)) return;
      for (const [re, nom] of interdits) if (re.test(ligne)) trouves.push(`${path.relative(RACINE, p)}:${i + 1} (${nom})`);
    });
  }
  assert.deepEqual(trouves, []);
});

test('assistant IA : se présente comme Alex, une IA, et non comme un humain', () => {
  const src = readFileSync(path.join(RACINE, 'server', 'routes-assistant.mjs'), 'utf8');
  assert.match(src, /Tu es Alex, l'assistant IA/);
  assert.match(src, /ne te présente jamais comme un humain, ni comme un coach humain/);
  assert.match(src, /Je suis Alex, l’assistant IA gratuit de BENEX ATHLETIC : je ne suis pas un coach humain/);
});
