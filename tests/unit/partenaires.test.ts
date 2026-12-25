import { describe, expect, it } from 'vitest';
import {
  chiffreAgrege,
  CODE_MAX,
  manquesDuPartenariat,
  MESSAGE_DEMANDE_MAX,
  phaseAvantage,
  validerAccord,
  validerAvantage,
  validerDemande,
  validerLot,
  validerMarque,
  validerPartenariat,
  validerUtilisations,
  type SaisieAvantage,
  type SaisieDemande,
  type SaisieLot,
  type SaisieMarque,
} from '@/lib/domain/partenaires';

const MARQUE: SaisieMarque = {
  nom: ' Marque de test ',
  site: 'https://marque.example',
  presentationFr: '',
  presentationEn: '',
};
const LOT: SaisieLot = {
  titreFr: 'Sac de course',
  titreEn: 'Running bag',
  detailsFr: '',
  detailsEn: '',
  quantite: '3',
  valeur: '49,99',
  semaine: '2',
};
const AVANTAGE: SaisieAvantage = {
  titreFr: '10 % en ligne',
  titreEn: '10% online',
  conditionsFr: 'Une commande par personne.',
  conditionsEn: 'One order per person.',
  code: ' COURSE-10 ',
  debut: '2026-12-01',
  fin: '2026-12-31',
  acces: 'inscrits',
};
const DEMANDE: SaisieDemande = {
  entreprise: 'Entreprise de test',
  nom: 'Personne de test',
  courriel: ' Contact@Example.test ',
  message: 'Nous aimerions soutenir un challenge.',
  accord: true,
};
/** Champs refusés, dans l'ordre. */
const refuses = (r: { ok: boolean; erreurs?: { champ: string }[] }) =>
  r.ok ? [] : (r.erreurs ?? []).map((e) => e.champ);

describe('marque', () => {
  it('le nom suffit ; l’adresse du site doit être une adresse https complète', () => {
    expect(validerMarque(MARQUE)).toEqual({
      ok: true,
      valeur: { nom: 'Marque de test', site: 'https://marque.example/', presentationFr: '', presentationEn: '' },
    });
    expect(validerMarque({ ...MARQUE, site: '' })).toMatchObject({ ok: true, valeur: { site: null } });
    for (const site of [
      'http://marque.example',
      'marque.example',
      'javascript:alert(1)',
      'https://moi:secret@marque.example',
      'https://localhost',
      `https://marque.example/${'a'.repeat(200)}`,
    ]) {
      expect(refuses(validerMarque({ ...MARQUE, site })), site).toEqual(['site']);
    }
    expect(refuses(validerMarque({ ...MARQUE, nom: 'M', presentationFr: 'x'.repeat(301) }))).toEqual([
      'nom',
      'presentationFr',
    ]);
  });

  it('un accord a une date passée ou du jour, et dit où le document signé est classé', () => {
    const jour = '2026-12-24';
    expect(validerAccord({ accordLe: jour, accordReference: ' Dossier A-12 ' }, jour)).toEqual({
      ok: true,
      valeur: { accordLe: jour, accordReference: 'Dossier A-12' },
    });
    expect(refuses(validerAccord({ accordLe: '2026-12-25', accordReference: 'Dossier' }, jour))).toEqual(['accordLe']);
    expect(refuses(validerAccord({ accordLe: '2026-02-30', accordReference: '' }, jour))).toEqual([
      'accordLe',
      'accordReference',
    ]);
  });
});

describe('partenariat', () => {
  it('s’approuve avec un accord signé et un texte dans les deux langues', () => {
    const complet = { texteFr: 'Texte.', texteEn: 'Text.' };
    expect(manquesDuPartenariat({ statut: 'active' }, complet)).toEqual([]);
    expect(manquesDuPartenariat({ statut: 'prospect' }, { ...complet, texteEn: '' })).toEqual(['accord', 'texteEn']);
    expect(manquesDuPartenariat({ statut: 'terminee' }, complet)).toEqual(['accord']);
    expect(refuses(validerPartenariat({ texteFr: 'x'.repeat(301), texteEn: '', brief: 'x'.repeat(1001) }))).toEqual([
      'texteFr',
      'brief',
    ]);
  });
});

