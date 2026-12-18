import { allureParKm, formaterDuree, riegel } from '../allures';
import { construireEtapes, dureeTotaleMs, type DefinitionSeance } from '../intervalles';
import { objectifParId } from './objectifs';
import type { NiveauPlan, Phase, Reponses, TypeSeance } from './types';

/** Contenu d'une séance, avant d'être datée et placée. */
export interface ContenuSeance {
  type: TypeSeance;
  titre: string;
  dureeMin: number;
  blocs: string[];
  intensite: string;
  minuteur?: DefinitionSeance | undefined;
}

export const arrondi5 = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

const facteurNiveau: Record<NiveauPlan, number> = { debuter: 0.6, progresser: 0.8, performer: 1 };

/** Gabarit d'une séance de qualité : répétitions de base et plafond, durées en secondes. */
interface Gabarit {
  type: TypeSeance;
  titre: string;
  base: number;
  max: number;
  effortS: number;
  recupS: number;
  intensite: string;
  /** Allure à afficher si un temps récent est connu. */
  allure?: 'intervalles' | 'seuil' | 'objectif' | undefined;
  consigne: string;
  /** Pas de progression du nombre de répétitions. */
  fixe?: boolean;
}

const FARTLEK: Gabarit = {
  type: 'fartlek',
  titre: 'Fartlek',
  base: 8,
  max: 12,
  effortS: 60,
  recupS: 60,
  intensite: 'Vite : effort 7 sur 10. Lent : footing tranquille.',
  consigne: 'Alternez vite et lent, sans chercher une allure précise.',
};
const COTES_COURTES: Gabarit = {
  type: 'cotes',
  titre: 'Côtes courtes',
  base: 6,
  max: 10,
  effortS: 30,
  recupS: 90,
  intensite: 'Montée dynamique, effort 8 sur 10. Descente au trot.',
  consigne: 'Choisissez une pente régulière. Gardez le buste droit et les bras actifs.',
};
const COTES_TRAIL: Gabarit = {
  ...COTES_COURTES,
  titre: 'Côtes',
  base: 8,
  max: 12,
  effortS: 45,
  recupS: 90,
  consigne: 'En montée, raccourcissez la foulée. Marchez vite si la pente l’impose.',
};
const SEUIL: Gabarit = {
  type: 'seuil',
  titre: 'Seuil',
  base: 3,
  max: 4,
  effortS: 480,
  recupS: 120,
  intensite: 'Effort 7 sur 10, « confortablement difficile » : quelques mots, pas de phrases.',
  allure: 'seuil',
  consigne: 'Restez régulier : la dernière répétition doit ressembler à la première.',
};

function gabarit(r: Reponses, phase: Phase, rang: 1 | 2): Gabarit | null {
  const { discipline, objectif } = r;
  const surPiste = discipline === 'piste' && !r.sansPiste;
  if (phase === 'affutage') {
    return rang === 2
      ? null
      : {
          type: 'rappel',
          titre: 'Rappel d’allure',
          base: 6,
          max: 6,
          effortS: 60,
          recupS: 90,
          intensite: 'Allure de course, relâché, sans forcer.',
          allure: discipline === 'trail' ? undefined : 'objectif',
          consigne: 'Juste assez pour garder du rythme. Vous devez finir avec de la réserve.',
          fixe: true,
        };
  }
  if (phase === 'fondation') {
    if (discipline === 'trail') return rang === 1 ? COTES_TRAIL : FARTLEK;
    return rang === 1 ? FARTLEK : COTES_COURTES;
  }
  if (phase === 'developpement') {
    if (rang === 2) return SEUIL;
    if (discipline === 'trail')
      return {
        ...COTES_TRAIL,
        titre: 'Côtes longues',
        base: 6,
        max: 8,
        effortS: 120,
        recupS: 120,
        intensite: 'Effort 8 sur 10 en montée, retour en descente souple.',
      };
    if (discipline === 'piste')
      return {
        type: 'intervalles',
        titre: surPiste ? 'Intervalles sur piste' : 'Intervalles',
        base: 10,
        max: 16,
        effortS: 60,
        recupS: 60,
        intensite: 'Effort 8 sur 10, régulier d’une répétition à l’autre.',
        allure: 'intervalles',
        consigne: surPiste
          ? 'Environ un 300 à 400 m par répétition selon votre niveau.'
          : 'Sur une portion plate et sûre.',
      };
    return {
      type: 'intervalles',
      titre: 'Intervalles',
      base: 6,
      max: 8,
      effortS: 180,
      recupS: 120,
      intensite: 'Effort 8 sur 10, régulier d’une répétition à l’autre.',
      allure: 'intervalles',
      consigne: 'Récupération en footing très lent, sans s’arrêter.',
    };
  }
  // Spécifique
  if (rang === 2) {
    if (discipline === 'piste')
      return {
        type: 'intervalles',
        titre: 'Vitesse courte',
        base: 10,
        max: 14,
        effortS: 45,
        recupS: 75,
        intensite: 'Rapide et relâché, effort 8 sur 10.',
        allure: 'intervalles',
        consigne: 'Pensez à la qualité de la foulée plus qu’au chrono.',
      };
    return { ...SEUIL, base: 2, max: 3, effortS: 900, recupS: 180 };
  }
  if (discipline === 'trail')
    return {
      ...COTES_TRAIL,
      titre: 'Côtes longues spécifiques',
      base: 5,
      max: 6,
      effortS: 240,
      recupS: 180,
      intensite: 'Effort de course en montée, descente travaillée et maîtrisée.',
      consigne: 'Travaillez aussi la descente : regard loin, pas rapides.',
    };
  const parObjectif: Partial<Record<Reponses['objectif'], [number, number, number, number]>> = {
    '5km': [5, 6, 240, 120],
    '10km': [3, 4, 600, 120],
    semi: [3, 4, 900, 150],
    marathon: [2, 3, 1200, 180],
  };
  const [base, max, effortS, recupS] = parObjectif[objectif] ?? [6, 8, 120, 150];
  return {
    type: 'allure-specifique',
    titre: 'Allure objectif',
    base,
    max,
    effortS,
    recupS,
    intensite: 'À l’allure visée de votre objectif, sans la dépasser.',
    allure: 'objectif',
    consigne:
      objectif === '3000m-steeple'
        ? 'Les passages de haies et de rivière se travaillent à part, avec un entraîneur.'
        : 'Apprenez la sensation de l’allure : elle doit devenir familière.',
  };
}

