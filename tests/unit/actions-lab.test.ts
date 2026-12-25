/**
 * Formulaires du Performance Lab, sur un vrai stockage JSON : ce qu'ils enregistrent, sous quel champ un refus se lit, où
 * ils mènent, et ce qu'ils refusent à une autre personne. Le compte, la limite et la navigation sont simulés.
 */
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { insererUsagers, usagerDeTest } from '../partages/stockages';

// Avant tout import : la configuration ne se lit qu'une fois.
const { dossier, etat } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const temporaire = mkdtempSync(join(tmpdir(), 'actions-lab-'));
  Object.assign(process.env, { RUNAX_DATA_DIR: temporaire, RUNAX_STOCKAGE: '' });
  return {
    dossier: temporaire,
    etat: {
      langue: 'fr' as Locale,
      usager: null as { id: string; politiqueAJour: boolean } | null,
      autorise: true,
      limites: [] as string[],
      revues: [] as string[],
    },
  };
});

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.revues.push(chemin) }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  usagerConnecte: async () => etat.usager,
}));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (cle: string) => {
    etat.limites.push(cle);
    return etat.autorise;
  },
}));

const { stockageDe } = await import('@/lib/serveur/depots');
const { creerSortie } = await import('@/lib/serveur/journal');
const lab = await import('@/lib/serveur/lab');
const actions = await import('@/lib/actions/lab');
const { donnerAccordLab, retirerAccordLab } = await import('@/lib/actions/consentements');

const AUJOURDHUI = dateDuJour(new Date());
const formulaire = (champs: Record<string, string>) => {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
};
const MESURE = {
  indicateur: 'fc-repos',
  source: 'capteur',
  valeur: '52',
  date: AUJOURDHUI,
  methode: '',
  realisePar: '',
  note: 'Au réveil',
};
const adresse = async (geste: Promise<unknown>) => {
  try {
    return { rendu: await geste };
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
};

let sorties: [string, string];

beforeAll(async () => {
  await insererUsagers(stockageDe(), usagerDeTest('ana'), usagerDeTest('bo'));
  const creer = (date: string) =>
    creerSortie(
      'ana',
      {
        date,
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Boucle',
        distanceM: 8000,
        dureeS: 2880,
        deniveleM: 20,
        notes: '',
        ressenti: '',
        rpe: 4,
      },
      'saisie',
    );
  sorties = [await creer(ajouterJoursIso(AUJOURDHUI, -9)), await creer(ajouterJoursIso(AUJOURDHUI, -2))];
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));
beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    usager: { id: 'ana', politiqueAJour: true },
    autorise: true,
    limites: [],
    revues: [],
  });
});

describe('accord des mesures', () => {
  it('sans accord, aucune mesure n’est gardée ; la case se coche, elle n’est jamais supposée', async () => {
    const refus = await actions.ajouterMaMesure({}, formulaire(MESURE));
    expect(refus.reussi).toBeUndefined();
    expect(refus.message).toMatch(/accord/);
    expect(refus.valeurs).toMatchObject({ valeur: '52', note: 'Au réveil' });
    expect(await lab.mesuresDe('ana')).toEqual([]);

    expect((await donnerAccordLab({}, formulaire({}))).erreurs).toHaveProperty('accord');
    etat.usager = { id: 'ana', politiqueAJour: false };
    expect((await donnerAccordLab({}, formulaire({ accord: 'on' }))).reussi).toBeUndefined();
    etat.usager = null;
    expect((await donnerAccordLab({}, formulaire({ accord: 'on' }))).reussi).toBeUndefined();

    etat.usager = { id: 'ana', politiqueAJour: true };
    expect(await donnerAccordLab({}, formulaire({ accord: 'on' }))).toMatchObject({ reussi: true });
    expect(etat.revues).toContain('/mon-espace/lab');
  });
});

