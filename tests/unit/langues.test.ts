Warning: truncated output (original token count: 42448)
Total output lines: 3234

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { CATEGORIES_PARTAGE } from '@/lib/domain/partages-suivi';
import path from 'node:path';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import { FormulaireDecision } from '@/components/administration/FormulaireDecision';
import { FormulaireReponseContestation } from '@/components/administration/FormulaireReponseContestation';
import { AcceptationCoaching } from '@/components/coaching/AcceptationCoaching';
import { FormulaireProgramme } from '@/components/coaching/FormulaireProgramme';
import { AccordSante } from '@/components/compte/AccordSante';
import { FormulaireAnnulationChangementAdresse } from '@/components/compte/FormulaireAnnulationChangementAdresse';
import { FormulaireChangementAdresse } from '@/components/compte/FormulaireChangementAdresse';
import { FormulaireChangementMotDePasse } from '@/components/compte/FormulaireChangementMotDePasse';
import { FormulaireContestation } from '@/components/compte/FormulaireContestation';
import { FormulaireLangueCourriels } from '@/components/compte/FormulaireLangueCourriels';
import { FormulaireProfil } from '@/components/compte/FormulaireProfil';
import { FormulaireRenvoiConfirmation } from '@/components/compte/FormulaireRenvoiConfirmation';
import { FormulaireSuppression } from '@/components/compte/FormulaireSuppression';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PlanAffiche, TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { AutresPagesEspace, MenuEspace } from '@/components/espace/MenuEspace';
import { FournisseurLangue } from '@/components/i18n/Langue';
import { balisesDe, texteRiche } from '@/components/i18n/riche';
import { FormulairePartage } from '@/components/journal/FormulairePartage';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { bilanMasque, descriptionProfil, libelleMetres, resumeReglages } from '@/components/outils/libelles-import';
import { config } from '@/lib/config';
import { FOURNISSEURS } from '@/lib/connexions/fournisseurs';
import { contenusTraduits, trouverContenu } from '@/lib/contenu';
import { coursFiches, methodesDuMonde } from '@/lib/contenu/apprendre';
import type { ContenuPage } from '@/lib/contenu/types';
import { videosCatalogue, videosDansLaLangue } from '@/lib/contenu/videos';
import { videosEn } from '@/lib/contenu/videos-en';
import {
  AUTRE_PAYS,
  NOMS_ANGLAIS,
  choixDePays,
  choixDePaysAffiches,
  lireConfigurationAges,
  nomDuPays,
  paysChoisi,
} from '@/lib/domain/age';
import { formaterChrono } from '@/lib/domain/chrono';
import {
  avisCoaching,
  libelleActionProgramme,
  libelleStatutAffectation,
  libelleStatutProgramme,
} from '@/lib/domain/coaching';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import {
  MOT_DE_PASSE_MIN,
  MOTS_CONFIRMATION_SUPPRESSION,
  salutation,
  validerConnexion,
  validerInscription,
  validerMotDePasse,
} from '@/lib/domain/comptes';
import { REGLAGES_GPS_PAR_DEFAUT, type ReglagesGps } from '@/lib/domain/confidentialite-gps';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { lignesConservation } from '@/lib/domain/conservation';
import { LIMITES_INTERVALLES, validerIntervalles } from '@/lib/domain/intervalles';
import { LIBELLES_CONTESTATION, REGLES_COMMUNAUTE, REGLES_COMMUNAUTE_EN } from '@/lib/domain/moderation';
import {
  LIMITES_PLAN,
  NOMS_JOURS,
  OBJECTIFS,
  genererPlan,
  libelleObjectif,
  nomJour,
  validerParametres,
  type ParametresPlan,
  type PlanGenere,
} from '@/lib/domain/plan';
import { parametresDepuisChamps, titreDuPlan, type ChampsPlan } from '@/lib/domain/plans-enregistres';
import { DISTANCES_CALCUL, libelleDistance } from '@/lib/domain/riegel';
import { TYPES_SORTIE, libelleType, validerSortie, type SaisieSortie } from '@/lib/domain/sorties';
import { TAUX_TPS, TAUX_TVQ, formaterTaux, prixMensuel } from '@/lib/domain/taxes';
import { formaterVitesse } from '@/lib/domain/temps';
import { formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import { THEMES, filtrerVideos, nomTheme, trierVideos, type Theme } from '@/lib/domain/videotheque';
import {
  ErreurConfigurationLangues,
  intlLocale,
  langueDuChemin,
  languesServies,
  lireConfigurationLangues,
  localePath,
  locales,
  type Locale,
} from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { aiguiller, alternatesDe, cibleDuLien, langueServiePour, pageTraduite, pagesTraduites } from '@/lib/i18n/pages';
import { titreDeEspace } from '@/lib/ecosysteme/espaces';
import { phrasesDeLaSignature, positionnementDe, signatureDe } from '@/lib/ecosysteme/marque';
import { typographier, typographierPour } from '@/lib/i18n/typographie';
import { textesAbonnement } from '@/lib/i18n/textes/abonnement';
import { textesAccueil } from '@/lib/i18n/textes/accueil';
import { textesAvis } from '@/lib/i18n/textes/avis';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { textesImport } from '@/lib/i18n/textes/import';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { textesModeration } from '@/lib/i18n/textes/moderation';
import { textesOutils } from '@/lib/i18n/textes/outils';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { textesRecap } from '@/lib/i18n/textes/recap';
import { textesPlanDuSite } from '@/lib/i18n/textes/plan-du-site';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import { textesSeances } from '@/lib/i18n/textes/seances';
import { textesSuivi } from '@/lib/i18n/textes/suivi';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { textesMessagesCoach } from '@/lib/i18n/textes/messages-coach';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { textesPilotage } from '@/lib/i18n/textes/pilotage';
import { textesCoureur } from '@/lib/i18n/textes/coureur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { textesVideos } from '@/lib/i18n/textes/videos';
import { sitePages, titreDeLaPage, type SiteSection } from '@/lib/navigation';
import { estHorsIndex } from '@/lib/seo';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { RESTE_FRANCAIS } from '../partages/reste-francais';

// Le générateur de plan importe ses actions serveur ; son rendu statique n'en a pas besoin (parcours navigateur :
// tests/e2e/langues.spec.ts).
vi.mock('@/lib/actions/plans', () => ({ enregistrerPlan: async () => ({}), modifierMonPlan: async () => ({}) }));
// Mon espace : le formulaire de partage importe ses actions serveur ; le menu reconnaît la page en cours à son adresse
// (usePathname, simulé ici ; parcours navigateur : tests/e2e/langues.spec.ts).
vi.mock('@/lib/actions/journal', () => ({
  changerPartage: async () => ({}),
  enregistrerImport: async () => ({}),
  enregistrerSortie: async () => ({}),
  supprimerMaSortie: async () => undefined,
}));
// Mon espace, deuxième et troisième parties : les formulaires du profil, de la sécurité, de l'accord « sante » et de
// la suppression du compte importent leurs actions serveur (réponses : tests/unit/actions-confidentialite.test.ts).
vi.mock('@/lib/actions/compte', () => ({ sauverProfil: async () => ({}), supprimerMonCompte: async () => ({}) }));
vi.mock('@/lib/actions/consentements', () => ({
  donnerAccordSante: async () => ({}),
  retirerAccordSante: async () => ({}),
}));
vi.mock('@/lib/actions/securite', () => ({
  annulerMonChangementAdresse: async () => ({}),
  changerMonMotDePasse: async () => ({}),
  choisirLangueCourriels: async () => ({}),
  demanderMonChangementAdresse: async () => ({}),
  renvoyerMaConfirmation: async () => ({}),
}));
// Mon espace, quatrième et cinquième parties : l'acceptation d'un suivi, le formulaire d'un programme et celui d'une
// contestation importent leurs actions serveur (réponses : tests/unit/actions-plans-coaching.test.ts et
// actions-moderation-coach.test.ts). Administration : les formulaires où l'équipe écrit à une personne.
vi.mock('@/lib/actions/coaching', () => ({
  enregistrerProgrammeCoach: async () => ({}),
  repondreProposition: async () => ({}),
}));
vi.mock('@/lib/actions/moderation', () => ({ contesterUneDecision: async () => ({}) }));
vi.mock('@/lib/actions/administration', () => ({
  appliquerDecision: async () => ({}),
  repondreAContestation: async () => ({}),
}));
const navigation = vi.hoisted(() => ({ chemin: '/' }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => navigation.chemin,
}));

/** Chaque texte d'un dictionnaire, par chemin (« nav.learn », « etat.disponibles.0 »). */
function feuilles(valeur: unknown, prefixe = ''): Map<string, string> {
  const sortie = new Map<string, string>();
  if (typeof valeur === 'string') {
    sortie.set(prefixe, valeur);
    return sortie;
  }
  if (valeur && typeof valeur === 'object') {
    for (const [cle, enfant] of Object.entries(valeur)) {
      for (const [chemin, texte] of feuilles(enfant, prefixe ? `${prefixe}.${cle}` : cle)) sortie.set(chemin, texte);
    }
  }
  return sortie;
}

