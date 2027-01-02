/**
 * Modules de méthode de l'académie.
 * Le catalogue est fixe. La progression d'un compte est la liste des modules qu'il a réellement marqués comme lus.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { typographierPour } from '@/lib/i18n/typographie';
import { forfaitCouvre, type ForfaitAcademie } from './academie-droits';
import { LECONS_PARCOURS, LECONS_PARCOURS_EN, PARCOURS_FORMATION, type ReferenceLecon } from './academie-lecons';
import { echec, reussi, type Resultat } from './validation';

export type DisciplineAcademie = 'toutes' | 'route' | 'piste' | 'trail' | 'cross';
export type NiveauAcademie = 'tous' | 'debut' | 'regulier' | 'confirme' | 'competition';
export type ExigenceModule = 'lecture' | 'profil' | 'rpe';
export type { ForfaitAcademie, ReferenceLecon };

export interface ModuleAcademie {
  id: string;
  titre: string;
  resume: string;
  etapes: readonly string[];
  disciplines: readonly DisciplineAcademie[];
  niveaux: readonly NiveauAcademie[];
  exigence: ExigenceModule;
  lecons?: readonly string[];
  references?: readonly ReferenceLecon[];
  forfaitMinimum?: ForfaitAcademie;
  relectureProfessionnelle?: true;
}

export interface ProfilAcademie {
  discipline: string;
  niveau: string;
}

export interface SuiteModule {
  /** Ce qui manque, pour le dire dans la langue de la page : le profil, ou une séance avec un effort noté. */
  manque: 'profil' | 'rpe' | null;
  pret: boolean;
  message: string;
  href: string;
  lien: string;
}

const ORDRE_NIVEAU = ['debut', 'regulier', 'confirme', 'competition'] as const;

export const MODULES: readonly ModuleAcademie[] = [
  {
    id: 'lire-leffort',
    titre: 'Lire l’effort ressenti',
    resume:
      'L’effort ressenti, de 1 à 10, est la donnée qui permet de calculer une charge. Sans lui, la séance reste au journal, mais elle ne pèse pas.',
    etapes: [
      '1 à 4 : facile, vous pouvez parler.',
      '5 à 7 : soutenu, la conversation se coupe.',
      '8 à 10 : très dur, à réserver à des séances choisies.',
      'La charge d’une séance est l’effort multiplié par les minutes.',
    ],
    disciplines: ['toutes'],
    niveaux: ['tous'],
    exigence: 'rpe',
  },
  {
    id: 'volume-declare',
    titre: 'Tenir le volume que vous avez déclaré',
    resume:
      'Le volume du profil est un nombre de minutes par semaine que vous pouvez tenir. Ce n’est ni un chrono ni un résultat de course.',
    etapes: [
      'Le chiffre vient de votre profil de coureur, pas d’une estimation du système.',
      'La page Performance compare ces minutes aux minutes réellement notées sur 7 jours.',
      'Un écart négatif signifie que la semaine est plus courte que ce que vous avez déclaré.',
    ],
    disciplines: ['toutes'],
    niveaux: ['tous'],
    exigence: 'profil',
  },
  {
    id: 'alerte-charge',
    titre: 'Comprendre une alerte de charge',
    resume:
      'Une alerte signale une concentration d’efforts. Elle ne pose pas de diagnostic et ne remplace pas l’avis de votre coach.',
    etapes: [
      'Deux séances à 8 ou plus dans les 7 derniers jours déclenchent une alerte.',
      'Une charge supérieure de plus de 30 % à celle des 7 jours précédents déclenche l’autre alerte.',
      'Les séances sans effort ressenti ne comptent pas dans ces calculs.',
    ],
    disciplines: ['toutes'],
    niveaux: ['tous'],
    exigence: 'lecture',
  },
  {
    id: 'trois-allures',
    titre: 'Facile, soutenu, long',
    resume:
      'Une semaine lisible mélange une majorité de séances faciles, un travail soutenu et une sortie plus longue. Aucune allure n’est imposée.',
    etapes: [
      'Facile : effort 3 ou 4, assez pour parler.',
      'Soutenu : effort 6 ou 7, sur une durée plus courte.',
      'Long : la durée augmente, l’effort reste facile. La distance n’est pas un objectif chiffré par l’application.',
    ],
    disciplines: ['toutes'],
    niveaux: ['regulier', 'confirme', 'competition'],
    exigence: 'lecture',
  },
  {
    id: 'seance-piste',
    titre: 'Noter une séance de piste',
    resume:
      'La piste se note comme les autres séances : distance, durée, effort ressenti. L’application ne fabrique pas de temps au tour.',
    etapes: [
      'Additionnez la distance réellement courue, échauffement compris si vous le comptez.',
      'La durée est celle de la séance, pas un temps fictif au 400 m.',
      'L’effort ressenti décrit la partie la plus dure, et vous pouvez le préciser dans le ressenti.',
    ],
    disciplines: ['piste'],
    niveaux: ['confirme', 'competition'],
    exigence: 'profil',
  },
  {
    id: 'seance-trail',
    titre: 'Noter une sortie trail',
    resume:
      'En trail, le dénivelé et la durée disent plus qu’une allure sur le plat. Le journal garde le dénivelé que vous saisissez.',
    etapes: [
      'Indiquez le dénivelé positif que vous avez mesuré, ou laissez-le vide si vous ne l’avez pas.',
      'L’effort ressenti tient compte du terrain. Une même allure n’a pas le même coût en montée.',
      'Aucune vitesse de référence n’est calculée à votre place.',
    ],
    disciplines: ['trail'],
    niveaux: ['confirme', 'competition'],
    exigence: 'profil',
  },
  ...LECONS_PARCOURS,
];

