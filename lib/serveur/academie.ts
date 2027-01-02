/**
 * Quiz de l'Académie (docs/academie.md) : essais commencés, repris, corrigés et effacés.
 *
 * Confidentialité : un essai se désigne par son module et son numéro, pour la seule personne connectée. Aucune fonction ne lit
 * ceux d'une autre personne, ni pour un coach, ni pour l'équipe. Une bonne réponse et son explication ne quittent le serveur
 * qu'avec la correction d'un essai envoyé.
 */
import {
  ESSAIS_QUIZ_MAX,
  moduleAutorise,
  moduleDansLaLangue,
  moduleParId,
  moduleVisible,
  type ModuleAcademie,
  type ProfilAcademie,
} from '@/lib/domain/academie';
import { forfaitAcademieCourant } from '@/lib/domain/academie-droits';
import { corrigerEssai, sectionEducative, type CatalogueEducatif } from '@/lib/domain/academie-progression';
import type { Locale } from '@/lib/i18n/locales';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { typographierPour } from '@/lib/i18n/typographie';
import { QUIZ, type QuizPublie } from './academie-questions';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { EssaiQuizStocke } from './modele-decrit';

export type RefusQuiz = keyof (typeof textesAcademie)['fr']['refus'];

/** Refus montré à la personne, dans la langue de sa page. */
export class ErreurQuiz extends ErreurMetier {
  readonly raison: RefusQuiz;

  constructor(raison: RefusQuiz) {
    super(textesAcademie.fr.refus[raison]);
    this.raison = raison;
  }

  override dans(langue: Locale): string {
    return textesAcademie[langue].refus[this.raison];
  }
}

interface QuizDuModule {
  lecon: ModuleAcademie;
  quiz: QuizPublie;
  catalogue: CatalogueEducatif;
}

/** Quiz d'un module publié. Null pour un module inconnu. */
function quizDe(moduleId: string): QuizDuModule | null {
  const lecon = moduleParId(moduleId);
  const quiz = lecon && QUIZ[lecon.id];
  if (!quiz) return null;
  const en = moduleDansLaLangue(lecon, 'en');
  const section = {
    id: lecon.id,
    titre: { fr: lecon.titre, en: en.titre },
    contenu: { fr: lecon.resume, en: en.resume },
    prerequis: [],
    quiz: quiz.questions,
  };
  return { lecon, quiz, catalogue: { version: quiz.version, sections: [section] } };
}

/** Questions du quiz d'un module, zéro s'il n'en a pas. */
export const nombreDeQuestions = (moduleId: string): number => quizDe(moduleId)?.quiz.questions.length ?? 0;

/** Ne garde que des questions et des choix de ce quiz : le reste d'un envoi ne s'enregistre jamais. */
function reponsesConnues(quiz: QuizPublie, brutes: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    quiz.questions.flatMap(({ id, choix }) => {
      const choisi = choix.find((c) => c.id === brutes[id]);
      return choisi ? [[id, choisi.id]] : [];
    }),
  );
}

type EssaiCorrige = EssaiQuizStocke & { corrigeLe: string; correctes: number; total: number };
const estCorrige = (essai: EssaiQuizStocke): essai is EssaiCorrige => essai.corrigeLe !== null;

interface EssaisDuQuiz {
  /** Du dernier au premier. */
  corriges: EssaiCorrige[];
  enCours: EssaiQuizStocke | null;
  /** Numéro de l'essai en cours, ou du suivant. */
  numero: number;
}

function ranger(essais: readonly EssaiQuizStocke[]): EssaisDuQuiz {
  const corriges = essais.filter(estCorrige).sort((a, b) => b.numero - a.numero);
  const enCours = essais.find((essai) => !estCorrige(essai)) ?? null;
  return { corriges, enCours, numero: enCours?.numero ?? (corriges[0]?.numero ?? 0) + 1 };
}

async function profilDe(d: Depots, usagerId: string): Promise<ProfilAcademie | null> {
  const profil = await d.profils.de(usagerId);
  return profil && { discipline: profil.discipline, niveau: profil.niveau };
}

/** Où en est la personne dans un quiz, pour la page de l'Académie. */
export interface BilanQuiz {
  questions: number;
  /** Réponses gardées d'un essai en cours ; vide s'il n'y en a pas. */
  gardees: number | null;
  dernier: { correctes: number; total: number } | null;
  /** Un essai n'a que des bonnes réponses. */
  sansErreur: boolean;
}

const BILAN_VIDE: BilanQuiz = { questions: 0, gardees: null, dernier: null, sansErreur: false };