function variables(texte: string): string[] {
  return [...texte.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
}

/** Rendu HTML d'un texte riche, comme le serveur l'envoie. */
function html(contenu: ReactNode): string {
  return renderToStaticMarkup(createElement(Fragment, null, contenu));
}

describe('langues servies (RUNAX_LANGUES)', () => {
  it('sert le français seul par défaut, et toujours le français', () => {
    expect(languesServies(undefined)).toEqual(['fr']);
    expect(languesServies('')).toEqual(['fr']);
    expect(languesServies('en')).toEqual(['fr', 'en']);
    expect(languesServies(' EN , fr ')).toEqual(['fr', 'en']);
  });

  it('refuse au démarrage une langue inconnue, et seulement elle', () => {
    expect(lireConfigurationLangues({ RUNAX_LANGUES: 'fr,en' })).toEqual(['fr', 'en']);
    expect(lireConfigurationLangues({})).toEqual(['fr']);
    expect(() => lireConfigurationLangues({ RUNAX_LANGUES: 'fr,eng' })).toThrow(ErreurConfigurationLangues);
    expect(() => lireConfigurationLangues({ RUNAX_LANGUES: 'fr,eng' })).toThrow('« eng »');
  });

  it('le contrôle de démarrage arrête le serveur sur une langue inconnue', () => {
    const erreurs: string[] = [];
    let code: number | null = null;
    const journal = { error: (m: string) => erreurs.push(m), warn: () => undefined };
    verifierDemarrage({ RUNAX_LANGUES: 'fr,de' }, (c) => (code = c), journal);
    expect(code).toBe(1);
    expect(erreurs.join('\n')).toContain('Langues refusées');
    code = null;
    verifierDemarrage({ RUNAX_LANGUES: 'fr,en' }, (c) => (code = c), journal);
    expect(code).toBeNull();
  });
});

describe('adresses par langue', () => {
  it('le français n’a pas de préfixe, l’anglais en a un', () => {
    expect(localePath('fr', '/outils')).toBe('/outils');
    expect(localePath('en', '/')).toBe('/en');
    expect(localePath('en', '/outils')).toBe('/en/outils');
  });

  it('retrouve la langue et la page française d’une adresse', () => {
    expect(langueDuChemin('/en')).toEqual({ langue: 'en', page: '/' });
    expect(langueDuChemin('/en/outils/allure')).toEqual({ langue: 'en', page: '/outils/allure' });
    expect(langueDuChemin('/outils')).toEqual({ langue: 'fr', page: '/outils' });
    // Un préfixe n'est reconnu qu'entier : « /entrainement » est une page française.
    expect(langueDuChemin('/entrainement')).toEqual({ langue: 'fr', page: '/entrainement' });
  });

  it('le proxy ne réécrit que les pages traduites d’une langue servie', () => {
    const fr = ['fr'] as const;
    const deux = ['fr', 'en'] as const;
    expect(aiguiller('/', deux)).toEqual({ langue: 'fr', page: null });
    expect(aiguiller('/en', deux)).toEqual({ langue: 'en', page: '/' });
    expect(aiguiller('/en/sante', deux)).toEqual({ langue: 'en', page: '/sante' });
    expect(aiguiller('/en/communaute', deux)).toEqual({ langue: 'en', page: '/communaute' });
    // Page non traduite : pas de réécriture, donc 404, en anglais.
    expect(aiguiller('/en/athlete-et-coach', deux)).toEqual({ langue: 'en', page: null });
    // Anglais non servi : 404 en français, comme toute adresse inconnue.
    expect(aiguiller('/en', fr)).toEqual({ langue: 'fr', page: null });
    expect(aiguiller('/entrainement', deux)).toEqual({ langue: 'fr', page: null });
    // Routes internes jamais réécrites vers une page.
    expect(aiguiller('/en/api/sante', deux)).toEqual({ langue: 'en', page: null });
  });

  it('la langue servie d’une adresse, celle que le gardien compare à la page affichée', () => {
    expect(langueServiePour('/en', ['fr', 'en'])).toBe('en');
    expect(langueServiePour('/en', ['fr'])).toBe('fr');
    expect(langueServiePour('/outils', ['fr', 'en'])).toBe('fr');
  });

  it('un lien suit la langue de la page si la cible est traduite, sinon mène à la page française', () => {
    expect(cibleDuLien('en', '/')).toEqual({ href: '/en', langue: 'en' });
    expect(cibleDuLien('en', '/?a=1#b')).toEqual({ href: '/en?a=1#b', langue: 'en' });
    expect(cibleDuLien('en', '/apprendre')).toEqual({ href: '/en/apprendre', langue: 'en' });
    expect(cibleDuLien('en', '/sante')).toEqual({ href: '/en/sante', langue: 'en' });
    // Le fil, ses pages et celle d'une sortie suivent la langue ; la page Athlète et coach, non traduite, mène au
    // français.
    expect(cibleDuLien('en', '/communaute?page=2')).toEqual({ href: '/en/communaute?page=2', langue: 'en' });
    expect(cibleDuLien('en', '/communaute/sorties/abc')).toEqual({ href: '/en/communaute/sorties/abc', langue: 'en' });
    expect(cibleDuLien('en', '/athlete-et-coach')).toEqual({ href: '/athlete-et-coach', langue: 'fr' });
    expect(cibleDuLien('fr', '/')).toEqual({ href: '/', langue: 'fr' });
    expect(cibleDuLien('en', '/en/sante')).toEqual({ href: '/en/sante', langue: 'en' });
    expect(cibleDuLien('en', 'https://example.test/')).toEqual({ href: 'https://example.test/', langue: null });
    expect(cibleDuLien('en', '#contenu')).toEqual({ href: '#contenu', langue: null });
    expect(cibleDuLien('en', '//example.test/')).toEqual({ href: '//example.test/', langue: null });
  });

  it('les liens hreflang n’existent que pour une page publiée dans au moins deux langues', () => {
    expect(alternatesDe('/', 'fr', ['fr'])).toEqual({ canonical: '/' });
    expect(alternatesDe('/', 'en', ['fr', 'en'])).toEqual({
      canonical: '/en',
      languages: { 'fr-CA': '/', 'en-CA': '/en', 'x-default': '/' },
    });
    expect(alternatesDe('/athlete-et-coach', 'fr', ['fr', 'en'])).toEqual({ canonical: '/athlete-et-coach' });
  });

  it('chaque page traduite a sa route, et figure dans la carte du site sauf si elle est hors indexation', () => {
    const cartes = new Set(sitePages.map((p) => p.href));
    for (const page of pagesTraduites('en')) {
      // Une route à elle (app/<page>/page.tsx) ou une page de contenu traduite, rendue par la route catch-all.
      const route = existsSync(path.join(process.cwd(), 'app', page, 'page.tsx'));
      expect(route || trouverContenu(page, 'en') !== undefined, page).toBe(true);
      // L'adresse d'un challenge collectif vient des données : le plan du site l'ajoute (langues-serveur.test.ts), et
      // la carte du site mène à sa liste.
      const liste = page.split('/[')[0] ?? page;
      expect(cartes.has(liste) || estHorsIndex(page), page).toBe(true);
      expect(pageTraduite('en', page)).toBe(true);
    }
  });

  it('les pages des comptes sont traduites, hors indexation, et leurs liens suivent la langue', () => {
    for (const page of ['/compte/connexion', '/compte/inscription', '/compte/politique']) {
      expect(pageTraduite('en', page), page).toBe(true);
      expect(estHorsIndex(page), page).toBe(true);
    }
    expect(cibleDuLien('en', '/compte/connexion?suite=%2Fen')).toEqual({
      href: '/en/compte/connexion?suite=%2Fen',
      langue: 'en',
    });
    expect(cibleDuLien('en', '/compte/reinitialiser#jeton=abc')).toEqual({
      href: '/en/compte/reinitialiser#jeton=abc',
      langue: 'en',
    });
    // Les pages Sécurité, Confidentialité et Modération de Mon espace et le profil d'un membre sont traduits : leurs
    // liens y mènent en anglais. L'administration reste en français : le lien y mène, signalé comme français.
    expect(cibleDuLien('en', '/mon-espace/securite')).toEqual({ href: '/en/mon-espace/securite', langue: 'en' });
    expect(cibleDuLien('en', '/mon-espace/confidentialite')).toEqual({
      href: '/en/mon-espace/confidentialite',
      langue: 'en',
    });
    expect(cibleDuLien('en', '/mon-espace/moderation')).toEqual({ href: '/en/mon-espace/moderation', langue: 'en' });
    expect(cibleDuLien('en', '/communaute/membres/test-membre')).toEqual({
      href: '/en/communaute/membres/test-membre',
      langue: 'en',
    });
    expect(cibleDuLien('en', '/administration/signalements')).toEqual({
      href: '/administration/signalements',
      langue: 'fr',
    });
  });
});

describe('dictionnaires', () => {
  it('aucun pluriel entre parenthèses : un nombre s’accorde (accorder, lib/i18n/remplir.ts)', () => {
    const textes = readdirSync('lib/i18n/textes').map((nom) => `lib/i18n/textes/${nom}`);
    const fautes = [...textes, 'messages/fr.json', 'messages/en.json'].flatMap((fichier) =>
      readFileSync(fichier, 'utf8')
        .split('\n')
        .filter((ligne) => /\p{L}\((?:s|e|es|x)\)/u.test(ligne))
        .map((ligne) => `${fichier} : ${ligne.trim()}`),
    );
    expect(fautes).toEqual([]);
  });

  it('l’anglais a exactement les clés du français, sans texte vide, avec les mêmes variables', () => {
    const francais = feuilles(fr);
    const anglais = feuilles(en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
    }
  });

  it('la traduction se fait dans la langue demandée, et retombe sur le français seulement pour une clé vide', () => {
    expect(getT('en')('nav.learn')).toBe('Learn');
    expect(getT('fr')('nav.learn')).toBe('Apprendre');
  });

  it('les textes de l’accueil ont la même forme dans chaque langue, sans texte vide', () => {
    const francais = feuilles(textesAccueil.fr);
    const anglais = feuilles(textesAccueil.en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) expect(texte.trim(), cle).not.toBe('');
    // Les liens des rubriques mènent aux mêmes pages dans les deux langues.
    expect(textesAccueil.en.rubriques.cartes.map((c) => c.href)).toEqual(
      textesAccueil.fr.rubriques.cartes.map((c) => c.href),
    );
  });

  it('les liens placés dans une phrase (balises) sont les mêmes dans chaque langue, sans chevron isolé', () => {
    const francais = feuilles(fr);
    for (const [cle, texte] of feuilles(en)) {
      expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
    }
    // Une balise s'ouvre et se ferme dans le même texte, sans imbrication : sinon elle s'afficherait telle quelle.
    for (const [cle, texte] of [...francais, ...feuilles(en)]) {
      expect(texte.replace(/<(\w+)>[^<]*<\/\1>/g, ''), cle).not.toMatch(/[<>]/);
    }
  });

  it('formulation neutre : aucun texte anglais ne suppose le genre d’une personne', () => {
    // Lecture des sources, pour couvrir aussi un texte ajouté plus tard : dictionnaire, textes des pages, contenus,
    // domaine et gabarits des courriels. Ces mots n'existent pas en français : les textes français ne gênent pas.
    const dossier = (chemin: string) => readdirSync(path.join(process.cwd(), chemin)).map((nom) => `${chemin}/${nom}`);
    const sources = [
      'messages/en.json',
      'lib/navigation.ts',
      'lib/serveur/courriel/gabarits.ts',
      ...['lib/i18n/textes', 'lib/contenu', 'lib/domain'].flatMap(dossier),
    ].filter((chemin) => /\.(ts|json)$/.test(chemin));
    expect(sources).toEqual(
      expect.arrayContaining([
        'lib/i18n/textes/moderation.ts',
        'lib/i18n/textes/espace-coach.ts',
        'lib/contenu/legal-en.ts',
        'lib/domain/moderation.ts',
      ]),
    );
    for (const chemin of sources) {
      const texte = readFileSync(path.join(process.cwd(), chemin), 'utf8');
      expect(texte.match(/\b(he|she|him|his|her|hers|himself|herself)\b/gi) ?? [], chemin).toEqual([]);
    }
  });

  it('le titre de l’accueil, qui est la signature de la marque, est dans la langue de la page', () => {
    expect(phrasesDeLaSignature('fr')).toEqual(['Entraîne-toi mieux.', 'Cours plus fort.', 'Va plus loin.']);
    expect(phrasesDeLaSignature('en')).toEqual(['Train smarter.', 'Run stronger.', 'Go further.']);
    for (const langue of locales) expect(signatureDe(langue)).toBe(phrasesDeLaSignature(langue).join(' '));
    expect(positionnementDe('fr')).not.toBe(positionnementDe('en'));
    expect(positionnementDe('en')).not.toMatch(RESTE_FRANCAIS);
  });

  it('aucun mot interdit ni titre non validé dans les textes anglais', () => {
    const tout = [...feuilles(en).values(), ...feuilles(textesAccueil.en).values()].join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      if (interdit === 'diagnos') {
        // « not a diagnosis » est permis : il nie, il ne promet pas.
        expect(tout.replaceAll('not a diagnosis', '')).not.toContain(interdit);
        continue;
      }
      expect(tout).not.toContain(interdit);
    }
  });
});

describe('texte riche', () => {
  it('rend chaque balise par son composant, et une balise sans rendu par son seul contenu', () => {
    const rendus = { privacy: (contenu: string) => createElement('a', { href: '/legal/confidentialite' }, contenu) };
    expect(html(texteRiche('Lisez la <privacy>politique</privacy> et les <terms>conditions</terms>.', rendus))).toBe(
      'Lisez la <a href="/legal/confidentialite">politique</a> et les conditions.',
    );
    expect(html(texteRiche('Sans lien.', rendus))).toBe('Sans lien.');
    expect(html(texteRiche('<privacy>Tout</privacy>', rendus))).toBe('<a href="/legal/confidentialite">Tout</a>');
  });

  it('n’interprète jamais le texte comme du HTML', () => {
    expect(html(texteRiche('1 < 2 & <script>alert(1)</script> <b>gras</b>', {}))).toBe('1 &lt; 2 &amp; alert(1) gras');
  });
});

describe('messages des comptes', () => {
  const ages = lireConfigurationAges({});

  it('la connexion répond dans la langue de la page, en français par défaut', () => {
    const anglais = validerConnexion({ courriel: 'pas-une-adresse', motDePasse: '' }, 'en');
    expect(anglais.ok ? [] : anglais.erreurs.map((e) => e.message)).toEqual([
      'Enter a valid email address.',
      'Enter your password.',
    ]);
    const francais = validerConnexion({ courriel: 'pas-une-adresse', motDePasse: '' });
    expect(francais.ok ? [] : francais.erreurs.map((e) => e.message)).toEqual([
      'Entrez une adresse courriel valide.',
      'Entrez votre mot de passe.',
    ]);
  });

  it('les règles du mot de passe et le refus pour l’âge se traduisent, le pays nommé dans la langue de la page', () => {
    const court = validerMotDePasse('court', 'en');
    expect(court.ok ? '' : court.erreurs[0]?.message).toBe(
      `The password must contain at least ${MOT_DE_PASSE_MIN} characters.`,
    );
    const quebec = paysChoisi('CA-QC', ages);
    const entree = {
      pseudo: 'test-jeune',
      courriel: 'test-jeune@example.test',
      motDePasse: 'une phrase de passe assez longue',
      pays: 'CA-QC',
      naissance: '2016-01-01',
      politiqueAcceptee: false,
    };
    const anglais = validerInscription(entree, ages, '2026-12-15', 'en');
    expect(anglais.ok ? [] : anglais.erreurs.map((e) => e.message)).toEqual([
      `BENEX ATHLETIC is open from age ${quebec?.age} for Canada — Quebec. You cannot create an account yet.`,
      'Read the privacy policy, then tick the box to continue.',
    ]);
    const francais = validerInscription(entree, ages, '2026-12-15', 'fr');
    expect(francais.ok ? [] : francais.erreurs.map((e) => e.message)).toEqual([
      `BENEX ATHLETIC est ouvert à partir de ${quebec?.age} ans pour Canada — Québec. Vous ne pouvez pas encore créer de compte.`,
      'Lisez la politique de confidentialité, puis cochez la case pour continuer.',
    ]);
  });

  it('une erreur métier garde son texte français pour les journaux et se traduit par sa clé', () => {
    const erreur = ErreurMetier.traduite('account.errors.passwordTooShort', { min: MOT_DE_PASSE_MIN });
    expect(erreur.message).toBe(`Le mot de passe doit contenir au moins ${MOT_DE_PASSE_MIN} caractères.`);
    expect(erreur.dans('fr')).toBe(erreur.message);
    expect(erreur.dans('en')).toBe(`The password must contain at least ${MOT_DE_PASSE_MIN} characters.`);
    // Une erreur sans clé (pas encore traduite) garde son texte dans toutes les langues.
    expect(new ErreurMetier('Ce membre est introuvable.').dans('en')).toBe('Ce membre est introuvable.');
  });

  it('chaque pays proposé a son nom anglais ; la liste anglaise garde le Canada en tête et « autre pays » à la fin', () => {
    const liste = choixDePays(ages);
    expect(Object.keys(NOMS_ANGLAIS).sort()).toEqual(liste.map((p) => p.code).sort());
    for (const pays of liste) expect(nomDuPays(pays, 'fr')).toBe(pays.nom);
    // En français, l'ordre affiché est celui de la liste.
    expect(choixDePaysAffiches(ages, 'fr')).toEqual(liste);
    const anglais = choixDePaysAffiches(ages, 'en');
    expect(anglais.map((p) => p.code).sort()).toEqual(liste.map((p) => p.code).sort());
    expect(anglais.slice(0, 2).map((p) => p.nom)).toEqual(['Canada — Quebec', 'Canada — other province or territory']);
    expect(anglais.at(-1)).toEqual({ code: AUTRE_PAYS, nom: 'Other country', age: ages.autres });
    const milieu = anglais.slice(2, -1).map((p) => p.nom);
    expect(milieu).toEqual([...milieu].sort(new Intl.Collator('en-CA').compare));
    // L'âge suit le code, pas le nom.
    for (const pays of anglais) expect(pays.age).toBe(paysChoisi(pays.code, ages)?.age ?? ages.autres);
  });
});

