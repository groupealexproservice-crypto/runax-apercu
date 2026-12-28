/**
 * Moteur pur des quiz de l'Académie : vue sans clé de correction, puis correction. Il ne garde rien et ne lit pas le
 * journal. Les questions publiées sont dans lib/serveur/academie-questions.ts, les essais dans lib/serveur/academie.ts.
 */
type Langue = 'fr' | 'en';
export type Bilingue = Readonly<Record<Langue, string>>;
type Choix = { id: string; texte: Bilingue };
export type Question = { id: string; texte: Bilingue; choix: readonly Choix[]; correcte: string };
type Section = {
  id: string;
  titre: Bilingue;
  contenu: Bilingue;
  prerequis: readonly string[];
  quiz: readonly Question[];
};
export interface CatalogueEducatif {
  version: string;
  sections: readonly Section[];
}
type Lecture = { id: string; section: string; version: string; type: 'lecture' };
type Tentative = { id: string; section: string; version: string; type: 'quiz'; reponses: readonly string[] };
export type EvenementPedagogique = Lecture | Tentative;
type Etat = 'non-lue' | 'lue' | 'terminee';
type Decision = 'accepte' | 'rejeu' | 'bloque' | 'incomplet' | 'invalide' | 'deja-terminee';
type SectionProgression = {
  section: string;
  etat: Etat;
  tentatives: number;
  connaissances: { correctes: number; total: number } | null;
};
type Resultat = {
  version: string | null;
  etat: 'disponible' | 'abstention';
  raison: 'catalogue-incomplet' | 'conflit-rejeu' | null;
  decisions: Decision[];
  sections: SectionProgression[];
};

const identifiant = (id: string): boolean => typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id);
const texteComplet = (t: Bilingue): boolean =>
  !!t && (['fr', 'en'] as const).every((l) => typeof t[l] === 'string' && t[l].trim().length > 0);
const uniques = (ids: readonly string[]): boolean => ids.every(identifiant) && new Set(ids).size === ids.length;

function catalogueComplet(c: CatalogueEducatif): boolean {
  if (
    !c ||
    !identifiant(c.version) ||
    !Array.isArray(c.sections) ||
    !c.sections.length ||
    !uniques(c.sections.map((s: Section) => s.id))
  )
    return false;
  const vus = new Set<string>();
  for (const s of c.sections) {
    if (
      !texteComplet(s.titre) ||
      !texteComplet(s.contenu) ||
      !Array.isArray(s.prerequis) ||
      !uniques(s.prerequis) ||
      s.prerequis.some((p: string) => !vus.has(p)) ||
      !Array.isArray(s.quiz) ||
      !s.quiz.length ||
      !uniques(s.quiz.map((q: Question) => q.id))
    )
      return false;
    for (const q of s.quiz) {
      if (
        !texteComplet(q.texte) ||
        !Array.isArray(q.choix) ||
        q.choix.length < 2 ||
        !uniques(q.choix.map((ch: Choix) => ch.id)) ||
        q.choix.some((ch: Choix) => !texteComplet(ch.texte)) ||
        !q.choix.some((ch: Choix) => ch.id === q.correcte)
      )
        return false;
    }
    vus.add(s.id);
  }
  return true;
}

/** Vue de lecture bilingue : aucune clé de correction ni résultat sportif rendu. */
export function sectionEducative(c: CatalogueEducatif, id: string, langue: Langue) {
  if (!catalogueComplet(c) || (langue !== 'fr' && langue !== 'en')) return null;
  const s = c.sections.find((section) => section.id === id);
  return s
    ? {
        version: c.version,
        section: s.id,
        titre: s.titre[langue],
        contenu: s.contenu[langue],
        prerequis: [...s.prerequis],
        quiz: s.quiz.map((q) => ({
          id: q.id,
          texte: q.texte[langue],
          choix: q.choix.map((ch) => ({ id: ch.id, texte: ch.texte[langue] })),
        })),
      }
    : null;
}

/** Évaluation ordonnée des événements fictifs, sans persistance. Une tentative complète est requise pour toute note. */
export function progressionEducative(c: CatalogueEducatif, evenements: readonly EvenementPedagogique[]): Resultat {
  const abstention = (raison: 'catalogue-incomplet' | 'conflit-rejeu'): Resultat => ({
    version: null,
    etat: 'abstention',
    raison,
    decisions: [],
    sections: [],
  });
  if (!catalogueComplet(c)) return abstention('catalogue-incomplet');
  const sections: SectionProgression[] = c.sections.map((s) => ({
    section: s.id,
    etat: 'non-lue',
    tentatives: 0,
    connaissances: null,
  }));
  const vus = new Map<string, string>();
  const decisions: Decision[] = [];
  for (const e of evenements) {
    if (
      !e ||
      !identifiant(e.id) ||
      !identifiant(e.section) ||
      !identifiant(e.version) ||
      (e.type !== 'lecture' && e.type !== 'quiz') ||
      (e.type === 'quiz' && (!Array.isArray(e.reponses) || !e.reponses.every(identifiant)))
    ) {
      decisions.push('invalide');
      continue;
    }
    const signature = JSON.stringify([e.version, e.section, e.type, e.type === 'quiz' ? e.reponses : null]);
    if (vus.has(e.id)) {
      if (vus.get(e.id) !== signature) return abstention('conflit-rejeu');
      decisions.push('rejeu');
      continue;
    }
    vus.set(e.id, signature);
    const s = c.sections.find((section) => section.id === e.section);
    const p = sections.find((section) => section.section === e.section);
    if (e.version !== c.version || !s || !p) {
      decisions.push('invalide');
      continue;
    }
    if (p.etat === 'terminee') {
      decisions.push('deja-terminee');
      continue;
    }
    if (s.prerequis.some((id) => sections.find((section) => section.section === id)?.etat !== 'terminee')) {
      decisions.push('bloque');
      continue;
    }
    if (e.type === 'lecture') {
      p.etat = 'lue';
      decisions.push('accepte');
      continue;
    }
    if (p.etat !== 'lue') {
      decisions.push('bloque');
      continue;
    }
    if (e.reponses.length !== s.quiz.length) {
      decisions.push('incomplet');
      continue;
    }
    if (s.quiz.some((q, i) => !q.choix.some((ch) => ch.id === e.reponses[i]))) {
      decisions.push('invalide');
      continue;
    }
    p.tentatives++;
    const correctes = s.quiz.filter((q, i) => q.correcte === e.reponses[i]).length;
    p.connaissances = { correctes, total: s.quiz.length };
    if (correctes === s.quiz.length) p.etat = 'terminee';
    decisions.push('accepte');
  }
  return { version: c.version, etat: 'disponible', raison: null, decisions, sections };
}

/**
 * Corrige un essai : un choix par question, d'après le texte lu dans la même page. Null si une réponse manque, si un choix
 * est inconnu ou si l'essai vient d'une autre version : il n'est alors pas compté.
 */
export function corrigerEssai(
  c: CatalogueEducatif,
  essai: { section: string; version: string; reponses: Readonly<Record<string, string>> },
): { correctes: number; total: number } | null {
  const { section, version, reponses } = essai;
  const questions = c.sections.find((s) => s.id === section)?.quiz ?? [];
  const { decisions, sections } = progressionEducative(c, [
    { id: 'lecture', section, version, type: 'lecture' },
    { id: 'essai', section, version, type: 'quiz', reponses: questions.map((q) => reponses[q.id] ?? '') },
  ]);
  if (decisions[1] !== 'accepte') return null;
  return sections.find((s) => s.section === section)?.connaissances ?? null;
}
