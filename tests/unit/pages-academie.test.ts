import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { ESSAIS_QUIZ_MAX, MODULES } from '@/lib/domain/academie';
import type { Locale } from '@/lib/i18n/locales';
import type { OptionsStockage, Stockage } from '@/lib/serveur/depots';
import { QUIZ } from '@/lib/serveur/academie-questions';
import { fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';
import { insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

/**
 * Académie, de la page au serveur et retour : la page d'un quiz donne son formulaire, l'action le corrige pour de vrai dans un
 * stockage de test, et la page montre la correction. Seuls le compte, la langue et la limite d'envois sont simulés. Règles :
 * tests/partages/academie-serveur.ts ; navigateur : tests/e2e/academie.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; politiqueAJour: boolean } | null,
  bloque: false,
  /** Réponse du dernier envoi, telle que useActionState la rend. */
  reponse: {} as EtatForm & { corrige?: boolean },
  stockage: null as Stockage | null,
}));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    cache: <T>(fonction: T) => fonction,
    useActionState: (action: { name: string }) => [action.name === 'gererQuiz' ? etat.reponse : {}, action, false],
  };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', async () => {
  const { renvoiPagePrivee } = await import('@/lib/domain/comptes');
  return {
    usagerCourant: async () => etat.usager,
    exigerUsager: async (suite: string, options?: { memeSansAccord?: boolean }) => {
      const renvoi = renvoiPagePrivee(etat.usager, suite, options?.memeSansAccord ?? false);
      if (renvoi !== null) throw new Redirection(renvoi);
      return etat.usager;
    },
  };
});
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => !etat.bloque }));
vi.mock('@/lib/serveur/depots', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/serveur/depots')>()),
  stockageDe: (options?: OptionsStockage) => options?.stockage ?? etat.stockage,
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const academie = await import('@/app/mon-espace/academie/page');
const quiz = await import('@/app/mon-espace/academie/[module]/page');
const vitrine = await import('@/app/espaces/academy/page');
const { gererQuiz } = await import('@/lib/actions/academie');
const { enregistrerOnboarding } = await import('@/lib/serveur/suivi');

const EFFORT = 'lire-leffort';
const JUSTES = { 'reponse-calcul-charge': '200', 'reponse-effort-facile': 'de-1-a-4', 'reponse-sans-effort': 'gardee' };
const PROFIL = { objectif: '', volumeHebdoMin: 120, disponibilites: '', historique: '' };

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  const contenu = await page();
  return renderToStaticMarkup(
    createElement(FournisseurLangue, { langue: etat.langue, langues: ['fr', 'en'] }, contenu),
  ).replace(/[\u00a0\u202f]/g, ' ');
}
const parametres = (module: string, essai?: string) => ({
  params: Promise.resolve({ module }),
  searchParams: Promise.resolve(essai === undefined ? {} : { essai }),
});
const rendreQuiz = (essai?: string, module = EFFORT) => rendre(() => quiz.default(parametres(module, essai)));
const dit = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');
const attribut = (balise: string, nom: string) => new RegExp(`${nom}="([^"]*)"`).exec(balise)?.[1] ?? '';
const champs = (html: string, type: string) =>
  [...html.matchAll(/<input [^>]*>/g)].map(([balise]) => balise).filter((balise) => attribut(balise, 'type') === type);
/** Champs cachés du formulaire du quiz, tels que la page les donne. */
const caches = (html: string) =>
  Object.fromEntries(
    champs(/<form[\s\S]*?<\/form>/.exec(html)?.[0] ?? '', 'hidden').map((b) => [
      attribut(b, 'name'),
      attribut(b, 'value'),
    ]),
  );
const cochees = (html: string) =>
  champs(html, 'radio')
    .filter((b) => b.includes('checked'))
    .map((b) => `${attribut(b, 'name')}=${attribut(b, 'value')}`);

