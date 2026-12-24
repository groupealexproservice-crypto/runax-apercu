import { describe, expect, it } from 'vitest';
import {
  deciderProgression,
  moduleDansLaLangue,
  MODULES,
  modulesProposes,
  nombreModulesLus,
  suiteDuModule,
  moduleParId,
} from '@/lib/domain/academie';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import type { Stockage } from '@/lib/serveur/depots';
import { donneesVides, type UsagerStocke } from '@/lib/serveur/modele';
import { enregistrerOnboarding, enregistrerProgressionAcademie, profilCoureurDe } from '@/lib/serveur/suivi';

const PROFIL = { discipline: 'route', niveau: 'debut' };

function stockageMemoire(): Stockage {
  const donnees = donneesVides();
  return {
    type: 'json',
    lire: (action) => action(depotsSurDonnees(donnees)),
    transaction: (action) => action(depotsSurDonnees(donnees)),
    fermer: async () => {},
  };
}

function usager(id: string): UsagerStocke {
  return {
    id,
    pseudo: id,
    pseudoNormalise: id,
    courriel: `${id}@example.test`,
    motDePasse: 'x',
    profilPublic: false,
    biographie: '',
    creeLe: '2026-12-01T00:00:00.000Z',
    politiqueVersion: '1',
    consentementLe: '2026-12-01T00:00:00.000Z',
    courrielVerifieLe: '2026-12-01T00:00:00.000Z',
    langue: 'fr',
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

describe('modules proposés', () => {
  it('cache la piste à un débutant de route et la montre à un coureur de piste confirmé', () => {
    const debut = modulesProposes(PROFIL).map((module) => module.id);
    expect(debut).toContain('lire-leffort');
    expect(debut).not.toContain('seance-piste');
    expect(debut).not.toContain('trois-allures');
    const piste = modulesProposes({ discipline: 'piste', niveau: 'confirme' }).map((module) => module.id);
    expect(piste).toContain('seance-piste');
    expect(piste).not.toContain('seance-trail');
  });

  it('se lit avec la typographie de sa langue : « 30 % » ne se coupe pas en fin de ligne', () => {
    const texte = (langue: 'fr' | 'en') => JSON.stringify(MODULES.map((module) => moduleDansLaLangue(module, langue)));
    expect(texte('fr')).toContain('30\u00a0%');
    expect(texte('fr')).not.toMatch(/ [:;?!»%]/);
    expect(texte('en')).not.toContain('\u00a0');
  });

  it('ne compte un module lu que s’il est encore proposé au profil', () => {
    expect(nombreModulesLus('lire-leffort seance-piste', PROFIL)).toBe(1);
    expect(nombreModulesLus('lire-leffort seance-piste', { discipline: 'piste', niveau: 'confirme' })).toBe(2);
  });

  it('refuse un module inconnu, un module hors profil, et l’effort non pratiqué', () => {
    expect(
      deciderProgression({ modulesTermines: '', moduleId: 'absent', profil: PROFIL, aUneSeanceAvecRpe: true }).ok,
    ).toBe(false);
    expect(
      deciderProgression({
        modulesTermines: '',
        moduleId: 'seance-piste',
        profil: PROFIL,
        aUneSeanceAvecRpe: true,
      }).ok,
    ).toBe(false);
    const lecture = moduleParId('lire-leffort');
    if (!lecture) throw new Error('Module absent.');
    expect(suiteDuModule(lecture, PROFIL, false).href).toBe('/mon-espace/sorties/nouvelle');
    const decide = deciderProgression({
      modulesTermines: '',
      moduleId: 'lire-leffort',
      profil: PROFIL,
      aUneSeanceAvecRpe: false,
    });
    expect(decide.ok).toBe(false);
  });

  it('enregistre une fois, puis laisse l’onboarding suivant intact', async () => {
    const stockage = stockageMemoire();
    const options = { stockage, maintenant: new Date('2026-12-18T15:00:00.000Z') };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usager('athlete'));
    });
    await enregistrerOnboarding(
      'athlete',
      {
        discipline: 'route',
        objectif: 'Tenir 40 minutes',
        niveau: 'regulier',
        volumeHebdoMin: 90,
        disponibilites: 'Mardi',
        historique: 'Début.',
      },
      options,
    );
    await enregistrerProgressionAcademie('athlete', 'volume-declare', options);
    await enregistrerProgressionAcademie('athlete', 'volume-declare', options);
    await enregistrerOnboarding(
      'athlete',
      {
        discipline: 'route',
        objectif: 'Tenir 50 minutes',
        niveau: 'regulier',
        volumeHebdoMin: 120,
        disponibilites: 'Mardi',
        historique: 'Début.',
      },
      options,
    );
    const profil = await profilCoureurDe('athlete', options);
    expect(profil?.modulesTermines).toBe('volume-declare');
    expect(profil?.objectif).toBe('Tenir 50 minutes');
    expect(profil?.volumeHebdoMin).toBe(120);
    const exporte = await exporterDonnees('athlete', options);
    expect(exporte.profilCoureur).toMatchObject({ modulesTermines: 'volume-declare', objectif: 'Tenir 50 minutes' });
  });
});
