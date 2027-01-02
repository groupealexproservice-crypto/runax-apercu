import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  avancementParParcours,
  moduleDansLaLangue,
  MODULES,
  modulesProposes,
  PARCOURS,
  type ModuleAcademie,
} from '@/lib/domain/academie';
import { corrigerEssai, sectionEducative } from '@/lib/domain/academie-progression';
import { locales } from '@/lib/i18n/locales';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { QUIZ } from '@/lib/serveur/academie-questions';
import { RESTE_FRANCAIS } from '../partages/reste-francais';

/** Quiz de l'Académie : ses questions, ses textes, et la garde des bonnes réponses. Essais : tests/partages/academie-serveur.ts. */
const RACINE = path.resolve(import.meta.dirname, '../..');
const quizDe = (lecon: ModuleAcademie) => {
  const quiz = QUIZ[lecon.id];
  if (!quiz) throw new Error(`Module sans quiz : ${lecon.id}`);
  return quiz;
};
const catalogueDe = (lecon: ModuleAcademie) => ({
  version: quizDe(lecon).version,
  sections: [
    {
      id: lecon.id,
      titre: { fr: lecon.titre, en: moduleDansLaLangue(lecon, 'en').titre },
      contenu: { fr: lecon.resume, en: moduleDansLaLangue(lecon, 'en').resume },
      prerequis: [],
      quiz: quizDe(lecon).questions,
    },
  ],
});

describe('questions des quiz', () => {
  it('chaque module publié a son quiz, et aucun quiz ne vise un module absent', () => {
    expect(Object.keys(QUIZ)).toEqual(MODULES.map(({ id }) => id));
  });

  it.each(MODULES)('$id : complet dans les deux langues, tiré du module, et corrigé par le moteur', (lecon) => {
    const { questions, version } = quizDe(lecon);
    expect(questions.length).toBeGreaterThanOrEqual(3);
    const catalogue = catalogueDe(lecon);
    for (const langue of locales) expect(sectionEducative(catalogue, lecon.id, langue)).not.toBeNull();
    for (const question of questions) {
      expect(question.choix.length, question.id).toBeGreaterThanOrEqual(3);
      expect(question.source === 'resume' || question.source in lecon.etapes, question.id).toBe(true);
      const textes = [question.texte, question.explication, ...question.choix.map(({ texte }) => texte)];
      for (const { fr, en } of textes) {
        expect(fr.trim() && en.trim(), question.id).not.toBe('');
        expect(en, question.id).not.toMatch(RESTE_FRANCAIS);
      }
      // Deux choix ne se lisent jamais pareil : la question aurait deux bonnes réponses.
      for (const langue of locales)
        expect(new Set(question.choix.map(({ texte }) => texte[langue])).size).toBe(question.choix.length);
    }
    const justes = Object.fromEntries(questions.map(({ id, correcte }) => [id, correcte]));
    const essai = { section: lecon.id, version, reponses: justes };
    expect(corrigerEssai(catalogue, essai)).toEqual({ correctes: questions.length, total: questions.length });
  });

  // Une clé, une question ou un choix qui change sans nouvelle version ferait relire un essai en cours avec d'autres questions.
  it('les questions et les choix de chaque version ne changent pas', () => {
    const contrat = Object.fromEntries(
      Object.entries(QUIZ).map(([id, { version, questions }]) => [
        `${id} ${version}`,
        questions.map((q) => `${q.id}: ${q.choix.map((c) => (c.id === q.correcte ? `[${c.id}]` : c.id)).join(' ')}`),
      ]),
    );
    expect(contrat).toEqual({
      'lire-leffort 1': [
        'calcul-charge: 45 [200] 8',
        'effort-facile: [de-1-a-4] de-5-a-7 de-8-a-10',
        'sans-effort: estimee effacee [gardee]',
      ],
      'volume-declare 1': [
        'origine-volume: semaines [profil] age',
        'ecart-negatif: [moins-30] plus-30 somme',
        'sens-volume: chrono distance [minutes]',
      ],
      'alerte-charge 1': [
        'hausse-charge: 510 600 [700]',
        'efforts-eleves: [alerte] rien annule',
        'sens-alerte: blessure [concentration] arret',
      ],
      'trois-allures 1': [
        'majorite-facile: soutenues longues [faciles]',
        'sortie-longue: [duree] effort allure',
        'effort-soutenu: 3-ou-4 [6-ou-7] 9-ou-10',
      ],
      'seance-piste 1': [
        'distance-piste: 3-2-km [5-2-km] 2-4-km',
        'duree-piste: [seance] meilleur-tour moyenne',
        'effort-piste: echauffement moyenne [repetitions]',
      ],
      'seance-trail 1': [
        'denivele-inconnu: zero [vide] hasard',
        'allure-montee: [augmente] identique diminue',
        'repere-trail: allure-plat vitesse [denivele-duree]',
      ],
      'technique-cadence 1': [
        'cadence-definition: [pas-minute] km-heure foulee-m',
        'correction-unique: tout [un-seul] ignorer',
        'douleur-technique: forcer [arreter] cadence',
      ],
      'echauffement-retour 1': [
        'debut-echauffement: [plus-lent] sprint rien',
        'retour-calme: sprint-final [progressif] arret-net',
        'minutes-journal: ignorees [comptent] double',
      ],
      'recuperation-generale 1': [
        'semaine-allegee: loi [repere] interdit',
        'fatigue-deux-jours: ignorer [serieux] course',
        'pas-diagnostic: diagnostic [avis] arret',
      ],
      'nutrition-autour-effort 1': [
        'avant-longue: [glucides] jeune proteines',
        'pendant-heure: rien [pendant] alcool',
        'boire-perte: exces [limiter] zero',
      ],
      'preparation-physique 1': [
        'deux-seances: obligation [repere] interdit',
        'exercice-douloureux: forcer [pas-forcer] ignorer',
        'charge-renfo: nulle [semaine] remplace',
      ],
      'preparation-mentale 1': [
        'decouper: illisible [lisible] interdit',
        'ralentir: interdit [permis] echec',
        'pas-therapie: therapie [module] classement',
      ],
    });
  });
});

