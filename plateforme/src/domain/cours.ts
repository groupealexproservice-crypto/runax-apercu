/**
 * Vidéothèque : catalogue, filtres combinables, recherche, tri et progression par leçon.
 * Le contenu des cours vit dans src/content/cours : ce module ne connaît que leur forme.
 */
import type { RefVideo } from './videos/types';

export const disciplinesCours = ['toutes', 'piste', 'route', 'trail'] as const;
export const themesCours = [
  'prise-en-main',
  'technique',
  'steeple-piste',
  'route',
  'trail',
  'renforcement',
  'mobilite',
  'recuperation',
  'prevention',
] as const;
export const niveauxCours = ['tous', 'debutant', 'intermediaire', 'avance'] as const;
export const durees = ['courte', 'moyenne', 'longue'] as const;
export const tris = ['recommande', 'duree', 'recent', 'alphabetique'] as const;

export type DisciplineCours = (typeof disciplinesCours)[number];
export type ThemeCours = (typeof themesCours)[number];
export type NiveauCours = (typeof niveauxCours)[number];
export type Duree = (typeof durees)[number];
export type Tri = (typeof tris)[number];

export const libelles = {
  discipline: { toutes: 'Toutes disciplines', piste: 'Piste', route: 'Route', trail: 'Trail' },
  theme: {
    'prise-en-main': 'Prise en main',
    technique: 'Technique de course',
    'steeple-piste': 'Steeple et piste',
    route: 'Route',
    trail: 'Trail',
    renforcement: 'Renforcement',
    mobilite: 'Mobilité',
    recuperation: 'Récupération',
    prevention: 'Prévention',
  },
  niveau: {
    tous: 'Tous niveaux',
    debutant: 'Débutant',
    intermediaire: 'Intermédiaire',
    avance: 'Avancé',
  },
  duree: { courte: 'Moins de 15 min', moyenne: '15 à 30 min', longue: 'Plus de 30 min' },
  tri: {
    recommande: 'Ordre conseillé',
    duree: 'Plus courts d’abord',
    recent: 'Plus récents',
    alphabetique: 'De A à Z',
  },
} as const;

export interface Chapitre {
  debutS: number;
  titre: string;
}

export interface Lecon {
  slug: string;
  titre: string;
  resume: string;
  dureeMin: number;
  video: RefVideo;
  chapitres: Chapitre[];
  /** Texte de la leçon : transcription de la vidéo, ou script tant qu'elle n'est pas tournée. */
  transcription: string[];
}

/** Ce que le catalogue connaît d'un cours : assez pour filtrer, chercher et trier. */
export interface CoursFiltrable {
  slug: string;
  titre: string;
  resume: string;
  discipline: DisciplineCours;
  theme: ThemeCours;
  niveau: NiveauCours;
  ordre: number;
  publieLe: string;
  lecons: Pick<Lecon, 'slug' | 'titre' | 'resume' | 'dureeMin'>[];
}

export interface CoursResume extends CoursFiltrable {
  lecons: Lecon[];
}

export const dureeTotale = (c: { lecons: readonly { dureeMin: number }[] }) =>
  c.lecons.reduce((t, l) => t + l.dureeMin, 0);

export function trancheDuree(minutes: number): Duree {
  if (minutes < 15) return 'courte';
  if (minutes <= 30) return 'moyenne';
  return 'longue';
}

export interface Criteres {
  discipline: DisciplineCours | null;
  theme: ThemeCours | null;
  niveau: NiveauCours | null;
  duree: Duree | null;
  recherche: string;
  tri: Tri;
}

export const criteresVides: Criteres = {
  discipline: null,
  theme: null,
  niveau: null,
  duree: null,
  recherche: '',
  tri: 'recommande',
};

/** Minuscules sans accents, pour une recherche tolérante. */
export const normaliser = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

function correspond(c: CoursFiltrable, k: Criteres): boolean {
  // Un cours « toutes disciplines » sert chaque discipline ; un cours « tous niveaux » chaque niveau.
  if (k.discipline && c.discipline !== k.discipline && c.discipline !== 'toutes') return false;
  if (k.theme && c.theme !== k.theme) return false;
  if (k.niveau && c.niveau !== k.niveau && c.niveau !== 'tous') return false;
  if (k.duree && trancheDuree(dureeTotale(c)) !== k.duree) return false;
  const mots = normaliser(k.recherche).split(/\s+/).filter(Boolean);
  if (mots.length) {
    const texte = normaliser(
      [
        c.titre,
        c.resume,
        libelles.theme[c.theme],
        libelles.discipline[c.discipline],
        ...c.lecons.flatMap((l) => [l.titre, l.resume]),
      ].join(' '),
    );
    if (!mots.every((m) => texte.includes(m))) return false;
  }
  return true;
}

export function filtrer<T extends CoursFiltrable>(catalogue: readonly T[], k: Criteres): T[] {
  const garde = catalogue.filter((c) => correspond(c, k));
  const parOrdre = (a: T, b: T) => a.ordre - b.ordre || a.titre.localeCompare(b.titre, 'fr');
  const comparer: Record<Tri, (a: T, b: T) => number> = {
    recommande: parOrdre,
    duree: (a, b) => dureeTotale(a) - dureeTotale(b) || parOrdre(a, b),
    recent: (a, b) => (a.publieLe < b.publieLe ? 1 : a.publieLe > b.publieLe ? -1 : parOrdre(a, b)),
    alphabetique: (a, b) => a.titre.localeCompare(b.titre, 'fr'),
  };
  return [...garde].sort(comparer[k.tri]);
}

