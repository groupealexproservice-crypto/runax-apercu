/**
 * Aperçu de tous les courriels de la plateforme, sans en envoyer aucun :
 *
 *   npm run courriels:apercu -- --dossier <dossier>
 *
 * Chaque message est fabriqué comme par le serveur (scripts/courriels-exemples.ts), avec un compte fictif et un stockage
 * temporaire effacé à la fin. Le dossier reçoit un sommaire (index.html), une page par courriel et le texte exact de
 * chaque message (.txt). Les liens, l'expéditeur et le contact viennent des mêmes variables que le serveur :
 * NEXT_PUBLIC_SITE_URL, RUNAX_LANGUES, RUNAX_COURRIEL_EXPEDITEUR, CONTACT_EMAIL, PRIVACY_OFFICER_NAME et
 * PRIVACY_OFFICER_EMAIL.
 *
 * La commande ne lit ni les réglages SMTP, ni les données du serveur. Elle refuse un dossier qui contient autre chose
 * qu'un aperçu.
 */
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { config } from '@/lib/config';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { coordonneesResponsable } from '@/lib/serveur/avis-incident';
import { lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { LangueCourriel } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';
import {
  COURRIELS,
  descriptionDe,
  languesDe,
  produireCourriel,
  type CourrielExemple,
  type NomCourriel,
} from './courriels-exemples';

const USAGE = 'Usage : npm run courriels:apercu -- --dossier <dossier>';
const LANGUE: Readonly<Record<LangueCourriel, string>> = { fr: 'Français', en: 'Anglais' };
const SOMMAIRE = 'index.html';

/** Erreur à dire telle quelle, sans trace d'exécution. */
class ErreurApercu extends Error {}

const echapper = (texte: string) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const STYLE = `
:root { color-scheme: light dark; font: 1rem/1.6 system-ui, sans-serif; }
body { max-width: 72rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; overflow-wrap: anywhere; }
h1 { font-size: 1.6rem; line-height: 1.25; }
h2 { font-size: 1.1rem; margin: 0 0 .75rem; }
.langues { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 1.5rem; }
article { border: 1px solid; border-radius: .5rem; padding: 1rem; min-width: 0; }
dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .25rem .75rem; margin: 0 0 1rem; }
dt { font-weight: 600; }
dd { margin: 0; }
pre { margin: 0; padding-top: 1rem; border-top: 1px solid; font: inherit; white-space: pre-wrap; }
li { margin-bottom: 1rem; }
nav { margin-bottom: 1.5rem; }`;

function page(titre: string, corps: string): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${echapper(titre)}</title>
<style>${STYLE}
</style>
</head>
<body>
${corps}
</body>
</html>
`;
}

const definitions = (lignes: readonly (readonly [string, string])[]) =>
  `<dl>${lignes.map(([terme, valeur]) => `<dt>${terme}</dt><dd>${echapper(valeur)}</dd>`).join('')}</dl>`;

function pageDuCourriel(nom: NomCourriel, exemplaires: readonly CourrielExemple[], expediteur: string): string {
  const { titre, quand, pour } = descriptionDe(nom);
  const articles = exemplaires.map(
    ({ langue, message }) => `<article>
<h2>${LANGUE[langue]}</h2>
<div lang="${langue}">
${definitions([
  ['De', expediteur],
  ['À', message.a],
  ['Objet', message.sujet],
])}
<pre>${echapper(message.texte)}</pre>
</div>
</article>`,
  );
  return page(
    `${titre} · Courriels ${MARQUE}`,
    `<nav><a href="${SOMMAIRE}">Tous les courriels</a></nav>
<main>
<h1>${echapper(titre)}</h1>
${definitions([
  ['Quand', quand],
  ['À qui', pour],
])}
<div class="langues">
${articles.join('\n')}
</div>
</main>`,
  );
}

function sommaire(expediteur: string, nombre: number): string {
  const anglais = config.langues.includes('en');
  const lignes = COURRIELS.map((nom) => {
    const { titre, quand, pour } = descriptionDe(nom);
    return `<li><a href="${nom}.html">${echapper(titre)}</a><br>${echapper(quand)}<br>${echapper(pour)}</li>`;
  });
  return page(
    `Courriels ${MARQUE}`,
    `<main>
<h1>Courriels ${MARQUE} : aperçu</h1>
<p>${nombre} messages fabriqués ici, aucun envoyé. Le compte « test-camille » est fictif, et les liens à usage unique n’ouvrent aucun compte.</p>
${definitions([
  ['Expéditeur', expediteur],
  ['Adresse du site', config.siteUrl],
  [
    'Langues du site',
    anglais
      ? 'français et anglais'
      : 'français seulement : les liens des courriels anglais mènent aux pages françaises (RUNAX_LANGUES)',
  ],
  [
    'Contact cité',
    config.contactEmail ??
      'aucune adresse réglée (CONTACT_EMAIL) : les courriels mènent à la page de contact, qui n’en donne pas encore',
  ],
  [
    'Vie privée',
    coordonneesResponsable() ??
      'aucune personne responsable réglée (PRIVACY_OFFICER_EMAIL) : l’avis d’incident cite le contact',
  ],
])}
<ol>
${lignes.join('\n')}
</ol>
</main>`,
  );
}

/** Le texte exact du message, précédé de ses en-têtes. */
const texteBrut = ({ message }: CourrielExemple, expediteur: string) =>
  `De : ${expediteur}\nÀ : ${message.a}\nObjet : ${message.sujet}\n\n${message.texte}\n`;

/** Chaque courriel dans chaque langue, chacun sur son propre stockage temporaire. Les messages restent en mémoire. */
async function fabriquer(): Promise<CourrielExemple[]> {
  const maintenant = new Date();
  const exemples: CourrielExemple[] = [];
  for (const nom of COURRIELS) {
    for (const langue of languesDe(nom)) {
      const temporaire = await mkdtemp(path.join(os.tmpdir(), 'runax-apercu-courriels-'));
      try {
        const stockage = creerStockageJson(creerMagasin(temporaire));
        exemples.push(await produireCourriel(nom, langue, { stockage, envoi: creerEnvoiMemoire(), maintenant }));
      } finally {
        await rm(temporaire, { recursive: true, force: true });
      }
    }
  }
  return exemples;
}

async function principal(): Promise<void> {
  const { dossier: demande } = parseArgs({ options: { dossier: { type: 'string' } } }).values;
  if (!demande?.trim()) throw new ErreurApercu(`Choisissez le dossier où écrire l’aperçu.\n${USAGE}`);
  const dossier = path.resolve(demande);
  // Seul l'expéditeur est lu : le mode d'envoi et les réglages SMTP du serveur restent ignorés.
  const { expediteur } = lireConfigurationCourriel({
    RUNAX_COURRIEL_EXPEDITEUR: process.env.RUNAX_COURRIEL_EXPEDITEUR,
  });

  const exemples = await fabriquer();
  const fichiers = new Map<string, string>([[SOMMAIRE, sommaire(expediteur, exemples.length)]]);
  for (const nom of COURRIELS) {
    const exemplaires = exemples.filter((exemple) => exemple.nom === nom);
    fichiers.set(`${nom}.html`, pageDuCourriel(nom, exemplaires, expediteur));
    for (const exemple of exemplaires) fichiers.set(`${nom}.${exemple.langue}.txt`, texteBrut(exemple, expediteur));
  }

  await mkdir(dossier, { recursive: true });
  const etranger = (await readdir(dossier)).find((nom) => !fichiers.has(nom));
  if (etranger !== undefined) {
    throw new ErreurApercu(`Le dossier contient déjà autre chose (« ${etranger} ») : choisissez-en un vide.`);
  }
  for (const [nom, contenu] of fichiers) await writeFile(path.join(dossier, nom), contenu);
  console.log(`${exemples.length} courriels écrits, aucun envoyé. À ouvrir : ${path.join(dossier, SOMMAIRE)}`);
}

principal().catch((erreur: unknown) => {
  console.error(erreur instanceof Error ? erreur.message : String(erreur));
  process.exitCode = 1;
});