const allure = (secondesParKm: number) => `${formaterDuree(secondesParKm)} /km`;

/** Allures estimées par la formule de Riegel à partir du temps récent, si connu. */
function texteAllure(r: Reponses, cible: Gabarit['allure']): string | null {
  if (!r.tempsRecent || !cible || r.discipline === 'trail') return null;
  const { distanceM, secondes } = r.tempsRecent;
  const pour = (m: number) => allureParKm(m, riegel(distanceM, secondes, m));
  if (cible === 'intervalles') return `Repère : environ ${allure(pour(3000))}.`;
  if (cible === 'seuil')
    return `Repère : entre ${allure(pour(10000))} et ${allure(pour(21097.5))}.`;
  const d = objectifParId(r.objectif).distanceM;
  return d ? `Repère : environ ${allure(pour(d))}.` : null;
}

/** Séance de qualité, ou null si ce rang n'en comporte pas cette semaine. */
export function seanceQualite(
  r: Reponses,
  phase: Phase,
  rang: 1 | 2,
  progression: number,
  allegee: boolean,
): ContenuSeance | null {
  const g = gabarit(r, phase, rang);
  if (!g) return null;
  const f = facteurNiveau[r.niveau];
  let reps = Math.max(2, Math.round(g.base * f));
  if (!g.fixe) reps = Math.min(g.max, reps + Math.max(0, progression));
  if (allegee) reps = Math.max(2, Math.round(reps * 0.6));
  const debutant = r.niveau === 'debuter';
  const minuteur: DefinitionSeance = {
    echauffementS: debutant ? 600 : 900,
    repetitions: reps,
    effortS: g.effortS,
    recupS: g.recupS,
    series: 1,
    recupSeriesS: 0,
    retourAuCalmeS: debutant ? 300 : 600,
  };
  const dureeMin = Math.round(dureeTotaleMs(construireEtapes(minuteur)) / 60000);
  const repere = texteAllure(r, g.allure);
  return {
    type: g.type,
    titre: g.titre,
    dureeMin,
    blocs: [
      `Échauffement : ${minuteur.echauffementS / 60} min de footing facile.`,
      `${reps} × ${formaterDuree(g.effortS)} d’effort, récupération ${formaterDuree(g.recupS)}.`,
      g.consigne,
      `Retour au calme : ${minuteur.retourAuCalmeS / 60} min de footing très facile.`,
    ],
    intensite: repere
      ? `${g.intensite} ${repere} Estimation, à ajuster aux sensations.`
      : g.intensite,
    minuteur,
  };
}

export function footing(dureeMin: number): ContenuSeance {
  return {
    type: 'footing',
    titre: 'Footing',
    dureeMin,
    blocs: [`${dureeMin} min de course facile, sur terrain souple si possible.`],
    intensite: 'Facile : vous pouvez parler en phrases complètes.',
  };
}

export function sortieLongue(r: Reponses, dureeMin: number, phase: Phase): ContenuSeance {
  const blocs = [`${dureeMin} min en endurance, à allure régulière.`];
  if (r.discipline === 'trail')
    blocs.push('Sur un parcours vallonné ; marcher en côte raide fait partie de la séance.');
  if (phase === 'specifique' && (r.objectif === 'semi' || r.objectif === 'marathon'))
    blocs.push('Les 15 dernières minutes un peu plus soutenues, sans dépasser l’allure objectif.');
  blocs.push('Emportez de l’eau au-delà d’une heure.');
  return {
    type: 'sortie-longue',
    titre: 'Sortie longue',
    dureeMin,
    blocs,
    intensite: 'Facile : la conversation reste possible du début à la fin.',
  };
}