describe('pages de contenu en anglais (légal, questions fréquentes, contact, sortie de Montréal, rubriques S’entraîner, Apprendre, Santé)', () => {
  const legales = pagesTraduites('en').filter((page) => page.startsWith('/legal/'));
  const traduites = contenusTraduits('en').map((page) => page.href);

  it('les pages légales, les questions fréquentes, le contact, la sortie de Montréal et les rubriques S’entraîner, Apprendre et Santé ont leur page anglaise ; aucune traduction sans être servie, aucun repli', () => {
    expect(legales).toEqual([
      '/legal/confidentialite',
      '/legal/conditions',
      '/legal/avertissement-sante',
      '/legal/licences',
    ]);
    expect(traduites).toEqual([
      ...legales,
      '/faq',
      '/contact',
      '/communaute/sortie-montreal',
      '/entrainement',
      '/outils',
      '/apprendre',
      '/apprendre/cours/foulee-et-cadence',
      '/apprendre/cours/progresser-sans-se-blesser',
      '/apprendre/cours/fractionne-sur-piste',
      '/apprendre/cours/sortie-longue',
      '/apprendre/cours/allures-et-efforts',
      '/apprendre/cours/echauffement-et-retour-au-calme',
      '/apprendre/methodes-du-monde',
      '/sante',
      '/sante/nutrition',
      '/reseau-professionnels',
      '/sante/prevenir-les-blessures',
      '/sante/recuperation-et-auto-massage',
      '/sante/mobilite',
      '/sante/renforcement',
    ]);
    for (const href of traduites) {
      expect(trouverContenu(href, 'en')?.locale, href).toBe('en');
      expect(trouverContenu(href)?.locale, href).toBeUndefined();
      expect(pageTraduite('en', href), href).toBe(true);
    }
    expect(contenusTraduits('fr')).toEqual([]);
    // Une page non traduite n'est jamais servie en français sous une adresse anglaise : la page Athlète et coach,
    // dont le palmarès attend la validation du coach.
    for (const href of ['/athlete-et-coach']) {
      expect(trouverContenu(href, 'en'), href).toBeUndefined();
      expect(pageTraduite('en', href), href).toBe(false);
      expect(trouverContenu(href)?.href, href).toBe(href);
    }
    // Le générateur de plan et l'import d'une sortie sont traduits (« Générateur de plan en anglais », « Import en
    // anglais »), avec leurs textes dans lib/i18n/textes plutôt qu'une page de contenu.
    expect(pageTraduite('en', '/entrainement/plans')).toBe(true);
    expect(pageTraduite('en', '/outils/import')).toBe(true);
  });

  it('la traduction suit le texte français section pour section, paragraphe pour paragraphe', () => {
    for (const href of traduites) {
      const francais = trouverContenu(href);
      const anglais = trouverContenu(href, 'en');
      if (!francais || !anglais) throw new Error(`Page absente : ${href}`);
      expect(anglais.parent?.href, href).toBe(francais.parent?.href);
      expect(anglais.sante, href).toBe(francais.sante);
      expect(anglais.etiquette?.variante, href).toBe(francais.etiquette?.variante);
      const forme = (page: typeof francais) => page.sections.map((s) => [s.paragraphes.length, s.liste?.length ?? 0]);
      expect(forme(anglais), href).toEqual(forme(francais));
      // Mêmes cartes, dans le même ordre, avec la même mention (« Exemple »).
      const cartes = (page: typeof francais) => (page.cartes ?? []).map((c) => [c.href, c.etiquette?.variante]);
      expect(cartes(anglais), href).toEqual(cartes(francais));
      // Titres distincts : chaque section garde son ancre.
      expect(new Set(anglais.sections.map((s) => s.titre)).size, href).toBe(anglais.sections.length);
    }
  });

  it('durées de conservation, règles de la communauté, prix et adresse de contact viennent du code, dans chaque langue', () => {
    // Les pages françaises portent des espaces insécables (lib/i18n/typographie.ts), comprises ici comme des espaces.
    const page = (href: string, langue: Locale): ContenuPage | undefined =>
      JSON.parse(JSON.stringify(trouverContenu(href, langue) ?? null).replaceAll('\u00a0', ' ')) ?? undefined;
    const section = (href: string, langue: Locale, titre: string) => {
      const trouvee = page(href, langue)?.sections.find((s) => s.titre === titre);
      if (!trouvee) throw new Error(`Section absente : ${href} › ${titre}`);
      return trouvee;
    };
    expect(section('/legal/confidentialite', 'en', 'Retention').liste).toEqual(lignesConservation('en'));
    expect(section('/legal/confidentialite', 'fr', 'Conservation').liste).toEqual(lignesConservation('fr'));
    expect(section('/legal/conditions', 'en', 'Community rules').liste).toEqual(
      REGLES_COMMUNAUTE.map((r) => `${REGLES_COMMUNAUTE_EN[r.id].libelle}: ${REGLES_COMMUNAUTE_EN[r.id].description}`),
    );
    const prix = (langue: Locale) => prixMensuel(langue).replaceAll('\u00a0', ' ');
    expect(section('/legal/conditions', 'en', 'Subscription').paragraphes[0]).toContain(
      `at ${prix('en')} per month, plus taxes`,
    );
    expect(section('/legal/conditions', 'fr', 'Abonnement').paragraphes[0]).toContain(
      `à ${prix('fr')} CA par mois, taxes en sus`,
    );
    expect(section('/faq', 'en', 'Is the site free?').paragraphes[0]).toContain(
      `at ${prix('en')} per month before tax`,
    );
    expect(section('/faq', 'fr', 'Le site est-il gratuit ?').paragraphes[0]).toContain(
      `à ${prix('fr')} CA par mois avant taxes`,
    );
    // L'adresse de contact vient de la configuration (CONTACT_EMAIL), dans chaque langue : aucune n'est écrite en dur.
    for (const [langue, titre] of [
      ['fr', 'Adresse de contact'],
      ['en', 'Contact address'],
    ] as const) {
      const texte = section('/contact', langue, titre).paragraphes.join(' ');
      if (config.contactEmail) expect(texte, langue).toContain(config.contactEmail);
      else expect(texte, langue).not.toContain('@');
    }
    // Les durées du plan d'exemple viennent du générateur (LIMITES_PLAN), dans chaque langue.
    const carte = (langue: Locale) =>
      page('/entrainement', langue)?.cartes?.find((c) => c.href === '/entrainement/plans')?.texte;
    const { semainesMin: min, semainesMax: max } = LIMITES_PLAN;
    expect(carte('fr')).toBe(`Trois étapes : objectif, disponibilités, puis un plan de ${min} à ${max} semaines.`);
    expect(carte('en')).toBe(`Three steps: goal, availability, then a plan of ${min} to ${max} weeks.`);
  });

  it('aucun reste de français ni mot interdit dans les pages anglaises', () => {
    const textesDe = (page: ContenuPage) => [
      page.kicker,
      page.titre,
      page.lead,
      page.etiquette?.texte ?? '',
      page.parent?.titre ?? '',
      ...page.sections.flatMap((s) => [s.titre, ...s.paragraphes, ...(s.liste ?? [])]),
      ...(page.cartes ?? []).flatMap((c) => [c.titre, c.texte, c.etiquette?.texte ?? '']),
    ];
    // Seules exceptions, des mots identiques dans les deux langues : le titre « Logo », le surtitre « Contact ».
    const identiques: Readonly<Record<string, string[]>> = { '/legal/licences': ['Logo'], '/contact': ['Contact'] };
    for (const page of contenusTraduits('en')) {
      const textes = textesDe(page);
      // Aucun texte recopié tel quel de la page française : un paragraphe oublié s'y verrait même sans mot repéré.
      const francais = trouverContenu(page.href);
      if (!francais) throw new Error(`Page absente : ${page.href}`);
      const textesFrancais = new Set(textesDe(francais).filter(Boolean));
      expect(
        textes.filter((texte) => textesFrancais.has(texte)),
        page.href,
      ).toEqual(identiques[page.href] ?? []);
      for (const texte of textes) expect(texte, page.href).not.toMatch(RESTE_FRANCAIS);
      const tout = textes.join('\n').toLowerCase();
      for (const interdit of ['olympic', 'founder', 'champion', 'guarantee'])
        expect(tout, page.href).not.toContain(interdit);
      // « diagnosis » n'y figure que nié : l'avertissement dit que le site n'en pose pas.
      const nie = ['makes no diagnosis', 'not diagnosis', 'neither a diagnosis'];
      expect(
        nie.reduce((reste, tournure) => reste.replaceAll(tournure, ''), tout),
        page.href,
      ).not.toContain('diagnos');
    }
  });
});

describe('plan du site, abonnement et titres anglais de la carte du site', () => {
  it('les textes du plan du site et de l’abonnement ont la même forme dans chaque langue, sans texte vide', () => {
    for (const textes of [textesPlanDuSite, textesAbonnement]) {
      const francais = feuilles(textes.fr);
      const anglais = feuilles(textes.en);
      expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
      for (const [cle, texte] of anglais) {
        expect(texte.trim(), cle).not.toBe('');
        expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
      }
    }
  });

  it('le prix et les taux de la page Abonnement viennent du code, écrits à la manière de chaque langue', () => {
    expect(textesAbonnement.en.description).toContain(`at ${prixMensuel('en')} per month, before tax`);
    expect(textesAbonnement.fr.description).toContain(`${prixMensuel('fr')} CA par mois, avant taxes`);
    expect(textesAbonnement.en.prix.tps).toBe(`GST (${formaterTaux(TAUX_TPS, 'en')})`);
    expect(textesAbonnement.en.prix.tvq).toContain(`QST (${formaterTaux(TAUX_TVQ, 'en')})`);
    expect(textesAbonnement.fr.prix.tps).toBe(`TPS (${formaterTaux(TAUX_TPS, 'fr')})`);
    expect(textesAbonnement.fr.prix.tvq).toContain(`TVQ (${formaterTaux(TAUX_TVQ, 'fr')})`);
  });

  it('chaque page de la carte du site a son titre anglais ; une page traduite porte le même sur sa page', () => {
    for (const page of sitePages) {
      expect(page.titleEn.trim(), page.href).not.toBe('');
      expect(titreDeLaPage(page, 'fr'), page.href).toBe(page.title);
      expect(titreDeLaPage(page, 'en'), page.href).toBe(page.titleEn);
    }
    // Un titre identique dans les deux langues n'est permis que pour un mot commun : un oubli s'y verrait.
    expect(sitePages.filter((p) => p.titleEn === p.title).map((p) => p.href)).toEqual(['/contact']);
    const rubriques = Object.keys(textesPlanDuSite.fr.rubriques) as SiteSection[];
    expect(rubriques.filter((s) => textesPlanDuSite.en.rubriques[s] === textesPlanDuSite.fr.rubriques[s])).toEqual([
      'runax',
    ]);
    // Titre du document de chaque page traduite, dans une langue : celui de ses textes, ou de sa page de contenu.
    const titreAffiche = (href: string, langue: Locale): string | undefined => {
      const textes: Readonly<Record<string, string>> = {
        '/abonnement': textesAbonnement[langue].metaTitre,
        '/plan-du-site': textesPlanDuSite[langue].titre,
        '/outils/chronometre': textesOutils[langue].chronometre.metaTitre,
        '/outils/intervalles': textesOutils[langue].intervalles.metaTitre,
        '/outils/allure': textesOutils[langue].allure.metaTitre,
        '/outils/nutrition': textesOutils[langue].nutrition.metaTitre,
        '/outils/import': textesImport[langue].metaTitre,
        '/entrainement/plans': textesPlans[langue].metaTitre,
        '/videos': textesVideos[langue].metaTitre,
        '/communaute': textesCommunaute[langue].metaTitre,
        '/challenges': textesCampagnes[langue].catalogue.metaTitre,
        '/clubs': textesClubs[langue].catalogue.metaTitre,
        '/partenaires': textesPartenaires[langue].page.metaTitre,
        '/mon-espace/intelligence': textesIntelligence[langue].metaTitre,
      };
      return textes[href] ?? titreDeEspace(href, langue) ?? trouverContenu(href, langue)?.titre;
    };
    // Le titre anglais de la carte du site suit sa page comme en français : le même que le titre de la page si le
    // titre français est celui de la page française (« Chronomètre »), un autre sinon (« Outils » et « Outils pour le
    // coureur »). L'accueil, dont le titre est le nom du site, et les pages des comptes, hors carte, n'y entrent pas.
    const comparees = pagesTraduites('en').filter((href) => href !== '/' && sitePages.some((p) => p.href === href));
    expect(comparees.length).toBeGreaterThanOrEqual(32);
    for (const href of comparees) {
      const page = sitePages.find((p) => p.href === href);
      const francais = titreAffiche(href, 'fr');
      const anglais = titreAffiche(href, 'en');
      if (!page || francais === undefined || anglais === undefined) throw new Error(`Titre absent : ${href}`);
      expect(page.titleEn === anglais, href).toBe(page.title === francais);
    }
  });

  it('aucun reste de français ni mot interdit dans les titres anglais, le plan du site et l’abonnement', () => {
    const textes = [
      ...sitePages.map((p) => p.titleEn),
      ...feuilles(textesPlanDuSite.en).values(),
      ...feuilles(textesAbonnement.en).values(),
    ];
    for (const texte of textes) expect(texte).not.toMatch(RESTE_FRANCAIS);
    const tout = textes.join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
  });
});

describe('outils en anglais (chronomètre, minuteur d’intervalles, calculateur d’allure)', () => {
  it('les textes des outils ont la même forme et les mêmes marques dans chaque langue, sans texte vide', () => {
    const francais = feuilles(textesOutils.fr);
    const anglais = feuilles(textesOutils.en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
    }
    // Seuls trois mots sont les mêmes dans les deux langues ; tout autre texte identique serait un oubli.
    expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte).map(([cle]) => cle)).toEqual([
      'commun.pause',
      'intervalles.phaseEffort',
      'allure.colonnes.distance',
    ]);
  });

  it('chaque marque d’un texte est remplie par la page ; une marque oubliée reste visible', () => {
    expect(remplir(textesOutils.en.intervalles.repetitionEnCours, { rep: 2, n: 6 })).toBe(', repetition 2 of 6');
    expect(remplir(textesOutils.fr.intervalles.repetitionEnCours, { rep: 2, n: 6 })).toBe(', répétition 2 sur 6');
    expect(remplir(textesOutils.en.intervalles.dureeTotale, { duree: '8:00' })).toBe(
      'Estimated total time: 8:00. No recovery after the last effort.',
    );
    expect(remplir('{n} of {total}', { n: 1 })).toBe('1 of {total}');
  });

  it('nombres, distances et messages du minuteur écrits à la manière de chaque langue, bornes tirées du code', () => {
    expect(formaterChrono(61235, 'en')).toBe('1:01.23');
    expect(formaterChrono(3723456, 'en')).toBe('1:02:03.45');
    expect(formaterChrono(61235)).toBe('1:01,23');
    expect(formaterVitesse(12, 'en')).toBe('12.0 km/h');
    expect(formaterVitesse(12)).toBe('12,0 km/h');
    expect(DISTANCES_CALCUL.map((d) => libelleDistance(d, 'en'))).toEqual([
      '400 m',
      '1 km',
      '1,500 m',
      '3,000 m',
      '5 km',
      '10 km',
      'Half marathon',
      'Marathon',
    ]);
    // En français, le même texte, aux espaces insécables près (lib/i18n/typographie.ts).
    const enFrancais = DISTANCES_CALCUL.map((d) => libelleDistance(d).replaceAll('\u00a0', ' '));
    expect(enFrancais).toEqual(DISTANCES_CALCUL.map((d) => d.label));
    const { effortSec, recupSec, repetitions } = LIMITES_INTERVALLES;
    expect(validerIntervalles({ effortSec: 2, recupSec: 0, repetitions: 3 }, 'en')).toBe(
      `The effort must last between ${effortSec.min} seconds and 1 hour.`,
    );
    expect(validerIntervalles({ effortSec: 60, recupSec: -1, repetitions: 3 }, 'en')).toBe(
      `The recovery must last between ${recupSec.min} seconds and 1 hour.`,
    );
    expect(validerIntervalles({ effortSec: 60, recupSec: 0, repetitions: 0 }, 'en')).toBe(
      `The number of repetitions must be a whole number from ${repetitions.min} to ${repetitions.max}.`,
    );
    // « 1 heure » et « 1 hour » décrivent la borne du code.
    expect([effortSec.max, recupSec.max]).toEqual([3600, 3600]);
    expect(validerIntervalles({ effortSec: 60, recupSec: 0, repetitions: 0 })).toBe(
      'Le nombre de répétitions doit être un entier entre 1 et 200.',
    );
  });

  it('aucun reste de français ni mot interdit dans les outils anglais', () => {
    const messages = [
      validerIntervalles({ effortSec: 2, recupSec: 0, repetitions: 3 }, 'en'),
      validerIntervalles({ effortSec: 60, recupSec: -1, repetitions: 3 }, 'en'),
      validerIntervalles({ effortSec: 60, recupSec: 0, repetitions: 0 }, 'en'),
    ];
    const textes = [
      ...feuilles(textesOutils.en).values(),
      ...DISTANCES_CALCUL.map((d) => libelleDistance(d, 'en')),
      ...messages.map((m) => m ?? ''),
    ];
    for (const texte of textes) expect(texte).not.toMatch(RESTE_FRANCAIS);
    const tout = textes.join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
  });
});