describe('garde des bonnes réponses', () => {
  const importsDe = (fichier: string): string[] => {
    const texte = readFileSync(fichier, 'utf8');
    return [...texte.matchAll(/^(?:import|export)\s(?!type\b)[^;]*?from '([^']+)'/gm)].flatMap(([, source = '']) => {
      const base = source.startsWith('@/')
        ? path.join(RACINE, source.slice(2))
        : source.startsWith('.')
          ? path.resolve(path.dirname(fichier), source)
          : null;
      if (base === null) return [];
      return ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((fin) => base + fin).filter((f) => fichiers.has(f));
    });
  };
  const fichiers = new Set(
    ['app', 'components', 'lib'].flatMap((dossier) =>
      readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
        .filter((nom) => /\.tsx?$/.test(nom))
        .map((nom) => path.join(RACINE, dossier, nom)),
    ),
  );

  it('aucun composant du navigateur n’importe les questions, même de loin', () => {
    const cible = path.join(RACINE, 'lib/serveur/academie-questions.ts');
    const debut = (fichier: string) => readFileSync(fichier, 'utf8').trimStart();
    const navigateur = [...fichiers].filter((fichier) => /^['"]use client['"]/.test(debut(fichier)));
    expect(navigateur.length).toBeGreaterThan(50);
    const vus = new Set(navigateur);
    for (const fichier of vus) {
      for (const suivant of importsDe(fichier)) {
        // Une action serveur n'envoie au navigateur que sa référence : son code et ses imports restent sur le serveur.
        if (!/^['"]use server['"]/.test(debut(suivant))) vus.add(suivant);
      }
    }
    expect(vus.has(path.join(RACINE, 'components/academie/Quiz.tsx'))).toBe(true);
    expect(vus.has(cible)).toBe(false);
  });

  it('la vue d’un quiz ne porte ni bonne réponse, ni explication, ni source', () => {
    for (const lecon of MODULES) {
      const vue = JSON.stringify(sectionEducative(catalogueDe(lecon), lecon.id, 'fr')?.quiz);
      for (const question of quizDe(lecon).questions) {
        expect(vue).toContain(question.texte.fr);
        expect(vue).not.toContain(question.explication.fr);
      }
      expect(vue).not.toMatch(/correcte|explication|source/);
    }
  });
});

describe('parcours', () => {
  it('chaque module est dans un seul parcours, dans l’ordre du catalogue', () => {
    expect(PARCOURS.flatMap(({ modules }) => [...modules])).toEqual(MODULES.map(({ id }) => id));
  });

  it('ne compte que les modules proposés au profil, et tait un parcours vide', () => {
    const lus = new Set(['lire-leffort', 'seance-piste']);
    const debutant = avancementParParcours({ discipline: 'route', niveau: 'debut' }, lus, new Set());
    expect(debutant).toMatchObject([
      { id: 'charge', lus: 1, sansErreur: 0 },
      { id: 'debutant', lus: 0, sansErreur: 0 },
    ]);
    expect(debutant[0]?.modules).toHaveLength(3);
    expect(debutant[1]?.modules).toHaveLength(2);
    const pistard = { discipline: 'piste', niveau: 'confirme' };
    const avance = avancementParParcours(pistard, lus, new Set(['trois-allures', 'seance-trail']));
    expect(avance).toMatchObject([
      { id: 'charge', lus: 1, sansErreur: 0 },
      { id: 'seances', lus: 1, sansErreur: 1 },
      { id: 'debutant', lus: 0, sansErreur: 0 },
      { id: 'intermediaire', lus: 0, sansErreur: 0 },
      { id: 'avance', lus: 0, sansErreur: 0 },
    ]);
    expect(avance.flatMap(({ modules }) => modules)).toEqual(modulesProposes(pistard));
    expect(avancementParParcours(null, new Set(), new Set()).map(({ id }) => id)).toEqual(['charge', 'debutant']);
  });
});

describe('textes de l’Académie', () => {
  const feuilles = (valeur: unknown, chemin = ''): [string, string][] =>
    typeof valeur === 'string'
      ? [[chemin, valeur]]
      : Object.entries(valeur as object).flatMap(([cle, v]) => feuilles(v, chemin ? `${chemin}.${cle}` : cle));
  const marques = (texte: string) => [...texte.matchAll(/\{\w+\}|<\w+>/g)].map(([marque]) => marque).sort();

  it('ont la même forme et les mêmes marques dans les deux langues, sans reste de français', () => {
    const francais = new Map(feuilles(textesAcademie.fr));
    const anglais = new Map(feuilles(textesAcademie.en));
    expect([...anglais.keys()]).toEqual([...francais.keys()]);
    for (const [cle, texte] of anglais) {
      expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
      expect(texte, cle).not.toBe(francais.get(cle));
      expect(marques(texte), cle).toEqual(marques(francais.get(cle) ?? ''));
    }
  });

  it('n’annoncent ni certificat, ni formation reconnue, ni vidéo', () => {
    for (const langue of locales) {
      const phrases = feuilles(textesAcademie[langue]).filter(([, texte]) =>
        /certifi|reconnue|recogni|vidéo|video/i.test(texte),
      );
      expect(phrases.map(([cle]) => cle).sort()).toEqual([
        'quiz.portee',
        'vitrine.limites.0',
        'vitrine.limites.1',
        'vitrine.production.0',
      ]);
      for (const [cle, texte] of phrases) expect(texte, cle).toMatch(/Aucun|Ce n’est ni|^No |is not a/);
    }
  });
});
