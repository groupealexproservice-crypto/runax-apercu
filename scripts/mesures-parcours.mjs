/**
 * Mesure des parcours navigateur : où partent les minutes. Deux usages, sans rien changer aux parcours.
 *
 * 1. Rapporteur Playwright, ajouté à la liste habituelle :
 *      npx playwright test --reporter=list,./scripts/mesures-parcours.mjs
 *    Il écrit un relevé JSON (RUNAX_MESURES_PARCOURS, sinon .mesures/parcours.json) et affiche, à la fin, la durée par
 *    fichier et par sorte de geste (analyse d'accessibilité, chargement de page, inscription, attente…).
 *
 * 2. Lecteur, pour comparer des relevés ou des journaux d'intégration continue (sortie « list » de Playwright) :
 *      node scripts/mesures-parcours.mjs avant.json apres.json
 *      node scripts/mesures-parcours.mjs journal-du-job.log
 *
 * Le temps d'un geste est compté sans celui des gestes qu'il contient : les colonnes s'additionnent sans doublon.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Sortes de gestes, dans l'ordre où elles sont essayées. Un geste qui n'entre dans aucune est compté sous « autre ». */
const SORTES = [
  ['accessibilité', (e) => e.lieu.includes('controles.ts') && !/refuserTemoins/.test(e.titre)],
  ['inscription', (e) => e.lieu.includes('membres.ts')],
  ['chargement', (e) => /^(Navigate|Reload|page\.goto|page\.reload|Go back)/i.test(e.titre)],
  ['attente d’un état', (e) => e.categorie === 'expect'],
  ['requête directe', (e) => /apiRequestContext|^(GET|POST|HEAD|Fetch) /i.test(e.titre)],
  ['ouverture et fermeture', (e) => /context|browser|Close|Create page/i.test(e.titre) || e.categorie === 'fixture'],
  ['saisie et clic', (e) => /^(Click|Fill|Check|Uncheck|Select|Press|Type|Set input)/i.test(e.titre)],
];

function sorteDe(geste) {
  return SORTES.find(([, reconnait]) => reconnait(geste))?.[0] ?? 'autre';
}

/** Rapporteur Playwright. */
export default class MesuresParcours {
  constructor(options = {}) {
    this.sortie = options.sortie ?? process.env.RUNAX_MESURES_PARCOURS ?? path.join('.mesures', 'parcours.json');
    this.essais = [];
  }

  printsToStdio() {
    return false;
  }

  onBegin(configuration, suite) {
    this.debut = Date.now();
    this.processus = configuration.workers;
    this.prevus = suite.allTests().length;
    this.racine = configuration.rootDir;
  }

  onTestEnd(essai, resultat) {
    const gestes = [];
    const parcourir = (etapes) => {
      for (const etape of etapes) {
        const enfants = etape.steps.reduce((total, enfant) => total + Math.max(0, enfant.duration), 0);
        gestes.push({
          titre: etape.title,
          categorie: etape.category,
          lieu: etape.location ? `${path.basename(etape.location.file)}:${etape.location.line}` : '',
          ms: Math.max(0, etape.duration - enfants),
        });
        parcourir(etape.steps);
      }
    };
    parcourir(resultat.steps);
    this.essais.push({
      fichier: path.relative(this.racine, essai.location.file),
      ligne: essai.location.line,
      titre: essai.titlePath().slice(3).join(' › '),
      gabarit: essai.parent.project()?.name ?? '',
      etat: resultat.status,
      reprise: resultat.retry,
      ms: resultat.duration,
      gestes: regrouper(gestes),
    });
  }

  onEnd(resultat) {
    const releve = {
      etat: resultat.status,
      stockage: process.env.RUNAX_STOCKAGE?.trim() === 'postgres' ? 'postgres' : 'json',
      processus: this.processus,
      prevus: this.prevus,
      ecouleMs: Date.now() - this.debut,
      essais: this.essais,
    };
    mkdirSync(path.dirname(path.resolve(this.sortie)), { recursive: true });
    writeFileSync(this.sortie, `${JSON.stringify(releve, null, 1)}\n`);
    process.stdout.write(`\n${resumer(releve)}\nRelevé écrit : ${this.sortie}\n`);
  }
}

/** Gestes d'un essai réunis par sorte et par lieu : le relevé reste lisible et léger. */
function regrouper(gestes) {
  const groupes = new Map();
  for (const geste of gestes) {
    const cle = `${sorteDe(geste)}|${geste.lieu}`;
    const groupe = groupes.get(cle) ?? { sorte: sorteDe(geste), lieu: geste.lieu, fois: 0, ms: 0 };
    groupe.fois += 1;
    groupe.ms += geste.ms;
    groupes.set(cle, groupe);
  }
  return [...groupes.values()].sort((a, b) => b.ms - a.ms);
}

const secondes = (ms) => (ms / 1000).toFixed(1).padStart(8);

function additionner(entrees, cle, valeur = (entree) => entree.ms) {
  const totaux = new Map();
  for (const entree of entrees) totaux.set(cle(entree), (totaux.get(cle(entree)) ?? 0) + valeur(entree));
  return totaux;
}