describe('cours et vidéothèque en anglais', () => {
  // Calculé dans chaque test : une entrée sans traduction fait échouer les tests qui la lisent, pas le fichier entier.
  const anglais = () => videosDansLaLangue('en');

  it('les textes de la vidéothèque ont la même forme et les mêmes marques dans chaque langue, sans texte vide', () => {
    const francais = feuilles(textesVideos.fr);
    const textes = feuilles(textesVideos.en);
    expect([...textes.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of textes) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
      expect(texte, cle).not.toBe(francais.get(cle));
    }
    expect(remplir(textesVideos.en.compte.plusieurs, { n: 1, total: 9 })).toBe('1 of 9 planned items.');
    expect(remplir(textesVideos.fr.compte.plusieurs, { n: 1, total: 9 })).toBe('1 sur 9 contenus prévus.');
    expect(remplir(textesVideos.en.meta, { duree: 5, theme: nomTheme('technique', 'en'), niveau: 'All levels' })).toBe(
      'Target length: 5 min · Running technique · All levels',
    );
  });

  it('le catalogue anglais reprend chaque entrée du catalogue, dans le même ordre, seuls les textes traduits', () => {
    expect(Object.keys(videosEn).sort()).toEqual(videosCatalogue.map((v) => v.id).sort());
    expect(videosDansLaLangue('fr')).toBe(videosCatalogue);
    expect(anglais().map((v) => v.id)).toEqual(videosCatalogue.map((v) => v.id));
    for (const [i, video] of anglais().entries()) {
      const francaise = videosCatalogue[i];
      if (!francaise) throw new Error(`Entrée absente : ${video.id}`);
      const { titre, resume, tags, ...reste } = video;
      const { titre: titreFr, resume: resumeFr, tags: tagsFr, ...resteFr } = francaise;
      expect(reste, video.id).toEqual(resteFr);
      expect(titre, video.id).not.toBe(titreFr);
      expect(resume, video.id).not.toBe(resumeFr);
      expect(tags.length, video.id).toBe(tagsFr.length);
      for (const texte of [titre, resume, ...tags]) expect(texte.trim(), video.id).not.toBe('');
    }
  });

  it('chaque entrée renvoie à une fiche écrite qui existe ; chaque fiche de la rubrique Apprendre a la sienne', () => {
    const cartes = new Set(sitePages.map((p) => p.href));
    for (const video of videosCatalogue) {
      expect(trouverContenu(video.fiche)?.href, video.id).toBe(video.fiche);
      expect(cartes.has(video.fiche), video.id).toBe(true);
      // Une fiche traduite existe en anglais ; une fiche non traduite mène à la page française, signalée.
      expect(trouverContenu(video.fiche, 'en') !== undefined, video.id).toBe(pageTraduite('en', video.fiche));
    }
    for (const fiche of [...coursFiches, methodesDuMonde]) {
      expect(videosCatalogue.filter((v) => v.fiche === fiche.href).length, fiche.href).toBe(1);
    }
    // Depuis la traduction de la rubrique Santé, chaque fiche vers laquelle renvoie la vidéothèque existe en anglais.
    expect(videosCatalogue.filter((v) => !pageTraduite('en', v.fiche)).map((v) => v.fiche)).toEqual([]);
  });

  it('les thèmes ont leur nom dans chaque langue ; recherche et tri se font dans la langue de la page', () => {
    const themes = Object.keys(THEMES) as Theme[];
    expect(themes.map((t) => nomTheme(t))).toEqual(themes.map((t) => THEMES[t]));
    const noms = themes.map((t) => nomTheme(t, 'en'));
    expect(new Set(noms).size).toBe(themes.length);
    // Seul « Trail » s'écrit de même dans les deux langues.
    expect(themes.filter((t) => nomTheme(t, 'en') === THEMES[t])).toEqual(['trail']);
    const ids = (liste: readonly { id: string }[]) => liste.map((v) => v.id);
    expect(ids(filtrerVideos(anglais(), { q: 'intervals' }, 'en'))).toEqual(['fractionne-piste']);
    expect(ids(filtrerVideos(anglais(), { q: 'Heart rate' }, 'en'))).toEqual(['allures-et-efforts']);
    // Trouvée par le nom anglais de son thème (« Steeplechase and track ») ; en français, par le sien.
    expect(ids(filtrerVideos(anglais(), { q: 'steeplechase' }, 'en'))).toEqual(['fractionne-piste']);
    expect(ids(filtrerVideos(videosCatalogue, { q: 'steeple' }))).toEqual(['fractionne-piste']);
    // Aucun mot français ne trouve une entrée anglaise.
    expect(filtrerVideos(anglais(), { q: 'fractionné' }, 'en')).toEqual([]);
    expect(trierVideos(anglais(), 'titre', 'en').map((v) => v.titre)).toEqual([
      'Methods from around the world: what to take from them',
      'Paces and efforts: talk, breathe, measure',
      'Progress without injury',
      'Recovery and self-massage',
      'Strength training for runners',
      'Stride and cadence: running lighter',
      'The long run',
      'Track intervals',
      'Warm-up and cool-down',
    ]);
    expect(ids(trierVideos(videosCatalogue, 'titre')).slice(0, 3)).toEqual([
      'allures-et-efforts',
      'echauffement-retour-calme',
      'foulee-cadence',
    ]);
  });

  it('aucun reste de français ni mot interdit dans la vidéothèque anglaise', () => {
    const textes = [
      ...feuilles(textesVideos.en).values(),
      ...(Object.keys(THEMES) as Theme[]).map((t) => nomTheme(t, 'en')),
      ...anglais().flatMap((v) => [v.titre, v.resume, ...v.tags]),
    ];
    for (const texte of textes) expect(texte).not.toMatch(RESTE_FRANCAIS);
    const tout = textes.join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
  });
});

describe('communauté en anglais (fil, page d’une sortie, profil, carte d’une sortie)', () => {
  it('les textes des pages ont la même forme, les mêmes marques et les mêmes balises dans chaque langue, sans texte vide ni reste de français', () => {
    const francais = feuilles(textesCommunaute.fr);
    const anglais = feuilles(textesCommunaute.en);
    // Mêmes chemins : une règle ou une forme oubliée se verrait (« regles.liste.3 », « carte.bravos.un »).
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
      expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
      expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
    }
    // Trois mots seulement s'écrivent pareil dans les deux langues.
    expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte)).toEqual([
      ['membre.clubs', 'Clubs'],
      ['sortie.distance', 'Distance'],
      ['sortie.notes', 'Notes'],
    ]);
    const tout = [...anglais.values()].join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
    // Le vocabulaire des pages anglaises déjà traduites : « kudos », comme la politique de confidentialité.
    expect(textesCommunaute.en.carte.bravos).toEqual({ un: '{n} kudos', plusieurs: '{n} kudos' });
    // Les chiffres d'une sortie et l'avis d'un contenu masqué se nomment comme dans Mon espace, dans chaque langue.
    for (const langue of locales) {
      const { distance, duree, allure, denivele, notes, contester } = textesCommunaute[langue].sortie;
      const espace = textesEspace[langue].sortie;
      expect([distance, duree, allure, denivele, notes, contester], langue).toEqual([
        espace.distance,
        espace.duree,
        espace.allure,
        espace.denivele,
        espace.notes,
        espace.lireDecision,
      ]);
    }
  });

  it('les nombres du fil s’accordent selon la langue : 0 et 1 au singulier en français, 1 seulement en anglais', () => {
    const carteFr = textesCommunaute.fr.carte;
    const carteEn = textesCommunaute.en.carte;
    expect([0, 1, 2].map((n) => accorder(carteFr.commentaires, n, 'fr'))).toEqual([
      '0 commentaire',
      '1 commentaire',
      '2 commentaires',
    ]);
    expect([0, 1, 2].map((n) => accorder(carteEn.commentaires, n, 'en'))).toEqual([
      '0 comments',
      '1 comment',
      '2 comments',
    ]);
    expect([0, 1, 3].map((n) => accorder(carteFr.bravos, n, 'fr'))).toEqual(['0 bravo', '1 bravo', '3 bravos']);
    expect(accorder(carteEn.bravos, 1, 'en')).toBe('1 kudos');
    // Le nombre s'écrit à la manière de la langue.
    expect(accorder(carteEn.commentaires, 1500, 'en')).toBe('1,500 comments');
    expect(accorder(carteFr.commentaires, 1500, 'fr')).toMatch(/^1\s500 commentaires$/u);
  });

  it('types de sortie, date et distance dans la langue de la page', () => {
    expect(TYPES_SORTIE.map((t) => libelleType(t.id, 'en'))).toEqual([
      'Easy run',
      'Long run',
      'Intervals',
      'Tempo run',
      'Hills',
      'Race',
      'Other',
    ]);
    expect(TYPES_SORTIE.map((t) => libelleType(t.id))).toEqual(TYPES_SORTIE.map((t) => t.libelle));
    // Un type inconnu (donnée ancienne) se nomme « Autre » ou « Other ».
    expect(libelleType('inconnu')).toBe('Autre');
    expect(libelleType('inconnu', 'en')).toBe('Other');
    expect(formaterDateLongue('2026-12-20', 'en')).toBe('December 20, 2026');
    expect(formaterDateLongue('2026-12-20')).toBe('20 décembre 2026');
    expect(formaterDateLongue('pas une date', 'en')).toBe('pas une date');
    expect(formaterKm(10200, 'en')).toBe('10.2');
    expect(formaterKm(10200)).toBe('10,2');
    expect(formaterKm(1234567, 'en')).toBe('1,234.57');
    expect(formaterEntier(1261, 'en')).toBe('1,261');
    expect(formaterEntier(1261)).toBe('1\u00a0261');
  });

  it('la carte d’une sortie s’écrit dans la langue de la page, et son lien la suit', () => {
    const carte = (langue: Locale, niveau: 2 | 3) =>
      html(
        createElement(
          FournisseurLangue,
          { langue, langues: ['fr', 'en'] },
          createElement(CarteSortie, {
            niveau,
            href: '/communaute/sorties/abc',
            titre: 'Sortie de test',
            type: libelleType('longue', langue),
            date: '2026-12-20',
            distanceM: 10200,
            dureeS: 3150,
            allure: '5:09 /km',
            langue,
          }),
        ),
      );
    const anglais = carte('en', 2);
    expect(anglais).toContain('Long run · ');
    expect(anglais).toContain('>December 20, 2026</time>');
    expect(anglais).toContain('<dt>Distance</dt><dd>10.2 km</dd>');
    expect(anglais).toContain('<dt>Duration</dt><dd>52:30</dd>');
    expect(anglais).toContain('<dt>Pace</dt><dd>5:09 /km</dd>');
    // Le niveau du titre vient de la page : 2 sous son titre, 3 sous un titre de partie.
    expect(anglais).toContain(
      '<h2 class="carte-sortie__titre"><a href="/en/communaute/sorties/abc">Sortie de test</a></h2>',
    );
    expect(anglais).not.toContain('hrefLang');
    const francais = carte('fr', 3);
    expect(francais).toContain('Sortie longue · ');
    expect(francais).toContain('>20 décembre 2026</time>');
    expect(francais).toContain('<dt>Distance</dt><dd>10,2 km</dd>');
    expect(francais).toContain('<dt>Durée</dt><dd>52:30</dd>');
    expect(francais).toContain('<dt>Allure</dt><dd>5:09 /km</dd>');
    expect(francais).toContain(
      '<h3 class="carte-sortie__titre"><a href="/communaute/sorties/abc">Sortie de test</a></h3>',
    );
    expect(francais).not.toContain('hrefLang');
  });
});

/** Restes de français dans un formulaire anglais rendu (les identifiants des options, « longue », sont permis). */
const RESTE_FRANCAIS_FORMULAIRE = />[^<]*\b(Date de|Titre|Durée|facultatif|Annuler|Enregistr)[^<]*</;