const estUn = <T extends string>(liste: readonly T[], v: string | null): v is T =>
  v !== null && (liste as readonly string[]).includes(v);

/** Critères lus depuis l'adresse (?discipline=trail&q=cote…) : un lien partagé garde les filtres. */
export function lireCriteres(search: string): Criteres {
  const p = new URLSearchParams(search);
  const v = (cle: string) => p.get(cle);
  return {
    discipline: estUn(disciplinesCours, v('discipline'))
      ? (v('discipline') as DisciplineCours)
      : null,
    theme: estUn(themesCours, v('theme')) ? (v('theme') as ThemeCours) : null,
    niveau: estUn(niveauxCours, v('niveau')) ? (v('niveau') as NiveauCours) : null,
    duree: estUn(durees, v('duree')) ? (v('duree') as Duree) : null,
    recherche: (v('q') ?? '').slice(0, 80),
    tri: estUn(tris, v('tri')) ? (v('tri') as Tri) : 'recommande',
  };
}

export function ecrireCriteres(k: Criteres): string {
  const p = new URLSearchParams();
  if (k.discipline) p.set('discipline', k.discipline);
  if (k.theme) p.set('theme', k.theme);
  if (k.niveau) p.set('niveau', k.niveau);
  if (k.duree) p.set('duree', k.duree);
  if (k.recherche.trim()) p.set('q', k.recherche.trim());
  if (k.tri !== 'recommande') p.set('tri', k.tri);
  const s = p.toString();
  return s ? `?${s}` : '';
}

/* ---------- Progression dans les cours ---------- */

export interface EtatLecon {
  positionS: number;
  terminee: boolean;
  maj: string;
}
export type EtatCours = Record<string, EtatLecon>;
export interface ProgressionCours {
  version: 1;
  cours: Record<string, EtatCours>;
  derniere: { cours: string; lecon: string } | null;
}
export const progressionVide = (): ProgressionCours => ({ version: 1, cours: {}, derniere: null });

/** Une leçon est terminée à la fin de la vidéo, ou passé 90 % de sa durée. */
export const SEUIL_TERMINEE = 0.9;

export function enregistrerPosition(
  p: ProgressionCours,
  cours: string,
  lecon: string,
  positionS: number,
  dureeS: number | null,
  maj: string,
): ProgressionCours {
  const atteint = dureeS !== null && dureeS > 0 && positionS / dureeS >= SEUIL_TERMINEE;
  const finie = (p.cours[cours]?.[lecon]?.terminee ?? false) || atteint;
  // Arrivée à la fin, la leçon reprendra au début ; sinon, à la position atteinte.
  const position = atteint ? 0 : positionS;
  return {
    version: 1,
    cours: {
      ...p.cours,
      [cours]: {
        ...p.cours[cours],
        [lecon]: { positionS: Math.max(0, Math.floor(position)), terminee: finie, maj },
      },
    },
    derniere: { cours, lecon },
  };
}

export function marquerTerminee(
  p: ProgressionCours,
  cours: string,
  lecon: string,
  maj: string,
): ProgressionCours {
  return {
    ...p,
    cours: {
      ...p.cours,
      [cours]: { ...p.cours[cours], [lecon]: { positionS: 0, terminee: true, maj } },
    },
    derniere: { cours, lecon },
  };
}

export interface Reprise<L = Lecon> {
  lecon: L;
  positionS: number;
  /** « commencer », « reprendre » ou « revoir » quand tout est fini. */
  action: 'commencer' | 'reprendre' | 'revoir';
}

/** Où reprendre un cours : la leçon commencée, sinon la première non terminée. */
export function reprise<L extends Pick<Lecon, 'slug'>>(
  c: { lecons: readonly L[] },
  etat: EtatCours | undefined,
): Reprise<L> | null {
  const premiere = c.lecons[0];
  if (!premiere) return null;
  if (!etat || Object.keys(etat).length === 0)
    return { lecon: premiere, positionS: 0, action: 'commencer' };
  const enCours = [...c.lecons]
    .filter((l) => etat[l.slug] && !etat[l.slug]?.terminee && (etat[l.slug]?.positionS ?? 0) > 0)
    .sort((a, b) => ((etat[a.slug]?.maj ?? '') < (etat[b.slug]?.maj ?? '') ? 1 : -1))[0];
  if (enCours)
    return { lecon: enCours, positionS: etat[enCours.slug]?.positionS ?? 0, action: 'reprendre' };
  const suivante = c.lecons.find((l) => !etat[l.slug]?.terminee);
  if (suivante) return { lecon: suivante, positionS: 0, action: 'reprendre' };
  return { lecon: premiere, positionS: 0, action: 'revoir' };
}

export const leconsTerminees = (
  c: { lecons: readonly Pick<Lecon, 'slug'>[] },
  etat: EtatCours | undefined,
) => c.lecons.filter((l) => etat?.[l.slug]?.terminee).length;

export function formaterMinutesSecondes(s: number): string {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