/** Bilan de chaque quiz, par module. Un module jamais essayé a un bilan vide, pas un résultat de zéro. */
export async function bilansDesQuiz(usagerId: string, options?: OptionsStockage): Promise<(id: string) => BilanQuiz> {
  const essais = await stockageDe(options).lire((d) => d.academieEssais.liste({ usagerId }));
  return (moduleId) => {
    const trouve = quizDe(moduleId);
    if (!trouve) return BILAN_VIDE;
    const { corriges, enCours } = ranger(essais.filter((essai) => essai.moduleId === moduleId));
    const [dernier] = corriges;
    return {
      questions: trouve.quiz.questions.length,
      gardees: enCours?.version === trouve.quiz.version ? Object.keys(enCours.reponses).length : null,
      dernier: dernier ? { correctes: dernier.correctes, total: dernier.total } : null,
      sansErreur: corriges.some((essai) => essai.correctes === essai.total),
    };
  };
}

export interface QuestionAffichee {
  id: string;
  texte: string;
  choix: { id: string; texte: string }[];
}

export interface LigneCorrigee {
  id: string;
  question: string;
  reponse: string;
  juste: boolean;
  bonne: string;
  explication: string;
  /** Phrase du module dont vient la question. */
  source: string;
}

export interface PageQuiz {
  /** Dans la langue de la page. */
  lecon: ModuleAcademie;
  /** Faux si le module n'est pas proposé au profil : plus d'essai, mais les anciens se lisent et s'effacent. */
  propose: boolean;
  /** Faux si le forfait actuel n'ouvre pas ce module. */
  autorise: boolean;
  version: string;
  questions: QuestionAffichee[];
  /** Essai commencé, pas encore corrigé. `change` : ses réponses visaient une version précédente et ne sont pas reprises. */
  enCours: { numero: number; commenceLe: string; change: boolean } | null;
  /** Essai à remplir, celui en cours ou le suivant. Vide si le module n'est pas proposé, ou si la limite est atteinte. */
  essai: { numero: number; reponses: Record<string, string> } | null;
  /** Essais corrigés, le dernier d'abord. */
  corriges: { numero: number; correctes: number; total: number; corrigeLe: string }[];
  /** Détail du dernier essai corrigé. Vide si le quiz a changé depuis. */
  detail: LigneCorrigee[];
}

function detailDe({ lecon, quiz }: QuizDuModule, essai: EssaiCorrige, langue: Locale): LigneCorrigee[] {
  if (essai.version !== quiz.version) return [];
  const { resume, etapes } = moduleDansLaLangue(lecon, langue);
  const lignes = quiz.questions.map((question) => {
    const texteDuChoix = (id = '') => question.choix.find((choix) => choix.id === id)?.texte[langue] ?? '';
    const reponse = essai.reponses[question.id];
    return {
      id: question.id,
      question: question.texte[langue],
      reponse: texteDuChoix(reponse),
      juste: reponse === question.correcte,
      bonne: texteDuChoix(question.correcte),
      explication: question.explication[langue],
      source: question.source === 'resume' ? resume : (etapes[question.source] ?? resume),
    };
  });
  return typographierPour(langue, lignes);
}

/** Page d'un quiz, pour la personne connectée. Null si le module n'existe pas. */
export async function quizPour(
  usagerId: string,
  moduleId: string,
  langue: Locale,
  options?: OptionsStockage,
): Promise<PageQuiz | null> {
  const trouve = quizDe(moduleId);
  const vue = trouve && sectionEducative(trouve.catalogue, moduleId, langue);
  if (!vue) return null;
  const { lecon, quiz } = trouve;
  const [essais, profil] = await stockageDe(options).lire(async (d) => [
    await d.academieEssais.liste({ usagerId, moduleId }),
    await profilDe(d, usagerId),
  ]);
  const { corriges, enCours, numero } = ranger(essais);
  const propose = moduleVisible(lecon, profil);
  const autorise = moduleAutorise(lecon, forfaitAcademieCourant(usagerId));
  const ouvert = propose && autorise;
  const change = enCours !== null && enCours.version !== quiz.version;
  const [dernier] = corriges;
  return {
    lecon: moduleDansLaLangue(lecon, langue),
    propose,
    autorise,
    version: vue.version,
    questions: ouvert ? typographierPour(langue, vue.quiz) : [],
    enCours: enCours && { numero, commenceLe: enCours.commenceLe, change },
    essai: ouvert && numero <= ESSAIS_QUIZ_MAX ? { numero, reponses: change ? {} : (enCours?.reponses ?? {}) } : null,
    corriges: corriges.map((essai) => ({
      numero: essai.numero,
      correctes: essai.correctes,
      total: essai.total,
      corrigeLe: essai.corrigeLe,
    })),
    detail: dernier ? detailDe(trouve, dernier, langue) : [],
  };
}

export interface SaisieEssai {
  moduleId: string;
  /** Numéro et version affichés sur la page que la personne avait sous les yeux. */
  numero: number;
  version: string;
  reponses: Readonly<Record<string, string>>;
}

/**
 * Geste sur un essai. Le compte est verrouillé : deux envois passent l'un après l'autre, et le second lit le premier. Un essai
 * déjà corrigé est rendu tel quel, sans regarder la version ni la limite.
 */