describe('import d’une sortie en anglais (textes, libellés calculés, formulaire et validation)', () => {
  const reglages = (masqueDepartArriveeM: ReglagesGps['masqueDepartArriveeM'], zones: number): ReglagesGps => ({
    ...REGLAGES_GPS_PAR_DEFAUT,
    utiliserPositions: true,
    masqueDepartArriveeM,
    zones: Array.from({ length: zones }, (_, i) => ({
      id: `zone-${i}`,
      lat: 45.5,
      lon: -73.6,
      rayonM: 800,
      creeLe: '2026-12-20T12:00:00.000Z',
    })),
  });

  it('les textes de la page ont la même forme, les mêmes marques et les mêmes liens dans chaque langue, sans reste de français', () => {
    const francais = feuilles(textesImport.fr);
    const anglais = feuilles(textesImport.en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
      expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
      expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
    }
    // Mots communs aux deux langues : « zone », « Distance » et « Cadence ».
    expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte).map(([cle]) => cle)).toEqual([
      'reglages.zones.un',
      'reglages.zones.plusieurs',
      'resume.distance',
      'resume.tours.cadence',
    ]);
    const tout = [...anglais.values()].join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
    // Le vocabulaire des pages anglaises déjà traduites : « log », « run », « privacy zones ».
    expect(textesImport.en.journal.bouton).toBe('Save to my log');
    expect(textesImport.en.bilan.zones).toBe('privacy zones');
  });

  it('distances, bilan des points masqués et résumé des réglages s’écrivent dans la langue de la page', () => {
    expect(libelleMetres(800, 'en')).toBe('800 m');
    expect(libelleMetres(1500, 'en')).toBe('1.5 km');
    expect(libelleMetres(1500, 'fr')).toBe('1,5 km');
    expect(libelleMetres(1000, 'fr')).toBe('1 km');
    // Aucun point, un point, plusieurs : 1 au singulier dans les deux langues.
    expect(bilanMasque(0, 11, reglages(200, 0), 'en')).toBe('No points hidden.');
    expect(bilanMasque(0, 11, reglages(200, 0), 'fr')).toBe('Aucun point masqué.');
    expect(bilanMasque(1, 11, reglages(200, 0), 'en')).toBe('1 point out of 11 hidden (start and end of the track).');
    expect(bilanMasque(1, 11, reglages(200, 0), 'fr')).toBe('1 point sur 11 masqué (début et fin de la trace).');
    expect(bilanMasque(4, 11, reglages(200, 0), 'fr')).toBe('4 points sur 11 masqués (début et fin de la trace).');
    expect(bilanMasque(6, 11, reglages(200, 1), 'en')).toBe(
      '6 points out of 11 hidden (start and end of the track, privacy zones).',
    );
    expect(bilanMasque(6, 11, reglages(0, 1), 'fr')).toBe('6 points sur 11 masqués (zones de confidentialité).');
    // Le total s'écrit à la manière de la langue.
    expect(bilanMasque(2, 1500, reglages(200, 0), 'en')).toBe(
      '2 points out of 1,500 hidden (start and end of the track).',
    );
    expect(bilanMasque(2, 1500, reglages(200, 0), 'fr')).toMatch(/^2 points sur 1\s500 masqués/u);
    expect(resumeReglages(reglages(200, 0), 'en')).toBe('start and end hidden over 200 m, no zones');
    expect(resumeReglages(reglages(200, 1), 'fr')).toBe('début et fin masqués sur 200 m, 1 zone');
    expect(resumeReglages(reglages(0, 2), 'en')).toBe('start and end visible, 2 zones');
    expect(resumeReglages(reglages(1000, 0), 'fr')).toBe('début et fin masqués sur 1 km, aucune zone');
    expect(descriptionProfil(1112, { min: 30, max: 40 }, 9, 'en')).toBe(
      'Elevation profile over 1.11 km, between 30 and 40 m, elevation gain …12448 tokens truncated…f.texte], `${langue} ${f.id}`).not.toBe('');
      }
    }
    const cartes = (langue: Locale) => {
      const t = textesReglages[langue].connexions;
      return FOURNISSEURS.map((f) => [f.marque ?? t.fichier, t.etats[f.etat]]);
    };
    expect(cartes('en')).toEqual([
      ['FIT, GPX or TCX file', 'Available'],
      ['Strava', 'Not connected: partner access required'],
      ['Garmin Connect', 'Not connected: partner access required'],
      ['COROS', 'Not connected: partner access required'],
      ['Polar', 'Not connected: partner access required'],
      ['Suunto', 'Not connected: partner access required'],
      ['Apple HealthKit', 'Not planned'],
      ['Android Health Connect', 'Not planned'],
      ['Fitbit', 'Not connected: partner access required'],
    ]);
    expect(cartes('fr')).toEqual(
      typographier([
        ['Fichier FIT, GPX ou TCX', 'Disponible'],
        ['Strava', 'Non connecté : accès partenaire requis'],
        ['Garmin Connect', 'Non connecté : accès partenaire requis'],
        ['COROS', 'Non connecté : accès partenaire requis'],
        ['Polar', 'Non connecté : accès partenaire requis'],
        ['Suunto', 'Non connecté : accès partenaire requis'],
        ['Apple HealthKit', 'Non prévu'],
        ['Android Health Connect', 'Non prévu'],
        ['Fitbit', 'Non connecté : accès partenaire requis'],
      ]),
    );
  });

  it('le formulaire du profil s’écrit dans la langue de la page ; le français reste celui d’avant la traduction', () => {
    const formulaire = (langue: Locale) =>
      rendu(
        langue,
        createElement(FormulaireProfil, {
          prenom: 'Camille',
          pseudo: 'test-coureur',
          biographie: '',
          profilPublic: false,
        }),
      );
    const anglais = formulaire('en');
    for (const texte of [
      '>Public username</label>',
      'class="field__hint">3 to 24 characters: letters, digits, hyphens or underscores.</p>',
      'value="test-coureur"',
      '>Bio</label>',
      'class="field__hint">Up to 300 characters. Visible only if your profile is public.</p>',
      '>Make my profile visible to signed-in members</label>',
      '<button type="submit" class="btn btn--primary">Save the profile</button>',
    ]) {
      expect(anglais, texte).toContain(texte);
    }
    expect(anglais).not.toMatch(RESTE_FRANCAIS_REGLAGES);
    const francais = formulaire('fr');
    for (const texte of [
      '>Pseudo public</label>',
      'class="field__hint">De 3 à 24 caractères : lettres, chiffres, tirets ou tirets bas.</p>',
      '>Présentation</label>',
      'class="field__hint">300 caractères au maximum. Visible seulement si votre profil est public.</p>',
      '>Rendre mon profil visible aux membres connectés</label>',
      '<button type="submit" class="btn btn--primary">Enregistrer le profil</button>',
    ]) {
      expect(francais, texte).toContain(typographier(texte));
    }
  });

  it('les formulaires de la sécurité s’écrivent dans la langue de la page ; le français reste celui d’avant la traduction', () => {
    const adresse = (langue: Locale) =>
      rendu(langue, createElement(FormulaireChangementAdresse, { titreId: 'titre-test', joursRetablissement: 7 }));
    const motDePasse = (langue: Locale) =>
      rendu(langue, createElement(FormulaireChangementMotDePasse, { titreId: 'titre-test' }));
    const langueCourriels = (langue: Locale, courriels: string, pagesTraduites: boolean) =>
      rendu(langue, createElement(FormulaireLangueCourriels, { langue: courriels, pagesTraduites }));
    const renvoi = (langue: Locale) => rendu(langue, createElement(FormulaireRenvoiConfirmation));
    const annulation = (langue: Locale) => rendu(langue, createElement(FormulaireAnnulationChangementAdresse));

    const anglais = [
      adresse('en'),
      motDePasse('en'),
      langueCourriels('en', 'en', true),
      renvoi('en'),
      annulation('en'),
    ].join('\n');
    for (const texte of [
      'aria-labelledby="titre-test"',
      '>New email address</label>',
      '<button type="submit" class="btn btn--primary">Get a link at this address</button>',
      '<p class="small">Your current address remains the account address until you open the link received at the new address. A notice is then sent to the previous one, with a link valid for 7 days that lets you restore it if you did not make this change.</p>',
      '>Current password</label>',
      '>New password</label>',
      `class="field__hint">At least ${MOT_DE_PASSE_MIN} characters.</p>`,
      '>Confirm the new password</label>',
      '<button type="submit" class="btn btn--primary">Change the password</button>',
      '<p class="small">Your other devices will be signed out. This device stays signed in.</p>',
      '>Language of account emails</label>',
      'class="field__hint">Address confirmation, password reset link and password change notice. The language of the pages is chosen separately, at the top of the page.</p>',
      '<option value="fr">Français (French)</option>',
      '<option value="en" selected="">English</option>',
      '<button type="submit" class="btn btn--ghost">Save the language</button>',
      '<button type="submit" class="btn btn--ghost">Get a new link</button>',
      '<button type="submit" class="btn btn--ghost">Cancel this request</button>',
    ]) {
      expect(anglais, texte).toContain(texte);
    }
    expect(anglais).not.toMatch(RESTE_FRANCAIS_REGLAGES);
    // Les deux champs « Current password » ont chacun leur formulaire, nommé par son titre.
    expect(anglais.split('>Current password</label>').length - 1).toBe(2);

    const francais = [
      adresse('fr'),
      motDePasse('fr'),
      langueCourriels('fr', 'fr', false),
      renvoi('fr'),
      annulation('fr'),
    ].join('\n');
    for (const texte of [
      '>Nouvelle adresse courriel</label>',
      '<button type="submit" class="btn btn--primary">Recevoir un lien à cette adresse</button>',
      '<p class="small">Votre adresse actuelle reste celle du compte jusqu’à ce que vous ouvriez le lien reçu à la nouvelle adresse. Un avis part ensuite vers l’ancienne, avec un lien valable 7 jours qui permet de la rétablir si ce changement n’était pas le vôtre.</p>',
      '>Mot de passe actuel</label>',
      '>Nouveau mot de passe</label>',
      `class="field__hint">${MOT_DE_PASSE_MIN} caractères minimum.</p>`,
      '>Confirmez le nouveau mot de passe</label>',
      '<button type="submit" class="btn btn--primary">Changer le mot de passe</button>',
      '<p class="small">Vos autres appareils seront déconnectés. Cet appareil reste connecté.</p>',
      '>Langue des courriels du compte</label>',
      // Site servi en français seulement (configuration par défaut) : l'indice d'avant la traduction, mot pour mot.
      'class="field__hint">Confirmation d’adresse, lien de réinitialisation et avis de changement du mot de passe. Les pages du site restent en français pour l’instant.</p>',
      '<option value="fr" selected="">Français</option>',
      '<option value="en">English (anglais)</option>',
      '<button type="submit" class="btn btn--ghost">Enregistrer la langue</button>',
      '<button type="submit" class="btn btn--ghost">Recevoir un nouveau lien</button>',
      '<button type="submit" class="btn btn--ghost">Annuler cette demande</button>',
    ]) {
      expect(francais, texte).toContain(texte);
    }
    // Site servi aussi en anglais : la langue des pages se choisit à part, et l'indice le dit.
    expect(langueCourriels('fr', 'en', true)).toContain(
      'class="field__hint">Confirmation d’adresse, lien de réinitialisation et avis de changement du mot de passe. La langue des pages se choisit à part, en haut de la page.</p>',
    );
    expect(langueCourriels('en', 'fr', false)).toContain('<option value="fr" selected="">Français (French)</option>');
    // La durée du lien de rétablissement est celle que donne la page, jamais une valeur écrite dans le formulaire.
    expect(
      rendu('en', createElement(FormulaireChangementAdresse, { titreId: 'titre-test', joursRetablissement: 3 })),
    ).toContain('with a link valid for 3 days that lets you restore it');
    // Un libellé donné remplace celui du bouton de renvoi.
    expect(rendu('en', createElement(FormulaireRenvoiConfirmation, { libelle: 'Libellé de test' }))).toContain(
      '<button type="submit" class="btn btn--ghost">Libellé de test</button>',
    );
  });

  it('la page Sécurité : l’adresse demandée remplace sa balise sans être lue comme du texte balisé ; dates écrites dans la langue', () => {
    /** Ce que la page affiche pour un changement d'adresse en attente. */
    const enAttente = (langue: Locale, adresse: string) =>
      html(
        texteRiche(
          remplir(textesReglages[langue].securite.enAttente, { date: formaterDateLongue('2026-12-21', langue) }),
          { fort: enGras, adresse: () => createElement('span', { className: 'adresse-courriel' }, adresse) },
        ),
      );
    expect(enAttente('en', 'nouvelle@example.test')).toBe(
      '<strong>Address change pending.</strong> On December 21, 2026, you asked to use <span class="adresse-courriel">nouvelle@example.test</span>. Open the link sent to that address to confirm; until then, your account keeps the address above.',
    );
    expect(enAttente('fr', 'nouvelle@example.test')).toBe(
      typographier(
        '<strong>Changement d’adresse en attente.</strong> Le 21 décembre 2026, vous avez demandé à utiliser <span class="adresse-courriel">nouvelle@example.test</span>. Ouvrez le lien envoyé à cette adresse pour confirmer ; d’ici là, votre compte garde l’adresse ci-dessus.',
      ),
    );
    // Une adresse qui contiendrait une balise reste du texte : elle n'entre jamais dans le texte analysé.
    expect(enAttente('en', '<b>x</b>@example.test')).toContain(
      '<span class="adresse-courriel">&lt;b&gt;x&lt;/b&gt;@example.test</span>',
    );
    expect(html(texteRiche(textesReglages.en.securite.aConfirmer, { fort: enGras }))).toBe(
      '<strong>Address not confirmed yet.</strong> Open the link you received when you signed up. Without a confirmed address, you cannot share your runs or comment in the community.',
    );
    expect(html(texteRiche(textesReglages.fr.securite.aConfirmer, { fort: enGras }))).toBe(
      '<strong>Adresse à confirmer.</strong> Ouvrez le lien reçu à l’inscription. Sans adresse confirmée, vous ne pouvez ni partager vos sorties ni commenter dans la communauté.',
    );
    expect(remplir(textesReglages.en.securite.confirmee, { date: formaterDateLongue('2026-12-21', 'en') })).toBe(
      'Address confirmed on December 21, 2026.',
    );
    expect(remplir(textesReglages.fr.securite.confirmee, { date: formaterDateLongue('2026-12-21', 'fr') })).toBe(
      'Adresse confirmée le 21 décembre 2026.',
    );
  });
});

