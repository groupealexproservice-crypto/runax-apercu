import { createHash } from 'node:crypto';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { lireTraceStockee } from '@/lib/domain/trace-stockee';
import type { Locale } from '@/lib/i18n/locales';
import { champsExportLisible, textesExportLisible } from '@/lib/i18n/textes/export-lisible';

const STYLE = `
:root { color-scheme: light; font-family: system-ui, sans-serif; color: #141912; background: #fff; }
body { max-width: 72rem; margin: auto; padding: clamp(.75rem, 4vw, 2rem); line-height: 1.5; overflow-wrap: anywhere; }
h1, h2 { line-height: 1.2; }
a { color: #1749a0; }
section { margin-block: 2rem; padding-block-start: 1rem; border-block-start: 1px solid #8f998a; }
dt { font-weight: 650; margin-block-start: .6rem; }
dd, ol, ul { margin-inline-start: 0; padding-inline-start: .9rem; }
li + li { margin-block-start: .45rem; }
.valeur { white-space: pre-wrap; }
@media print { a { color: inherit; } h2, dt { break-after: avoid; } }
`;
const empreinte = createHash('sha256').update(STYLE).digest('base64');
const POLITIQUE = `default-src 'none'; style-src 'sha256-${empreinte}'; base-uri 'none'; form-action 'none'`;
export const POLITIQUE_EXPORT_LISIBLE = `${POLITIQUE}; frame-ancestors 'none'`;

export class ExportLisibleIncompatible extends Error {}

function echapper(texte: string): string {
  const entites: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return texte.replace(/[&<>"']/g, (caractere) => entites[caractere]!);
}

/** Un même mot dit parfois deux choses : « blocs.avant » est une période, « seances.avant » des allures. Le nom précis d'abord. */
function libelle(nom: string, langue: Locale, dans = ''): string {
  const precis = `${dans}.${nom}`;
  const cle = Object.hasOwn(champsExportLisible, precis) ? precis : nom;
  if (!Object.hasOwn(champsExportLisible, cle)) {
    // Ce texte ne doit contenir ni la clé ni la valeur issues du compte.
    throw new ExportLisibleIncompatible('Clé d’export sans libellé.');
  }
  return champsExportLisible[cle as keyof typeof champsExportLisible][langue === 'fr' ? 0 : 1];
}

type Presentation = {
  langue: Locale;
  sante: boolean;
  recuperation: boolean;
};

function rendreValeur(valeur: unknown, presentation: Presentation, cle = ''): string {
  const t = textesExportLisible[presentation.langue];
  if (cle === 'traceGps' && valeur !== null) {
    const trace = lireTraceStockee(valeur);
    if (
      !trace ||
      !valeur ||
      Object.getPrototypeOf(valeur) !== Object.prototype ||
      Object.keys(valeur).some((nom) => !Object.hasOwn(trace, nom))
    ) {
      throw new ExportLisibleIncompatible('Dessin de trace incompatible.');
    }
    valeur = trace;
  }
  if (cle === 'causeFin') {
    if (valeur === null) return `<em data-etat="nul">${t.causeFinInconnue}</em>`;
    if (valeur === 'renouvellement' || valeur === 'retrait') {
      return `<span class="valeur">${t[valeur]}</span>`;
    }
    throw new ExportLisibleIncompatible('Cause de fin d’accord incompatible.');
  }
  if (valeur === null) {
    const frequence = cle === 'fcMoyenne' || cle === 'fcMax';
    const texte = !frequence ? t.inconnu : presentation.sante ? t.sansMesure : t.sansAccordSante;
    return `<em data-etat="nul">${texte}</em>`;
  }
  if (typeof valeur === 'boolean') return `<span class="valeur">${valeur ? t.oui : t.non}</span>`;
  if (typeof valeur === 'string' || (typeof valeur === 'number' && Number.isFinite(valeur))) {
    return valeur === ''
      ? `<em data-etat="vide">${t.vide}</em>`
      : `<span class="valeur">${echapper(String(valeur))}</span>`;
  }
  if (Array.isArray(valeur)) {
    if (valeur.length === 0) {
      const texte = cle === 'bilansRecuperation' && !presentation.recuperation ? t.sansAccordRecuperation : t.aucun;
      return `<em data-etat="liste-vide">${texte}</em>`;
    }
    return `<ol>${valeur.map((element) => `<li>${rendreValeur(element, presentation, cle)}</li>`).join('')}</ol>`;
  }
  if (typeof valeur === 'object' && Object.getPrototypeOf(valeur) === Object.prototype) {
    const entrees = Object.entries(valeur);
    if (entrees.length === 0) return `<em data-etat="objet-vide">${t.aucun}</em>`;
    const champs = entrees.map(
      ([nom, contenu]) =>
        `<div data-cle="${echapper(nom)}"><dt>${libelle(nom, presentation.langue, cle)}</dt><dd>${rendreValeur(contenu, presentation, nom)}</dd></div>`,
    );
    return `<dl>${champs.join('')}</dl>`;
  }
  throw new ExportLisibleIncompatible('Valeur d’export incompatible.');
}

/** Rend la projection JSON existante, sans ajouter de données au compte ni transformer ses valeurs. */
export function rendreExportLisible(donneesJson: Record<string, unknown>, langue: Locale): string {
  const t = textesExportLisible[langue];
  const accords: unknown[] = Array.isArray(donneesJson.consentements) ? donneesJson.consentements : [];
  const enVigueur = (type: 'sante' | 'recuperation') =>
    accords.some((accord) => {
      if (accord === null || typeof accord !== 'object') return false;
      const champs = accord as Record<string, unknown>;
      return champs.type === type && champs.retireLe === null && champs.version === TEXTES_CONSENTEMENT[type].version;
    });
  const presentation = { langue, sante: enVigueur('sante'), recuperation: enVigueur('recuperation') };
  const sections = Object.entries(donneesJson).map(([cle, valeur], index) => ({
    id: `section-${index + 1}`,
    cle,
    titre: libelle(cle, langue),
    contenu: rendreValeur(valeur, presentation, cle),
  }));
  const sommaire = sections.map(({ id, titre }) => `<li><a href="#${id}">${titre}</a></li>`).join('');
  const corps = sections
    .map(
      ({ id, cle, titre, contenu }) =>
        `<section data-cle="${echapper(cle)}"><h2 id="${id}">${titre}</h2>${contenu}</section>`,
    )
    .join('');
  return `<!doctype html>
<html lang="${langue === 'fr' ? 'fr-CA' : 'en-CA'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="${echapper(POLITIQUE)}">
<title>${t.titre}</title>
<style>${STYLE}</style>
</head>
<body><main>
<h1>${t.titre}</h1><p>${t.avertissement}</p><p>${t.fidelite}</p>
<nav aria-label="${t.sommaire}"><ul>${sommaire}</ul></nav>
${corps}
</main></body></html>`;
}