async function surLEssai<T>(
  usagerId: string,
  saisie: SaisieEssai,
  options: OptionsStockage | undefined,
  geste: (essai: {
    deja: EssaiCorrige | null;
    trouve: QuizDuModule;
    ecrire: (reponses: Record<string, string>, resultat?: { correctes: number; total: number }) => Promise<void>;
  }) => Promise<T>,
): Promise<T> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId, { sansCle: true }))) throw new ErreurQuiz('compte');
    const trouve = quizDe(saisie.moduleId);
    if (!trouve) throw new ErreurQuiz('inconnu');
    const cle = { usagerId, moduleId: saisie.moduleId };
    const { corriges, enCours, numero } = ranger(await d.academieEssais.liste(cle));
    const deja = corriges.find((essai) => essai.numero === saisie.numero) ?? null;
    if (!deja) {
      if (!moduleVisible(trouve.lecon, await profilDe(d, usagerId))) throw new ErreurQuiz('horsProfil');
      if (!moduleAutorise(trouve.lecon, forfaitAcademieCourant(usagerId))) throw new ErreurQuiz('forfait');
      if (saisie.version !== trouve.quiz.version) throw new ErreurQuiz('change');
      if (saisie.numero !== numero) throw new ErreurQuiz('perime');
      if (numero > ESSAIS_QUIZ_MAX) throw new ErreurQuiz('limite');
    }
    return geste({
      deja,
      trouve,
      ecrire: async (reponses, resultat) => {
        await d.academieEssais.enregistrer({
          ...cle,
          numero,
          version: trouve.quiz.version,
          reponses,
          commenceLe: enCours?.version === trouve.quiz.version ? enCours.commenceLe : instant,
          corrigeLe: resultat ? instant : null,
          correctes: resultat?.correctes ?? null,
          total: resultat?.total ?? null,
        });
      },
    });
  });
}

/** Garde les réponses déjà choisies, sans rien corriger ni dire laquelle est juste. */
export async function garderReponses(usagerId: string, saisie: SaisieEssai, options?: OptionsStockage): Promise<void> {
  await surLEssai(usagerId, saisie, options, async ({ deja, trouve, ecrire }) => {
    if (deja) throw new ErreurQuiz('corrige');
    const reponses = reponsesConnues(trouve.quiz, saisie.reponses);
    if (Object.keys(reponses).length === 0) throw new ErreurQuiz('vide');
    await ecrire(reponses);
  });
}

export type IssueEssai = { correctes: number; total: number } | { manquantes: string[] };

/**
 * Corrige un essai complet et le garde. Une question sans réponse est nommée, et rien n'est gardé. Un second envoi du même essai
 * rend le premier résultat, même avec d'autres réponses : la correction a déjà été montrée.
 */
export async function envoyerEssai(
  usagerId: string,
  saisie: SaisieEssai,
  options?: OptionsStockage,
): Promise<IssueEssai> {
  return surLEssai(usagerId, saisie, options, async ({ deja, trouve, ecrire }) => {
    if (deja) return { correctes: deja.correctes, total: deja.total };
    const { quiz, catalogue, lecon } = trouve;
    const reponses = reponsesConnues(quiz, saisie.reponses);
    const resultat = corrigerEssai(catalogue, { section: lecon.id, version: quiz.version, reponses });
    if (!resultat) return { manquantes: quiz.questions.map(({ id }) => id).filter((id) => !(id in reponses)) };
    await ecrire(reponses, resultat);
    return resultat;
  });
}

/** Efface les essais de la personne pour ce quiz, en cours ou corrigés. Vrai s'il y en avait. */
export async function effacerEssais(usagerId: string, moduleId: string, options?: OptionsStockage): Promise<boolean> {
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    return (await d.academieEssais.supprimer({ usagerId, moduleId })) > 0;
  });
}

/** Essais de la personne, pour son export : le texte des questions et de ses choix tant que le quiz n'a pas changé. */
export async function quizPourExport(d: Depots, usagerId: string) {
  const essais = await d.academieEssais.liste({ usagerId });
  return essais.map(({ moduleId, version, reponses, ...essai }) => {
    const trouve = quizDe(moduleId);
    const questions = trouve?.quiz.version === version ? trouve.quiz.questions : [];
    return {
      module: trouve?.lecon.titre ?? moduleId,
      essai: essai.numero,
      version,
      commenceLe: essai.commenceLe,
      corrigeLe: essai.corrigeLe,
      bonnesReponses: essai.correctes,
      questions: essai.total,
      reponses: Object.entries(reponses).map(([id, choix]) => {
        const question = questions.find((q) => q.id === id);
        return {
          question: question?.texte.fr ?? id,
          reponse: question?.choix.find((c) => c.id === choix)?.texte.fr ?? choix,
        };
      }),
    };
  });
}