describe('Mon espace en anglais, troisième partie (confidentialité et données)', () => {
  /** Rendu d'un formulaire dans une langue, les deux langues servies. */
  function rendu(langue: Locale, element: ReactNode): string {
    return html(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, element));
  }
  /** Mots de la page et des formulaires d'avant la traduction : aucun ne doit rester dans le rendu anglais. */
  const RESTE_FRANCAIS_CONFIDENTIALITE =
    /Accord|Aucun|Donner|Retirer|Écrivez|Supprimer|SUPPRIMER|Suppression|sortie|fréquence/;
  const MATIN = '2026-12-21T13:31:00.000Z';

  it('les textes de la page ont la même forme, les mêmes marques et les mêmes balises dans chaque langue, sans reste de français', () => {
    const francais = feuilles(textesConfidentialite.fr);
    const anglais = feuilles(textesConfidentialite.en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
      expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
      expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
    }
    // Seul l'en-tête de colonne « Version » s'écrit pareil dans les deux langues.
    expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte).map(([cle]) => cle)).toEqual([
      'page.colonneVersion',
    ]);
    const tout = [...anglais.values()].join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      expect(tout).not.toContain(interdit);
    }
    for (const langue of locales) {
      const t = textesConfidentialite[langue];
      // Le vocabulaire du menu de Mon espace ; le bouton de suppression porte le titre de sa section.
      expect(t.page.fil).toBe(textesEspace[langue].menu.confidentialite);
      expect(t.suppression.bouton).toBe(t.page.suppressionTitre);
      // Le mot à écrire n'est jamais dans le texte : c'est celui que l'action vérifie (lib/domain/comptes.ts).
      expect(variables(t.suppression.libelle)).toEqual(['mot']);
      expect(t.suppression.libelle).not.toContain(MOTS_CONFIRMATION_SUPPRESSION[langue]);
    }
    expect(MOTS_CONFIRMATION_SUPPRESSION).toEqual({ fr: 'SUPPRIMER', en: 'DELETE' });
    // Ce que voient les autres membres : jamais la position GPS ni la fréquence cardiaque, dans les deux langues.
    expect(textesConfidentialite.en.page.visibilite.slice(2)).toEqual([
      'No GPS position and no drawing of the route: only the summary of the run.',
      'No health data: not your heart rate, your recovery check-ins or your alerts.',
      'In the ranking of a club or a challenge you join: your username and the total of the runs you share.',
    ]);
    expect(textesConfidentialite.en.page.suppressionTexte).toBe(
      'Deletion is permanent. It erases your account, your runs, your comments, your kudos, your blocks, your check-ins, your messages with a coach, the challenges and events you created, and the history of your consents. The reports you sent are removed. A club you are responsible for passes to its longest-standing member; with no other member, it is deleted.',
    );
  });

  it('le français de la page reprend mot pour mot celui d’avant la traduction', () => {
    const t = textesConfidentialite.fr.page;
    expect([t.metaTitre, t.titre, t.fil, t.exportTitre, t.exportBouton, t.santeTitre]).toEqual([
      'Confidentialité et données',
      'Confidentialité et données',
      'Confidentialité',
      'Exporter mes données',
      'Télécharger mes données (JSON)',
      'Données de santé',
    ]);
    expect(t.lead).toBe('Vous pouvez consulter vos données, les emporter ou supprimer votre compte.');
    expect(t.exportTexte).toBe(
      'Un fichier JSON contient votre compte, vos sorties, vos commentaires, vos bravos, vos blocages et l’historique de vos accords. Le mot de passe et les jetons de session n’y figurent jamais.',
    );
    expect(t.santeTexte).toBe(
      'Les fichiers de montre contiennent souvent la fréquence cardiaque. BENEX ATHLETIC ne la garde qu’avec votre accord exprès, et elle n’est visible que par vous.',
    );
    expect([t.historiqueTitre, t.historiqueAucun, t.historiqueLegende]).toEqual([
      'Historique de mes accords',
      'Aucun accord particulier pour l’instant.',
      'Accords donnés, avec la version du texte lu (dates à l’heure de Montréal)',
    ]);
    expect([t.colonneAccord, t.colonneVersion, t.colonneDonne, t.colonneRetire, t.enCours]).toEqual([
      'Accord',
      'Version',
      'Donné le',
      'Retiré le',
      'En cours',
    ]);
    expect([t.visibiliteTitre, ...t.visibilite]).toEqual(
      typographier([
        'Ce que voient les autres membres',
        'Vos sorties : seulement celles que vous partagez, avec leur titre, leurs chiffres et leurs notes.',
        'Votre profil : seulement s’il est public.',
        'Aucune position GPS et aucun dessin du tracé : seulement le résumé de la sortie.',
        'Aucune donnée de santé : ni votre fréquence cardiaque, ni vos bilans de récupération, ni vos alertes.',
        'Dans le classement d’un club ou d’un challenge que vous rejoignez : votre pseudo et le total de vos sorties partagées.',
      ]),
    );
    expect([t.suppressionTitre, t.suppressionTexte, t.politique]).toEqual(
      typographier([
        'Supprimer mon compte',
        'La suppression est définitive. Elle efface votre compte, vos sorties, vos commentaires, vos bravos, vos blocages, vos bilans, vos messages avec un coach, les challenges et les événements que vous avez créés, et l’historique de vos accords. Les signalements que vous avez envoyés sont retirés. Un club dont vous êtes responsable passe au membre le plus ancien ; sans autre membre, il est supprimé.',
        'Lire la politique de confidentialité',
      ]),
    );
  });

  it('l’accord « sante » s’écrit dans la langue de la page, avec le texte de l’accord dans cette langue', () => {
    const accord = (langue: Locale, accordeLe: string | null, aJour: boolean, sorties: number) =>
      rendu(langue, createElement(AccordSante, { accordeLe, aJour, sortiesConcernees: sorties }));
    const lu = TEXTES_CONSENTEMENT.sante.textes;
    const sans = accord('en', null, false, 0);
    for (const texte of [
      `>${lu.en.titre}</h3>`,
      `>${lu.en.texte}</p>`,
      '<p><strong>No consent.</strong> The heart rate in your files is not kept.</p>',
      '>I agree that BENEX ATHLETIC keeps the heart rate of my imported runs, under the conditions above.</label>',
      '<button type="submit" class="btn btn--primary">Give my consent</button>',
    ]) {
      expect(sans, texte).toContain(texte);
    }
    expect(sans).not.toContain('Withdraw my consent');
    expect(sans).not.toMatch(RESTE_FRANCAIS_CONFIDENTIALITE);
    // Accord en cours : la date dans la langue, le nombre de sorties accordé, le retrait ; pas de case à cocher.
    const date = formaterDateHeure(MATIN, 'en');
    expect(accord('en', date, true, 1)).toContain(
      '<p><strong>Consent given on December 21, 2026 at 8:31 a.m. (Montréal time).</strong> 1 run has heart rate data.</p>',
    );
    expect(accord('en', date, true, 2)).toContain(
      '<strong>Consent given on December 21, 2026 at 8:31 a.m. (Montréal time).</strong> 2 runs have heart rate data.</p>',
    );
    // Le fuseau suit l'heure : sans lui, un membre d'un autre pays la lirait comme la sienne.
    expect(accord('en', formaterDateHeure('2026-07-01T16:05:00.000Z', 'en'), true, 1)).toContain(
      '<strong>Consent given on July 1, 2026 at 12:05 p.m. (Montréal time).</strong> 1 run has heart rate data.</p>',
    );
    const avec = accord('en', date, true, 0);
    for (const texte of [
      '</strong> No run has heart rate data yet.</p>',
      '<p class="small">Withdrawing consent immediately erases the heart rate of all your runs. The runs themselves stay in your log.</p>',
      '<button type="submit" class="btn btn--ghost">Withdraw my consent</button>',
    ]) {
      expect(avec, texte).toContain(texte);
    }
    expect(avec).not.toContain('Give my consent');
    // Accord à jour : pas d'avertissement « texte changé ».
    expect(avec).not.toContain('The text has changed since your consent.');
    expect(avec).not.toMatch(RESTE_FRANCAIS_CONFIDENTIALITE);
    // Le texte a changé depuis l'accord : l'avertissement et la case reviennent, le retrait reste possible.
    const change = accord('en', date, false, 3);
    expect(change).toContain(
      '<p class="callout callout--warn">The text has changed since your consent. Read it again: for your next imports to keep heart rate, give your consent again.</p>',
    );
    expect(change).toContain('Give my consent');
    expect(change).toContain('Withdraw my consent');
  });

  it('l’accord « sante » en français : les textes d’avant la traduction, mot pour mot', () => {
    const accord = (accordeLe: string | null, aJour: boolean, sorties: number) =>
      rendu('fr', createElement(AccordSante, { accordeLe, aJour, sortiesConcernees: sorties }));
    const lu = TEXTES_CONSENTEMENT.sante.textes.fr;
    const change = accord(formaterDateHeure(MATIN, 'fr'), false, 2);
    for (const texte of [
      `>${lu.titre}</h3>`,
      `>${lu.texte}</p>`,
      '<p><strong>Accord donné le 21 décembre 2026 à 08\u00a0h\u00a031 (heure de Montréal).</strong> 2 sorties portent une fréquence cardiaque.</p>',
      '<p class="callout callout--warn">Le texte a changé depuis votre accord. Relisez-le : pour que vos prochains imports gardent la fréquence cardiaque, donnez de nouveau votre accord.</p>',
      '>J’accepte que BENEX ATHLETIC garde la fréquence cardiaque de mes sorties importées, aux conditions ci-dessus.</label>',
      '<button type="submit" class="btn btn--primary">Donner mon accord</button>',
      '<p class="small">Retirer l’accord efface tout de suite la fréquence cardiaque de toutes vos sorties. Les sorties elles-mêmes restent dans votre journal.</p>',
      '<button type="submit" class="btn btn--ghost">Retirer mon accord</button>',
    ]) {
      expect(change, texte).toContain(typographier(texte));
    }
    const date = formaterDateHeure(MATIN, 'fr');
    expect(accord(date, true, 1)).toContain('</strong> 1 sortie porte une fréquence cardiaque.</p>');
    expect(accord(date, true, 1)).not.toContain('Le texte a changé depuis votre accord.');
    expect(accord(date, true, 0)).toContain('</strong> Aucune sortie ne porte encore de fréquence cardiaque.</p>');
    expect(accord(null, false, 0)).toContain(
      '<p><strong>Aucun accord.</strong> La fréquence cardiaque de vos fichiers n’est pas gardée.</p>',
    );
  });

  it('la suppression demande le mot de la langue de la page, celui que l’action vérifie ; le français reste celui d’avant', () => {
    const anglais = rendu('en', createElement(FormulaireSuppression));
    for (const texte of [
      '>Type DELETE to confirm',
      'class="field__hint">Your account, your runs, your comments and your kudos will be erased. This action is permanent.</p>',
      '<button type="submit" class="btn btn--ghost">Delete my account</button>',
    ]) {
      expect(anglais, texte).toContain(texte);
    }
    expect(anglais).not.toMatch(RESTE_FRANCAIS_CONFIDENTIALITE);
    const francais = rendu('fr', createElement(FormulaireSuppression));
    for (const texte of [
      '>Écrivez SUPPRIMER pour confirmer',
      'class="field__hint">Votre compte, vos sorties, vos commentaires et vos bravos seront effacés. Cette action est définitive.</p>',
      '<button type="submit" class="btn btn--ghost">Supprimer mon compte</button>',
    ]) {
      expect(francais, texte).toContain(texte);
    }
    expect(francais).not.toContain('DELETE');
  });

  it('les dates et heures des accords s’écrivent à la manière de la langue, à l’heure de Montréal ; une date illisible reste telle quelle', () => {
    expect(formaterDateHeure(MATIN, 'fr')).toBe('21 décembre 2026 à 08\u00a0h\u00a031');
    expect(formaterDateHeure(MATIN, 'en')).toBe('December 21, 2026 at 8:31 a.m.');
    // Heure d'été : quatre heures d'écart avec le temps universel, au lieu de cinq.
    expect(formaterDateHeure('2026-07-01T16:05:00.000Z', 'fr')).toBe('1er juillet 2026 à 12\u00a0h\u00a005');
    expect(formaterDateHeure('2026-07-01T16:05:00.000Z', 'en')).toBe('July 1, 2026 at 12:05 p.m.');
    // Le soir à Montréal, le lendemain en temps universel : la date reste celle de Montréal.
    expect(formaterDateHeure('2026-12-22T03:15:00.000Z', 'en')).toBe('December 21, 2026 at 10:15 p.m.');
    expect(formaterDateHeure('pas une date', 'en')).toBe('pas une date');
  });
});

