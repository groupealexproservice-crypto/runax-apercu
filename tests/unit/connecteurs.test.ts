import { describe, expect, it, vi } from 'vitest';
import {
  lireActiviteRecue,
  lireEvenement,
  refusConnecteurEssai,
  secretsDuConnecteur,
  sortieDeSource,
  type ActiviteRecue,
} from '@/lib/domain/connecteurs';
import { delaiAvantEssai, ESSAIS_MAX } from '@/lib/domain/essais';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { signatureValide, signer } from '@/lib/serveur/signature';

const MAINTENANT = new Date('2026-12-10T15:00:00Z');
const SECRET = 'secret-fictif-de-trente-deux-signes-et-plus';

const ACTIVITE = {
  id: 'a-1',
  nom: 'Sortie du matin',
  sport: 'trail_running',
  debut: '2026-12-10T07:00:00-05:00',
  fuseau: 'America/Montreal',
  dureeS: 1500,
  distanceM: 5000,
  deniveleM: 40,
};
const EVENEMENT = {
  id: 'evt-1',
  compte: 'essai-abc',
  type: 'activite.enregistree',
  emisLe: '2026-12-10T12:30:00Z',
  activite: ACTIVITE,
};

describe('message d’un connecteur', () => {
  it('une activité : instants en UTC, sport tel que la source l’écrit, champs inconnus laissés de côté', () => {
    const lu = lireEvenement({ ...EVENEMENT, position: [45.5, -73.6], activite: { ...ACTIVITE, fc: 150 } }, MAINTENANT);
    expect(lu).toEqual({
      id: 'evt-1',
      compte: 'essai-abc',
      emisLe: '2026-12-10T12:30:00.000Z',
      geste: 'activite',
      activite: { ...ACTIVITE, debut: '2026-12-10T12:00:00.000Z' },
    });
  });

  it('une suppression ne porte que l’identifiant, un retrait d’accès ne porte rien', () => {
    expect(lireEvenement({ ...EVENEMENT, type: 'activite.supprimee' }, MAINTENANT)).toMatchObject({
      geste: 'suppression',
      activite: { id: 'a-1' },
    });
    const retrait = lireEvenement({ ...EVENEMENT, type: 'acces.retire', activite: undefined }, MAINTENANT);
    expect(retrait).toMatchObject({ geste: 'retrait', activite: null });
  });

  it.each([
    ['rien', null],
    ['un texte', 'activite'],
    ['un type inconnu', { ...EVENEMENT, type: 'activite.partagee' }],
    ['un identifiant vide', { ...EVENEMENT, id: ' ' }],
    ['un identifiant trop long', { ...EVENEMENT, id: 'x'.repeat(201) }],
    ['un compte absent', { ...EVENEMENT, compte: undefined }],
    ['une date sans fuseau', { ...EVENEMENT, emisLe: '2026-12-10T12:30:00' }],
    [
      'une date en avance : elle ferait ignorer les vraies corrections',
      { ...EVENEMENT, emisLe: '2026-12-11T12:30:00Z' },
    ],
    ['une activité absente', { ...EVENEMENT, activite: undefined }],
    ['une distance en texte', { ...EVENEMENT, activite: { ...ACTIVITE, distanceM: '5000' } }],
    ['une distance négative', { ...EVENEMENT, activite: { ...ACTIVITE, distanceM: -1 } }],
    ['une durée infinie', { ...EVENEMENT, activite: { ...ACTIVITE, dureeS: Number.POSITIVE_INFINITY } }],
    ['un départ sans fuseau', { ...EVENEMENT, activite: { ...ACTIVITE, debut: '2026-12-10T07:00:00' } }],
  ])('refuse %s', (_cas, brut) => {
    expect(lireEvenement(brut, MAINTENANT)).toBeNull();
  });

  it('un fuseau inconnu et un dénivelé absent ne valent pas un refus : ils restent vides', () => {
    expect(lireActiviteRecue({ ...ACTIVITE, fuseau: 'Mars/Olympus', deniveleM: undefined })).toMatchObject({
      fuseau: null,
      deniveleM: null,
    });
  });
});

