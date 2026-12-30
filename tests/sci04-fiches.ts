/**
 * Fiches des huit moteurs, tirées de leur contrat (lib/intelligence/contrat.ts) : docs/science/fiches-huit-moteurs.md.
 * tests/unit/sci04-contrat-moteurs.test.ts compare le document à ce texte, et joue le contrat.
 */
import {
  CONTRATS_MOTEURS,
  IDS_MOTEURS,
  SOURCES_MOTEURS,
  type ContratMoteur,
  type EntreeMoteur,
  type NatureSortie,
  type ProvenanceEntree,
  type UniteMoteur,
} from '@/lib/intelligence/contrat';
import { CATALOGUE_FACTEURS } from '@/lib/intelligence/facteurs';

const UNITES: Record<UniteMoteur, string> = {
  'points-foster': 'points (effort × minutes)',
  m: 'mètre',
  s: 'seconde',
  's/km': 'seconde par km',
  ratio: 'rapport',
  score: 'points',
  nombre: 'nombre',
  jour: 'date ou jours',
  min: 'minute',
  'sur-5': 'note sur 5',
  'sur-10': 'note sur 10',
  'sur-100': 'sur 100',
  part: 'part, de 0 à 1',
  texte: 'mot',
  'oui-non': 'oui ou non',
  liste: 'liste',
};
const PROVENANCES: Record<ProvenanceEntree, string> = {
  journal: 'journal',
  profil: 'profil de coureur',
  bilan: 'bilan déclaré',
  test: 'test validé',
  'journal-ou-test': 'journal ou test validé',
  'course-visee': 'course visée',
  'seances-prevues': 'séances prévues',
  accord: 'accords de la personne',
  calcul: 'calcul d’un autre moteur',
};
const NATURES: Record<NatureSortie, string> = {
  observee: 'observé',
  estimee: 'estimé',
  recommandation: 'recommandé',
};

const sansElle = (e: EntreeMoteur) => (e.obligatoire ? `S’abstient : \`${e.motif}\`` : e.sans.fr);
const annee = (source: keyof typeof SOURCES_MOTEURS) => {
  const [, auteur, date] = /^(\S+).*, (\d{4})\.$/.exec(SOURCES_MOTEURS[source]) ?? [];
  return `${auteur}, ${date}`;
};

function fiche(contrat: ContratMoteur, rang: number): string {
  return [
    `## ${rang}. ${contrat.nom}, version ${contrat.version}`,
    `${contrat.affirme.fr} Code : \`${contrat.fichier}\`.`,
    '### Entrées',
    '| Entrée | Unité | Vient de | Sans elle |\n| --- | --- | --- | --- |\n' +
      contrat.entrees
        .map((e) => `| ${e.nom.fr} | ${UNITES[e.unite]} | ${PROVENANCES[e.provenance]} | ${sansElle(e)} |`)
        .join('\n'),
    `Jamais lu : ${contrat.ecarte.fr.charAt(0).toLowerCase()}${contrat.ecarte.fr.slice(1)}`,
    '### Formules',
    contrat.formules
      .map((f) => `- ${f.source === null ? 'Choix du projet' : `Publié (${annee(f.source)})`} : ${f.texte.fr}`)
      .join('\n'),
    '### Couverture minimale et abstention',
    contrat.couverture.fr,
    contrat.abstentions.map((code) => `- \`${code}\` : ${CATALOGUE_FACTEURS[code].fr}`).join('\n'),
    '### Valeurs rendues',
    '| Valeur | Unité | Nature |\n| --- | --- | --- |\n' +
      contrat.sorties.map((s) => `| ${s.nom.fr} | ${UNITES[s.unite]} | ${NATURES[s.nature]} |`).join('\n'),
    '### Limites',
    contrat.limites.map((l) => `- ${l.fr}`).join('\n'),
  ].join('\n\n');
}

export function rendreFiches(): string {
  return [
    '# Fiches des huit moteurs',
    'Ce document est tiré du contrat écrit dans le code (`lib/intelligence/contrat.ts`). Un test joue chaque moteur avec et sans chacune de ses entrées, et compare ces fiches au contrat (`tests/unit/sci04-contrat-moteurs.test.ts`). Pour les refaire : `npx vitest run sci04-contrat -u`.',
    '**Aucun moteur n’est validé scientifiquement.** Ces essais prouvent que le code fait ce que la fiche dit, pas que la fiche est juste pour une personne. Règles et versions passées : [formules](formules-huit-moteurs.md).',
    'Trois natures de valeur, dites aussi à l’écran :\n\n- **observé** : noté au journal ou au profil, déclaré ou mesuré par un test, puis compté, additionné, résumé par une médiane ou comparé, sans modèle ;\n- **estimé** : calculé par une formule ou un classement ;\n- **recommandé** : proposé à la personne, jamais appliqué à sa place.',
    ...IDS_MOTEURS.map((id, i) => fiche(CONTRATS_MOTEURS[id], i + 1)),
    '## Sources',
    Object.values(SOURCES_MOTEURS)
      .map((source) => `- ${source}`)
      .join('\n'),
    'Ces articles n’ont pas été relus pour écrire ces fiches.',
  ].join('\n\n');
}