/** Envoie le formulaire que montre la page, avec ces réponses ; la page suivante lit la réponse de l'action. */
async function envoyer(html: string, geste: string, reponses: Record<string, string> = {}) {
  const formData = new FormData();
  for (const [nom, valeur] of Object.entries({ ...caches(html), ...reponses, geste })) formData.set(nom, valeur);
  etat.reponse = await gererQuiz({}, formData);
  return etat.reponse;
}

/** 10 h à Montréal : le 1er janvier 2027, pour que le « 1er » français soit toujours lu. */
const PREMIER_DU_MOIS = new Date('2027-01-01T15:00:00.000Z');
const LENDEMAIN = new Date('2027-01-02T15:00:00.000Z');

let base: StockageDeTest;
beforeEach(async () => {
  vi.useFakeTimers({ now: PREMIER_DU_MOIS, toFake: ['Date'] });
  base = await stockageJsonDeTest();
  Object.assign(etat, { langue: 'fr', bloque: false, reponse: {}, stockage: base.stockage });
  etat.usager = { id: 'a', politiqueAJour: true };
  await insererUsagers(base.stockage, usagerDeTest('a'), usagerDeTest('b'));
});
afterEach(() => {
  base.fermer();
  vi.useRealTimers();
});

describe('page d’un quiz', () => {
  it('pose ses questions sans livrer une seule réponse, dans chaque langue', async () => {
    for (const langue of ['fr', 'en'] as const) {
      etat.langue = langue;
      for (const { id } of MODULES.slice(0, 3)) {
        const html = await rendreQuiz(undefined, id);
        expect(caches(html)).toEqual({ module: id, version: '1', numero: '1' });
        expect(html.match(/role="radiogroup"/g)).toHaveLength(3);
        expect(champs(html, 'radio')).toHaveLength(9);
        expect(cochees(html)).toEqual([]);
        const page = dit(html);
        for (const question of QUIZ[id]?.questions ?? []) {
          expect(page).toContain(question.texte[langue].replace(/\s/g, ' '));
          expect(page).not.toContain(question.explication[langue].replace(/\s/g, ' '));
        }
        if (langue === 'en') verifierAnglais(html);
      }
    }
    etat.langue = 'fr';
    const html = await rendreQuiz();
    expect(fil(html)).toEqual(['Accueil', 'Mon espace', 'Académie', 'Lire l’effort ressenti']);
    // La touche Entrée active le premier bouton : la correction, pas la sauvegarde.
    const boutons = [...html.matchAll(/<button [^>]*>/g)].map(([balise]) => attribut(balise, 'value'));
    expect(boutons).toEqual(['corriger', 'garder']);
    const { title } = await quiz.generateMetadata(parametres(EFFORT));
    expect(String(title).replace(/\s/g, ' ')).toBe('Quiz : Lire l’effort ressenti');
  });

  it('garde des réponses, les rend cochées, puis nomme celle qui manque sans perdre les autres', async () => {
    expect(await envoyer(await rendreQuiz(), 'garder', { 'reponse-calcul-charge': '45' })).toEqual({
      reussi: true,
      message: 'Réponses gardées. Vous pouvez reprendre ce quiz quand vous voulez.',
    });
    const garde = await rendreQuiz();
    expect(dit(garde)).toContain('Réponses gardées. Vous pouvez');
    expect(cochees(garde)).toEqual(['reponse-calcul-charge=45']);
    etat.reponse = {};
    const plusTard = await rendreQuiz();
    expect(dit(plusTard)).toContain(
      'Vous avez commencé cet essai le 1er janvier 2027. Vos réponses gardées sont déjà choisies',
    );
    expect(dit(plusTard)).toContain('Essai 1, commencé le 1er janvier 2027, pas encore corrigé.');
    expect(dit(plusTard)).not.toContain('le 1 janvier 2027');

    const incomplet = { 'reponse-calcul-charge': '200', 'reponse-effort-facile': 'de-1-a-4' };
    expect(await envoyer(plusTard, 'corriger', incomplet)).toEqual({
      message: 'Il manque 1 réponse.',
      erreurs: { 'reponse-sans-effort': 'Choisissez une réponse.' },
      valeurs: incomplet,
    });
    const refuse = await rendreQuiz();
    expect(cochees(refuse)).toEqual(['reponse-calcul-charge=200', 'reponse-effort-facile=de-1-a-4']);
    const erreur = /<p id="([^"]+)" class="field__error">/.exec(refuse)?.[1];
    expect(refuse).toContain(` aria-describedby="${erreur}" aria-invalid="true"`);
  });

  it('corrige, explique chaque réponse, puis ouvre un nouvel essai par son adresse', async () => {
    const envoi = await envoyer(await rendreQuiz(), 'corriger', { ...JUSTES, 'reponse-effort-facile': 'de-5-a-7' });
    expect(envoi).toEqual({ reussi: true, corrige: true, message: '2 bonnes réponses sur 3.' });
    const corrige = await rendreQuiz();
    const page = dit(corrige);
    expect(page).toContain('2 bonnes réponses sur 3. Correction de l’essai 1 : 2 sur 3');
    expect(page).toContain('À revoir Votre réponse : De 5 à 7 Bonne réponse : De 1 à 4');
    expect(page).toContain('5 × 40 = 200');
    expect(page).toContain('Dans le module : « 1 à 4 : facile, vous pouvez parler. »');
    expect(page.match(/Juste Votre réponse/g)).toHaveLength(2);
    expect(page).toContain('Ce n’est ni un certificat, ni une formation reconnue');
    expect(corrige).not.toContain('radiogroup');
    expect(liens(corrige)).toContain('/mon-espace/academie/lire-leffort?essai=2#quiz');

    // Nouvel essai : le résultat précédent ne s'annonce plus au-dessus des questions. Une autre adresse montre la correction.
    const suivant = await rendreQuiz('2');
    expect(caches(suivant)).toMatchObject({ numero: '2' });
    expect(dit(suivant)).not.toContain('2 bonnes réponses sur 3.');
    expect(dit(suivant)).not.toContain('5 × 40 = 200');
    for (const essai of ['1', '3', 'x']) expect(await rendreQuiz(essai)).not.toContain('radiogroup');

    expect(await envoyer(suivant, 'corriger', JUSTES)).toMatchObject({ message: '3 bonnes réponses sur 3.' });
    const corrigeDeux = dit(await rendreQuiz('2'));
    expect(corrigeDeux).toContain('Correction de l’essai 2 : 3 sur 3');
    expect(corrigeDeux).toContain('Essai 2, le 1er janvier 2027 : 3 sur 3');
    expect(corrigeDeux).toContain('Essai 1, le 1er janvier 2027 : 2 sur 3');
    etat.langue = 'en';
    etat.reponse = {};
    const anglais = await rendreQuiz();
    verifierAnglais(anglais);
    expect(dit(anglais)).toContain('Correction of attempt 2: 3 of 3');
    expect(dit(anglais)).toContain('Attempt 2, on January 1, 2027: 3 of 3');
    expect(
      await envoyer(await rendreQuiz('3'), 'corriger', { ...JUSTES, 'reponse-sans-effort': 'effacee' }),
    ).toMatchObject({
      message: '2 right answers out of 3.',
    });
  });

  it('un essai commencé le lendemain du 1er s’écrit sans ordinal', async () => {
    vi.setSystemTime(LENDEMAIN);
    expect(await envoyer(await rendreQuiz(), 'garder', { 'reponse-calcul-charge': '45' })).toMatchObject({
      reussi: true,
    });
    etat.reponse = {};
    const page = dit(await rendreQuiz());
    expect(page).toContain('Vous avez commencé cet essai le 2 janvier 2027. Vos réponses gardées sont déjà choisies');
    expect(page).toContain('Essai 1, commencé le 2 janvier 2027, pas encore corrigé.');
    expect(page).not.toContain('1er janvier 2027');
  });

  it('efface les essais de la personne, et rend un premier essai vide', async () => {
    await envoyer(await rendreQuiz(), 'corriger', JUSTES);
    const formData = new FormData();
    for (const [nom, valeur] of Object.entries({ module: EFFORT, geste: 'effacer' })) formData.set(nom, valeur);
    etat.reponse = await gererQuiz({}, formData);
    expect(etat.reponse).toEqual({ reussi: true, message: 'Vos essais de ce quiz sont effacés.' });
    const html = await rendreQuiz();
    expect(caches(html)).toMatchObject({ numero: '1' });
    expect(dit(html)).toContain('Vos essais de ce quiz sont effacés.');
    expect(dit(html)).not.toContain('Effacer mes essais');
  });

  it('une autre personne ne voit rien des essais, ni sur la page, ni en envoyant le même formulaire', async () => {
    const formulaire = await rendreQuiz();
    await envoyer(formulaire, 'corriger', JUSTES);
    etat.usager = { id: 'b', politiqueAJour: true };
    etat.reponse = {};
    const autre = await rendreQuiz();
    expect(caches(autre)).toMatchObject({ numero: '1' });
    expect(dit(autre)).not.toContain('Vos essais');
    expect(await envoyer(formulaire, 'corriger', { ...JUSTES, 'reponse-calcul-charge': '8' })).toMatchObject({
      message: '2 bonnes réponses sur 3.',
    });
    etat.usager = { id: 'a', politiqueAJour: true };
    expect(dit(await rendreQuiz())).toContain('Correction de l’essai 1 : 3 sur 3');
  });

  it('demande un compte et ramène au quiz ; un module inconnu n’existe pas', async () => {
    etat.usager = null;
    const connexion = (suite: string) => `/compte/connexion?suite=${encodeURIComponent(suite)}`;
    await expect(rendreQuiz()).rejects.toThrow(connexion('/mon-espace/academie/lire-leffort'));
    await expect(rendreQuiz(undefined, '../../administration')).rejects.toThrow(connexion('/mon-espace/academie'));
    const formData = new FormData();
    formData.set('module', '//exemple.test');
    await expect(gererQuiz({}, formData)).rejects.toThrow(connexion('/mon-espace/academie'));
    etat.usager = { id: 'a', politiqueAJour: true };
    await expect(rendreQuiz(undefined, 'absent')).rejects.toThrow('page introuvable');
    // Effacer ses essais reste permis sans l'accord à la dernière politique ; répondre, non.
    etat.usager = { id: 'a', politiqueAJour: false };
    formData.set('module', EFFORT);
    await expect(gererQuiz({}, formData)).rejects.toThrow('/compte/politique');
    formData.set('geste', 'effacer');
    expect(await gererQuiz({}, formData)).toMatchObject({ reussi: true });
  });

  it('dit pourquoi un quiz ne s’ouvre pas : profil, limite, page dépassée, trop d’envois', async () => {
    const horsProfil = await rendreQuiz(undefined, 'seance-piste');
    expect(horsProfil).not.toContain('radiogroup');
    expect(dit(horsProfil)).toContain('Ce module n’est pas proposé pour votre discipline ou votre niveau.');
    expect(liens(horsProfil)).toContain('/mon-espace/onboarding');

    const html = await rendreQuiz();
    etat.bloque = true;
    expect(await envoyer(html, 'corriger', JUSTES)).toEqual({
      message: 'Trop d’envois en peu de temps. Réessayez dans une heure.',
      valeurs: JUSTES,
    });
    etat.bloque = false;
    const perimee = html.replace('name="version" value="1"', 'name="version" value="0"');
    expect((await envoyer(perimee, 'corriger', JUSTES)).message).toMatch(/^Le quiz a changé/);

    await base.stockage.transaction(async (d) => {
      const essai = { usagerId: 'a', moduleId: EFFORT, version: '1', reponses: {}, correctes: 1, total: 3 };
      const [commenceLe, corrigeLe] = ['2027-02-01T12:00:00.000Z', '2027-02-01T12:05:00.000Z'];
      for (let numero = 1; numero <= ESSAIS_QUIZ_MAX; numero += 1)
        await d.academieEssais.inserer({ ...essai, numero, commenceLe, corrigeLe });
    });
    etat.reponse = {};
    const plein = await rendreQuiz();
    expect(dit(plein)).toContain('Vous avez fait 50 essais de ce quiz, le maximum gardé.');
    expect(plein).not.toContain('Refaire le quiz');
  });
});