describe('mesures', () => {
  it('ajoute une mesure ; une valeur hors bornes revient sous son champ, avec ce qui était écrit', async () => {
    const refus = await actions.ajouterMaMesure({}, formulaire({ ...MESURE, valeur: '5' }));
    expect(Object.keys(refus.erreurs ?? {})).toEqual(['valeur']);
    expect(refus.valeurs?.valeur).toBe('5');
    // Un refus de saisie ne compte pas dans la limite.
    expect(etat.limites).toEqual([]);
    expect(await actions.ajouterMaMesure({}, formulaire(MESURE))).toEqual({
      reussi: true,
      message: 'Mesure ajoutée.',
    });
    expect(await lab.mesuresDe('ana')).toMatchObject([{ valeur: 52, nature: 'mesuree', note: 'Au réveil' }]);
    expect(etat.limites).toEqual(['lab-geste:ana']);
  });

  it('corriger garde l’ancienne valeur et ramène à la page, dans sa langue', async () => {
    const [mesure] = await lab.mesuresDe('ana');
    etat.langue = 'en';
    const vers = await adresse(
      actions.corrigerMaMesure({}, formulaire({ ...MESURE, valeur: '50', mesureId: mesure?.id ?? '' })),
    );
    expect(vers).toBe('/en/mon-espace/lab/mesures?avis=corrigee');
    const toutes = await lab.mesuresDe('ana');
    expect(toutes.filter(({ retireeLe }) => retireeLe === null).map(({ valeur }) => valeur)).toEqual([50]);
    expect(toutes).toHaveLength(2);
  });

  it('retirer la laisse dans l’historique, effacer l’en sort ; la mesure d’une autre personne ne bouge pas', async () => {
    const actuelle = (await lab.mesuresDe('ana')).find(({ retireeLe }) => retireeLe === null)?.id ?? '';
    etat.usager = { id: 'bo', politiqueAJour: true };
    for (const geste of [actions.retirerMaMesure, actions.effacerMaMesure]) {
      expect((await geste({}, formulaire({ mesureId: actuelle }))).reussi).toBeUndefined();
    }
    etat.usager = { id: 'ana', politiqueAJour: true };
    expect(await lab.mesuresDe('ana')).toHaveLength(2);
    expect((await actions.retirerMaMesure({}, formulaire({ mesureId: actuelle }))).reussi).toBe(true);
    expect((await lab.mesuresDe('ana')).every(({ retireeLe }) => retireeLe !== null)).toBe(true);
    expect((await actions.effacerMaMesure({}, formulaire({ mesureId: actuelle }))).reussi).toBe(true);
    expect(await lab.mesuresDe('ana')).toHaveLength(1);
  });

  it('au-delà de la limite, rien n’est enregistré, et ce qui était écrit reste', async () => {
    etat.autorise = false;
    const refus = await actions.ajouterMaMesure({}, formulaire(MESURE));
    expect(refus).toMatchObject({ valeurs: { valeur: '52' } });
    expect(refus.reussi).toBeUndefined();
    expect(await lab.mesuresDe('ana')).toHaveLength(1);
  });
});

