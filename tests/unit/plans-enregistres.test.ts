import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { genererPlan, type ParametresPlan } from '@/lib/domain/plan';
import {
  LIMITE_PLANS_PAR_COMPTE,
  parametresDepuisChamps,
  titreDuPlan,
  type ChampsPlan,
} from '@/lib/domain/plans-enregistres';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  dupliquerPlanDe,
  enregistrerPlanPour,
  modifierPlanDe,
  planDe,
  plansDe,
  retirerPlansDe,
  supprimerPlanDe,
} from '@/lib/serveur/plans-enregistres';
import { donneesVides, type Donnees, type PlanStocke } from '@/lib/serveur/modele';
import { creerMagasin, type Magasin } from '@/lib/serveur/stockage';

const CHAMPS: ChampsPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: '8',
  joursDisponibles: ['6', '1', '3', '5'],
  sortieLongueJour: '6',
  dureeDepartMin: '60',
};

const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

const LUNDI = '2026-01-12T09:00:00Z';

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
});

describe('Plans enregistrés', () => {
  let dossier: string;
  let magasin: Magasin;

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-plans-'));
    magasin = creerMagasin(dossier);
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  const options = (maintenant: string) => ({ magasin, maintenant: new Date(maintenant) });

  it('enregistre un plan généré par le serveur, avec son titre et sa date', async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
    expect(enregistre.titre).toBe('10 km · 8 semaines · 4 jours par semaine');
    expect(enregistre.plan.exemple).toBe(true);
    expect(enregistre.plan.semaines).toHaveLength(8);
    expect(enregistre.creeLe).toBe('2026-01-12T09:00:00.000Z');
    expect(await planDe('a', enregistre.id, { magasin })).toEqual(enregistre);
  });

  it('liste les plans de la personne, du plus récent au plus ancien, sans ceux des autres', async () => {
    const ancien = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
    const recent = await enregistrerPlanPour('a', { ...PARAMETRES, semaines: 12 }, options('2026-02-12T09:00:00Z'));
    await enregistrerPlanPour('b', PARAMETRES, options('2026-03-12T09:00:00Z'));
    const plans = await plansDe('a', { magasin });
    expect(plans.map((p) => p.id)).toEqual([recent.id, ancien.id]);
  });

  it("ne donne pas accès au plan d'une autre personne", async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
    expect(await planDe('b', enregistre.id, { magasin })).toBeNull();
    await expect(supprimerPlanDe('b', enregistre.id, { magasin })).rejects.toBeInstanceOf(ErreurMetier);
    expect(await plansDe('a', { magasin })).toHaveLength(1);
  });

  it('supprime un plan de la personne', async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
    await supprimerPlanDe('a', enregistre.id, { magasin });
    expect(await plansDe('a', { magasin })).toEqual([]);
  });

  it(`refuse un ${LIMITE_PLANS_PAR_COMPTE + 1}e plan et ne touche pas aux plans des autres`, async () => {
    for (let i = 0; i < LIMITE_PLANS_PAR_COMPTE; i++) {
      await enregistrerPlanPour('a', PARAMETRES, options(LUNDI));
    }
    await expect(enregistrerPlanPour('a', PARAMETRES, options(LUNDI))).rejects.toBeInstanceOf(ErreurMetier);
    expect(await plansDe('a', { magasin })).toHaveLength(LIMITE_PLANS_PAR_COMPTE);
    await enregistrerPlanPour('b', PARAMETRES, options(LUNDI));
    expect(await plansDe('b', { magasin })).toHaveLength(1);
  });

  it('refuse des paramètres hors bornes sans rien écrire', async () => {
    await expect(enregistrerPlanPour('a', { ...PARAMETRES, semaines: 2 }, { magasin })).rejects.toThrow(
      /entre 4 et 24/,
    );
    expect(await plansDe('a', { magasin })).toEqual([]);
  });

  it('lit comme vide un fichier créé avant les plans, puis accepte un plan', async () => {
    const ancien: Partial<Donnees> = donneesVides();
    delete ancien.plans;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    expect(await plansDe('a', { magasin })).toEqual([]);
    await enregistrerPlanPour('a', PARAMETRES, { magasin });
    expect(await plansDe('a', { magasin })).toHaveLength(1);
  });

  it('refuse un fichier où les plans ne sont pas une liste, sans le modifier', async () => {
    const contenu = JSON.stringify({ ...donneesVides(), plans: 'pas une liste' });
    await writeFile(path.join(dossier, 'donnees.json'), contenu);
    await expect(plansDe('a', { magasin })).rejects.toThrow(/forme attendue/);
  });

  it("retire les plans d'un compte supprimé et garde ceux des autres", () => {
    const plan = (id: string, usagerId: string): PlanStocke => ({
      id,
      usagerId,
      creeLe: LUNDI,
      titre: 'Titre',
      plan: genererPlan(PARAMETRES),
    });
    const donnees = donneesVides();
    donnees.plans = [plan('p1', 'a'), plan('p2', 'b')];
    retirerPlansDe(donnees, 'a');
    expect(donnees.plans.map((p) => p.id)).toEqual(['p2']);
  });
});