/** Les mêmes modules en anglais : titre, résumé et étapes, dans le même ordre (traduction à relire). */
const MODULES_EN: Readonly<Record<string, Pick<ModuleAcademie, 'titre' | 'resume' | 'etapes'>>> = {
  'lire-leffort': {
    titre: 'Reading perceived effort',
    resume:
      'Perceived effort, from 1 to 10, is the value that lets a load be calculated. Without it, the session stays in the log, but it carries no weight.',
    etapes: [
      '1 to 4: easy, you can talk.',
      '5 to 7: moderate, conversation breaks up.',
      '8 to 10: very hard, to keep for chosen sessions.',
      'The load of a session is the effort multiplied by the minutes.',
    ],
  },
  'volume-declare': {
    titre: 'Keeping the volume you declared',
    resume:
      'The profile volume is a number of minutes per week that you can sustain. It is neither a time nor a race result.',
    etapes: [
      'The number comes from your runner profile, not from an estimate by the system.',
      'The Performance page compares these minutes with the minutes actually logged over 7 days.',
      'A negative gap means the week is shorter than what you declared.',
    ],
  },
  'alerte-charge': {
    titre: 'Understanding a load alert',
    resume:
      'An alert points to a cluster of hard efforts. It does not make a diagnosis and does not replace your coach’s advice.',
    etapes: [
      'Two sessions at 8 or more in the last 7 days trigger an alert.',
      'A load more than 30% above the previous 7 days triggers the other alert.',
      'Sessions without a perceived effort do not count in these calculations.',
    ],
  },
  'trois-allures': {
    titre: 'Easy, moderate, long',
    resume: 'A clear week mixes mostly easy sessions, some moderate work and a longer run. No pace is imposed.',
    etapes: [
      'Easy: effort 3 or 4, enough to talk.',
      'Moderate: effort 6 or 7, over a shorter duration.',
      'Long: the duration grows, the effort stays easy. Distance is not a target set by the app.',
    ],
  },
  'seance-piste': {
    titre: 'Logging a track session',
    resume:
      'A track session is logged like any other: distance, duration, perceived effort. The app does not make up lap times.',
    etapes: [
      'Add up the distance you actually ran, warm-up included if you count it.',
      'The duration is that of the session, not a made-up 400 m time.',
      'The perceived effort describes the hardest part, and you can add detail in how it felt.',
    ],
  },
  'seance-trail': {
    titre: 'Logging a trail run',
    resume: 'On trails, elevation gain and duration say more than a flat pace. The log keeps the elevation you enter.',
    etapes: [
      'Enter the elevation gain you measured, or leave it empty if you do not have it.',
      'The perceived effort takes the terrain into account. The same pace does not cost the same uphill.',
      'No reference speed is calculated for you.',
    ],
  },
};

/** Le module dans la langue de la page : le catalogue français, ou sa traduction anglaise. */
export function moduleDansLaLangue(module: ModuleAcademie, langue: Locale = defaultLocale): ModuleAcademie {
  const traduit = langue === 'en' ? (MODULES_EN[module.id] ?? LECONS_PARCOURS_EN[module.id]) : undefined;
  return typographierPour(langue, traduit ? { ...module, ...traduit } : module);
}

/** Suites de modules, dans leur ordre de lecture. Chaque module est dans un seul parcours. */
export const PARCOURS = [
  { id: 'charge', modules: ['lire-leffort', 'volume-declare', 'alerte-charge'] },
  { id: 'seances', modules: ['trois-allures', 'seance-piste', 'seance-trail'] },
  ...PARCOURS_FORMATION,
] as const;

export function forfaitMinimumDuModule(module: ModuleAcademie): ForfaitAcademie {
  return module.forfaitMinimum ?? 'free';
}

export function moduleAutorise(module: ModuleAcademie, forfait: ForfaitAcademie): boolean {
  return forfaitCouvre(forfait, forfaitMinimumDuModule(module));
}

export type ParcoursId = (typeof PARCOURS)[number]['id'];

/** Essais gardés par quiz et par personne ; au-delà, elle les efface pour recommencer. */
export const ESSAIS_QUIZ_MAX = 50;

export interface AvancementParcours {
  id: ParcoursId;
  /** Modules proposés au profil, dans l'ordre du parcours. */
  modules: ModuleAcademie[];
  lus: number;
  /** Quiz dont un essai n'a que des bonnes réponses. */
  sansErreur: number;
}