describe('conditions, comparaisons et rapports', () => {
  it('lit une température négative, écrite avec un trait d’union ou un signe moins ; refuse le reste', async () => {
    const noter = (temperature: string, vent = '') =>
      actions.noterConditions({}, formulaire({ sortieId: sorties[0], temperature, vent }));
    for (const ecrite of ['-5', '\u22125', ' -5 ']) {
      expect((await noter(ecrite, 'fort')).reussi, ecrite).toBe(true);
      expect(await lab.conditionsDe('ana', sorties[0])).toEqual({ temperatureC: -5, vent: 'fort' });
    }
    for (const fausse of ['12,5', '51', '-41', 'froid']) {
      expect((await noter(fausse)).erreurs, fausse).toHaveProperty('temperature');
    }
    // Un vent inconnu n'est pas gardé ; une température vide efface la valeur.
    expect((await noter('', 'ouragan')).reussi).toBe(true);
    expect(await lab.conditionsDe('ana', sorties[0])).toEqual({ temperatureC: null, vent: null });
    etat.usager = { id: 'bo', politiqueAJour: true };
    expect((await noter('10')).reussi).toBeUndefined();
    expect(await lab.conditionsDe('ana', sorties[0])).toEqual({ temperatureC: null, vent: null });
  });

  it('garde une comparaison et sa note, une seule fois par paire ; une note trop longue revient sous son champ', async () => {
    const garder = (note: string, [a, b] = sorties) => actions.garderMaComparaison({}, formulaire({ a, b, note }));
    expect((await garder('x'.repeat(301))).erreurs).toHaveProperty('note');
    expect((await garder('Première note')).reussi).toBe(true);
    expect((await garder('Seconde note', [sorties[1], sorties[0]])).reussi).toBe(true);
    const gardees = await lab.comparaisonsDe('ana');
    expect(gardees.map(({ note }) => note)).toEqual(['Seconde note']);
    etat.usager = { id: 'bo', politiqueAJour: true };
    expect((await garder('Pas à moi')).reussi).toBeUndefined();
    const id = gardees[0]?.id ?? '';
    expect((await actions.retirerMaComparaison({}, formulaire({ comparaisonId: id }))).reussi).toBeUndefined();
    etat.usager = { id: 'ana', politiqueAJour: true };
    expect((await actions.retirerMaComparaison({}, formulaire({ comparaisonId: id }))).reussi).toBe(true);
    expect(await lab.comparaisonsDe('ana')).toEqual([]);
  });

  it('un rapport créé s’ouvre ; supprimé, il ramène à la liste ; celui d’une autre personne ne se supprime pas', async () => {
    const demande = { titre: 'Bilan', note: '', debut: ajouterJoursIso(AUJOURDHUI, -14), semaines: '2' };
    expect((await actions.creerMonRapport({}, formulaire({ ...demande, semaines: '0' }))).erreurs).toHaveProperty(
      'semaines',
    );
    const vers = await adresse(actions.creerMonRapport({}, formulaire(demande)));
    const [rapport] = await lab.rapportsDe('ana');
    expect(vers).toBe(`/mon-espace/lab/rapports/${rapport?.id}`);
    etat.usager = { id: 'bo', politiqueAJour: true };
    const refus = await adresse(actions.supprimerMonRapport({}, formulaire({ rapportId: rapport?.id ?? '' })));
    expect(refus).toMatchObject({ rendu: { message: expect.any(String) as string } });
    expect(await lab.rapportsDe('ana')).toHaveLength(1);
    etat.usager = { id: 'ana', politiqueAJour: true };
    expect(await adresse(actions.supprimerMonRapport({}, formulaire({ rapportId: rapport?.id ?? '' })))).toBe(
      '/mon-espace/lab/rapports?avis=supprime',
    );
    expect(await lab.rapportsDe('ana')).toEqual([]);
  });

  it('sans compte, chaque geste mène à la connexion et revient ensuite à sa page', async () => {
    etat.usager = null;
    for (const [geste, page] of [
      [actions.ajouterMaMesure, 'mesures'],
      [actions.corrigerMaMesure, 'mesures'],
      [actions.retirerMaMesure, 'mesures'],
      [actions.effacerMaMesure, 'mesures'],
      [actions.garderMaComparaison, 'comparer'],
      [actions.retirerMaComparaison, 'comparer'],
      [actions.creerMonRapport, 'rapports'],
      [actions.supprimerMonRapport, 'rapports'],
    ] as const) {
      const vers = await adresse(geste({}, formulaire({})));
      expect(decodeURIComponent(String(vers)), geste.name).toBe(`/compte/connexion?suite=/mon-espace/lab/${page}`);
    }
  });
});

describe('retrait de l’accord', () => {
  it('efface tout de suite les mesures et le dit', async () => {
    expect((await actions.ajouterMaMesure({}, formulaire(MESURE))).reussi).toBe(true);
    const retrait = await retirerAccordLab({}, formulaire({}));
    expect(retrait.reussi).toBe(true);
    expect(await lab.mesuresDe('ana')).toEqual([]);
  });
});