function parDuree(totaux) {
  return [...totaux].sort((a, b) => b[1] - a[1]);
}

/** Résumé lisible d'un relevé : total, par sorte de geste, puis par fichier. */
export function resumer(releve) {
  const total = releve.essais.reduce((somme, essai) => somme + essai.ms, 0);
  const etats = additionner(
    releve.essais,
    (essai) => essai.etat,
    () => 1,
  );
  const lignes = [
    `Parcours sur ${releve.stockage}, ${releve.processus ?? '?'} processus : ${releve.essais.length} essais` +
      ` (${[...etats].map(([etat, nombre]) => `${etat} ${nombre}`).join(', ')}).`,
    `Temps cumulé des essais : ${secondes(total).trim()} s. Temps écoulé : ${secondes(releve.ecouleMs ?? 0).trim()} s.`,
  ];
  const gestes = releve.essais.flatMap((essai) => essai.gestes ?? []);
  if (gestes.length > 0) {
    lignes.push('', 'Par sorte de geste (s) :');
    const fois = additionner(
      gestes,
      (geste) => geste.sorte,
      (geste) => geste.fois,
    );
    for (const [sorte, ms] of parDuree(additionner(gestes, (geste) => geste.sorte))) {
      lignes.push(`${secondes(ms)}  ${String(fois.get(sorte)).padStart(6)} fois  ${sorte}`);
    }
  }
  lignes.push('', 'Par fichier (s) :');
  const nombre = additionner(
    releve.essais,
    (essai) => essai.fichier,
    () => 1,
  );
  for (const [fichier, ms] of parDuree(additionner(releve.essais, (essai) => essai.fichier))) {
    lignes.push(`${secondes(ms)}  ${String(nombre.get(fichier)).padStart(6)} essais  ${fichier}`);
  }
  return lignes.join('\n');
}

const LIGNE_DE_LISTE =
  /(✓|✘|-|ok|x)\s+\d+\s+\[([\w-]+)\] › (?:tests\/e2e\/)?([\w./-]+):(\d+):\d+ › (.*?)(?: \((?:retry #(\d+)\) \()?([\d.]+)(ms|s|m)\))?\s*$/u;
const ETATS_DE_LISTE = { '✓': 'passed', ok: 'passed', '✘': 'failed', x: 'failed', '-': 'skipped' };
const EN_MS = { ms: 1, s: 1000, m: 60_000 };

/** Relevé tiré d'un journal de la sortie « list » de Playwright, avec ou sans l'heure ajoutée par GitHub. */
export function lireJournal(texte) {
  const essais = [];
  for (const ligne of texte.split('\n')) {
    const trouve = LIGNE_DE_LISTE.exec(ligne);
    if (!trouve) continue;
    const [, signe, gabarit, fichier, numero, titre, reprise, duree, unite] = trouve;
    essais.push({
      fichier,
      ligne: Number(numero),
      titre,
      gabarit,
      etat: ETATS_DE_LISTE[signe],
      reprise: Number(reprise ?? 0),
      ms: duree === undefined ? 0 : Math.round(Number(duree) * EN_MS[unite]),
    });
  }
  const processus = /Running \d+ tests using (\d+) workers?/.exec(texte)?.[1];
  const ecoule = /passed \(([\d.]+)(ms|s|m)\)/.exec(texte);
  return {
    stockage: 'journal',
    processus: processus === undefined ? undefined : Number(processus),
    ecouleMs: ecoule === null ? undefined : Number(ecoule[1]) * EN_MS[ecoule[2]],
    essais,
  };
}

/** Deux relevés côte à côte, par fichier : temps cumulé, puis écart. */
export function comparer(avant, apres) {
  const cle = (essai) => essai.fichier;
  const [a, b] = [additionner(avant.essais, cle), additionner(apres.essais, cle)];
  const fichiers = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => (a.get(y) ?? 0) - (a.get(x) ?? 0));
  const total = (totaux) => [...totaux.values()].reduce((somme, ms) => somme + ms, 0);
  const ligne = (nom, x, y) => {
    const ecart = x === 0 ? '      ' : `${Math.round((100 * (y - x)) / x)} %`.padStart(6);
    return `${secondes(x)}  ${secondes(y)}  ${ecart}  ${nom}`;
  };
  return [
    '   avant     après   écart  fichier (temps cumulé, s)',
    ...fichiers.map((fichier) => ligne(fichier, a.get(fichier) ?? 0, b.get(fichier) ?? 0)),
    ligne('TOTAL', total(a), total(b)),
  ].join('\n');
}

function lireReleve(fichier) {
  const texte = readFileSync(fichier, 'utf8');
  return fichier.endsWith('.json') ? JSON.parse(texte) : lireJournal(texte);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fichiers = process.argv.slice(2);
  if (fichiers.length === 0 || fichiers.length > 2) {
    console.error('Usage : node scripts/mesures-parcours.mjs <relevé.json | journal.log> [second relevé]');
    process.exit(1);
  }
  const releves = fichiers.map(lireReleve);
  console.log(releves.length === 1 ? resumer(releves[0]) : comparer(releves[0], releves[1]));
}
