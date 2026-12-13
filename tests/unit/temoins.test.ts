import { describe, expect, it } from 'vitest';
import {
  DUREE_CHOIX_MOIS,
  finDuChoix,
  lireChoixTemoins,
  mesureAutorisee,
  nouveauChoix,
  VERSION_TEMOINS,
} from '@/lib/domain/temoins';

const MAINTENANT = new Date('2026-12-13T12:00:00.000Z');

describe('choix de témoins', () => {
  it('garde la valeur, la version du bandeau et la date', () => {
    const choix = nouveauChoix('refuse', MAINTENANT);
    expect(choix).toEqual({ choix: 'refuse', version: VERSION_TEMOINS, date: '2026-12-13T12:00:00.000Z' });
    expect(lireChoixTemoins(JSON.stringify(choix), MAINTENANT)).toEqual(choix);
  });

  it(`redemande après ${DUREE_CHOIX_MOIS} mois, au jour près`, () => {
    const brut = JSON.stringify(nouveauChoix('accepte', MAINTENANT));
    expect(lireChoixTemoins(brut, new Date('2027-06-13T11:59:59.000Z'))).not.toBeNull();
    expect(lireChoixTemoins(brut, new Date('2027-06-13T12:00:00.000Z'))).toBeNull();
    // Fin de mois : un choix du 31 août échoit le dernier jour de février.
    expect(finDuChoix(new Date('2026-08-31T08:00:00.000Z')).toISOString()).toBe('2027-02-28T08:00:00.000Z');
  });

  it('redemande sans choix, pour un ancien choix sans date, une autre version ou une date future', () => {
    expect(lireChoixTemoins(null, MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('accepte', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('{"choix":"accepte"}', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('[]', MAINTENANT)).toBeNull();
    expect(lireChoixTemoins('null', MAINTENANT)).toBeNull();
    const autreVersion = { ...nouveauChoix('accepte', MAINTENANT), version: '2026-01-01' };
    expect(lireChoixTemoins(JSON.stringify(autreVersion), MAINTENANT)).toBeNull();
    const futur = nouveauChoix('accepte', new Date('2026-12-14T12:00:00.000Z'));
    expect(lireChoixTemoins(JSON.stringify(futur), MAINTENANT)).toBeNull();
    const inconnu = { ...nouveauChoix('accepte', MAINTENANT), choix: 'peut-etre' };
    expect(lireChoixTemoins(JSON.stringify(inconnu), MAINTENANT)).toBeNull();
  });

  it('un outil de mesure ne se charge qu’avec un accord valable', () => {
    expect(mesureAutorisee(nouveauChoix('accepte', MAINTENANT))).toBe(true);
    expect(mesureAutorisee(nouveauChoix('refuse', MAINTENANT))).toBe(false);
    expect(mesureAutorisee(null)).toBe(false);
  });
});