describe('Mon espace en anglais, quatrième partie (« Mes plans » et « Mon coaching »)', () => {
  /** Rendu d'un composant dans une langue, les deux langues servies, sans les séparateurs de React. */
  function rendu(langue: Locale, element: ReactNode): string {
    return html(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, element)).replaceAll(
      '<!-- -->',
      '',
    );
  }
  const PARAMETRES: ParametresPlan = {
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: 8,
    joursDisponibles: [1, 3, 5, 6],
    sortieLongueJour: 6,
    dureeDepartMin: 60,
  };

  it('les textes de ces pages ont la même forme, les mêmes marques et les mêmes balises dans chaque langue, sans reste de français', () => {
    for (const textes of [textesMesPlans, textesCoaching]) {
      const francais = feuilles(textes.fr);
      const anglais = feuilles(textes.en);
      expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
      for (const [cle, texte] of anglais) {
        expect(texte.trim(), cle).not.toBe('');
        expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
        expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
        expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
      }
      // Aucun texte n'est commun aux deux langues.
      expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte)).toEqual([]);
      const tout = [...anglais.values()].join('\n').toLowerCase();
      for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
        expect(tout).not.toContain(interdit);
      }
    }
    // Le vocabulaire des pages déjà traduites : le tableau de bord nomme chaque page comme elle se nomme.
    for (const langue of locales) {
      expect(textesMesPlans[langue].liste.titre).toBe(textesEspace[langue].tableau.plans);
      expect(textesCoaching[langue].titre).toBe(textesEspace[langue].tableau.coaching);
    }
    expect(textesEspace.en.tableau.coach).toBe('Coach area');
    expect(textesCoaching.en.roleCoach).toContain('<lien>open the coach area</lien>');
    // Un plan reste un exemple, non validé par un entraîneur, sur chaque page et dans chaque langue.
    const mises = (t: (typeof textesMesPlans)[Locale]) => [
      t.liste.lead,
      t.liste.enregistre,
      t.plan.lead,
      t.modifier.lead,
    ];
    for (const texte of mises(textesMesPlans.fr))
      expect(texte).toMatch(/validé par un entraîneur|valider par un entraîneur/);
    for (const texte of mises(textesMesPlans.en)) expect(texte).toContain('approved by a coach');
  });

  it('le français de ces pages reprend mot pour mot celui d’avant la traduction', () => {
    const { fil, liste, plan, calendrier, modifier } = textesMesPlans.fr;
    expect(Object.values(fil)).toEqual(['Mes plans', 'Plan enregistré', 'Calendrier', 'Modifier']);
    expect(Object.values(liste)).toEqual([
      'Mes plans enregistrés',
      'Mes plans enregistrés',
      "Des plans d'exemple que vous avez gardés. Aucun n'est validé par un entraîneur.",
      'Aucun plan enregistré pour l’instant.',
      'Enregistré le {date} · exemple, non validé par un entraîneur',
      { un: '{n} plan sur {max} possibles.', plusieurs: '{n} plans sur {max} possibles.' },
      'Créer un plan d’exemple',
      'Retour à Mon espace',
    ]);
    // Seule la note d'un plan montré tel quel, « telQuEnregistre », est nouvelle : elle n'apparaît que sur une page
    // d'une autre langue.
    const { telQuEnregistre, allures, ...avant } = plan;
    expect(telQuEnregistre).toContain('en français');
    // Les allures calculées sont présentées comme une estimation à valider, jamais comme des allures confirmées.
    expect(allures.estimation).toMatch(/estimation \(formule de Riegel\), à valider par un entraîneur/);
    expect(textesMesPlans.en.plan.allures.estimation).toMatch(/estimate \(Riegel formula\)/);
    expect(Object.values(avant)).toEqual([
      'Plan enregistré',
      "Plan d'exemple enregistré. Il doit être validé par un entraîneur avant usage.",
      'Placer dans un calendrier',
      'Modifier les paramètres',
      "La copie garde le même contenu et s'ajoute à vos plans. Ce plan ne change pas.",
      'Dupliquer ce plan',
      'Vous avez {max} plans enregistrés. Supprimez-en un pour dupliquer celui-ci.',
      'Supprimer ce plan',
      'Ce plan est effacé de Mon espace. Cette action est définitive.',
      'Supprimer définitivement ce plan',
    ]);
    expect(Object.values(calendrier)).toEqual(
      typographier([
        'Calendrier du plan',
        'Calendrier du plan',
        'Lundi de la première semaine',
        'Chaque séance est placée au jour prévu. Si la date choisie n’est pas un lundi, la semaine commence au lundi précédent. Le calendrier ne tient pas compte de vos autres engagements et n’envoie aucun rappel.',
        'Afficher le calendrier',
        'Date invalide : indiquez une date complète.',
        'La semaine 1 commence le {date}.',
        'Du {debut} au {fin}.',
        ' : ',
        // Nouveau depuis la réunion des deux versions : les sorties du jour, à côté de la séance prévue.
        'au journal : {duree}, {km} km',
        'Retour au plan',
      ]),
    );
    expect(Object.values(modifier)).toEqual([
      'Modifier le plan',
      'Modifier le plan',
      "Les paramètres changent et le plan est régénéré à partir d'eux. Le plan reste un exemple, à valider par un entraîneur.",
    ]);
    // Le prix, le lien vers les messages et la carte des plans sont nouveaux depuis la réunion des deux versions ; ce que
    // le coach verra, depuis #140 (protection des données).
    const {
      prix,
      paiementFerme,
      cycleAbonnement,
      suiviApercu,
      detailPrix,
      messages,
      plansTitre,
      plansTexte,
      ceQueVoitTitre,
      ceQueVoit,
      ceQueNeVoitPas,
      partagesTitre,
      partagesAide,
      partagesCategories,
      partagesEnregistrer,
      ...coaching
    } = textesCoaching.fr;
    expect(ceQueVoitTitre).toBe('Ce que votre coach verra');
    expect(ceQueVoit.join(' ')).toMatch(/sans la fréquence cardiaque/);
    expect(ceQueVoit.join(' ').replaceAll('\u00a0', ' ')).toMatch(/accord « récupération »/);
    expect(ceQueNeVoitPas).toMatch(/arrêter le suivi/);
    // Partages d'avant le suivi (migration 0029) : rien par défaut, et la santé est nommée comme telle.
    expect(ceQueVoit.join(' ')).toMatch(/Ce qui date d’avant ce suivi reste privé/);
    expect([partagesTitre, partagesEnregistrer]).toEqual([
      'Ce que mon coach voit d’avant ce suivi',
      'Enregistrer mes choix',
    ]);
    expect(partagesAide).toMatch(/^Rien n’est coché au départ/);
    expect(Object.keys(partagesCategories)).toEqual([...CATEGORIES_PARTAGE]);
    expect(partagesCategories.sommeil).toMatch(/^Donnée de santé/);
    expect([prix, paiementFerme, detailPrix]).toEqual(
      typographier([
        'Coaching humain : {prix} par mois, avant taxes.',
        'Le paiement n’est pas encore ouvert.',
        'Voir le détail du prix',
      ]),
    );
    expect([cycleAbonnement, suiviApercu]).toEqual(
      typographier(['Cycle d’abonnement : {cycle}.', 'Le suivi d’aperçu reste ouvert sans encaissement.']),
    );
    expect([messages, plansTitre]).toEqual(['Ouvrir les messages', 'Mes plans d’entraînement']);
    expect(variables(plansTexte)).toEqual(['max', 'min']);
    expect(Object.values(coaching)).toEqual(
      typographier([
        'Mon coaching',
        'Mon coaching',
        'Le coaching est attribué par l’équipe BENEX ATHLETIC. Vous acceptez ou refusez chaque proposition, et vous pouvez mettre fin au suivi à tout moment.',
        'Mon coaching',
        'Vous avez aussi le rôle coach : <lien>ouvrir l’espace coach</lien>.',
        'Propositions',
        'Aucune proposition en attente.',
        'Proposée le {date}',
        'Coach proposé : {pseudo}',
        'Rien n’est partagé avec ce coach tant que vous n’avez pas accepté.',
        'J’ai lu cet avertissement et je l’accepte.',
        'Accepter',
        'Refuser',
        'Mon coach',
        'Aucun coach rattaché pour l’instant.',
        'Suivi actif',
        'Mettre fin au suivi',
        'Programmes publiés',
        'Aucun programme publié pour l’instant.',
        'Par {pseudo} · publié le {date}',
      ]),
    );
  });

  it('le suivi en direct et les séances à répétitions ont la même forme et les mêmes marques dans chaque langue, sans reste de français', () => {
    for (const [textes, communs] of [
      [textesSuivi, ['distance', 'pause']],
      [textesSeances, ['proposition.plan']],
    ] as const) {
      const francais = feuilles(textes.fr);
      const anglais = feuilles(textes.en);
      expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
      for (const [cle, texte] of anglais) {
        expect(texte.trim(), cle).not.toBe('');
        expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
        expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
      }
      expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte).map(([cle]) => cle)).toEqual(communs);
      const tout = [...anglais.values()].join('\n').toLowerCase();
      for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
        expect(tout).not.toContain(interdit);
      }
    }
    // Ce que devient la position est dit avant de démarrer, dans chaque langue.
    expect(textesSuivi.fr.positions).toMatch(/restent sur cet appareil.*sans coordonnées, sans le départ ni l’arrivée/);
    expect(textesSuivi.en.positions).toMatch(
      /stay on this device.*without coordinates, without the start or the finish/,
    );
    // Une allure proposée par un coach ne s'applique jamais sans l'accord de la personne.
    for (const texte of [textesSeances.fr.seances.version, textesSeances.fr.proposition.texte])
      expect(texte).toMatch(/que si vous l’acceptez|que si l’athlète l’accepte/);
    for (const texte of [textesSeances.en.seances.version, textesSeances.en.proposition.texte])
      expect(texte).toMatch(/only if (you accept|the athlete accepts) it/);
  });

  it('les pages refaites dans les deux langues (#141) ont la même forme et les mêmes marques, sans reste de français', () => {
    for (const [textes, communs] of [
      [
        textesPerformance,
        [
          'metaTitre',
          'kicker',
          'fil',
          'colonnes.distance',
          'atelier.date',
          'atelier.distance',
          'atelier.protocoles.marathon',
          'atelier.distancesCourse.marathon',
        ],
      ],
      [
        textesMessagesCoach,
        [
          'liste.metaTitre',
          'liste.kicker',
          'liste.titre',
          'liste.fil',
          'liste.coach',
          'fil.coach',
          'formulaire.message',
        ],
      ],
      [textesPilotage, []],
      [textesIntelligence, ['fil']],
      [textesCoureur, ['profil.discipline']],
      [
        textesCampagnes,
        [
          'faits.dates',
          'total.participants.un',
          'total.participants.plusieurs',
          'total.detail',
          'reglement.versionTitre',
        ],
      ],
      [
        textesSocial,
        [
          'champs.date',
          'champs.club',
          'challenges.kicker',
          'challenges.participants.un',
          'challenges.participants.plusieurs',
          'evenements.ligne',
        ],
      ],
      [textesClubs, ['acces.public', 'roles.admin']],
      [textesPartenaires, ['espace.codes.titre']],
      [textesRecap, ['jours.initiales.5', 'comparaison.colonnes', 'image.fichier']],
      [textesAvis, ['metaTitre']],
    ] as const) {
      const francais = feuilles(textes.fr);
      const anglais = feuilles(textes.en);
      expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
      for (const [cle, texte] of anglais) {
        expect(texte.trim(), cle).not.toBe('');
        expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
        expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
        expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
      }
      expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte).map(([cle]) => cle)).toEqual(communs);
      const tout = [...anglais.values(), ...francais.values()].join('\n').toLowerCase();
      for (const interdit of ['olympi', 'founder', 'fondateur', 'guarantee', 'garanti', 'diagnos']) {
        expect(tout).not.toContain(interdit);
      }
    }
    // Performance : rien n'est présenté comme un avis médical, et la phrase « Rien n'est estimé » est retirée.
    expect(textesPerformance.fr.reperes).toMatch(/ne remplacent pas un avis médical/);
    expect(textesPerformance.en.reperes).toMatch(/do not replace medical advice/);
    expect(JSON.stringify(textesPerformance.fr)).not.toMatch(/Rien n.est estimé/);
    // La page s'adresse aussi à une personne sans coach.
    expect(textesPerformance.fr.reperes).not.toMatch(/Votre coach/);
    expect(textesPerformance.en.reperes).not.toMatch(/Your coach/);
  });

  it('un plan montré tel quel, en français, est marqué comme français sur la page anglaise ; la mention santé suit la page', () => {
    const telQuel = rendu(
      'en',
      createElement(PlanAffiche, { plan: genererPlan(PARAMETRES), langue: 'fr', languePage: 'en' }),
    );
    expect(telQuel).toMatch(/^<div class="outil" lang="fr-CA">/);
    expect(telQuel).toContain(typographier('Exemple : à valider par un entraîneur avant usage'));
    expect(telQuel).toMatch(/<strong>Mardi\u00a0: Seuil<\/strong> · \d+\u00a0min/);
    // Mention santé en anglais, dans un bloc français : elle porte la langue de la page et mène à la page anglaise.
    expect(telQuel).toContain('<p class="callout callout--warn" role="note" lang="en-CA">');
    expect(telQuel).toContain(`<strong>${getT('en')('health.short')}</strong>`);
    expect(telQuel).toContain('href="/en/legal/avertissement-sante"');
    // Dans la langue de la page : aucune marque de langue, ni sur le plan ni sur la mention.
    for (const langue of locales) {
      const memeLangue = rendu(langue, createElement(PlanAffiche, { plan: genererPlan(PARAMETRES, langue), langue }));
      expect(memeLangue, langue).toMatch(/^<div class="outil">/);
      expect(memeLangue, langue).not.toContain(' lang=');
    }
    const texte = (langue: Locale, languePage: Locale) =>
      html(createElement(TexteDuPlan, { texte: 'Seuil', langue, languePage }));
    expect(texte('fr', 'en')).toBe('<span lang="fr-CA">Seuil</span>');
    expect(texte('fr', 'fr')).toBe('Seuil');
    expect(texte('en', 'en')).toBe('Seuil');
  });

  it('accepter un suivi : l’avertissement, la case et le bouton sont dans la langue de la page ; la case n’est jamais cochée d’avance', () => {
    const { textes } = TEXTES_CONSENTEMENT['avertissement-coaching'];
    for (const langue of locales) {
      const t = textesCoaching[langue];
      const acceptation = rendu(langue, createElement(AcceptationCoaching, { affectationId: 'affectation-test' }));
      for (const attendu of [
        `>${typographierPour(langue, textes[langue].titre)}</h4>`,
        `>${typographierPour(langue, textes[langue].texte)}</p>`,
        `>${t.caseAvertissement}</label>`,
        `>${t.accepter}</button>`,
        '<input type="hidden" name="affectationId" value="affectation-test"/>',
        '<input type="hidden" name="reponse" value="accepter"/>',
      ]) {
        expect(acceptation, attendu).toContain(attendu);
      }
      const autre = langue === 'fr' ? 'en' : 'fr';
      const autres = typographierPour(autre, textes[autre]);
      for (const absent of [autres.titre, autres.texte, textesCoaching[autre].caseAvertissement]) {
        expect(acceptation, absent).not.toContain(absent);
      }
      expect(acceptation).toMatch(/<input [^>]*name="avertissement"[^>]*>/);
      expect(acceptation).not.toContain('checked');
    }
  });

  it('les réponses des actions existent dans les deux langues ; l’erreur garde sa clé et se traduit', () => {
    const attendus: [MessageKey, string, string][] = [
      ['plan.edit.signIn', 'Connectez-vous pour modifier un plan.', 'Sign in to edit a plan.'],
      ['plan.notFound', 'Ce plan est introuvable.', 'This plan cannot be found.'],
      ['coaching.signIn', 'Connectez-vous pour continuer.', 'Sign in to continue.'],
      ['coaching.unknownAnswer', 'Réponse inconnue.', 'Unknown answer.'],
      [
        'coaching.disclaimer',
        'Lisez l’avertissement de responsabilité, puis cochez la case pour accepter le suivi.',
        'Read the liability notice, then tick the box to accept the coaching.',
      ],
      [
        'coaching.proposalNotFound',
        'Cette proposition est introuvable ou n’est plus en attente.',
        'This proposal cannot be found or is no longer pending.',
      ],
      ['coaching.notCoach', 'Ce compte n’a pas le rôle coach.', 'This account does not have the coach role.'],
      [
        'coaching.followUpNotFound',
        'Ce suivi est introuvable ou déjà terminé.',
        'This coaching cannot be found or has already ended.',
      ],
    ];
    for (const [cle, francais, anglais] of attendus) {
      const erreur = ErreurMetier.traduite(cle);
      expect([erreur.cle, erreur.message, erreur.dans('fr'), erreur.dans('en')], cle).toEqual([
        cle,
        francais,
        francais,
        anglais,
      ]);
    }
    for (const [cle, texte] of feuilles(en.coaching)) expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
  });
});