describe('Modifier et copier un plan', () => {
  let dossier: string;
  let magasin: Magasin;

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-plans-copie-'));
    magasin = creerMagasin(dossier);
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  const a = (maintenant: string) => ({ magasin, maintenant: new Date(maintenant) });

  it('modifie les paramètres : le titre et le contenu changent, l’identifiant et la date de création restent', async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    const modifie = await modifierPlanDe('a', enregistre.id, { ...PARAMETRES, semaines: 12 }, { magasin });
    expect(modifie.id).toBe(enregistre.id);
    expect(modifie.creeLe).toBe(enregistre.creeLe);
    expect(modifie.titre).toBe('10 km · 12 semaines · 4 jours par semaine');
    expect(modifie.plan.semaines).toHaveLength(12);
    expect(await planDe('a', enregistre.id, { magasin })).toEqual(modifie);
    expect(await plansDe('a', { magasin })).toHaveLength(1);
  });

  it('refuse une modification hors bornes et garde le plan tel qu’il était', async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    await expect(modifierPlanDe('a', enregistre.id, { ...PARAMETRES, semaines: 2 }, { magasin })).rejects.toThrow(
      /entre 4 et 24/,
    );
    expect(await planDe('a', enregistre.id, { magasin })).toEqual(enregistre);
  });

  it('ne modifie pas le plan d’une autre personne', async () => {
    const enregistre = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    await expect(
      modifierPlanDe('b', enregistre.id, { ...PARAMETRES, semaines: 12 }, { magasin }),
    ).rejects.toBeInstanceOf(ErreurMetier);
    expect(await planDe('a', enregistre.id, { magasin })).toEqual(enregistre);
  });

  it('copie un plan : même contenu, nouvel identifiant, titre marqué comme copie', async () => {
    const original = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    const copie = await dupliquerPlanDe('a', original.id, a('2026-02-12T09:00:00Z'));
    expect(copie.id).not.toBe(original.id);
    expect(copie.creeLe).toBe('2026-02-12T09:00:00.000Z');
    expect(copie.titre).toBe(`${original.titre} (copie)`);
    expect(copie.plan).toEqual(original.plan);
    expect(await plansDe('a', { magasin })).toHaveLength(2);
  });

  it('une copie se modifie sans toucher à l’original', async () => {
    const original = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    const copie = await dupliquerPlanDe('a', original.id, { magasin });
    await modifierPlanDe('a', copie.id, { ...PARAMETRES, semaines: 12 }, { magasin });
    expect(await planDe('a', original.id, { magasin })).toEqual(original);
  });

  it(`ne copie pas un ${LIMITE_PLANS_PAR_COMPTE + 1}e plan et ne copie pas le plan d’une autre personne`, async () => {
    const premier = await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    for (let i = 1; i < LIMITE_PLANS_PAR_COMPTE; i++) {
      await enregistrerPlanPour('a', PARAMETRES, a(LUNDI));
    }
    await expect(dupliquerPlanDe('a', premier.id, { magasin })).rejects.toBeInstanceOf(ErreurMetier);
    expect(await plansDe('a', { magasin })).toHaveLength(LIMITE_PLANS_PAR_COMPTE);
    await expect(dupliquerPlanDe('b', premier.id, { magasin })).rejects.toBeInstanceOf(ErreurMetier);
    expect(await plansDe('b', { magasin })).toEqual([]);
  });
});