/**
 * Avancement par parcours. Seuls les modules proposés au profil comptent : un parcours sans aucun module proposé n'est pas
 * rendu, plutôt que montré à zéro.
 */
export function avancementParParcours(
  profil: ProfilAcademie | null,
  lus: ReadonlySet<string>,
  sansErreur: ReadonlySet<string>,
  forfait: ForfaitAcademie = 'human-coach',
): AvancementParcours[] {
  const proposes = modulesProposes(profil, forfait);
  return PARCOURS.map((parcours) => {
    const modules = proposes.filter((module) => (parcours.modules as readonly string[]).includes(module.id));
    const compter = (faits: ReadonlySet<string>) => modules.filter((module) => faits.has(module.id)).length;
    return { id: parcours.id, modules, lus: compter(lus), sansErreur: compter(sansErreur) };
  }).filter((parcours) => parcours.modules.length > 0);
}

export function idsTermines(brut: string): string[] {
  const connus = new Set(MODULES.map((module) => module.id));
  const vus = new Set<string>();
  const ids: string[] = [];
  for (const morceau of brut.split(/\s+/)) {
    if (!connus.has(morceau) || vus.has(morceau)) continue;
    vus.add(morceau);
    ids.push(morceau);
  }
  return ids;
}

export function moduleParId(id: string): ModuleAcademie | undefined {
  return MODULES.find((module) => module.id === id);
}

export function moduleVisible(module: ModuleAcademie, profil: ProfilAcademie | null): boolean {
  const disciplineOk =
    module.disciplines.includes('toutes') ||
    (profil !== null && module.disciplines.includes(profil.discipline as DisciplineAcademie));
  if (!disciplineOk) return false;
  if (module.niveaux.includes('tous')) return true;
  const rang = ORDRE_NIVEAU.indexOf((profil?.niveau ?? 'debut') as (typeof ORDRE_NIVEAU)[number]);
  const plafond = rang === -1 ? 0 : rang;
  return module.niveaux.some((niveau) => {
    const place = ORDRE_NIVEAU.indexOf(niveau as (typeof ORDRE_NIVEAU)[number]);
    return place !== -1 && place <= plafond;
  });
}

export function modulesProposes(
  profil: ProfilAcademie | null,
  forfait: ForfaitAcademie = 'human-coach',
): ModuleAcademie[] {
  return MODULES.filter((module) => moduleVisible(module, profil) && moduleAutorise(module, forfait));
}

/** Modules lus qui sont encore proposés au profil actuel. Un module devenu hors profil ne compte plus. */
export function nombreModulesLus(
  modulesTermines: string,
  profil: ProfilAcademie | null,
  forfait: ForfaitAcademie = 'human-coach',
): number {
  const lus = new Set(idsTermines(modulesTermines));
  return modulesProposes(profil, forfait).filter((module) => lus.has(module.id)).length;
}

/** Ce qu’il reste à faire avant de pouvoir marquer le module. `pret` suit les mêmes règles que la décision. */
export function suiteDuModule(
  module: ModuleAcademie,
  profil: ProfilAcademie | null,
  aUneSeanceAvecRpe: boolean,
): SuiteModule {
  if (!profil) {
    return {
      manque: 'profil',
      pret: false,
      message: 'La progression est gardée sur votre profil de coureur.',
      href: '/mon-espace/onboarding',
      lien: 'Remplir le profil de coureur',
    };
  }
  if (module.exigence === 'rpe' && !aUneSeanceAvecRpe) {
    return {
      manque: 'rpe',
      pret: false,
      message: 'Ce module se valide après une séance dont l’effort ressenti est noté.',
      href: '/mon-espace/sorties/nouvelle',
      lien: 'Noter une séance',
    };
  }
  return { manque: null, pret: true, message: '', href: '', lien: '' };
}

/** Décide la nouvelle liste de modules lus. Relire un module déjà lu ne change rien. */
export function deciderProgression(entree: {
  modulesTermines: string;
  moduleId: string;
  profil: ProfilAcademie | null;
  aUneSeanceAvecRpe: boolean;
  forfait?: ForfaitAcademie;
}): Resultat<string> {
  const choisi = moduleParId(entree.moduleId);
  if (!choisi) return echec([{ champ: 'module', message: 'Ce module n’existe pas.' }]);
  if (!moduleVisible(choisi, entree.profil)) {
    return echec([{ champ: 'module', message: 'Ce module n’est pas proposé pour votre discipline ou votre niveau.' }]);
  }
  if (entree.forfait && !moduleAutorise(choisi, entree.forfait)) {
    return echec([{ champ: 'module', message: 'Ce module demande un forfait plus élevé.' }]);
  }
  const suite = suiteDuModule(choisi, entree.profil, entree.aUneSeanceAvecRpe);
  if (!suite.pret) return echec([{ champ: 'module', message: suite.message }]);
  const ids = idsTermines(entree.modulesTermines);
  if (!ids.includes(choisi.id)) ids.push(choisi.id);
  return reussi(ids.join(' '));
}