describe('lots', () => {
  it('une quantité, une valeur facultative, et une semaine du challenge ou le tirage final', () => {
    expect(validerLot(LOT, 4)).toEqual({
      ok: true,
      valeur: {
        titreFr: 'Sac de course',
        titreEn: 'Running bag',
        detailsFr: '',
        detailsEn: '',
        quantite: 3,
        valeurCents: 4999,
        semaine: 2,
      },
    });
    expect(validerLot({ ...LOT, semaine: '0', valeur: '' }, 4)).toMatchObject({
      ok: true,
      valeur: { semaine: 0, valeurCents: null },
    });
    expect(refuses(validerLot({ ...LOT, semaine: '5' }, 4))).toEqual(['semaine']);
    for (const quantite of ['0', '1001', '2,5', '', '-1']) {
      expect(refuses(validerLot({ ...LOT, quantite }, 4)), quantite).toEqual(['quantite']);
    }
    for (const valeur of ['0', '10000,01', 'dix', '1,234']) {
      expect(refuses(validerLot({ ...LOT, valeur }, 4)), valeur).toEqual(['valeur']);
    }
    expect(refuses(validerLot({ ...LOT, titreFr: '', titreEn: ' ' }, 4))).toEqual(['titreFr', 'titreEn']);
  });
});

describe('avantages', () => {
  it('un code tel que la marque l’écrit, des conditions dans les deux langues, et des dates', () => {
    expect(validerAvantage(AVANTAGE)).toMatchObject({ ok: true, valeur: { code: 'COURSE-10', acces: 'inscrits' } });
    for (const code of ['', 'AB', 'DIX POUR CENT', '<b>', 'A'.repeat(CODE_MAX + 1)]) {
      expect(refuses(validerAvantage({ ...AVANTAGE, code })), code).toEqual(['code']);
    }
    expect(refuses(validerAvantage({ ...AVANTAGE, conditionsFr: '', conditionsEn: '' }))).toEqual([
      'conditionsFr',
      'conditionsEn',
    ]);
    expect(refuses(validerAvantage({ ...AVANTAGE, fin: '2026-11-30' }))).toEqual(['fin']);
    expect(refuses(validerAvantage({ ...AVANTAGE, debut: 'demain', acces: 'tous' }))).toEqual(['debut', 'acces']);
  });

  it('s’ouvre à son premier jour et se ferme après son dernier', () => {
    const phases = ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01'].map((jour) =>
      phaseAvantage(AVANTAGE, jour),
    );
    expect(phases).toEqual(['a-venir', 'ouvert', 'ouvert', 'fini']);
  });

  it('les utilisations sont un nombre donné par la marque, zéro compris', () => {
    expect(validerUtilisations(' 1 250 ')).toBe(1250);
    expect(validerUtilisations('0')).toBe(0);
    for (const brut of ['', '-1', '3,5', 'dix', '1000001']) expect(validerUtilisations(brut), brut).toBeNull();
  });
});

describe('demande de partenariat', () => {
  it('ne se garde pas sans accord, ni sans moyen d’y répondre', () => {
    expect(validerDemande(DEMANDE)).toEqual({
      ok: true,
      valeur: {
        entreprise: 'Entreprise de test',
        nom: 'Personne de test',
        courriel: 'contact@example.test',
        message: 'Nous aimerions soutenir un challenge.',
      },
    });
    expect(refuses(validerDemande({ ...DEMANDE, accord: false }))).toEqual(['accord']);
    expect(
      refuses(validerDemande({ entreprise: '', nom: '', courriel: 'contact', message: 'Bonjour', accord: true })),
    ).toEqual(['entreprise', 'nom', 'courriel', 'message']);
    expect(refuses(validerDemande({ ...DEMANDE, message: 'x'.repeat(MESSAGE_DEMANDE_MAX + 1) }))).toEqual(['message']);
  });
});

it('un chiffre de l’espace partenaire se tait sous cinq personnes, zéro compris', () => {
  expect([0, 1, 4, 5, 120].map(chiffreAgrege)).toEqual([null, null, null, 5, 120]);
});
