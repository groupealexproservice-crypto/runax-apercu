// Fixtures synthétiques : une enveloppe tronquée ne doit pas devenir une sortie importable.
import { describe, expect, it } from 'vitest';
import { activiteFit, lireActiviteGpx, lireActiviteTcx } from '@/lib/domain/activite-source';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';
import { parserFit } from '@/lib/domain/fit';
import { valeursPourJournal } from '@/lib/domain/import-journal';
import { parserGpx, parserTcx, totauxTcx } from '@/lib/domain/traces';
import { toursTcx } from '@/lib/domain/tours';

import {
  DEBUT,
  CONTEXTE,
  DEFINITION,
  DONNEES,
  DEFINITION_DEV,
  DONNEES_DEV,
  GpxDebut,
  GpxPoints,
  GPX,
  TCXDebut,
  TCXPoints,
  TCX,
  fit,
} from '../partages/ingest01-fixtures-imports';

describe('INGEST-01 : enveloppe valide, choix GPS et fenêtre civile', () => {
  it('FIT valide : distance cm→m, durée ms→s et date locale, sans position', () => {
    const { points, session } = parserFit(fit());
    expect(points).toEqual([]);
    expect(session).toEqual({ distanceM: 2000, dureeS: 600, sport: 1, sousSport: 1, debut: DEBUT });
    const chiffres = chiffresImport(
      { points, distanceTotaleM: session.distanceM!, dureeTotaleS: session.dureeS!, debut: session.debut! },
      false,
    );
    expect(chiffres).toMatchObject({ positionsUtilisees: false, distanceM: 2000, dureeS: 600 });
    expect(chiffres).not.toHaveProperty('points');
    expect(
      valeursPourJournal('tapis.fit', chiffres, activiteFit(session.sport, session.sousSport), CONTEXTE),
    ).toMatchObject({
      date: '2026-12-26',
      distance: '2.000',
      duree: '10:00',
      sport: 'course',
      terrain: 'tapis',
    });
  });

  it('GPX valide : sans accord positions, il manque la distance et elle n’est pas fabriquée', () => {
    const points = parserGpx(GPX);
    expect(points).toHaveLength(2);
    const chiffres = chiffresImport({ points, distanceTotaleM: null, dureeTotaleS: null }, false);
    expect(chiffres).toMatchObject({ positionsUtilisees: false, distanceM: null, dureeS: 60, debut: DEBUT });
    expect(chiffres).not.toHaveProperty('points');
    expect(valeursPourJournal('course.gpx', chiffres, lireActiviteGpx(GPX), CONTEXTE)).toMatchObject({
      date: '2026-12-26',
      distance: '',
      duree: '1:00',
    });
  });

  it('TCX valide : sans accord positions, les totaux explicites du tour sont conservés sans coordonnées', () => {
    const points = parserTcx(TCX);
    const totaux = totauxTcx(TCX);
    const activite = lireActiviteTcx(TCX);
    expect(totaux).toEqual({ distanceM: 2000, dureeS: 600 });
    expect(toursTcx(TCX)).toMatchObject([{ distanceM: 2000, dureeS: 600 }]);
    const chiffres = chiffresImport(
      { points, distanceTotaleM: totaux.distanceM, dureeTotaleS: totaux.dureeS, debut: activite.debut },
      false,
    );
    expect(chiffres).toMatchObject({ positionsUtilisees: false, distanceM: 2000, dureeS: 600, debut: DEBUT });
    expect(chiffres).not.toHaveProperty('points');
    expect(valeursPourJournal('course.tcx', chiffres, activite, CONTEXTE)).toMatchObject({
      date: '2026-12-26',
      distance: '2.000',
      duree: '10:00',
    });
  });

  it('le décodeur FIT reste capable de lire un corps complet sans trailer CRC (checksum hors contrat)', () => {
    const complet = [...DEFINITION, ...DONNEES];
    expect(parserFit(fit(complet, complet.length, false)).session).toMatchObject({ distanceM: 2000, dureeS: 600 });
  });

  it('FIT valide : les champs de développeur restent ignorés sans consommer les données suivantes', () => {
    const corps = [...DEFINITION_DEV, ...DONNEES_DEV];
    expect(parserFit(fit(corps)).session).toEqual({ distanceM: 2000 });
  });
});

describe('INGEST-01 : refus des enveloppes et messages tronqués', () => {
  it('FIT refuse un fichier coupé avant la fin des données annoncées, même si une session partielle est lisible', () => {
    const complet = [...DEFINITION, ...DONNEES];
    expect(() => parserFit(fit(complet.slice(0, -3), complet.length, false))).toThrow(RangeError);
  });

  it('FIT n’emprunte pas les octets au-delà de la longueur déclarée pour finir un message', () => {
    const complet = [...DEFINITION, ...DONNEES];
    expect(() => parserFit(fit(complet, complet.length - 2))).toThrow(RangeError);
  });

  it('FIT refuse une définition tronquée dans sa liste de champs, même si la longueur globale correspond', () => {
    const definitionCoupee = DEFINITION.slice(0, -2);
    expect(() => parserFit(fit(definitionCoupee))).toThrow(RangeError);
  });

  it('FIT refuse un en-tête qui dépasse le fichier', () => {
    const tronque = fit();
    tronque[0] = tronque.length + 1;
    expect(() => parserFit(tronque)).toThrow(RangeError);
  });

  it('FIT refuse une définition développeur sans nombre de champs ni triplet complet', () => {
    expect(() => parserFit(fit(DEFINITION_DEV.slice(0, 9)))).toThrow(RangeError);
  });

  it('FIT refuse une définition développeur dont le dernier triplet est coupé', () => {
    expect(() => parserFit(fit(DEFINITION_DEV.slice(0, -1)))).toThrow(RangeError);
  });

  it('FIT refuse des octets développeur coupés dans un message de données', () => {
    expect(() => parserFit(fit([...DEFINITION_DEV, ...DONNEES_DEV.slice(0, -1)]))).toThrow(RangeError);
  });

  it.each([
    ['points', parserGpx],
    ['activité', lireActiviteGpx],
  ] as const)('GPX refuse un XML sans fermetures finales (%s), même si deux points sont complets', (_nom, lire) => {
    expect(() => lire(GpxDebut + GpxPoints)).toThrow();
  });

  it.each([
    ['points', parserTcx],
    ['totaux', totauxTcx],
    ['tours', toursTcx],
    ['activité', lireActiviteTcx],
  ] as const)('TCX refuse un XML sans fermetures finales (%s), avant toute restitution', (_nom, lire) => {
    expect(() => lire(TCXDebut + TCXPoints)).toThrow();
  });
});
