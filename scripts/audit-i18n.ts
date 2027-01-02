/**
 * Audit des traductions FR/EN (GROK-49).
 * Compare les clés, signale les textes vides, les chaînes d’interface en dur et le mélange de langues.
 * Sortie : rapport texte. `--markdown` écrit docs/qualite/audit-i18n.md.
 * Code de sortie 1 seulement si une clé manque ou si un texte est vide : le dépôt actuel doit passer.
 * Les chaînes en dur et le mélange restent en avertissement, pour ne pas bloquer les autres agents.
 *
 * Usage : node --import ./scripts/chargeur-ts.mjs scripts/audit-i18n.ts [--markdown] [--strict]
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STRICT = process.argv.includes('--strict');
const MARKDOWN = process.argv.includes('--markdown');

type Dictionnaire = Record<string, unknown>;

interface Ecart {
  fichier: string;
  detail: string;
}

const MOTS_FR = /\b(vous|votre|vos|avec|dans|pour|une|les|des|est|pas|cette|accueil|connexion|compte)\b/i;
const MOTS_EN = /\b(the|your|with|from|this|that|please|sign in|account|home)\b/i;
const TEXTE_JSX = />([A-Za-zÀ-ÿ][^<>{}]{2,})</g;

function feuilles(valeur: unknown, prefixe = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof valeur === 'string') {
    out.set(prefixe, valeur);
    return out;
  }
  if (Array.isArray(valeur)) {
    valeur.forEach((element, i) => {
      for (const [cle, texte] of feuilles(element, `${prefixe}[${i}]`)) out.set(cle, texte);
    });
    return out;
  }
  if (valeur && typeof valeur === 'object') {
    for (const [cle, element] of Object.entries(valeur as Dictionnaire)) {
      const chemin = prefixe ? `${prefixe}.${cle}` : cle;
      for (const [k, texte] of feuilles(element, chemin)) out.set(k, texte);
    }
  }
  return out;
}

function comparerClefs(fichier: string, fr: unknown, en: unknown): Ecart[] {
  const ecarts: Ecart[] = [];
  const f = feuilles(fr);
  const e = feuilles(en);
  for (const cle of f.keys()) {
    if (!e.has(cle)) ecarts.push({ fichier, detail: `clé absente en anglais : ${cle}` });
    else if ((e.get(cle) ?? '').trim() === '') ecarts.push({ fichier, detail: `texte anglais vide : ${cle}` });
    if ((f.get(cle) ?? '').trim() === '') ecarts.push({ fichier, detail: `texte français vide : ${cle}` });
  }
  for (const cle of e.keys()) {
    if (!f.has(cle)) ecarts.push({ fichier, detail: `clé absente en français : ${cle}` });
  }
  return ecarts;
}

function melange(fichier: string, fr: unknown, en: unknown): Ecart[] {
  const ecarts: Ecart[] = [];
  const f = feuilles(fr);
  const e = feuilles(en);
  const sansBalises = (texte: string) => texte.replace(/<\/?[a-z]+>/gi, ' ');
  for (const [cle, texte] of e) {
    const visible = sansBalises(texte);
    if (MOTS_FR.test(visible) && texte !== f.get(cle) && visible.length > 12) {
      ecarts.push({ fichier, detail: `anglais possiblement français (${cle}) : ${visible.slice(0, 80)}` });
    }
  }
  for (const [cle, texte] of f) {
    const visible = sansBalises(texte);
    if (MOTS_EN.test(visible) && texte !== e.get(cle) && visible.length > 18) {
      ecarts.push({ fichier, detail: `français possiblement anglais (${cle}) : ${visible.slice(0, 80)}` });
    }
  }
  return ecarts;
}

function fichiers(dossier: string, suffixes: readonly string[]): string[] {
  const trouves: string[] = [];
  for (const nom of readdirSync(path.join(RACINE, dossier), { withFileTypes: true })) {
    const relatif = path.join(dossier, nom.name);
    if (nom.isDirectory()) {
      if (nom.name === 'administration') continue;
      trouves.push(...fichiers(relatif, suffixes));
      continue;
    }
    if (suffixes.some((s) => nom.name.endsWith(s))) trouves.push(relatif);
  }
  return trouves;
}

function chainesEnDur(fichier: string): Ecart[] {
  const source = readFileSync(path.join(RACINE, fichier), 'utf8');
  const ecarts: Ecart[] = [];
  for (const match of source.matchAll(TEXTE_JSX)) {
    const texte = (match[1] ?? '').replace(/\s+/g, ' ').trim();
    if (texte.length < 4) continue;
    if (/^(RUNAX|GPX|TCX|FIT|PDF|CSV|JSON|HTTP)/.test(texte)) continue;
    if (/^[A-Z0-9_./:-]+$/.test(texte)) continue;
    if (!/[A-Za-zÀ-ÿ]{3,}/.test(texte)) continue;
    ecarts.push({ fichier, detail: `chaîne en dur : « ${texte.slice(0, 90)} »` });
  }
  return ecarts;
}

function pageDe(fichier: string): string {
  if (fichier === 'app/page.tsx') return '/';
  const sans = fichier
    .replace(/^app/, '')
    .replace(/\/page\.tsx$/, '')
    .replace(/\/layout\.tsx$/, '');
  return sans === '' ? '/' : sans;
}

async function chargerTextes(): Promise<{ fichier: string; fr: unknown; en: unknown }[]> {
  const dossier = path.join(RACINE, 'lib/i18n/textes');
  const charges: { fichier: string; fr: unknown; en: unknown }[] = [];
  for (const nom of readdirSync(dossier).filter((n) => n.endsWith('.ts'))) {
    const charge = (await import(pathToFileURL(path.join(dossier, nom)).href)) as Record<string, unknown>;
    for (const valeur of Object.values(charge)) {
      if (valeur && typeof valeur === 'object' && 'fr' in valeur && 'en' in valeur) {
        const bilingue = valeur as { fr: unknown; en: unknown };
        charges.push({ fichier: `lib/i18n/textes/${nom}`, fr: bilingue.fr, en: bilingue.en });
      }
    }
  }
  return charges;
}

function grouper(ecarts: Ecart[]): Map<string, string[]> {
  const groupes = new Map<string, string[]>();
  for (const e of ecarts) {
    const liste = groupes.get(e.fichier) ?? [];
    liste.push(e.detail);
    groupes.set(e.fichier, liste);
  }
  return groupes;
}

async function main(): Promise<void> {
  const bloquants: Ecart[] = [];
  const avertissements: Ecart[] = [];

  const fr = JSON.parse(readFileSync(path.join(RACINE, 'messages/fr.json'), 'utf8')) as unknown;
  const en = JSON.parse(readFileSync(path.join(RACINE, 'messages/en.json'), 'utf8')) as unknown;
  bloquants.push(...comparerClefs('messages/*.json', fr, en));
  avertissements.push(...melange('messages/*.json', fr, en));

  for (const textes of await chargerTextes()) {
    bloquants.push(...comparerClefs(textes.fichier, textes.fr, textes.en));
    avertissements.push(...melange(textes.fichier, textes.fr, textes.en));
  }

  const sources = [...fichiers('app', ['.tsx']), ...fichiers('components', ['.tsx'])];
  for (const fichier of sources) avertissements.push(...chainesEnDur(fichier));

  const pages = new Map<string, Ecart[]>();
  for (const e of avertissements.filter((x) => x.fichier.startsWith('app/'))) {
    const page = pageDe(e.fichier);
    const liste = pages.get(page) ?? [];
    liste.push(e);
    pages.set(page, liste);
  }

  console.log(`Clés / textes vides : ${bloquants.length}`);
  for (const e of bloquants) console.log(`  BLOQUANT ${e.fichier} — ${e.detail}`);
  console.log(`Avertissements : ${avertissements.length}`);
  const parFichier = grouper(avertissements);
  for (const [fichier, details] of [...parFichier.entries()].sort()) {
    console.log(`  ${fichier} (${details.length})`);
    for (const d of details.slice(0, 8)) console.log(`    - ${d}`);
    if (details.length > 8) console.log(`    - … ${details.length - 8} de plus`);
  }

  if (MARKDOWN) {
    const lignes: string[] = [
      '# Audit des traductions FR/EN',
      '',
      'GROK-49, responsabilités 52. Base `40e88079`. Les clés manquantes bloquent ; les chaînes en dur et le mélange de langues sont un rapport.',
      '',
      `Relevé : ${bloquants.length} écart(s) bloquant(s), ${avertissements.length} avertissement(s).`,
      '',
      '## Dictionnaires',
      '',
      bloquants.length === 0
        ? '`messages/fr.json`, `messages/en.json` et `lib/i18n/textes/*` ont les mêmes clés, sans texte vide.'
        : bloquants.map((e) => `- ${e.fichier} : ${e.detail}`).join('\n'),
      '',
      '## Administration',
      '',
      'Les pages `app/administration` restent en français seulement (décision déjà en place). Elles sont hors de cet audit de chaînes en dur.',
      '',
      '## Par page',
      '',
    ];
    const pagesTriees = [...pages.keys()].sort();
    if (pagesTriees.length === 0) lignes.push('Aucune chaîne en dur relevée dans les pages hors administration.', '');
    for (const page of pagesTriees) {
      lignes.push(`### ${page}`, '');
      for (const e of pages.get(page) ?? []) lignes.push(`- ${e.fichier} : ${e.detail}`);
      lignes.push('');
    }
    lignes.push('## Composants', '');
    const composants = avertissements.filter((e) => e.fichier.startsWith('components/'));
    if (composants.length === 0) lignes.push('Aucune chaîne en dur relevée.', '');
    else {
      for (const [fichier, details] of grouper(composants)) {
        lignes.push(`### ${fichier}`, '');
        for (const d of details) lignes.push(`- ${d}`);
        lignes.push('');
      }
    }
    lignes.push('## Mélange de langues', '');
    const langues = avertissements.filter((e) => e.detail.includes('possiblement'));
    if (langues.length === 0) lignes.push('Aucun mélange relevé par les motifs de mots outils.', '');
    else for (const e of langues) lignes.push(`- ${e.fichier} : ${e.detail}`);
    lignes.push(
      '',
      'Agent suggéré pour les pages encore en français dans le code : GROK-05 (design) ou le propriétaire de la page. GROK-49 ne modifie pas l’interface.',
      '',
    );
    mkdirSync(path.join(RACINE, 'docs/qualite'), { recursive: true });
    writeFileSync(path.join(RACINE, 'docs/qualite/audit-i18n.md'), lignes.join('\n'));
    console.log('Écrit docs/qualite/audit-i18n.md');
  }

  if (bloquants.length > 0 || (STRICT && avertissements.length > 0)) process.exit(1);
}

await main();