describe('page de l’Académie', () => {
  it('range les modules par parcours et dit où en est chaque quiz', async () => {
    const sansProfil = await rendre(academie.default);
    expect(dit(sansProfil)).toContain('Vos quiz, eux, sont gardés même sans profil.');
    expect(dit(sansProfil)).toContain('Lire votre charge');
    expect(dit(sansProfil)).not.toContain('Construire et noter vos séances');

    await enregistrerOnboarding('a', { ...PROFIL, discipline: 'trail', niveau: 'confirme' });
    await envoyer(await rendreQuiz(), 'corriger', { ...JUSTES, 'reponse-calcul-charge': '8' });
    await envoyer(await rendreQuiz(undefined, 'volume-declare'), 'garder', { 'reponse-origine-volume': 'age' });
    await envoyer(await rendreQuiz(undefined, 'seance-trail'), 'corriger', {
      'reponse-denivele-inconnu': 'vide',
      'reponse-allure-montee': 'augmente',
      'reponse-repere-trail': 'denivele-duree',
    });
    const html = await rendre(academie.default);
    const page = dit(html);
    expect(page).toContain('Modules lus : 0 sur 3. Quiz sans erreur : 0 sur 3.');
    expect(page).toContain('Modules lus : 0 sur 2. Quiz sans erreur : 1 sur 2.');
    expect(page).toContain('Dernier essai du quiz : 2 sur 3. Revoir le quiz (Lire l’effort ressenti)');
    expect(page).toContain(
      'Quiz commencé. Réponses gardées : 1 sur 3. Reprendre le quiz (Tenir le volume que vous avez déclaré)',
    );
    expect(page).toContain('Quiz de 3 questions, pas encore fait. Faire le quiz (Comprendre une alerte de charge)');
    expect(liens(html)).toContain('/mon-espace/academie/alerte-charge');
    // Aucun niveau de titre sauté : parcours, puis modules.
    expect([...html.matchAll(/<h(\d)/g)].map(([, niveau]) => niveau).join('')).toMatch(/^1(23+)+$/);

    etat.langue = 'en';
    const anglais = await rendre(academie.default);
    verifierAnglais(anglais);
    expect(dit(anglais)).toContain('Quizzes with no mistake: 1 of 2.');
    expect(liens(anglais)).toContain('/en/mon-espace/academie/alerte-charge');
  });
});

describe('présentation publique de l’Académie', () => {
  it('nomme les parcours, les quiz et ce qui n’existe pas encore, sans compte', async () => {
    etat.usager = null;
    const page = dit(await rendre(vitrine.default));
    expect(page).toContain('Deux parcours, un quiz par module');
    for (const { titre } of MODULES) expect(page).toContain(titre.replace(/\s/g, ' '));
    expect(page.match(/quiz de 3 questions/g)).toHaveLength(6);
    expect(page).toContain('Aucune vidéo : elles ne sont pas tournées.');
    expect(page).toContain('Aucun certificat et aucune formation reconnue.');
    etat.langue = 'en';
    const anglais = await rendre(vitrine.default);
    verifierAnglais(anglais);
    expect(liens(anglais)).toContain('/en/apprendre');
  });
});
