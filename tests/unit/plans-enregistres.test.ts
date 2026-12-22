import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OBJECTIFS, genererPlan, type ParametresPlan, type PlanGenere } from '@/lib/domain/plan';
import {
  parametresDepuisChamps,
  planDansLaLangue,
  titreDuPlan,
  type ChampsPlan,
  type PlanEnregistre,
} from '@/lib/domain/plans-enregistres';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { donneesVides, type Donnees } from '@/lib/serveur/modele';
import { enregistrerPlanPour, plansDe } from '@/lib/serveur/plans-enregistres';
import { creerMagasin } from '@/lib/serveur/stockage';
import { PARAMETRES, suitePlansEnregistres } from '../partages/plans-enregistres';
import { stockageJsonDeTest } from '../partages/stockages';

const CHAMPS: ChampsPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: '8',
  joursDisponibles: ['6', '1', '3', '5'],
  sortieLongueJour: '6',
  dureeDepartMin: '60',
};

describe('Champs du formulaire de plan', () => {
  it('renvoie des paramètres triés, sans doublon, en nombres', () => {
    const resultat = parametresDepuisChamps({ ...CHAMPS, joursDisponibles: ['6', '1', '3', '5', '1'] });
    expect(resultat).toEqual({ parametres: PARAMETRES });
  });

  it('laisse la sortie longue et la durée de départ absentes quand les champs sont vides', () => {
    const resultat = parametresDepuisChamps({ ...CHAMPS, sortieLongueJour: '', dureeDepartMin: '' });
    if (!('parametres' in resultat)) throw new Error('des paramètres étaient attendus');
    expect(resultat.parametres).not.toHaveProperty('sortieLongueJour');
    expect(resultat.parametres).not.toHaveProperty('dureeDepartMin');
  });

  it('refuse une discipline, un niveau ou un jour inconnus', () => {
    expect(parametresDepuisChamps({ ...CHAMPS, discipline: 'natation' })).toEqual({ erreur: 'Discipline inconnue.' });
    expect(parametresDepuisChamps({ ...CHAMPS, niveau: 'pro' })).toEqual({ erreur: 'Niveau inconnu.' });
    expect(parametresDepuisChamps({ ...CHAMPS, joursDisponibles: ['7', '1'] })).toEqual({
      erreur: 'Jour de la semaine inconnu.',
    });
    expect(parametresDepuisChamps({ ...CHAMPS, joursDisponibles: ['', '1'] })).toEqual({
      erreur: 'Jour de la semaine inconnu.',
    });
  });

  it('refuse une durée de plan qui n’est pas un nombre entier', () => {
    const attendu = { erreur: 'La durée du plan doit être un nombre entier de semaines.' };
    expect(parametresDepuisChamps({ ...CHAMPS, semaines: '8,5' })).toEqual(attendu);
    expect(parametresDepuisChamps({ ...CHAMPS, semaines: '' })).toEqual(attendu);
  });

  it('refuse un objectif qui ne correspond pas à la discipline', () => {
    expect(parametresDepuisChamps({ ...CHAMPS, discipline: 'piste' })).toEqual({
      erreur: "L'objectif ne correspond pas à la discipline choisie.",
    });
  });

  it('applique les mêmes bornes que le générateur', () => {
    expect(parametresDepuisChamps({ ...CHAMPS, semaines: '3' })).toEqual({
      erreur: 'Le plan dure entre 4 et 24 semaines.',
    });
    const horsBornes = { erreur: 'La durée de la première semaine va de 60 à 600 minutes.' };
    expect(parametresDepuisChamps({ ...CHAMPS, dureeDepartMin: '59' })).toEqual(horsBornes);
    expect(parametresDepuisChamps({ ...CHAMPS, dureeDepartMin: '601' })).toEqual(horsBornes);
    expect(parametresDepuisChamps({ ...CHAMPS, dureeDepartMin: '600' })).toEqual({
      parametres: { ...PARAMETRES, dureeDepartMin: 600 },
    });
    expect(parametresDepuisChamps({ ...CHAMPS, dureeDepartMin: 'abc' })).toEqual({
      erreur: 'La durée de la première semaine doit être un nombre entier de minutes.',
    });
  });
});

