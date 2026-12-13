import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parametresDepuisChamps, titreDuPlan, type ChampsPlan } from '@/lib/domain/plans-enregistres';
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