describe('Mon espace en anglais, cinquième partie (« Modération » et espace coach)', () => {
  /** Rendu d'un composant dans une langue, les deux langues servies, sans les séparateurs de React. */
  function rendu(langue: Locale, element: ReactNode): string {
    return html(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, element)).replaceAll(
      '<!-- -->',
      '',
    );
  }

  it('les textes de ces pages ont la même forme, les mêmes marques et les mêmes balises dans chaque langue, sans reste de français', () => {
    for (const textes of [textesModeration, textesEspaceCoach]) {
      const francais = feuilles(textes.fr);
      const anglais = feuilles(textes.en);
      expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
      for (const [cle, texte] of anglais) {
        expect(texte.trim(), cle).not.toBe('');
        expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
        expect(balisesDe(texte), cle).toEqual(balisesDe(francais.get(cle) ?? ''));
        expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
      }
      // Aucun texte n'est commun aux deux langues.
      expect([...anglais].filter(([cle, texte]) => francais.get(cle) === texte)).toEqual([]);
      // « diagnosis » n'y figure que nié : une alerte n'en est pas un.
      const tout = [...anglais.values()].join('\n').toLowerCase().replaceAll('is not a diagnosis', '');
      for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
        expect(tout).not.toContain(interdit);
      }
    }
    for (const [cle, texte] of feuilles(en.moderation)) expect(texte, cle).not.toMatch(RESTE_FRANCAIS);
    // Le menu et le tableau de bord nomment ces pages comme elles se nomment ; l'intro nomme « Mon profil » comme lui.
    for (const langue of locales) {
      expect(textesModeration[langue].titre).toBe(textesEspace[langue].menu.moderation);
      expect(textesEspaceCoach[langue].espace).toBe(textesEspace[langue].tableau.coach);
      expect(textesModeration[langue].decisions.intro).toContain(`<lien>${textesReglages[langue].profil.titre}</lien>`);
    }
    // Pseudo, présentation et signalement gardent, en anglais, les mots des pages déjà traduites.
    expect(textesModeration.en.decisions.pseudoRemplace).toMatch(/^Username /);
    expect(textesModeration.en.decisions.presentationRetiree).toMatch(/^Bio /);
  });

  it('le français de « Modération » reprend mot pour mot celui d’avant la traduction', () => {
    const { decisions, signalements, formulaire, contenu, types, ...page } = textesModeration.fr;
    expect(Object.values(page)).toEqual([
      'Modération',
      'Modération',
      'Les décisions de l’équipe BENEX ATHLETIC sur vos contenus, et la suite donnée à vos signalements.',
      'Modération',
    ]);
    expect(Object.values(decisions)).toEqual(
      typographier([
        'Décisions sur vos contenus',
        'Un contenu masqué n’est plus visible des autres membres, mais il n’est pas supprimé. Sur un profil, l’équipe peut remplacer le pseudo par un pseudo neutre ou retirer la présentation ; vous pouvez en choisir de nouveaux dans <lien>Mon profil</lien>. Vous pouvez contester une décision pendant six mois : une personne de l’équipe la réexamine et vous répond ici. Vous gardez aussi la possibilité de vous adresser aux tribunaux ou, dans l’Union européenne, à un organisme certifié de règlement extrajudiciaire des litiges.',
        'Aucune décision ne concerne vos contenus.',
        'Décision du {date}',
        'Mesure en vigueur sur votre profil',
        'Contenu masqué',
        'Mesure levée le {date}',
        'Contenu rétabli le {date}',
        'Pseudo « {ancien} » remplacé par « {nouveau} ».',
        'Pseudo remplacé par « {nouveau} ».',
        'Présentation retirée du profil ; la voici, gardée le temps de la contestation :',
        'Présentation retirée du profil.',
        'Règle appliquée :',
        'Explication de l’équipe :',
        'Vous pouvez contester cette décision jusqu’au {date} (heure de Montréal).',
        'La décision a été levée.',
        'La décision a été levée : le contenu est de nouveau visible.',
        'Le contenu a été supprimé : il n’y a plus rien à contester.',
        'Le délai pour contester cette décision est passé.',
        'Votre contestation du {date} :',
        'Ce qui avait été retiré vous a été rendu, sauf si vous l’aviez remplacé entre-temps : votre nouveau choix a été gardé, et votre ancien pseudo peut de nouveau être choisi dans Mon profil.',
        'Réponse de l’équipe du {date} :',
      ]),
    );
    expect(Object.values(signalements)).toEqual(
      typographier([
        'Vos signalements',
        'Pour protéger les personnes concernées, vous voyez la suite donnée à vos signalements, sans le nom de l’auteur ni l’explication qui lui est adressée.',
        'Vous n’avez envoyé aucun signalement.',
        'Signalements envoyés, du plus récent au plus ancien',
        'Envoyé le',
        'Contenu',
        'Raison',
        'Suite donnée',
        '(le {date})',
      ]),
    );
    expect(Object.values(formulaire)).toEqual(
      typographier([
        'Contester cette décision',
        'Pourquoi contestez-vous cette décision ?',
        'Une personne de l’équipe BENEX ATHLETIC réexamine le contenu et vous répond sur cette page. Vous ne pouvez contester qu’une fois.',
        'Envoi…',
        'Envoyer la contestation',
      ]),
    );
    expect(Object.values(contenu)).toEqual(
      typographier([
        'Votre profil',
        'Sortie supprimée depuis la décision',
        'Commentaire supprimé depuis la décision',
        'Commentaire sur « {titre} »',
        // Clubs, challenges et événements (migration 0019), nouvelles des clubs (0023) : ajoutés après la traduction.
        'Club « {titre} »',
        'Challenge « {titre} »',
        'Événement « {titre} »',
        'Nouvelle publiée dans « {titre} »',
        'Contenu supprimé depuis la décision',
      ]),
    );
    expect(Object.values(types)).toEqual([
      'Une sortie',
      'Un commentaire',
      'Un profil',
      'Un club',
      'Un challenge',
      'Un événement',
      'Une nouvelle publiée dans un club',
    ]);
    // Les recours annoncés sont les mêmes en anglais (règlement européen sur les services numériques, art. 17) ; le délai
    // appliqué est vérifié dans tests/unit/moderation.test.ts.
    for (const recours of [
      'You can appeal a decision for six months: a person on the team re-examines it',
      'You can also turn to the courts or, in the European Union, to a certified out-of-court dispute settlement body.',
    ]) {
      expect(textesModeration.en.decisions.intro).toContain(recours);
    }
  });

  it('le français de l’espace coach reprend celui d’avant la traduction ; seul le nombre de programmes publiés est maintenant accordé', () => {
    const { espace, athletes, alertes, suivi, formulaire } = textesEspaceCoach.fr;
    const { publies } = athletes;
    expect(espace).toBe('Espace coach');
    expect([athletes.metaTitre, athletes.titre, athletes.aucun, athletes.ouvrir, athletes.enAttente]).toEqual(
      typographier([
        'Espace coach',
        'Mes athlètes',
        'Aucun athlète rattaché pour l’instant. L’équipe BENEX ATHLETIC rattache les athlètes à chaque coach.',
        'Ouvrir le suivi',
        'En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.',
      ]),
    );
    // Ce que le coach voit, et ce qui ne lui est pas montré, est dit en tête de l'espace, dans chaque langue.
    expect(athletes.lead).toMatch(/fréquence cardiaque n’est pas montrée.*un dessin sans coordonnées/);
    expect(textesEspaceCoach.en.athletes.lead).toMatch(/Heart rate is not shown.*a drawing without coordinates/);
    // Une alerte n'est pas un diagnostic, et aucune décision ne change un programme.
    expect(alertes.explication).toMatch(/Aucune de ces décisions ne change un programme.*n’est pas un diagnostic/);
    expect(textesEspaceCoach.en.alertes.explication).toMatch(
      /None of these decisions changes a program.*is not a diagnosis/,
    );
    expect([0, 1, 2].map((n) => accorder(alertes.ouvertes, n, 'fr'))).toEqual([
      '0 alerte à examiner',
      '1 alerte à examiner',
      '2 alertes à examiner',
    ]);
    expect([0, 1, 2].map((n) => accorder(textesEspaceCoach.en.alertes.ouvertes, n, 'en'))).toEqual([
      '0 alerts to review',
      '1 alert to review',
      '2 alerts to review',
    ]);
    expect([0, 1, 2].map((n) => accorder(publies, n, 'fr'))).toEqual([
      '0 programme publié',
      '1 programme publié',
      '2 programmes publiés',
    ]);
    expect([0, 1, 2].map((n) => accorder(textesEspaceCoach.en.athletes.publies, n, 'en'))).toEqual([
      '0 published programs',
      '1 published program',
      '2 published programs',
    ]);
    const { precedents, avantSuivi, avantSuiviPartage, categories, ...suiviTraduit } = suivi;
    expect(avantSuivi).toMatch(/L’athlète n’a rien partagé d’avant/);
    expect(variables(avantSuiviPartage)).toEqual(['liste']);
    expect(Object.keys(categories)).toEqual([...CATEGORIES_PARTAGE]);
    expect([1, 2].map((n) => accorder(precedents, n, 'fr'))).toEqual(
      typographier([
        '1 programme d’un suivi précédent reste dans votre export. Il ne se modifie plus et ne se publie plus.',
        '2 programmes d’un suivi précédent restent dans votre export. Ils ne se modifient plus et ne se publient plus.',
      ]),
    );
    expect([1, 2].map((n) => accorder(textesEspaceCoach.en.suivi.precedents, n, 'en'))).toEqual([
      '1 program from earlier coaching stays in your export. It can no longer be edited or published.',
      '2 programs from earlier coaching stay in your export. They can no longer be edited or published.',
    ]);
    expect(Object.values(suiviTraduit)).toEqual(
      typographier([
        'Suivi athlète',
        'Suivi de {pseudo}',
        'Rédigez un programme, puis publiez-le quand il est prêt. L’athlète ne le voit qu’une fois publié, tant que le suivi est actif.',
        'Nouveau programme',
        'Programmes',
        'Aucun programme pour l’instant.',
        'modifié le {date}',
        'dernière publication le {date}',
        'Modifier ce programme',
        'Un programme publié se modifie en direct : l’athlète voit tout de suite la nouvelle version.',
        'Séances partagées pour le laboratoire',
        'Aucune séance partagée pour l’instant.',
        '{date} · {km} km · {temps}',
        'Tests saisis par l’athlète',
        'Un test n’entre dans les lectures qu’après votre validation. Ce n’est pas un avis médical, et l’athlète ne peut pas se valider lui-même.',
        'Aucun test saisi pour l’instant.',
        '{date} · {protocole} · {km} km · {temps}',
        'En attente de validation',
        'Validé',
        'Valider ce test',
        'Course visée par l’athlète',
        'Aucune course visée enregistrée.',
        'Les passages affichés sont une estimation à allure constante, pas un chrono promis.',
      ]),
    );
    expect(Object.values(formulaire)).toEqual(
      typographier([
        'Titre du programme',
        'Contenu',
        'Texte libre : séances, consignes, durées. Il ne remplace pas un avis médical.',
        'Enregistrer les modifications',
        'Créer le brouillon',
      ]),
    );
  });

  it('contester une décision : la question, l’indice et le bouton sont dans la langue de la page', () => {
    for (const [langue, autre] of [
      ['fr', 'en'],
      ['en', 'fr'],
    ] as const) {
      const t = textesModeration[langue].formulaire;
      const formulaire = rendu(langue, createElement(FormulaireContestation, { decisionId: 'decision-test' }));
      for (const attendu of [
        `<summary>${t.resume}</summary>`,
        `>${t.label}</label>`,
        `>${t.indice}</p>`,
        `>${t.bouton}</button>`,
        '<input type="hidden" name="decisionId" value="decision-test"/>',
      ]) {
        expect(formulaire, attendu).toContain(attendu);
      }
      // Le navigateur n'affiche pas ses propres bulles, qui suivraient sa langue ; l'aide est liée au champ.
      expect(formulaire).toContain('noValidate=""');
      const indice = /<p id="([^"]+)" class="field__hint">/.exec(formulaire)?.[1] ?? 'absent';
      expect(formulaire).toMatch(new RegExp(`<textarea [^>]*name="texte"[^>]*aria-describedby="${indice}"`));
      for (const absent of Object.values(textesModeration[autre].formulaire)) {
        expect(formulaire, absent).not.toContain(absent);
      }
    }
  });

  it('rédiger un programme : les libellés suivent la langue de la page ; le texte du coach, lui, reste tel quel', () => {
    const programme = {
      id: 'programme-test',
      titre: 'Titre de test',
      contenu: 'Texte de test : trois sorties faciles.',
      version: '2026-05-04T10:00:00.000Z',
    };
    for (const [langue, autre] of [
      ['fr', 'en'],
      ['en', 'fr'],
    ] as const) {
      const t = textesEspaceCoach[langue].formulaire;
      const creation = rendu(langue, createElement(FormulaireProgramme, { affectationId: 'affectation-test' }));
      const modification = rendu(
        langue,
        createElement(FormulaireProgramme, { affectationId: 'affectation-test', programme }),
      );
      for (const formulaire of [creation, modification]) {
        for (const attendu of [
          `>${t.titre}</label>`,
          `>${t.contenu}</label>`,
          `>${t.indice}</p>`,
          '<input type="hidden" name="affectationId" value="affectation-test"/>',
          'noValidate=""',
          'maxLength="120"',
          'maxLength="4000"',
        ]) {
          expect(formulaire, attendu).toContain(attendu);
        }
        for (const absent of Object.values(textesEspaceCoach[autre].formulaire)) {
          expect(formulaire, absent).not.toContain(`>${absent}<`);
        }
      }
      expect(creation).toContain(`>${t.creer}</button>`);
      expect(creation).not.toContain('name="programmeId"');
      expect(creation).not.toContain('name="versionLue"');
      expect(modification).toContain(`>${t.enregistrer}</button>`);
      expect(modification).toContain('<input type="hidden" name="programmeId" value="programme-test"/>');
      expect(modification).toContain(`<input type="hidden" name="versionLue" value="${programme.version}"/>`);
      expect(modification).toContain(`value="${programme.titre}"`);
      expect(modification).toContain(`>${programme.contenu}</textarea>`);
    }
  });

  it('l’équipe, qui travaille en français, sait quand la personne visée reçoit ses courriels en anglais : elle lui écrit en anglais', () => {
    const DEMANDE =
      '<strong>Cette personne reçoit ses courriels en anglais. Votre texte lui est montré tel quel : écrivez-le en anglais.</strong>';
    const formulaires = (langueAuteur: 'fr' | 'en') => [
      [
        'explication',
        'Décrivez ce qui pose problème dans ce contenu, sans nommer la personne qui a signalé.',
        rendu(
          'fr',
          createElement(FormulaireDecision, {
            signalementId: 'signalement-test',
            decisions: ['masquer'],
            langueAuteur,
          }),
        ),
      ],
      [
        'explication',
        'Décrivez ce qui pose problème dans le pseudo ou la présentation, sans nommer la personne qui a signalé.',
        rendu(
          'fr',
          createElement(FormulaireDecision, {
            signalementId: 'signalement-test',
            decisions: ['masquer'],
            profil: { presentation: true },
            langueAuteur,
          }),
        ),
      ],
      [
        'reponse',
        'L’auteur lit cette réponse dans Mon espace. Expliquez ce qui a été réexaminé.',
        rendu('fr', createElement(FormulaireReponseContestation, { decisionId: 'decision-test', langueAuteur })),
      ],
    ];
    for (const [champ = '', indice = '', page = ''] of formulaires('en')) {
      // La demande suit l'indice habituel, dans le même paragraphe, lié au champ ; le texte saisi est annoncé en anglais.
      expect(page, champ).toContain(`${indice} ${DEMANDE}</p>`);
      const lie = new RegExp(`<p id="([^"]+)" class="field__hint">[^<]*<strong>`).exec(page)?.[1] ?? 'absent';
      const zone = new RegExp(`<textarea [^>]*name="${champ}"[^>]*>`).exec(page)?.[0] ?? '';
      expect(zone, champ).toContain(' lang="en"');
      expect(zone, champ).toContain(`aria-describedby="${lie}"`);
    }
    for (const [champ = '', indice = '', page = ''] of formulaires('fr')) {
      expect(page, champ).toContain(`${indice}</p>`);
      expect(page, champ).not.toContain('anglais');
      expect(page, champ).not.toContain(' lang=');
    }
    // Sans masquage possible (contenu déjà masqué), aucun texte n'est à écrire : rien n'est demandé.
    const retablir = rendu(
      'fr',
      createElement(FormulaireDecision, {
        signalementId: 'signalement-test',
        decisions: ['retablir', 'classer'],
        langueAuteur: 'en',
      }),
    );
    expect(retablir).not.toContain('<textarea');
    expect(retablir).not.toContain('anglais');
  });

  it('les statuts, les boutons et les avis de ces pages suivent la langue, sans reste de français', () => {
    const anglais = [
      ...(['proposee', 'active', 'refusee', 'terminee'] as const).map((s) => libelleStatutAffectation(s, 'en')),
      ...(['brouillon', 'publie', 'archive'] as const).flatMap((s) => [
        libelleStatutProgramme(s, 'en'),
        libelleActionProgramme(s, 'en'),
      ]),
      ...(['programme-publie', 'programme-archive', 'programme-brouillon'] as const).map((c) => avisCoaching(c, 'en')),
      ...Object.values(LIBELLES_CONTESTATION.en),
    ];
    for (const texte of anglais) {
      expect(texte).toMatch(/^[A-Z]/);
      expect(texte).not.toMatch(RESTE_FRANCAIS);
    }
    expect(new Set(anglais).size).toBe(anglais.length);
  });
});