describe('Titre du plan', () => {
  it("résume l'objectif, la durée et le nombre de jours", () => {
    expect(titreDuPlan(PARAMETRES)).toBe('10 km · 8 semaines · 4 jours par semaine');
  });

  it("s'écrit aussi en anglais, avec le nom de l'objectif", () => {
    expect(titreDuPlan(PARAMETRES, 'en')).toBe('10 km · 8 weeks · 4 days per week');
    expect(titreDuPlan({ ...PARAMETRES, objectif: 'semi', semaines: 12 }, 'en')).toBe(
      'Half marathon · 12 weeks · 4 days per week',
    );
  });
});

describe('Plan montré dans la langue de la page', () => {
  /** Plan tel que le serveur l'enregistre : titre et séances en français. */
  function enregistre(parametres: ParametresPlan = PARAMETRES): PlanEnregistre {
    return {
      id: 'plan-test',
      creeLe: '2026-12-21T13:31:00.000Z',
      titre: titreDuPlan(parametres),
      plan: genererPlan(parametres),
    };
  }
  /** L'instantané montré tel quel, en français. */
  const telQuel = (plan: PlanEnregistre) => ({ titre: plan.titre, plan: plan.plan, langue: 'fr' });

  it('page française : le plan enregistré, sans le régénérer', () => {
    const plan = enregistre();
    expect(planDansLaLangue(plan, 'fr')).toEqual(telQuel(plan));
    // Même un plan que le générateur d'aujourd'hui ne redonnerait pas : c'est un instantané.
    const ancien = {
      ...plan,
      titre: 'Titre de test',
      plan: { ...plan.plan, semaines: plan.plan.semaines.slice(0, 3) },
    };
    expect(planDansLaLangue(ancien, 'fr').plan).toBe(ancien.plan);
  });

  it('un plan se reconnaît à son titre, enregistré avec des espaces ordinaires', () => {
    const parametres: ParametresPlan = { ...PARAMETRES, discipline: 'piste', objectif: '3000m' };
    const plan = { ...enregistre(parametres), titre: '3 000 m · 8 semaines · 4 jours par semaine' };
    expect(enregistre(parametres).titre).toBe(plan.titre);
    expect(planDansLaLangue(plan, 'en').titre).toBe('3,000 m · 8 weeks · 4 days per week');
  });

  it('page anglaise : le même plan, séance pour séance, pour chaque objectif de chaque discipline', () => {
    let essais = 0;
    for (const objectif of OBJECTIFS) {
      for (const discipline of ['piste', 'route', 'trail'] as const) {
        const parametres: ParametresPlan = { ...PARAMETRES, discipline, objectif: objectif.id };
        let plan: PlanEnregistre;
        try {
          plan = enregistre(parametres);
        } catch {
          continue; // Objectif sans rapport avec la discipline : le générateur le refuse.
        }
        essais += 1;
        const montre = planDansLaLangue(plan, 'en');
        const cas = `${discipline} · ${objectif.id}`;
        expect([montre.langue, montre.titre], cas).toEqual(['en', titreDuPlan(parametres, 'en')]);
        expect(montre.plan, cas).toEqual(genererPlan(parametres, 'en'));
        const chiffres = (p: PlanGenere) =>
          p.semaines.map((s) => [s.numero, s.phase, s.allegee, s.seances.map((x) => [x.jour, x.type, x.dureeMin])]);
        expect(chiffres(montre.plan), cas).toEqual(chiffres(plan.plan));
      }
    }
    expect(essais).toBeGreaterThanOrEqual(OBJECTIFS.length);
  });

  it('les mentions « (copie) » du titre se traduisent, une par copie', () => {
    const plan = enregistre();
    const titres = ['', ' (copie)', ' (copie) (copie)', ' (copie) (copie) (copie)'].map(
      (mentions) => planDansLaLangue({ ...plan, titre: plan.titre + mentions }, 'en').titre,
    );
    const base = '10 km · 8 weeks · 4 days per week';
    expect(titres).toEqual([base, `${base} (copy)`, `${base} (copy) (copy)`, `${base} (copy) (copy) (copy)`]);
  });

  it("l'ordre des clés ne compte pas : seul le contenu dit si le plan est le même", () => {
    const plan = enregistre();
    const renverse = JSON.parse(JSON.stringify(plan.plan), (_cle, v: unknown) =>
      v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v,
    ) as PlanGenere;
    expect(Object.keys(renverse)).not.toEqual(Object.keys(plan.plan));
    expect(planDansLaLangue({ ...plan, plan: renverse }, 'en')).toEqual(planDansLaLangue(plan, 'en'));
    expect(planDansLaLangue({ ...plan, plan: renverse }, 'en').langue).toBe('en');
  });

  it('le générateur a changé depuis : le plan est montré tel quel, en français, plutôt que remplacé par un autre', () => {
    const changements: [string, (plan: PlanGenere) => void][] = [
      ['durée', (p) => (p.semaines[0]!.seances[0]!.dureeMin += 5)],
      ['titre', (p) => (p.semaines[0]!.seances[0]!.titre = 'Séance de test')],
      ['description', (p) => (p.semaines[7]!.seances[0]!.description = 'Texte de test.')],
      ['jour', (p) => (p.semaines[0]!.seances[0]!.jour = 2)],
      ['semaine en moins', (p) => p.semaines.pop()],
      ['semaines inversées', (p) => p.semaines.reverse()],
    ];
    for (const [cas, changer] of changements) {
      const plan = enregistre();
      changer(plan.plan);
      expect(planDansLaLangue(plan, 'en'), cas).toEqual(telQuel(plan));
    }
  });

  it("un titre qui n'est pas celui des paramètres n'est pas traduit", () => {
    const plan = enregistre();
    for (const titre of [
      'Mon plan de test',
      `${plan.titre} (copie`,
      `${plan.titre} (copy)`,
      `${plan.titre} (copie) !`,
      `${plan.titre}, repris`,
      `Plan : ${plan.titre}`,
    ]) {
      expect(planDansLaLangue({ ...plan, titre }, 'en'), titre).toEqual({ titre, plan: plan.plan, langue: 'fr' });
    }
  });

  it('des paramètres que le générateur refuse aujourd’hui ne font pas échouer la page', () => {
    const parametres: ParametresPlan = { ...PARAMETRES, semaines: 2 };
    expect(() => genererPlan(parametres)).toThrow();
    const plan = { ...enregistre(), titre: titreDuPlan(parametres) };
    plan.plan = { ...plan.plan, parametres };
    expect(planDansLaLangue(plan, 'en')).toEqual(telQuel(plan));
  });
});

suitePlansEnregistres(stockageJsonDeTest);

describe('Plans enregistrés : fichier JSON', () => {
  let dossier: string;
  let stockage: Stockage;

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-plans-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('lit comme vide un fichier créé avant les plans, puis accepte un plan', async () => {
    const ancien: Partial<Donnees> = donneesVides();
    delete ancien.plans;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    expect(await plansDe('a', { stockage })).toEqual([]);
    await enregistrerPlanPour('a', PARAMETRES, { stockage });
    expect(await plansDe('a', { stockage })).toHaveLength(1);
  });

  it('refuse un fichier où les plans ne sont pas une liste, sans le modifier', async () => {
    const contenu = JSON.stringify({ ...donneesVides(), plans: 'pas une liste' });
    await writeFile(path.join(dossier, 'donnees.json'), contenu);
    await expect(plansDe('a', { stockage })).rejects.toThrow(/forme attendue/);
  });
});