describe('de l’activité reçue à la sortie du journal', () => {
  const activite: ActiviteRecue = { ...ACTIVITE, debut: '2026-12-10T12:00:00.000Z' };
  const sortie = (champs: Partial<ActiviteRecue>) => sortieDeSource({ ...activite, ...champs }, MAINTENANT);

  it('jour vécu, activité et terrain dans les mots du journal, rien d’inventé', () => {
    expect(sortie({})).toEqual({
      valeur: {
        date: '2026-12-10',
        type: 'autre',
        sport: 'course',
        terrain: 'sentier',
        titre: 'Sortie du matin',
        distanceM: 5000,
        dureeS: 1500,
        deniveleM: 40,
        notes: '',
        ressenti: '',
        rpe: null,
      },
      depart: { debutLe: '2026-12-10T12:00:00.000Z', fuseau: 'America/Montreal' },
    });
    // 23 h 30 à Montréal : encore le 9 décembre, même si l'instant tombe le 10 en UTC.
    expect(sortie({ debut: '2026-12-10T04:30:00.000Z' })).toMatchObject({ valeur: { date: '2026-12-09' } });
    expect(sortie({ debut: '2026-12-10T04:30:00.000Z', fuseau: 'Europe/Paris' })).toMatchObject({
      valeur: { date: '2026-12-10' },
    });
  });

  it('une activité que la source ne nomme pas n’est pas comptée comme une course : personne ne l’a vérifiée', () => {
    expect(sortie({ sport: 'workout' })).toMatchObject({ valeur: { sport: 'autre', terrain: null } });
    expect(sortie({ sport: 'hiking' })).toMatchObject({ valeur: { sport: 'marche' } });
  });

  it('999,6 m ne deviennent pas 1 000 m', () => {
    expect(sortie({ distanceM: 999.6 })).toMatchObject({ valeur: { distanceM: 999 } });
    expect(sortie({ distanceM: 1000 })).toMatchObject({ valeur: { distanceM: 1000 } });
  });

  it('sans distance, ou hors des bornes du journal : la raison, jamais une valeur corrigée', () => {
    expect(sortie({ distanceM: 0 })).toBe('sans-distance');
    expect(sortie({ distanceM: 0.4 })).toBe('sans-distance');
    expect(sortie({ distanceM: 400_000 })).toBe('hors-limites');
    expect(sortie({ dureeS: 0 })).toBe('hors-limites');
    expect(sortie({ dureeS: 80 * 3600 })).toBe('hors-limites');
    expect(sortie({ debut: '2027-01-10T12:00:00.000Z' })).toBe('hors-limites');
  });

  it('un nom trop long est coupé au dernier caractère entier ; sans nom, la date en tient lieu', () => {
    const long = sortie({ nom: '🏃'.repeat(100) });
    expect(typeof long === 'object' && long.valeur.titre).toBe('🏃'.repeat(80));
    expect(sortie({ nom: '  ' })).toMatchObject({ valeur: { titre: 'Autre, 10 décembre 2026' } });
  });
});

describe('ouverture du connecteur d’essai', () => {
  it('éteint sans secret ; ouvert avec un secret assez long ; deux secrets pendant un changement', () => {
    expect(secretsDuConnecteur('essai', {})).toEqual([]);
    expect(secretsDuConnecteur('essai', { RUNAX_CONNECTEUR_ESSAI_SECRET: SECRET })).toEqual([SECRET]);
    const deux = `${SECRET}-nouveau, ${SECRET}`;
    expect(secretsDuConnecteur('essai', { RUNAX_CONNECTEUR_ESSAI_SECRET: deux })).toEqual([
      `${SECRET}-nouveau`,
      SECRET,
    ]);
    expect(secretsDuConnecteur('garmin', { RUNAX_CONNECTEUR_ESSAI_SECRET: SECRET })).toEqual([]);
  });

  it.each([
    ['un secret court', { RUNAX_CONNECTEUR_ESSAI_SECRET: 'court' }, /32 caractères/],
    ['un site ouvert à l’indexation', { NEXT_PUBLIC_INDEXABLE: 'true' }, /NEXT_PUBLIC_INDEXABLE/],
    ['la production', { RUNAX_ENVIRONNEMENT: 'production' }, /production/],
  ])('refusé au démarrage, et fermé, avec %s', (_cas, plus, motif) => {
    const env = { RUNAX_CONNECTEUR_ESSAI_SECRET: SECRET, ...plus };
    expect(refusConnecteurEssai(env)).toMatch(motif);
    expect(secretsDuConnecteur('essai', env)).toEqual([]);
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage(env, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    const lignes = journal.error.mock.calls.map(String).join('\n');
    expect(lignes).toMatch(motif);
    expect(lignes).not.toContain(SECRET);
  });
});

describe('signature horodatée', () => {
  it('signe et vérifie le corps exact, dans une fenêtre de cinq minutes', () => {
    const corps = JSON.stringify(EVENEMENT);
    const entete = signer(SECRET, corps, MAINTENANT.getTime());
    const plusTard = (minutes: number) => MAINTENANT.getTime() + minutes * 60_000;
    expect(signatureValide(SECRET, entete, corps, plusTard(4))).toBe(true);
    expect(signatureValide(SECRET, entete, `${corps} `, plusTard(4))).toBe(false);
    expect(signatureValide(`${SECRET}-autre`, entete, corps, plusTard(4))).toBe(false);
    expect(signatureValide(SECRET, entete, corps, plusTard(6))).toBe(false);
    expect(signatureValide(SECRET, entete, corps, plusTard(-6))).toBe(false);
  });
});

describe('nouveaux essais', () => {
  it('de plus en plus espacés, puis abandon', () => {
    const minutes = Array.from({ length: ESSAIS_MAX }, (_, i) => delaiAvantEssai(i + 1)).map((ms) =>
      ms === null ? null : ms / 60_000,
    );
    expect(minutes).toEqual([1, 5, 15, 60, null]);
  });
});
