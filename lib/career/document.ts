/**
 * Passeport de carrière en un document autonome : une page HTML sans script, sans image et sans lien, à lire, imprimer ou
 * montrer. Les noms de sorties et d'objectifs et le pseudo y sont échappés : ils ne peuvent rien y ajouter. Il se calcule
 * sans les sorties reçues de Strava (lib/serveur/carriere.ts) et dit combien il en manque.
 */
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { libelleDistance, nomObjectif } from '@/lib/domain/objectifs';
import { nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesCarriere } from '@/lib/i18n/textes/carriere';
import type { ObjectifConclu, Passeport, SortieDeCarriere } from './carriere';
import { direEcart, precisions, sourceDuResultat } from './libelles';

const echapper = (texte: string): string => texte.replace(/[&<>"']/g, (signe) => `&#${signe.charCodeAt(0)};`);
const paragraphe = (texte: string): string => `<p>${echapper(texte)}</p>`;

/** Un titre, puis un tableau ; ou la phrase qui dit qu'il n'y a rien. La première case de chaque ligne la nomme. */
function section(titre: string, colonnes: readonly string[], lignes: readonly string[][], vide: string): string {
  if (lignes.length === 0) return `<h2>${echapper(titre)}</h2>\n${paragraphe(vide)}`;
  const entete = colonnes.map((nom) => `<th scope="col">${echapper(nom)}</th>`).join('');
  const corps = lignes.map(([premiere = '', ...autres]) => {
    const cases = autres.map((texte) => `<td>${echapper(texte)}</td>`).join('');
    return `<tr><th scope="row">${echapper(premiere)}</th>${cases}</tr>`;
  });
  return `<h2>${echapper(titre)}</h2>\n<table>\n<thead><tr>${entete}</tr></thead>\n<tbody>\n${corps.join('\n')}\n</tbody>\n</table>`;
}

const STYLE = `body{margin:2rem auto;max-width:60rem;padding:0 1rem;font:16px/1.5 system-ui,sans-serif;color:#111;background:#fff}
h1{margin-bottom:.25rem}h2{margin-top:2rem}table{width:100%;border-collapse:collapse}
th,td{padding:.4rem .6rem;border-bottom:1px solid #bbb;text-align:left;vertical-align:top}
thead th{font-size:.85rem}tr{break-inside:avoid}h2{break-after:avoid}`;

export function documentDuPasseport(
  passeport: Passeport<SortieDeCarriere>,
  { langue, pseudo, date, horsDocument }: { langue: Locale; pseudo: string; date: string; horsDocument: number },
): string {
  const t = textesCarriere[langue];
  const c = t.fichier.colonnes;
  const jour = (iso: string) => formaterDateLongue(iso, langue);
  const conclu = (ligne: ObjectifConclu<SortieDeCarriere>) => {
    const { objectif, resultat } = ligne;
    return [
      nomObjectif(objectif, langue),
      jour(objectif.date),
      objectif.distanceM === null ? '' : libelleDistance(objectif.distanceM, langue),
      resultat.tempsS === null ? '' : formaterTemps(resultat.tempsS),
      objectif.objectifS === null ? '' : formaterTemps(objectif.objectifS),
      sourceDuResultat(ligne, langue) ?? t.courses.sansTemps,
    ];
  };
  const colonnesConclu = [c.nom, c.date, c.distance, c.temps, c.vise, c.source];
  const corps = [
    `<h1>${echapper(t.metaTitre)}</h1>`,
    paragraphe(remplir(t.fichier.etabli, { pseudo, date: jour(date) })),
    paragraphe(`${t.sources.officielle} ${t.sources.rien}`),
    horsDocument > 0 ? paragraphe(accorder(t.fichier.exclues, horsDocument, langue)) : '',
    section(
      t.marques.titre,
      [c.distance, c.temps, c.precisions, c.date, c.nom, c.source],
      passeport.marques.map(({ distance, sortie }) => [
        nomDeDistance(distance, langue),
        formaterTemps(sortie.dureeS),
        precisions(sortie, langue),
        jour(sortie.date),
        sortie.titre,
        t.source.journal[sortie.origine],
      ]),
      t.marques.aucune,
    ),
    section(t.courses.titre, colonnesConclu, passeport.courses.map(conclu), t.fichier.vide),
    section(t.atteints.titre, colonnesConclu, passeport.atteints.map(conclu), t.fichier.vide),
    section(
      t.saisons.titre,
      Object.values(t.saisons.colonnes),
      passeport.saisons.map(({ annee, enCours, courues, coursesTerminees, objectifsAtteints }) => [
        enCours ? `${annee}, ${t.saisons.enCours}` : annee,
        ...(courues === null
          ? [t.saisons.absent, '', '', '', '']
          : [
              formaterEntier(courues.sorties, langue),
              formaterKm(courues.metres, langue),
              formaterTemps(courues.dureeS),
              formaterEntier(courues.jours, langue),
              `${formaterKm(courues.plusLongue.distanceM, langue)} km`,
            ]),
        formaterEntier(coursesTerminees, langue),
        formaterEntier(objectifsAtteints, langue),
      ]),
      t.fichier.vide,
    ),
    ...passeport.progression.map(({ distance, saisons }) =>
      section(
        `${t.progression.titre} · ${nomDeDistance(distance, langue)}`,
        [c.saison, c.temps, c.ecart, c.date, c.source],
        saisons.map(({ annee, sortie, ecartS }) => [
          annee,
          formaterTemps(sortie.dureeS),
          ecartS === null ? t.progression.premiere : direEcart(ecartS, langue),
          jour(sortie.date),
          t.source.journal[sortie.origine],
        ]),
        t.fichier.vide,
      ),
    ),
    `<h2>${echapper(t.sources.titre)}</h2>`,
    ...[t.marques.regle, t.saisons.regle, t.progression.regle].map(paragraphe),
  ];
  return `<!doctype html>
<html lang="${intlLocale[langue]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(`${t.metaTitre} · ${MARQUE}`)}</title>
<style>${STYLE}</style>
</head>
<body>
${corps.filter(Boolean).join('\n')}
</body>
</html>
`;
}
